import { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { PortalStateStore } from '../../app';
import { withSchoolDb } from '../../services/erpDb';
import { requireFeatureEntitlement } from '../../services/entitlementService';
import { recordDbAudit } from '../workflow/workflowService';

const EnquiryCreateSchema = z.object({
  studentName: z.string().min(2).max(120),
  parentName: z.string().min(2).max(120),
  parentPhone: z.string().min(8).max(20),
  parentEmail: z.string().email().optional().or(z.literal('')),
  targetClass: z.string().min(1).max(30),
  source: z.enum(['ONLINE', 'WALK_IN', 'PHONE', 'WEBSITE', 'REFERRAL']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional().default('MEDIUM'),
  counsellorName: z.string().optional(),
  nextFollowUpDate: z.string().optional(),
  notes: z.string().max(1000).optional(),
  allowDuplicate: z.boolean().optional().default(false),
});

const EnquiryPatchSchema = z.object({
  stage: z
    .enum([
      'NEW',
      'CONTACTED',
      'FOLLOW_UP',
      'APPLIED',
      'INTERVIEW_SCHEDULED',
      'OFFERED',
      'WAITLISTED',
      'ADMITTED',
      'REJECTED',
    ])
    .optional(),
  counsellorName: z.string().optional(),
  nextFollowUpDate: z.string().optional(),
  interviewDate: z.string().optional(),
  interviewScore: z.string().optional(),
  admissionFeePaid: z.boolean().optional(),
  notes: z.string().max(1000).optional(),
});

const FollowUpSchema = z.object({
  channel: z.enum(['CALL', 'WALK_IN', 'EMAIL', 'WHATSAPP', 'NOTE']),
  summary: z.string().min(3).max(800),
  outcome: z.string().max(300).optional(),
  nextDate: z.string().optional(),
});

const ConvertSchema = z.object({
  classSectionId: z.string().min(2),
  gender: z.enum(['Male', 'Female', 'Other']).default('Male'),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default('2014-05-15'),
  bloodGroup: z.string().default('O+'),
  annualFeeAmount: z.number().min(0).default(75000),
});

export function registerAdmissionsAndStudent360Routes(
  app: Express,
  store: PortalStateStore,
  requireStaffAuth: (req: Request, res: Response, next: NextFunction) => void
) {
  const requireAdmissionsAccess = (req: Request, res: Response, next: NextFunction) => {
    const u = req.staffUser;
    if (!u) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }
    if (u.role === 'PRINCIPAL' || u.permissions.canManageAdmissions || u.permissions.canManageStudents) {
      next();
      return;
    }
    res.status(403).json({
      success: false,
      code: 'FORBIDDEN_ADMISSIONS',
      message: 'Admissions CRM access is restricted to Principal and Admissions Officers.',
    });
  };

  // List enquiries + pipeline analytics
  app.get('/api/v1/staff/admissions/enquiries', requireStaffAuth, requireFeatureEntitlement('admissions.manage'), requireAdmissionsAccess, async (req, res) => {
    const actor = req.staffUser!;
    try {
      const data = await withSchoolDb(actor.schoolId, async (client) => {
        const [enqRes, fuRes] = await Promise.all([
          client.query(
            `select * from admission_enquiries where school_id = $1 order by updated_at desc limit 200`,
            [actor.schoolId]
          ),
          client.query(
            `select * from admission_followups where school_id = $1 order by created_at desc limit 300`,
            [actor.schoolId]
          ),
        ]);
        const enquiries = enqRes.rows;
        const followupsByEnq = new Map<string, any[]>();
        for (const f of fuRes.rows) {
          const list = followupsByEnq.get(f.enquiry_id) || [];
          list.push(f);
          followupsByEnq.set(f.enquiry_id, list);
        }
        const bySource: Record<string, number> = {};
        const byStage: Record<string, number> = {};
        for (const e of enquiries) {
          bySource[e.source] = (bySource[e.source] || 0) + 1;
          byStage[e.stage] = (byStage[e.stage] || 0) + 1;
        }
        return {
          enquiries: enquiries.map((e) => ({
            ...e,
            followups: followupsByEnq.get(e.id) || [],
          })),
          analytics: {
            total: enquiries.length,
            admitted: byStage.ADMITTED || 0,
            interviews: byStage.INTERVIEW_SCHEDULED || 0,
            conversionRate: enquiries.length
              ? Math.round(((byStage.ADMITTED || 0) / enquiries.length) * 100)
              : 0,
            bySource,
            byStage,
          },
        };
      });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to load enquiries' });
    }
  });

  // Create enquiry with duplicate detection
  app.post('/api/v1/staff/admissions/enquiries', requireStaffAuth, requireAdmissionsAccess, async (req, res) => {
    const actor = req.staffUser!;
    const parsed = EnquiryCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid enquiry' });
      return;
    }
    const d = parsed.data;
    try {
      const result = await withSchoolDb(actor.schoolId, async (client) => {
        if (!d.allowDuplicate) {
          const dup = await client.query(
            `select id, enquiry_code, student_name, stage
             from admission_enquiries
             where school_id = $1 and (parent_phone = $2 or (nullif($3, '') is not null and lower(parent_email) = lower($3)))
             limit 1`,
            [actor.schoolId, d.parentPhone.trim(), d.parentEmail || '']
          );
          if (dup.rows[0]) {
            return { duplicate: dup.rows[0] };
          }
        }
        const code = `ENQ-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
        const ins = await client.query(
          `insert into admission_enquiries
             (school_id, enquiry_code, student_name, parent_name, parent_phone, parent_email,
              target_class, academic_year, source, priority, counsellor_name, next_follow_up_date, notes)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           returning *`,
          [
            actor.schoolId,
            code,
            d.studentName.trim(),
            d.parentName.trim(),
            d.parentPhone.trim(),
            d.parentEmail || null,
            d.targetClass.trim(),
            actor.academicYear,
            d.source,
            d.priority,
            d.counsellorName || actor.fullName,
            d.nextFollowUpDate || null,
            d.notes || null,
          ]
        );
        await recordDbAudit(client, actor, {
          category: 'Admissions',
          action: 'ENQUIRY_CREATED',
          targetType: 'AdmissionEnquiry',
          targetId: ins.rows[0].id,
          newValue: `${code}: ${d.studentName} (${d.source})`,
        });
        return { enquiry: ins.rows[0] };
      });

      if ('duplicate' in result && result.duplicate) {
        res.status(409).json({
          success: false,
          code: 'DUPLICATE_ENQUIRY',
          message: `Duplicate enquiry detected (${result.duplicate.enquiry_code} for ${result.duplicate.student_name}).`,
          data: result.duplicate,
        });
        return;
      }
      res.status(201).json({ success: true, data: result.enquiry });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to create enquiry' });
    }
  });

  // Update enquiry stage / interview / counsellor
  app.patch('/api/v1/staff/admissions/enquiries/:id', requireStaffAuth, requireAdmissionsAccess, async (req, res) => {
    const actor = req.staffUser!;
    const parsed = EnquiryPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid update' });
      return;
    }
    const d = parsed.data;
    try {
      const updated = await withSchoolDb(actor.schoolId, async (client) => {
        const resUpd = await client.query(
          `update admission_enquiries
           set stage = coalesce($3, stage),
               counsellor_name = coalesce($4, counsellor_name),
               next_follow_up_date = coalesce($5::date, next_follow_up_date),
               interview_date = coalesce($6::timestamptz, interview_date),
               interview_score = coalesce($7, interview_score),
               admission_fee_paid = coalesce($8, admission_fee_paid),
               notes = coalesce($9, notes),
               updated_at = now()
           where id = $1 and school_id = $2
           returning *`,
          [
            req.params.id,
            actor.schoolId,
            d.stage || null,
            d.counsellorName || null,
            d.nextFollowUpDate || null,
            d.interviewDate || null,
            d.interviewScore || null,
            typeof d.admissionFeePaid === 'boolean' ? d.admissionFeePaid : null,
            d.notes || null,
          ]
        );
        return resUpd.rows[0] || null;
      });
      if (!updated) {
        res.status(404).json({ success: false, message: 'Enquiry not found' });
        return;
      }
      res.json({ success: true, data: updated });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to update enquiry' });
    }
  });

  // Add follow-up interaction
  app.post('/api/v1/staff/admissions/enquiries/:id/followups', requireStaffAuth, requireAdmissionsAccess, async (req, res) => {
    const actor = req.staffUser!;
    const parsed = FollowUpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid follow-up' });
      return;
    }
    const d = parsed.data;
    try {
      const row = await withSchoolDb(actor.schoolId, async (client) => {
        const ins = await client.query(
          `insert into admission_followups (school_id, enquiry_id, channel, summary, outcome, next_date, actor_name)
           values ($1, $2, $3, $4, $5, $6::date, $7)
           returning *`,
          [actor.schoolId, req.params.id, d.channel, d.summary, d.outcome || null, d.nextDate || null, actor.fullName]
        );
        if (d.nextDate) {
          await client.query(
            `update admission_enquiries set next_follow_up_date = $3::date, updated_at = now() where id = $1 and school_id = $2`,
            [req.params.id, actor.schoolId, d.nextDate]
          );
        }
        return ins.rows[0];
      });
      res.status(201).json({ success: true, data: row });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to log follow-up' });
    }
  });

  // Convert accepted applicant -> persistent Student 360 + Guardian + Portal accounts
  app.post('/api/v1/staff/admissions/enquiries/:id/convert', requireStaffAuth, requireAdmissionsAccess, async (req, res) => {
    const actor = req.staffUser!;
    const parsed = ConvertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid conversion data' });
      return;
    }
    const d = parsed.data;
    try {
      const conv = await withSchoolDb(actor.schoolId, async (client) => {
        const enqRes = await client.query(
          `select * from admission_enquiries where id = $1 and school_id = $2 for update`,
          [req.params.id, actor.schoolId]
        );
        const enq = enqRes.rows[0];
        if (!enq) return { error: 'Enquiry not found', status: 404 };
        if (enq.converted_student_id) return { error: 'Applicant has already been converted to a student.', status: 409 };

        const parts = String(enq.student_name).trim().split(/\s+/);
        const firstName = parts[0];
        const lastName = parts.slice(1).join(' ') || 'Student';
        const stuCode = `STU${new Date().getFullYear()}${String(Date.now()).slice(-4)}`;

        const stuRes = await client.query(
          `insert into erp_students
             (school_id, student_code, admission_number, first_name, last_name, gender, date_of_birth,
              blood_group, class_section_id, academic_year, status, email, mobile)
           values ($1, $2, $2, $3, $4, $5, $6::date, $7, $8, $9, 'ACTIVE', $10, $11)
           returning *`,
          [
            actor.schoolId,
            stuCode,
            firstName,
            lastName,
            d.gender,
            d.dateOfBirth,
            d.bloodGroup,
            d.classSectionId,
            actor.academicYear,
            `${firstName.toLowerCase().replace(/[^a-z]/g, '')}.${stuCode.toLowerCase()}@student.xyraschool.edu`,
            enq.parent_phone,
          ]
        );
        const student = stuRes.rows[0];

        const guardRes = await client.query(
          `insert into erp_guardians (school_id, full_name, email, phone, relationship)
           values ($1, $2, $3, $4, 'Primary Guardian')
           returning *`,
          [actor.schoolId, enq.parent_name, enq.parent_email || null, enq.parent_phone]
        );
        const guardian = guardRes.rows[0];

        await client.query(
          `insert into student_guardians (student_id, guardian_id, school_id, is_primary, pickup_authorized)
           values ($1, $2, $3, true, true)`,
          [student.id, guardian.id, actor.schoolId]
        );

        await client.query(
          `insert into student_lifecycle_events (school_id, student_id, event_type, to_class, academic_year, reason, actor_name)
           values ($1, $2, 'ADMITTED', $3, $4, $5, $6)`,
          [actor.schoolId, student.id, d.classSectionId, actor.academicYear, `Converted from ${enq.enquiry_code}`, actor.fullName]
        );

        await client.query(
          `update admission_enquiries set stage = 'ADMITTED', converted_student_id = $3, updated_at = now()
           where id = $1 and school_id = $2`,
          [enq.id, actor.schoolId, student.id]
        );

        await recordDbAudit(client, actor, {
          category: 'Admissions',
          action: 'APPLICANT_CONVERTED_TO_STUDENT',
          targetType: 'Student',
          targetId: stuCode,
          newValue: `${enq.student_name} -> ${d.classSectionId}`,
        });

        return { student, guardian, enquiryCode: enq.enquiry_code, stuCode, firstName, lastName, enq };
      });

      if ('error' in conv) {
        res.status(conv.status as number).json({ success: false, message: conv.error });
        return;
      }

      // Sync with Portal in-memory registry so parent/student portal sees the newly converted student immediately
      const [clsPart, secPart] = d.classSectionId.split('-');
      const stuEmail = `${conv.firstName.toLowerCase().replace(/[^a-z]/g, '')}.${conv.stuCode.toLowerCase()}@student.xyraschool.edu`;
      store.students[conv.stuCode] = {
        schoolId: actor.schoolId,
        profile: {
          studentId: conv.stuCode,
          admissionNumber: conv.stuCode,
          rollNumber: '01',
          fullName: conv.enq.student_name,
          firstName: conv.firstName,
          lastName: conv.lastName,
          gender: d.gender,
          dateOfBirth: d.dateOfBirth,
          bloodGroup: d.bloodGroup,
          nationality: 'Indian',
          primaryLanguage: 'English',
          house: 'Emerald Green House',
          className: `Grade ${clsPart || '8'}`,
          section: secPart || 'A',
          academicYear: actor.academicYear,
          admissionDate: new Date().toISOString().slice(0, 10),
          classTeacher: 'Faculty Advisor',
          status: 'ACTIVE',
          email: stuEmail,
          mobile: conv.enq.parent_phone,
          address: { line1: 'Campus Catchment', city: 'Bengaluru', state: 'Karnataka', postalCode: '560001', country: 'India' },
          parents: {
            fatherName: conv.enq.parent_name,
            fatherPhone: conv.enq.parent_phone,
            motherName: conv.enq.parent_name,
            motherPhone: conv.enq.parent_phone,
            primaryGuardian: conv.enq.parent_name,
            emergencyContactName: conv.enq.parent_name,
            emergencyContactPhone: conv.enq.parent_phone,
          },
          subjects: [],
          achievements: [],
          schoolRecords: [],
          isIllustrativeMock: false,
        },
        attendance: [],
        examinations: [],
        timetable: [],
        homework: [],
        resources: [],
        fees: {
          currencySymbol: '₹',
          totalFees: d.annualFeeAmount,
          paidFees: 0,
          pendingBalance: d.annualFeeAmount,
          nextDueDate: '2026-12-15',
          paymentGatewayConfigured: false,
          paymentGatewayNotice: 'Pay at School Accounts Desk or verified portal challan.',
          feeStructure: [],
          installments: [],
          payments: [],
        },
        transport: { enrolled: false },
        communications: [],
        recentActivities: [],
        restrictedInternal: {
          medicalConfidentialNotes: 'None recorded at admission',
          internalDisciplinaryRemarks: 'Clean admission clearance',
          adminAuditNotes: `Converted from ${conv.enquiryCode} by ${actor.fullName}`,
        },
      };

      res.status(201).json({ success: true, data: { student: conv.student, guardian: conv.guardian, studentCode: conv.stuCode } });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to convert applicant' });
    }
  });

  // Student 360 profile + restricted medical guard
  app.get('/api/v1/staff/students/360/:studentCode', requireStaffAuth, async (req, res) => {
    const actor = req.staffUser!;
    const code = String(req.params.studentCode);
    try {
      const data = await withSchoolDb(actor.schoolId, async (client) => {
        const stuRes = await client.query(
          `select * from erp_students where school_id = $1 and (student_code = $2 or id::text = $2) limit 1`,
          [actor.schoolId, code]
        );
        const student = stuRes.rows[0];
        if (!student) return null;

        const [guardRes, docRes, lifeRes] = await Promise.all([
          client.query(
            `select g.*, sg.is_primary, sg.pickup_authorized
             from erp_guardians g
             join student_guardians sg on sg.guardian_id = g.id
             where sg.student_id = $1 and sg.school_id = $2`,
            [student.id, actor.schoolId]
          ),
          client.query(
            `select * from student_documents where student_id = $1 and school_id = $2 order by created_at desc`,
            [student.id, actor.schoolId]
          ),
          client.query(
            `select * from student_lifecycle_events where student_id = $1 and school_id = $2 order by created_at desc`,
            [student.id, actor.schoolId]
          ),
        ]);

        const canSeeMedical =
          actor.role === 'PRINCIPAL' ||
          actor.permissions.canManageStudents ||
          actor.permissions.canManageMedicalRoomOps;

        return {
          ...student,
          medical_restricted: canSeeMedical ? student.medical_restricted : { restricted: true },
          guardians: guardRes.rows,
          documents: docRes.rows,
          lifecycleEvents: lifeRes.rows,
        };
      });
      if (!data) {
        res.status(404).json({ success: false, message: 'Student 360 record not found' });
        return;
      }
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to load student 360 profile' });
    }
  });
}
