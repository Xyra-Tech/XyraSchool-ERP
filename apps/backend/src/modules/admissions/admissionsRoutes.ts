import crypto from 'node:crypto';
import { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { PortalStateStore } from '../../app';
import {
  buildCsvWithBom,
  buildXlsxBuffer,
  parseCsvMatrix,
  parseXlsxMatrix,
  withSchoolDb,
} from '../../services/erpDb';
import {
  getSchoolBrandingAndEntitlements,
  requireFeatureEntitlement,
  resolveSchoolEntitlements,
} from '../../services/entitlementService';
import { recordDbAudit } from '../workflow/workflowService';
import { ownerQuery } from '../platform/db';
import { randomToken, sha256 } from '../platform/security';

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/[^\d+]/g, '').trim();
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function computeStudentCompleteness(
  student: any,
  guardians: any[],
  documents: any[]
) {
  const addr = student.address_json || {};
  const med = student.medical_restricted || {};
  const transp = student.transport_json || {};
  const addl = student.additional_json || {};
  const sections = {
    basic: Boolean(student.first_name && student.admission_number && student.date_of_birth && student.gender && student.gender !== 'Unspecified'),
    guardian: Array.isArray(guardians) && guardians.length > 0 && Boolean(guardians[0]?.full_name && guardians[0]?.phone),
    academic: Boolean(student.class_section_id && student.academic_year),
    address: Boolean(addr.line1 && addr.city),
    medical: Boolean(med.bloodGroup || student.blood_group || med.allergies !== undefined || med.notes),
    transport: Boolean(transp.mode),
    documents: Array.isArray(documents) && documents.length > 0,
    additional: Boolean(addl.previousSchool || addl.hobbies || student.house),
  };
  const keys = Object.keys(sections) as Array<keyof typeof sections>;
  const doneCount = keys.filter((k) => sections[k]).length;
  const completionPct = Math.round((doneCount / keys.length) * 100);
  return {
    completionPct,
    isComplete: sections.basic && sections.guardian && sections.academic && sections.address && sections.documents,
    sections,
    missingMandatoryDocs: !sections.documents,
    missingParentInfo: !sections.guardian,
    missingAcademicInfo: !sections.academic || !student.roll_number,
    missingContactInfo: !sections.address && !student.mobile,
  };
}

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
    } catch (err) {
      console.error('[admissions] load enquiries error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to load enquiries' });
    }
  });

  // Create enquiry with duplicate detection
  app.post('/api/v1/staff/admissions/enquiries', requireStaffAuth, requireFeatureEntitlement('admissions.manage', { mutating: true }), requireAdmissionsAccess, async (req, res) => {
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
    } catch (err) {
      console.error('[admissions] create enquiry error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to create enquiry' });
    }
  });

  // Update enquiry stage / interview / counsellor
  app.patch('/api/v1/staff/admissions/enquiries/:id', requireStaffAuth, requireFeatureEntitlement('admissions.manage', { mutating: true }), requireAdmissionsAccess, async (req, res) => {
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
    } catch (err) {
      console.error('[admissions] update enquiry error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to update enquiry' });
    }
  });

  // Add follow-up interaction
  app.post('/api/v1/staff/admissions/enquiries/:id/followups', requireStaffAuth, requireFeatureEntitlement('admissions.manage', { mutating: true }), requireAdmissionsAccess, async (req, res) => {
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
    } catch (err) {
      console.error('[admissions] followup error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to log follow-up' });
    }
  });

  // Convert accepted applicant -> persistent Student 360 + Guardian + Portal accounts
  app.post('/api/v1/staff/admissions/enquiries/:id/convert', requireStaffAuth, requireFeatureEntitlement('admissions.manage', { mutating: true }), requireAdmissionsAccess, async (req, res) => {
    const actor = req.staffUser!;
    const parsed = ConvertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid conversion data' });
      return;
    }
    const d = parsed.data;
    try {
      const ent = await resolveSchoolEntitlements(actor.schoolId, actor.role);
      if (!ent.ok) {
        res.status(ent.code === 'DB_UNAVAILABLE' ? 503 : 403).json({ success: false, code: ent.code, message: ent.message });
        return;
      }
      if (ent.bundle.limits.maxStudents !== null && ent.bundle.usage.activeStudents >= ent.bundle.limits.maxStudents) {
        res.status(403).json({
          success: false,
          code: 'STUDENT_LIMIT_REACHED',
          message: `Student limit (${ent.bundle.limits.maxStudents}) reached for your current subscription plan. Please upgrade to admit more students.`,
        });
        return;
      }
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
    } catch (err) {
      console.error('[admissions] convert error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to convert applicant' });
    }
  });

  // Student 360 profile + restricted medical guard
  app.get('/api/v1/staff/students/360/:studentCode', requireStaffAuth, requireFeatureEntitlement('students.manage', { allowReadInOverdue: true }), async (req, res) => {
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

        const completeness = computeStudentCompleteness(student, guardRes.rows, docRes.rows);
        return {
          ...student,
          medical_restricted: canSeeMedical ? student.medical_restricted : { restricted: true },
          guardians: guardRes.rows,
          documents: docRes.rows,
          lifecycleEvents: lifeRes.rows,
          completeness,
        };
      });
      if (!data) {
        res.status(404).json({ success: false, message: 'Student 360 record not found' });
        return;
      }
      res.json({ success: true, data });
    } catch (err) {
      console.error('[admissions] 360 profile error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to load student 360 profile' });
    }
  });

  // ============================================================================
  // 1. Student Quick Add (Minimal required fields, auto-admission#, policy-aware)
  // ============================================================================
  app.post(
    '/api/v1/staff/students/quick-add',
    requireStaffAuth,
    requireFeatureEntitlement('students.manage', { mutating: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      const body = req.body || {};
      const studentName = String(body.studentName || `${body.firstName || ''} ${body.lastName || ''}`).trim();
      const classSectionId = String(
        body.classSectionId ||
          (body.className && body.section ? `${String(body.className).replace(/grade\s*/i, '').trim()}-${String(body.section).trim().toUpperCase()}` : '')
      ).trim();
      const guardianPhone = normalizePhoneDigits(String(body.guardianPhone || body.parentPhone || ''));

      if (studentName.length < 2 || !classSectionId || !isValidPhone(guardianPhone)) {
        res.status(422).json({
          success: false,
          message: 'Student name, class & section, and a valid parent/guardian phone number (7–15 digits) are required.',
        });
        return;
      }

      if (body.dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(String(body.dateOfBirth))) {
        res.status(422).json({ success: false, message: 'dateOfBirth must be YYYY-MM-DD when provided.' });
        return;
      }

      try {
        const ent = await resolveSchoolEntitlements(actor.schoolId, actor.role);
        if (!ent.ok) {
          res.status(ent.code === 'DB_UNAVAILABLE' ? 503 : 403).json({ success: false, code: ent.code, message: ent.message });
          return;
        }
        if (ent.bundle.limits.maxStudents !== null && ent.bundle.usage.activeStudents >= ent.bundle.limits.maxStudents) {
          res.status(403).json({ success: false, code: 'STUDENT_LIMIT_REACHED', message: 'Student subscription limit reached.' });
          return;
        }

        const outcome = await withSchoolDb(actor.schoolId, async (client) => {
          const policyRes = await client.query<{ auto_generate_admission_no: boolean; require_dob_on_quick_add: boolean }>(
            `select auto_generate_admission_no, require_dob_on_quick_add from school_onboarding_progress where school_id = $1 limit 1`,
            [actor.schoolId]
          );
          const autoAdm = policyRes.rows[0]?.auto_generate_admission_no ?? true;
          const requireDob = policyRes.rows[0]?.require_dob_on_quick_add ?? false;

          if (requireDob && !body.dateOfBirth) {
            return { status: 422, code: 'DOB_REQUIRED_BY_POLICY', error: 'Date of birth is required by school admission policy.' };
          }

          let admissionNumber = String(body.admissionNumber || '').trim();
          if (!admissionNumber) {
            if (!autoAdm) {
              return { status: 422, code: 'ADMISSION_NUMBER_REQUIRED', error: 'Admission number is required (auto-generation is disabled).' };
            }
            const cntRes = await client.query<{ cnt: number }>(
              `select count(*)::int as cnt from erp_students where school_id = $1`,
              [actor.schoolId]
            );
            const seq = (cntRes.rows[0]?.cnt || 0) + 1;
            admissionNumber = `ADM-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}-${String(Date.now()).slice(-3)}`;
          }

          const dup = await client.query(
            `select id from erp_students where school_id = $1 and (admission_number = $2 or student_code = $2) limit 1`,
            [actor.schoolId, admissionNumber]
          );
          if (dup.rows[0]) {
            return { status: 409, code: 'DUPLICATE_ADMISSION_NUMBER', error: `Admission number ${admissionNumber} already exists.` };
          }

          const nameParts = studentName.split(/\s+/);
          const firstName = nameParts[0];
          const lastName = nameParts.slice(1).join(' ') || 'Student';
          const gender = ['Male', 'Female', 'Other', 'Unspecified'].includes(String(body.gender))
            ? String(body.gender)
            : 'Unspecified';

          const stuIns = await client.query(
            `insert into erp_students
               (school_id, student_code, admission_number, first_name, last_name, gender, date_of_birth,
                class_section_id, academic_year, status, mobile, address_json)
             values ($1, $2, $2, $3, $4, $5, $6::date, $7, $8, 'ACTIVE', $9, $10::jsonb)
             returning *`,
            [
              actor.schoolId,
              admissionNumber,
              firstName,
              lastName,
              gender,
              body.dateOfBirth || null,
              classSectionId,
              actor.academicYear,
              guardianPhone,
              JSON.stringify(body.address || {}),
            ]
          );
          const student = stuIns.rows[0];

          let guardian: any = null;
          if (body.linkGuardianId) {
            const gRes = await client.query(
              `select * from erp_guardians where id = $1 and school_id = $2 limit 1`,
              [String(body.linkGuardianId), actor.schoolId]
            );
            if (!gRes.rows[0]) {
              throw Object.assign(new Error('Selected parent/guardian record was not found in this school.'), { statusCode: 404 });
            }
            guardian = gRes.rows[0];
          } else {
            const gIns = await client.query(
              `insert into erp_guardians (school_id, full_name, email, phone, relationship, is_verified, verified_at)
               values ($1, $2, $3, $4, $5, true, now())
               returning *`,
              [
                actor.schoolId,
                String(body.guardianName || `${firstName}'s Guardian`).trim(),
                body.guardianEmail ? String(body.guardianEmail).trim() : null,
                guardianPhone,
                String(body.relationship || 'Primary Guardian').trim(),
              ]
            );
            guardian = gIns.rows[0];
          }

          await client.query(
            `insert into student_guardians (student_id, guardian_id, school_id, is_primary, pickup_authorized)
             values ($1, $2, $3, true, true)
             on conflict do nothing`,
            [student.id, guardian.id, actor.schoolId]
          );

          const comp = computeStudentCompleteness(student, [guardian], []);
          await client.query(
            `update erp_students set profile_completion_pct = $2, profile_sections_json = $3::jsonb where id = $1`,
            [student.id, comp.completionPct, JSON.stringify(comp.sections)]
          );

          await client.query(
            `insert into student_lifecycle_events (school_id, student_id, event_type, to_class, academic_year, reason, actor_name)
             values ($1, $2, 'ADMITTED', $3, $4, 'Quick Add Student admission', $5)`,
            [actor.schoolId, student.id, classSectionId, actor.academicYear, actor.fullName]
          );

          await recordDbAudit(client, actor, {
            category: 'Students',
            action: 'STUDENT_QUICK_ADDED',
            targetType: 'Student',
            targetId: admissionNumber,
            newValue: `${studentName} -> ${classSectionId}`,
          });

          return { status: 201, student: { ...student, profile_completion_pct: comp.completionPct }, guardian, completeness: comp };
        });

        if ('error' in outcome) {
          res.status(outcome.status as number).json({ success: false, code: outcome.code, message: outcome.error });
          return;
        }

        // Sync in-memory portal registry for immediate visibility in legacy directory views
        const s = outcome.student;
        const [gPart, secPart] = classSectionId.split('-');
        store.students[s.student_code] = store.students[s.student_code] || {
          schoolId: actor.schoolId,
          profile: {
            studentId: s.student_code,
            admissionNumber: s.admission_number,
            rollNumber: s.roll_number || 'TBA',
            fullName: `${s.first_name} ${s.last_name}`.trim(),
            firstName: s.first_name,
            lastName: s.last_name,
            gender: s.gender === 'Male' || s.gender === 'Female' ? s.gender : 'Other',
            dateOfBirth: s.date_of_birth || '',
            bloodGroup: s.blood_group || '',
            nationality: s.nationality || 'Indian',
            primaryLanguage: 'English',
            house: s.house || '',
            className: gPart ? `Grade ${gPart}` : classSectionId,
            section: secPart || 'A',
            academicYear: actor.academicYear,
            admissionDate: new Date().toISOString().slice(0, 10),
            classTeacher: 'Faculty Advisor',
            status: 'ACTIVE',
            email: s.email || '',
            mobile: guardianPhone,
            address: { line1: '', city: '', state: '', postalCode: '', country: 'India' },
            parents: {
              fatherName: outcome.guardian.full_name,
              fatherPhone: guardianPhone,
              motherName: '',
              motherPhone: '',
              primaryGuardian: outcome.guardian.full_name,
              emergencyContactName: outcome.guardian.full_name,
              emergencyContactPhone: guardianPhone,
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
            totalFees: 0,
            paidFees: 0,
            pendingBalance: 0,
            paymentGatewayConfigured: false,
            paymentGatewayNotice: 'Configure fee schedule at School Accounts Desk.',
            feeStructure: [],
            installments: [],
            payments: [],
          },
          transport: { enrolled: false },
          communications: [],
          recentActivities: [],
          restrictedInternal: { medicalConfidentialNotes: '', internalDisciplinaryRemarks: '', adminAuditNotes: 'Quick Added' },
        };

        res.status(201).json({ success: true, data: outcome });
      } catch (err: any) {
        console.error('[admissions] quick-add error:', err instanceof Error ? err.message : 'DB error');
        res.status(err?.statusCode || 500).json({ success: false, message: err?.statusCode ? err.message : 'Quick student creation failed.' });
      }
    }
  );

  // ============================================================================
  // 2. Parent / Sibling Candidate Search & Multiple Guardian Linking
  // ============================================================================
  app.get(
    '/api/v1/staff/students/guardians/search',
    requireStaffAuth,
    requireFeatureEntitlement('students.manage', { allowReadInOverdue: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      const q = String(req.query.q || '').trim();
      if (q.length < 3) {
        res.json({ success: true, data: [] });
        return;
      }
      try {
        const rows = await withSchoolDb(actor.schoolId, async (client) => {
          const digits = q.replace(/\D/g, '');
          const r = await client.query(
            `select g.id, g.full_name, g.phone, g.email, g.relationship, g.is_verified,
                    coalesce(
                      json_agg(
                        json_build_object('studentCode', s.student_code, 'fullName', s.first_name || ' ' || s.last_name, 'classSectionId', s.class_section_id)
                      ) filter (where s.id is not null),
                      '[]'::json
                    ) as linked_students
             from erp_guardians g
             left join student_guardians sg on sg.guardian_id = g.id and sg.school_id = $1
             left join erp_students s on s.id = sg.student_id and s.school_id = $1
             where g.school_id = $1
               and (
                 lower(g.full_name) like $2
                 or lower(coalesce(g.email, '')) like $2
                 or g.phone like $2
                 or ($3 <> '' and regexp_replace(g.phone, '[^0-9]', '', 'g') like $3)
               )
             group by g.id
             order by g.is_verified desc, g.created_at desc
             limit 15`,
            [actor.schoolId, `%${q.toLowerCase()}%`, digits ? `%${digits}%` : '']
          );
          return r.rows;
        });
        res.json({ success: true, data: rows });
      } catch (err) {
        console.error('[admissions] guardian search error:', err instanceof Error ? err.message : 'DB error');
        res.status(500).json({ success: false, message: 'Failed to search parent records' });
      }
    }
  );

  app.post(
    '/api/v1/staff/students/:studentCode/guardians',
    requireStaffAuth,
    requireFeatureEntitlement('students.manage', { mutating: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      const studentCode = String(req.params.studentCode);
      const { guardianId, fullName, phone, email, relationship = 'Guardian', occupation, isPrimary = false, pickupAuthorized = true, isVerified = true } = req.body || {};

      if (!guardianId && (!fullName || !isValidPhone(String(phone || '')))) {
        res.status(422).json({ success: false, message: 'Provide an existing guardianId or valid fullName + phone number.' });
        return;
      }

      try {
        const result = await withSchoolDb(actor.schoolId, async (client) => {
          const stuRes = await client.query(
            `select * from erp_students where school_id = $1 and (student_code = $2 or id::text = $2) limit 1`,
            [actor.schoolId, studentCode]
          );
          const student = stuRes.rows[0];
          if (!student) return { error: 'Student not found', status: 404 };

          let guardian: any;
          if (guardianId) {
            const gRes = await client.query(
              `select * from erp_guardians where id = $1 and school_id = $2 limit 1`,
              [String(guardianId), actor.schoolId]
            );
            if (!gRes.rows[0]) return { error: 'Guardian account not found in this school', status: 404 };
            guardian = gRes.rows[0];
          } else {
            const gIns = await client.query(
              `insert into erp_guardians (school_id, full_name, email, phone, relationship, occupation, is_verified, verified_at)
               values ($1, $2, $3, $4, $5, $6, $7, case when $7 then now() else null end)
               returning *`,
              [
                actor.schoolId,
                String(fullName).trim(),
                email ? String(email).trim() : null,
                normalizePhoneDigits(String(phone)),
                String(relationship).trim(),
                occupation ? String(occupation).trim() : null,
                Boolean(isVerified),
              ]
            );
            guardian = gIns.rows[0];
          }

          if (isPrimary) {
            await client.query(`update student_guardians set is_primary = false where student_id = $1 and school_id = $2`, [student.id, actor.schoolId]);
          }
          await client.query(
            `insert into student_guardians (student_id, guardian_id, school_id, is_primary, pickup_authorized)
             values ($1, $2, $3, $4, $5)
             on conflict (student_id, guardian_id) do update
               set is_primary = excluded.is_primary, pickup_authorized = excluded.pickup_authorized`,
            [student.id, guardian.id, actor.schoolId, Boolean(isPrimary), Boolean(pickupAuthorized)]
          );

          await client.query(
            `insert into student_lifecycle_events (school_id, student_id, event_type, academic_year, reason, actor_name)
             values ($1, $2, 'GUARDIAN_LINKED', $3, $4, $5)`,
            [actor.schoolId, student.id, actor.academicYear, `${guardian.full_name} (${relationship}) linked`, actor.fullName]
          );

          const [allG, allD] = await Promise.all([
            client.query(`select g.* from erp_guardians g join student_guardians sg on sg.guardian_id = g.id where sg.student_id = $1 and sg.school_id = $2`, [student.id, actor.schoolId]),
            client.query(`select * from student_documents where student_id = $1 and school_id = $2`, [student.id, actor.schoolId]),
          ]);
          const comp = computeStudentCompleteness(student, allG.rows, allD.rows);
          await client.query(`update erp_students set profile_completion_pct = $2, profile_sections_json = $3::jsonb where id = $1`, [student.id, comp.completionPct, JSON.stringify(comp.sections)]);

          return { status: 201, guardian, completeness: comp };
        });

        if ('error' in result) {
          res.status(result.status as number).json({ success: false, message: result.error });
          return;
        }
        res.status(201).json({ success: true, data: result });
      } catch (err) {
        console.error('[admissions] link guardian error:', err instanceof Error ? err.message : 'DB error');
        res.status(500).json({ success: false, message: 'Failed to link guardian' });
      }
    }
  );

  // ============================================================================
  // 3. Missing Information Tracker & Section-Based Profile Updates
  // ============================================================================
  app.get(
    '/api/v1/staff/students/directory-status',
    requireStaffAuth,
    requireFeatureEntitlement('students.manage', { allowReadInOverdue: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      const filter = String(req.query.filter || 'ALL').toUpperCase();
      try {
        const list = await withSchoolDb(actor.schoolId, async (client) => {
          const [stuRes, guardRes, docRes] = await Promise.all([
            client.query(`select * from erp_students where school_id = $1 order by created_at desc limit 500`, [actor.schoolId]),
            client.query(
              `select sg.student_id, g.* from student_guardians sg join erp_guardians g on g.id = sg.guardian_id where sg.school_id = $1`,
              [actor.schoolId]
            ),
            client.query(`select * from student_documents where school_id = $1`, [actor.schoolId]),
          ]);
          const gByStu = new Map<string, any[]>();
          for (const g of guardRes.rows) {
            const arr = gByStu.get(g.student_id) || [];
            arr.push(g);
            gByStu.set(g.student_id, arr);
          }
          const dByStu = new Map<string, any[]>();
          for (const d of docRes.rows) {
            const arr = dByStu.get(d.student_id) || [];
            arr.push(d);
            dByStu.set(d.student_id, arr);
          }
          return stuRes.rows.map((s) => {
            const comp = computeStudentCompleteness(s, gByStu.get(s.id) || [], dByStu.get(s.id) || []);
            return {
              id: s.id,
              studentCode: s.student_code,
              admissionNumber: s.admission_number,
              fullName: `${s.first_name} ${s.last_name}`.trim(),
              classSectionId: s.class_section_id,
              status: s.status,
              mobile: s.mobile,
              ...comp,
            };
          });
        });

        const filtered = list.filter((item) => {
          if (filter === 'COMPLETE') return item.isComplete;
          if (filter === 'INCOMPLETE') return !item.isComplete;
          if (filter === 'MISSING_DOCS') return item.missingMandatoryDocs;
          if (filter === 'MISSING_PARENT') return item.missingParentInfo;
          if (filter === 'MISSING_ACADEMIC') return item.missingAcademicInfo;
          if (filter === 'MISSING_CONTACT') return item.missingContactInfo;
          return true;
        });

        res.json({
          success: true,
          data: {
            students: filtered,
            summary: {
              total: list.length,
              complete: list.filter((i) => i.isComplete).length,
              incomplete: list.filter((i) => !i.isComplete).length,
              missingDocs: list.filter((i) => i.missingMandatoryDocs).length,
              missingParent: list.filter((i) => i.missingParentInfo).length,
              missingAcademic: list.filter((i) => i.missingAcademicInfo).length,
              missingContact: list.filter((i) => i.missingContactInfo).length,
            },
          },
        });
      } catch (err) {
        console.error('[admissions] directory-status error:', err instanceof Error ? err.message : 'DB error');
        res.status(500).json({ success: false, message: 'Failed to load profile completion status' });
      }
    }
  );

  app.patch(
    '/api/v1/staff/students/360/:studentCode/sections/:sectionKey',
    requireStaffAuth,
    requireFeatureEntitlement('students.manage', { mutating: true }),
    async (req, res) => {
      const actor = req.staffUser!;
      const studentCode = String(req.params.studentCode);
      const sectionKey = String(req.params.sectionKey).toLowerCase();
      const allowedSections = ['basic', 'guardian', 'academic', 'address', 'medical', 'transport', 'additional'];
      if (!allowedSections.includes(sectionKey)) {
        res.status(422).json({ success: false, message: 'Invalid student profile section.' });
        return;
      }

      if (sectionKey === 'medical') {
        const canEditMedical = actor.role === 'PRINCIPAL' || actor.permissions.canManageStudents || actor.permissions.canManageMedicalRoomOps;
        if (!canEditMedical) {
          res.status(403).json({ success: false, message: 'Medical section edits are restricted to authorized medical or student admin staff.' });
          return;
        }
      } else if (actor.role !== 'PRINCIPAL' && !actor.permissions.canManageStudents && !actor.permissions.canManageAdmissions && !actor.permissions.canManageOperations) {
        res.status(403).json({ success: false, message: 'Authorised staff permission required to update student profile.' });
        return;
      }

      const payload = req.body || {};
      try {
        const updated = await withSchoolDb(actor.schoolId, async (client) => {
          const stuRes = await client.query(
            `select * from erp_students where school_id = $1 and (student_code = $2 or id::text = $2) for update`,
            [actor.schoolId, studentCode]
          );
          const student = stuRes.rows[0];
          if (!student) return null;

          if (sectionKey === 'basic') {
            await client.query(
              `update erp_students
               set first_name = coalesce($2, first_name),
                   last_name = coalesce($3, last_name),
                   gender = coalesce($4, gender),
                   date_of_birth = coalesce($5::date, date_of_birth),
                   blood_group = coalesce($6, blood_group),
                   nationality = coalesce($7, nationality),
                   mobile = coalesce($8, mobile),
                   email = coalesce($9, email),
                   updated_at = now()
               where id = $1`,
              [
                student.id,
                payload.firstName || null,
                payload.lastName || null,
                payload.gender || null,
                payload.dateOfBirth || null,
                payload.bloodGroup || null,
                payload.nationality || null,
                payload.mobile || null,
                payload.email || null,
              ]
            );
          } else if (sectionKey === 'academic') {
            await client.query(
              `update erp_students
               set class_section_id = coalesce($2, class_section_id),
                   roll_number = coalesce($3, roll_number),
                   house = coalesce($4, house),
                   academic_year = coalesce($5, academic_year),
                   previous_academic_json = coalesce(previous_academic_json, '{}'::jsonb) || $6::jsonb,
                   updated_at = now()
               where id = $1`,
              [
                student.id,
                payload.classSectionId || null,
                payload.rollNumber || null,
                payload.house || null,
                payload.academicYear || null,
                JSON.stringify(payload.previousAcademic || {}),
              ]
            );
          } else if (sectionKey === 'address') {
            const merged = { ...(student.address_json || {}), ...payload };
            await client.query(`update erp_students set address_json = $2::jsonb, updated_at = now() where id = $1`, [student.id, JSON.stringify(merged)]);
          } else if (sectionKey === 'medical') {
            const merged = { ...(student.medical_restricted || {}), ...payload };
            await client.query(
              `update erp_students set medical_restricted = $2::jsonb, blood_group = coalesce($3, blood_group), updated_at = now() where id = $1`,
              [student.id, JSON.stringify(merged), payload.bloodGroup || null]
            );
          } else if (sectionKey === 'transport') {
            const merged = { ...(student.transport_json || {}), ...payload };
            await client.query(`update erp_students set transport_json = $2::jsonb, updated_at = now() where id = $1`, [student.id, JSON.stringify(merged)]);
          } else if (sectionKey === 'additional') {
            const merged = { ...(student.additional_json || {}), ...payload };
            await client.query(`update erp_students set additional_json = $2::jsonb, updated_at = now() where id = $1`, [student.id, JSON.stringify(merged)]);
          } else if (sectionKey === 'guardian' && payload.emergencyContact) {
            const merged = { ...(student.emergency_contact_json || {}), ...payload.emergencyContact };
            await client.query(`update erp_students set emergency_contact_json = $2::jsonb, updated_at = now() where id = $1`, [student.id, JSON.stringify(merged)]);
          }

          const [reloaded, guardRes, docRes] = await Promise.all([
            client.query(`select * from erp_students where id = $1`, [student.id]),
            client.query(`select g.*, sg.is_primary from erp_guardians g join student_guardians sg on sg.guardian_id = g.id where sg.student_id = $1 and sg.school_id = $2`, [student.id, actor.schoolId]),
            client.query(`select * from student_documents where student_id = $1 and school_id = $2`, [student.id, actor.schoolId]),
          ]);
          const stuRow = reloaded.rows[0];
          const comp = computeStudentCompleteness(stuRow, guardRes.rows, docRes.rows);
          await client.query(`update erp_students set profile_completion_pct = $2, profile_sections_json = $3::jsonb where id = $1`, [student.id, comp.completionPct, JSON.stringify(comp.sections)]);

          await client.query(
            `insert into student_lifecycle_events (school_id, student_id, event_type, academic_year, reason, actor_name)
             values ($1, $2, 'PROFILE_UPDATED', $3, $4, $5)`,
            [actor.schoolId, student.id, actor.academicYear, `Updated section: ${sectionKey}`, actor.fullName]
          );
          await recordDbAudit(client, actor, {
            category: 'Students',
            action: 'STUDENT_SECTION_UPDATED',
            targetType: 'Student',
            targetId: student.student_code,
            newValue: `${sectionKey} (${comp.completionPct}% complete)`,
          });
          return { student: { ...stuRow, profile_completion_pct: comp.completionPct }, completeness: comp };
        });

        if (!updated) {
          res.status(404).json({ success: false, message: 'Student not found' });
          return;
        }
        res.json({ success: true, data: updated });
      } catch (err) {
        console.error('[admissions] section update error:', err instanceof Error ? err.message : 'DB error');
        res.status(500).json({ success: false, message: 'Failed to update student profile section' });
      }
    }
  );

  app.post(
    '/api/v1/staff/students/360/:studentCode/documents',
    requireStaffAuth,
    requireFeatureEntitlement('students.manage', { mutating: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      const studentCode = String(req.params.studentCode);
      const { docType, fileName, mimeType, fileSize, verified = false, notes, ocrExtracted } = req.body || {};
      if (!docType || !fileName) {
        res.status(422).json({ success: false, message: 'docType and fileName are required.' });
        return;
      }

      try {
        const doc = await withSchoolDb(actor.schoolId, async (client) => {
          const stuRes = await client.query(
            `select * from erp_students where school_id = $1 and (student_code = $2 or id::text = $2) limit 1`,
            [actor.schoolId, studentCode]
          );
          if (!stuRes.rows[0]) return null;
          const student = stuRes.rows[0];

          const ins = await client.query(
            `insert into student_documents (school_id, student_id, doc_type, file_name, mime_type, file_size, verified, notes, ocr_extracted_json, uploaded_by)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)
             returning *`,
            [
              actor.schoolId,
              student.id,
              String(docType),
              String(fileName),
              mimeType ? String(mimeType) : null,
              typeof fileSize === 'number' ? fileSize : null,
              Boolean(verified),
              notes ? String(notes) : null,
              ocrExtracted ? JSON.stringify(ocrExtracted) : null,
              actor.fullName,
            ]
          );
          const [guardRes, docRes] = await Promise.all([
            client.query(`select g.* from erp_guardians g join student_guardians sg on sg.guardian_id = g.id where sg.student_id = $1 and sg.school_id = $2`, [student.id, actor.schoolId]),
            client.query(`select * from student_documents where student_id = $1 and school_id = $2`, [student.id, actor.schoolId]),
          ]);
          const comp = computeStudentCompleteness(student, guardRes.rows, docRes.rows);
          await client.query(`update erp_students set profile_completion_pct = $2, profile_sections_json = $3::jsonb where id = $1`, [student.id, comp.completionPct, JSON.stringify(comp.sections)]);
          await client.query(
            `insert into student_lifecycle_events (school_id, student_id, event_type, academic_year, reason, actor_name)
             values ($1, $2, 'DOCUMENT_ADDED', $3, $4, $5)`,
            [actor.schoolId, student.id, actor.academicYear, `Uploaded ${docType}: ${fileName}`, actor.fullName]
          );
          return { document: ins.rows[0], completeness: comp };
        });
        if (!doc) {
          res.status(404).json({ success: false, message: 'Student not found' });
          return;
        }
        res.status(201).json({ success: true, data: doc });
      } catch (err) {
        console.error('[admissions] document upload error:', err instanceof Error ? err.message : 'DB error');
        res.status(500).json({ success: false, message: 'Failed to attach student document' });
      }
    }
  );

  app.post(
    '/api/v1/staff/students/missing-reminders',
    requireStaffAuth,
    requireFeatureEntitlement('students.manage', { mutating: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      const { studentCodes = [], message = 'Please complete missing student documents and guardian profile details.' } = req.body || {};
      if (!Array.isArray(studentCodes) || studentCodes.length === 0) {
        res.status(422).json({ success: false, message: 'Select at least one student to send reminders.' });
        return;
      }
      try {
        await withSchoolDb(actor.schoolId, async (client) => {
          for (const code of studentCodes.slice(0, 100)) {
            await client.query(
              `insert into erp_notifications (school_id, recipient_user_id, recipient_role, title, message, category, link_path)
               values ($1, $2, 'PARENT', 'Profile Completion Reminder', $3, 'Students', '/portal/parent/student-profile')`,
              [actor.schoolId, String(code), `${code}: ${String(message).slice(0, 300)}`]
            );
          }
          await recordDbAudit(client, actor, {
            category: 'Students',
            action: 'MISSING_PROFILE_REMINDERS_SENT',
            targetType: 'StudentDirectory',
            targetId: `${studentCodes.length} students`,
            newValue: String(message).slice(0, 140),
          });
        });
        res.json({ success: true, data: { remindedCount: Math.min(studentCodes.length, 100) } });
      } catch (err) {
        console.error('[admissions] reminder error:', err instanceof Error ? err.message : 'DB error');
        res.status(500).json({ success: false, message: 'Failed to send missing-information reminders' });
      }
    }
  );

  // ============================================================================
  // 4. Bulk Student Import (Excel .xlsx & CSV Template, Preview, Validated Batch Commit)
  // ============================================================================
  const BULK_HEADERS = [
    'firstName',
    'lastName',
    'admissionNumber',
    'dateOfBirth',
    'gender',
    'classSectionId',
    'guardianName',
    'guardianPhone',
    'guardianEmail',
    'relationship',
    'addressLine1',
    'city',
  ];

  app.get(
    '/api/v1/staff/admissions/bulk-import/template',
    requireStaffAuth,
    requireFeatureEntitlement('students.manage', { allowReadInOverdue: true }),
    requireAdmissionsAccess,
    (req, res) => {
      const format = String(req.query.format || 'csv').toLowerCase();
      const sampleRows = [
        ['Ananya', 'Ramesh', 'ADM-2026-1001', '2014-05-12', 'Female', '8-A', 'Ramesh Kumar', '9845012345', 'ramesh@example.com', 'Father', '14 Gandhi Nagar', 'Chennai'],
        ['Karthik', 'Subramanian', 'ADM-2026-1002', '2013-09-20', 'Male', '8-B', 'Subramanian V', '9845098765', '', 'Father', '22 Temple Rd', 'Madurai'],
      ];
      if (format === 'xlsx') {
        const buf = buildXlsxBuffer('Students', BULK_HEADERS, sampleRows);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="xyratech-student-import-template.xlsx"');
        res.send(buf);
        return;
      }
      const csv = buildCsvWithBom(BULK_HEADERS, sampleRows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="xyratech-student-import-template.csv"');
      res.send(csv);
    }
  );

  app.post(
    '/api/v1/staff/admissions/bulk-import/preview',
    requireStaffAuth,
    requireFeatureEntitlement('students.manage', { allowReadInOverdue: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      const { fileName = 'students.csv', contentBase64, textContent, columnMap = {} } = req.body || {};
      try {
        let matrix: string[][] = [];
        if (String(fileName).toLowerCase().endsWith('.xlsx') && contentBase64) {
          const buf = Buffer.from(String(contentBase64).replace(/^data:[^;]+;base64,/, ''), 'base64');
          matrix = parseXlsxMatrix(buf);
        } else if (textContent) {
          matrix = parseCsvMatrix(String(textContent));
        } else if (contentBase64) {
          const decoded = Buffer.from(String(contentBase64).replace(/^data:[^;]+;base64,/, ''), 'base64').toString('utf8');
          matrix = parseCsvMatrix(decoded);
        }

        if (matrix.length < 2) {
          res.status(422).json({ success: false, message: 'Uploaded file must contain a header row and at least one student data row.' });
          return;
        }

        const detectedHeaders = matrix[0].map((h) => h.trim());
        const headerIdxMap: Record<string, number> = {};
        detectedHeaders.forEach((h, idx) => {
          headerIdxMap[h] = idx;
          headerIdxMap[h.toLowerCase()] = idx;
        });

        const readCol = (row: string[], targetField: string): string => {
          const mappedHeader = columnMap[targetField] || targetField;
          const idx = headerIdxMap[mappedHeader] ?? headerIdxMap[mappedHeader.toLowerCase()];
          return idx !== undefined ? String(row[idx] || '').trim() : '';
        };

        const existingCtx = await withSchoolDb(actor.schoolId, async (client) => {
          const [stuRes, guardRes] = await Promise.all([
            client.query<{ admission_number: string; first_name: string; last_name: string }>(
              `select admission_number, first_name, last_name from erp_students where school_id = $1`,
              [actor.schoolId]
            ),
            client.query<{ phone: string; full_name: string }>(
              `select phone, full_name from erp_guardians where school_id = $1`,
              [actor.schoolId]
            ),
          ]);
          return {
            admSet: new Set(stuRes.rows.map((r) => r.admission_number.toLowerCase())),
            guardianPhones: new Set(guardRes.rows.map((g) => normalizePhoneDigits(g.phone))),
          };
        });

        const validClasses = new Set(
          store.classSections
            .filter((c) => c.schoolId === actor.schoolId)
            .map((c) => c.classSectionId.toUpperCase())
        );

        const seenFileAdm = new Set<string>();
        const rows: any[] = [];
        for (let r = 1; r < matrix.length; r += 1) {
          const raw = matrix[r];
          const firstName = readCol(raw, 'firstName') || readCol(raw, 'studentName').split(/\s+/)[0] || '';
          const lastName = readCol(raw, 'lastName') || readCol(raw, 'studentName').split(/\s+/).slice(1).join(' ') || 'Student';
          const admissionNumber = readCol(raw, 'admissionNumber');
          const dateOfBirth = readCol(raw, 'dateOfBirth');
          const gender = readCol(raw, 'gender') || 'Unspecified';
          const classSectionId = readCol(raw, 'classSectionId').toUpperCase();
          const guardianName = readCol(raw, 'guardianName') || `${firstName}'s Guardian`;
          const guardianPhone = normalizePhoneDigits(readCol(raw, 'guardianPhone'));
          const guardianEmail = readCol(raw, 'guardianEmail');
          const relationship = readCol(raw, 'relationship') || 'Parent';
          const addressLine1 = readCol(raw, 'addressLine1');
          const city = readCol(raw, 'city');

          const errors: string[] = [];
          const warnings: string[] = [];
          let isDuplicate = false;

          if (!firstName) errors.push('Missing firstName');
          if (!classSectionId) errors.push('Missing classSectionId');
          else if (validClasses.size > 0 && !validClasses.has(classSectionId)) {
            errors.push(`Unknown class section "${classSectionId}"`);
          }
          if (!isValidPhone(guardianPhone)) errors.push('Invalid guardianPhone (7–15 digits required)');
          if (dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) errors.push('Invalid dateOfBirth (YYYY-MM-DD)');

          if (admissionNumber) {
            const lowerAdm = admissionNumber.toLowerCase();
            if (seenFileAdm.has(lowerAdm)) {
              errors.push(`Duplicate admissionNumber in file: ${admissionNumber}`);
              isDuplicate = true;
            }
            seenFileAdm.add(lowerAdm);
            if (existingCtx.admSet.has(lowerAdm)) {
              errors.push(`Admission number already exists in school: ${admissionNumber}`);
              isDuplicate = true;
            }
          }
          if (guardianPhone && existingCtx.guardianPhones.has(guardianPhone)) {
            warnings.push('Existing parent phone found (potential sibling link; not merged automatically)');
          }

          rows.push({
            rowNumber: r + 1,
            firstName,
            lastName,
            admissionNumber,
            dateOfBirth,
            gender,
            classSectionId,
            guardianName,
            guardianPhone,
            guardianEmail,
            relationship,
            addressLine1,
            city,
            valid: errors.length === 0,
            isDuplicate,
            errors,
            warnings,
          });
        }

        res.json({
          success: true,
          data: {
            detectedHeaders,
            expectedHeaders: BULK_HEADERS,
            rows,
            summary: {
              totalRows: rows.length,
              validCount: rows.filter((x) => x.valid).length,
              invalidCount: rows.filter((x) => !x.valid).length,
              duplicateCount: rows.filter((x) => x.isDuplicate).length,
            },
          },
        });
      } catch (err) {
        console.error('[admissions] bulk preview error:', err instanceof Error ? err.message : 'parse error');
        res.status(400).json({ success: false, message: 'Unable to parse spreadsheet. Please upload a valid CSV or XLSX file.' });
      }
    }
  );

  app.post(
    '/api/v1/staff/admissions/bulk-import/commit',
    requireStaffAuth,
    requireFeatureEntitlement('students.manage', { mutating: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      const { fileName = 'bulk-import.csv', idempotencyKey, rows = [], skipInvalid = true } = req.body || {};
      if (!idempotencyKey || !Array.isArray(rows) || rows.length === 0) {
        res.status(422).json({ success: false, message: 'idempotencyKey and non-empty rows are required.' });
        return;
      }

      try {
        const ent = await resolveSchoolEntitlements(actor.schoolId, actor.role);
        if (!ent.ok) {
          res.status(ent.code === 'DB_UNAVAILABLE' ? 503 : 403).json({ success: false, code: ent.code, message: ent.message });
          return;
        }

        const outcome = await withSchoolDb(actor.schoolId, async (client) => {
          const prevJob = await client.query(
            `select * from bulk_import_jobs where school_id = $1 and idempotency_key = $2 limit 1`,
            [actor.schoolId, String(idempotencyKey)]
          );
          if (prevJob.rows[0]) {
            return { idempotentReplay: true, job: prevJob.rows[0], errorCsv: '' };
          }

          let successCount = 0;
          let failedCount = 0;
          let skippedCount = 0;
          const errorRows: Array<{ rowNumber: number; admissionNumber: string; reason: string }> = [];

          // Process rows in controlled batches of 50 with savepoints so one bad row doesn't roll back valid siblings
          const BATCH_SIZE = 50;
          for (let start = 0; start < rows.length; start += BATCH_SIZE) {
            const batch = rows.slice(start, start + BATCH_SIZE);
            for (const row of batch) {
              const rowNum = Number(row.rowNumber || start + 1);
              if (row.valid === false) {
                if (skipInvalid) {
                  skippedCount += 1;
                  errorRows.push({
                    rowNumber: rowNum,
                    admissionNumber: String(row.admissionNumber || ''),
                    reason: Array.isArray(row.errors) ? row.errors.join('; ') : 'Skipped invalid row',
                  });
                  continue;
                }
                failedCount += 1;
                errorRows.push({ rowNumber: rowNum, admissionNumber: String(row.admissionNumber || ''), reason: 'Invalid row' });
                continue;
              }

              if (ent.bundle.limits.maxStudents !== null && ent.bundle.usage.activeStudents + successCount >= ent.bundle.limits.maxStudents) {
                failedCount += 1;
                errorRows.push({ rowNumber: rowNum, admissionNumber: String(row.admissionNumber || ''), reason: 'Subscription student limit reached' });
                continue;
              }

              const admNo =
                String(row.admissionNumber || '').trim() ||
                `ADM-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}-${rowNum}`;
              const gPhone = normalizePhoneDigits(String(row.guardianPhone || ''));
              if (!row.firstName || !row.classSectionId || !isValidPhone(gPhone)) {
                failedCount += 1;
                errorRows.push({ rowNumber: rowNum, admissionNumber: admNo, reason: 'Missing required fields (firstName, classSectionId, valid guardianPhone)' });
                continue;
              }

              const spName = `sp_row_${rowNum}`;
              await client.query(`savepoint ${spName}`);
              try {
                const dupCheck = await client.query(
                  `select id from erp_students where school_id = $1 and (admission_number = $2 or student_code = $2) limit 1`,
                  [actor.schoolId, admNo]
                );
                if (dupCheck.rows[0]) {
                  await client.query(`rollback to savepoint ${spName}`);
                  skippedCount += 1;
                  errorRows.push({ rowNumber: rowNum, admissionNumber: admNo, reason: 'Duplicate admission number' });
                  continue;
                }

                const gender = ['Male', 'Female', 'Other', 'Unspecified'].includes(String(row.gender))
                  ? String(row.gender)
                  : 'Unspecified';
                const stuIns = await client.query(
                  `insert into erp_students
                     (school_id, student_code, admission_number, first_name, last_name, gender, date_of_birth,
                      class_section_id, academic_year, status, mobile, address_json)
                   values ($1, $2, $2, $3, $4, $5, $6::date, $7, $8, 'ACTIVE', $9, $10::jsonb)
                   returning *`,
                  [
                    actor.schoolId,
                    admNo,
                    String(row.firstName).trim(),
                    String(row.lastName || 'Student').trim(),
                    gender,
                    row.dateOfBirth && /^\d{4}-\d{2}-\d{2}$/.test(String(row.dateOfBirth)) ? String(row.dateOfBirth) : null,
                    String(row.classSectionId).trim().toUpperCase(),
                    actor.academicYear,
                    gPhone,
                    JSON.stringify({ line1: row.addressLine1 || '', city: row.city || '' }),
                  ]
                );
                const gIns = await client.query(
                  `insert into erp_guardians (school_id, full_name, email, phone, relationship, is_verified, verified_at)
                   values ($1, $2, $3, $4, $5, true, now()) returning *`,
                  [
                    actor.schoolId,
                    String(row.guardianName || `${row.firstName}'s Guardian`).trim(),
                    row.guardianEmail ? String(row.guardianEmail).trim() : null,
                    gPhone,
                    String(row.relationship || 'Parent').trim(),
                  ]
                );
                await client.query(
                  `insert into student_guardians (student_id, guardian_id, school_id, is_primary, pickup_authorized)
                   values ($1, $2, $3, true, true)`,
                  [stuIns.rows[0].id, gIns.rows[0].id, actor.schoolId]
                );
                const comp = computeStudentCompleteness(stuIns.rows[0], [gIns.rows[0]], []);
                await client.query(
                  `update erp_students set profile_completion_pct = $2, profile_sections_json = $3::jsonb where id = $1`,
                  [stuIns.rows[0].id, comp.completionPct, JSON.stringify(comp.sections)]
                );
                await client.query(`release savepoint ${spName}`);
                successCount += 1;
              } catch (rowErr) {
                await client.query(`rollback to savepoint ${spName}`);
                failedCount += 1;
                errorRows.push({
                  rowNumber: rowNum,
                  admissionNumber: admNo,
                  reason: rowErr instanceof Error ? rowErr.message.slice(0, 120) : 'Database constraint error',
                });
              }
            }
          }

          const jobIns = await client.query(
            `insert into bulk_import_jobs
               (school_id, entity_type, file_name, idempotency_key, total_rows, success_count, failed_count, skipped_count, errors_json, created_by)
             values ($1, 'STUDENT', $2, $3, $4, $5, $6, $7, $8::jsonb, $9)
             returning *`,
            [
              actor.schoolId,
              String(fileName),
              String(idempotencyKey),
              rows.length,
              successCount,
              failedCount,
              skippedCount,
              JSON.stringify(errorRows),
              actor.fullName,
            ]
          );

          await recordDbAudit(client, actor, {
            category: 'Students',
            action: 'BULK_STUDENT_IMPORT_COMPLETED',
            targetType: 'BulkImportJob',
            targetId: jobIns.rows[0].id,
            newValue: `Success: ${successCount}, Skipped: ${skippedCount}, Failed: ${failedCount}`,
          });

          const errorCsv = errorRows.length
            ? buildCsvWithBom(['rowNumber', 'admissionNumber', 'reason'], errorRows.map((e) => [e.rowNumber, e.admissionNumber, e.reason]))
            : '';

          return { idempotentReplay: false, job: jobIns.rows[0], errorCsv };
        });

        res.status(outcome.idempotentReplay ? 200 : 201).json({ success: true, data: outcome });
      } catch (err) {
        console.error('[admissions] bulk commit error:', err instanceof Error ? err.message : 'DB error');
        res.status(500).json({ success: false, message: 'Bulk import transaction failed.' });
      }
    }
  );

  // ============================================================================
  // 5. OCR Admission Document Review Adapter (Honest, Human-Confirmed)
  // ============================================================================
  app.post(
    '/api/v1/staff/admissions/ocr-extract',
    requireStaffAuth,
    requireFeatureEntitlement('admissions.manage', { allowReadInOverdue: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      const { fileName = '', mimeType = '', extractedText = '' } = req.body || {};
      const ocrProviderKey = process.env.OCR_PROVIDER_API_KEY;
      const text = String(extractedText || '').trim();

      const candidateFields: Record<string, string> = {};
      if (text) {
        const nameMatch = text.match(/(?:Student[ \t]*Name|Child[ \t]*Name|Name)[ \t]*[:\-][ \t]*([A-Za-z .'-]{2,60})/i);
        const dobMatch = text.match(/(?:DOB|Date\s*of\s*Birth)\s*[:\-]\s*(\d{4}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{4})/i);
        const guardianMatch = text.match(/(?:Father|Mother|Guardian|Parent)(?:[ \t]*Name)?[ \t]*[:\-][ \t]*([A-Za-z .'-]{2,60})/i);
        const phoneMatch = text.match(/(?:\+91[\s-]?)?[6-9]\d{9}/);
        const genderMatch = text.match(/\b(Male|Female)\b/i);

        if (nameMatch) candidateFields.studentName = nameMatch[1].trim();
        if (dobMatch) {
          const rawDob = dobMatch[1];
          if (/^\d{4}-\d{2}-\d{2}$/.test(rawDob)) candidateFields.dateOfBirth = rawDob;
          else {
            const p = rawDob.split(/[\/\-]/);
            if (p.length === 3) candidateFields.dateOfBirth = `${p[2]}-${p[1]}-${p[0]}`;
          }
        }
        if (guardianMatch) candidateFields.guardianName = guardianMatch[1].trim();
        if (phoneMatch) candidateFields.guardianPhone = normalizePhoneDigits(phoneMatch[0]);
        if (genderMatch) candidateFields.gender = genderMatch[1][0].toUpperCase() + genderMatch[1].slice(1).toLowerCase();
      }

      const liveOcrOperational = Boolean(ocrProviderKey);
      const hasAnyFields = Object.keys(candidateFields).length > 0;
      await withSchoolDb(actor.schoolId, async (client) => {
        await recordDbAudit(client, actor, {
          category: 'Admissions',
          action: 'OCR_DOCUMENT_SCANNED',
          targetType: 'AdmissionDocument',
          targetId: String(fileName || 'upload'),
          newValue: `${Object.keys(candidateFields).length} fields extracted (review pending)`,
        });
      }).catch(() => undefined);

      res.json({
        success: true,
        data: {
          liveOcrOperational,
          providerStatus: liveOcrOperational ? 'CONFIGURED' : 'NOT_CONFIGURED',
          fileName,
          mimeType,
          requiresStaffConfirmation: true,
          candidateFields,
          confidence: hasAnyFields ? (liveOcrOperational ? 'HIGH' : 'MEDIUM_TEXT_ONLY') : 'LOW',
          warning: !liveOcrOperational
            ? 'Live cloud OCR provider is not configured. Text-based candidate fields are parsed where readable; please review and manually complete illegible scans.'
            : !hasAnyFields
              ? 'Scan quality insufficient for automatic extraction. Please enter student details manually.'
              : null,
        },
      });
    }
  );

  // ============================================================================
  // 6. Parent Self-Registration Links, Public Submission & Admin Approval Queue
  // ============================================================================
  app.post(
    '/api/v1/staff/admissions/registration-links',
    requireStaffAuth,
    requireFeatureEntitlement('admissions.manage', { mutating: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      const { label = 'Admissions Registration Link', targetClass, maxUses = 50, expiresInDays = 14 } = req.body || {};
      const token = randomToken(24);
      const expiresAt = new Date(Date.now() + Math.max(1, Math.min(90, Number(expiresInDays) || 14)) * 24 * 60 * 60 * 1000);
      const portalBase = process.env.STUDENT_PORTAL_URL || 'http://localhost:3002';

      try {
        const created = await withSchoolDb(actor.schoolId, async (client) => {
          const ins = await client.query(
            `insert into parent_registration_tokens (school_id, token_hash, label, target_class, max_uses, expires_at, created_by)
             values ($1, $2, $3, $4, $5, $6, $7) returning id, school_id, label, target_class, max_uses, uses_count, expires_at, is_active, created_at`,
            [actor.schoolId, sha256(token), String(label), targetClass || null, Number(maxUses) || 50, expiresAt, actor.fullName]
          );
          await recordDbAudit(client, actor, {
            category: 'Admissions',
            action: 'PARENT_REGISTRATION_LINK_CREATED',
            targetType: 'RegistrationToken',
            targetId: ins.rows[0].id,
            newValue: `${label} (expires ${expiresAt.toISOString().slice(0, 10)})`,
          });
          return ins.rows[0];
        });
        res.status(201).json({
          success: true,
          data: {
            ...created,
            token,
            registrationUrl: `${portalBase}/portal/register/${token}`,
          },
        });
      } catch (err) {
        console.error('[admissions] create registration link error:', err instanceof Error ? err.message : 'DB error');
        res.status(500).json({ success: false, message: 'Failed to generate registration link' });
      }
    }
  );

  app.get(
    '/api/v1/staff/admissions/registration-links',
    requireStaffAuth,
    requireFeatureEntitlement('admissions.manage', { allowReadInOverdue: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      try {
        const data = await withSchoolDb(actor.schoolId, async (client) => {
          const [linksRes, subRes] = await Promise.all([
            client.query(
              `select id, school_id, label, target_class, max_uses, uses_count, expires_at, is_active, created_by, created_at
               from parent_registration_tokens where school_id = $1 order by created_at desc limit 50`,
              [actor.schoolId]
            ),
            client.query(
              `select * from parent_registration_submissions where school_id = $1 order by created_at desc limit 100`,
              [actor.schoolId]
            ),
          ]);
          return { links: linksRes.rows, submissions: subRes.rows };
        });
        res.json({ success: true, data });
      } catch (err) {
        console.error('[admissions] load registration links error:', err instanceof Error ? err.message : 'DB error');
        res.status(500).json({ success: false, message: 'Failed to load registration links and submissions' });
      }
    }
  );

  app.post(
    '/api/v1/staff/admissions/registration-submissions/:id/review',
    requireStaffAuth,
    requireFeatureEntitlement('admissions.manage', { mutating: true }),
    requireAdmissionsAccess,
    async (req, res) => {
      const actor = req.staffUser!;
      const subId = String(req.params.id);
      const { decision, reason = '', classSectionId } = req.body || {};
      if (decision !== 'APPROVE' && decision !== 'REJECT') {
        res.status(422).json({ success: false, message: 'decision must be APPROVE or REJECT' });
        return;
      }
      if (decision === 'REJECT' && String(reason).trim().length < 3) {
        res.status(422).json({ success: false, message: 'A written reason is required when rejecting an application.' });
        return;
      }

      try {
        const result = await withSchoolDb(actor.schoolId, async (client) => {
          const subRes = await client.query(
            `select * from parent_registration_submissions where id = $1 and school_id = $2 for update`,
            [subId, actor.schoolId]
          );
          const sub = subRes.rows[0];
          if (!sub) return { status: 404, error: 'Submission not found' };
          if (sub.status === 'APPROVED' || sub.status === 'REJECTED') {
            return { status: 409, error: `Submission already ${sub.status.toLowerCase()}.` };
          }

          if (decision === 'REJECT') {
            const upd = await client.query(
              `update parent_registration_submissions
               set status = 'REJECTED', review_reason = $3, reviewed_by = $4, reviewed_at = now(), updated_at = now()
               where id = $1 and school_id = $2 returning *`,
              [subId, actor.schoolId, String(reason).trim(), actor.fullName]
            );
            await recordDbAudit(client, actor, {
              category: 'Admissions',
              action: 'PARENT_REGISTRATION_REJECTED',
              targetType: 'RegistrationSubmission',
              targetId: sub.tracking_code,
              newValue: String(reason).trim(),
            });
            return { status: 200, submission: upd.rows[0] };
          }

          // APPROVE -> authorized Admin creates active Student 360 + Guardian + Documents atomically
          const parts = String(sub.student_name).trim().split(/\s+/);
          const firstName = parts[0];
          const lastName = parts.slice(1).join(' ') || 'Student';
          const admNo = `ADM-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
          const targetCs = String(classSectionId || sub.target_class).trim();

          const stuIns = await client.query(
            `insert into erp_students
               (school_id, student_code, admission_number, first_name, last_name, gender, date_of_birth,
                class_section_id, academic_year, status, mobile, address_json)
             values ($1, $2, $2, $3, $4, $5, $6::date, $7, $8, 'ACTIVE', $9, $10::jsonb)
             returning *`,
            [
              actor.schoolId,
              admNo,
              firstName,
              lastName,
              ['Male', 'Female', 'Other', 'Unspecified'].includes(sub.gender) ? sub.gender : 'Unspecified',
              sub.date_of_birth || null,
              targetCs,
              actor.academicYear,
              sub.guardian_phone,
              JSON.stringify(sub.payload_json?.address || {}),
            ]
          );
          const student = stuIns.rows[0];
          const gIns = await client.query(
            `insert into erp_guardians (school_id, full_name, email, phone, relationship, is_verified, verified_at)
             values ($1, $2, $3, $4, $5, true, now()) returning *`,
            [actor.schoolId, sub.guardian_name, sub.guardian_email || null, sub.guardian_phone, sub.relationship]
          );
          await client.query(
            `insert into student_guardians (student_id, guardian_id, school_id, is_primary, pickup_authorized)
             values ($1, $2, $3, true, true)`,
            [student.id, gIns.rows[0].id, actor.schoolId]
          );

          const docs = Array.isArray(sub.documents_json) ? sub.documents_json : [];
          for (const d of docs) {
            if (d?.fileName) {
              await client.query(
                `insert into student_documents (school_id, student_id, doc_type, file_name, mime_type, file_size, verified, uploaded_by)
                 values ($1, $2, $3, $4, $5, $6, true, $7)`,
                [actor.schoolId, student.id, String(d.docType || 'Admission Document'), String(d.fileName), d.mimeType || null, d.fileSize || null, actor.fullName]
              );
            }
          }

          const docRows = docs.length ? await client.query(`select * from student_documents where student_id = $1 and school_id = $2`, [student.id, actor.schoolId]) : { rows: [] };
          const comp = computeStudentCompleteness(student, [gIns.rows[0]], docRows.rows);
          await client.query(`update erp_students set profile_completion_pct = $2, profile_sections_json = $3::jsonb where id = $1`, [student.id, comp.completionPct, JSON.stringify(comp.sections)]);

          await client.query(
            `insert into student_lifecycle_events (school_id, student_id, event_type, to_class, academic_year, reason, actor_name)
             values ($1, $2, 'ADMITTED', $3, $4, $5, $6)`,
            [actor.schoolId, student.id, targetCs, actor.academicYear, `Approved Parent Self-Registration ${sub.tracking_code}`, actor.fullName]
          );

          const updSub = await client.query(
            `update parent_registration_submissions
             set status = 'APPROVED', review_reason = $3, reviewed_by = $4, reviewed_at = now(), converted_student_id = $5, updated_at = now()
             where id = $1 and school_id = $2 returning *`,
            [subId, actor.schoolId, String(reason || 'Approved by school administrator'), actor.fullName, student.id]
          );

          await recordDbAudit(client, actor, {
            category: 'Admissions',
            action: 'PARENT_REGISTRATION_APPROVED',
            targetType: 'Student',
            targetId: admNo,
            newValue: `${sub.tracking_code} -> ${student.first_name} ${student.last_name}`,
          });

          return { status: 200, submission: updSub.rows[0], student, studentCode: admNo };
        });

        if ('error' in result) {
          res.status(result.status as number).json({ success: false, message: result.error });
          return;
        }
        res.json({ success: true, data: result });
      } catch (err) {
        console.error('[admissions] review submission error:', err instanceof Error ? err.message : 'DB error');
        res.status(500).json({ success: false, message: 'Failed to process registration review' });
      }
    }
  );

  // Public Tokenized Parent Self-Registration Routes (NO direct active student creation!)
  app.get('/api/v1/public/admissions/register/:token', async (req, res) => {
    const token = String(req.params.token || '');
    if (token.length < 10) {
      res.status(404).json({ success: false, message: 'Invalid registration link' });
      return;
    }
    try {
      const tokRes = await ownerQuery<{
        id: string;
        school_id: string;
        label: string;
        target_class: string | null;
        max_uses: number;
        uses_count: number;
        expires_at: Date;
        is_active: boolean;
      }>(
        `select id, school_id, label, target_class, max_uses, uses_count, expires_at, is_active
         from parent_registration_tokens where token_hash = $1 limit 1`,
        [sha256(token)]
      );
      const tok = tokRes.rows[0];
      if (!tok || !tok.is_active || new Date(tok.expires_at) < new Date() || tok.uses_count >= tok.max_uses) {
        res.status(410).json({ success: false, message: 'This registration link has expired, is inactive, or has reached its maximum uses.' });
        return;
      }
      const brandingBundle = await getSchoolBrandingAndEntitlements(tok.school_id);
      if (!brandingBundle) {
        res.status(404).json({ success: false, message: 'School branding unavailable' });
        return;
      }
      res.json({
        success: true,
        data: {
          label: tok.label,
          targetClass: tok.target_class,
          expiresAt: tok.expires_at,
          branding: brandingBundle.branding,
        },
      });
    } catch {
      res.status(503).json({ success: false, message: 'Registration service unavailable' });
    }
  });

  app.post('/api/v1/public/admissions/register/:token', async (req, res) => {
    const token = String(req.params.token || '');
    const b = req.body || {};
    const studentName = String(b.studentName || '').trim();
    const targetClass = String(b.targetClass || '').trim();
    const guardianName = String(b.guardianName || '').trim();
    const guardianPhone = normalizePhoneDigits(String(b.guardianPhone || ''));

    if (studentName.length < 2 || !targetClass || guardianName.length < 2 || !isValidPhone(guardianPhone)) {
      res.status(422).json({ success: false, message: 'Student name, target class, guardian name, and valid guardian phone are required.' });
      return;
    }

    try {
      const tokRes = await ownerQuery<{
        id: string;
        school_id: string;
        max_uses: number;
        uses_count: number;
        expires_at: Date;
        is_active: boolean;
      }>(
        `select id, school_id, max_uses, uses_count, expires_at, is_active
         from parent_registration_tokens where token_hash = $1 limit 1`,
        [sha256(token)]
      );
      const tok = tokRes.rows[0];
      if (!tok || !tok.is_active || new Date(tok.expires_at) < new Date() || tok.uses_count >= tok.max_uses) {
        res.status(410).json({ success: false, message: 'Registration link is expired or inactive.' });
        return;
      }

      const trackingCode = `REG-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const outcome = await withSchoolDb(tok.school_id, async (client) => {
        const dupSub = await client.query(
          `select tracking_code from parent_registration_submissions
           where school_id = $1 and guardian_phone = $2 and lower(student_name) = lower($3) and status != 'REJECTED'
           limit 1`,
          [tok.school_id, guardianPhone, studentName]
        );
        const possibleExistingStu = await client.query(
          `select student_code from erp_students where school_id = $1 and mobile = $2 and lower(first_name || ' ' || last_name) = lower($3) limit 1`,
          [tok.school_id, guardianPhone, studentName]
        );

        const ins = await client.query(
          `insert into parent_registration_submissions
             (school_id, token_id, tracking_code, student_name, date_of_birth, gender, target_class,
              guardian_name, guardian_phone, guardian_email, relationship, payload_json, documents_json)
           values ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb)
           returning id, tracking_code, status, created_at`,
          [
            tok.school_id,
            tok.id,
            trackingCode,
            studentName,
            b.dateOfBirth && /^\d{4}-\d{2}-\d{2}$/.test(String(b.dateOfBirth)) ? String(b.dateOfBirth) : null,
            ['Male', 'Female', 'Other', 'Unspecified'].includes(String(b.gender)) ? String(b.gender) : 'Unspecified',
            targetClass,
            guardianName,
            guardianPhone,
            b.guardianEmail ? String(b.guardianEmail).trim() : null,
            String(b.relationship || 'Parent').trim(),
            JSON.stringify({ address: b.address || {}, notes: b.notes || '' }),
            JSON.stringify(Array.isArray(b.documents) ? b.documents : []),
          ]
        );
        await client.query(`update parent_registration_tokens set uses_count = uses_count + 1 where id = $1`, [tok.id]);
        return {
          submission: ins.rows[0],
          duplicateWarning: dupSub.rows[0] || possibleExistingStu.rows[0] ? true : false,
        };
      });

      res.status(201).json({ success: true, data: outcome });
    } catch (err) {
      console.error('[admissions] public registration submit error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to submit registration' });
    }
  });

  app.get('/api/v1/public/admissions/track/:trackingCode', async (req, res) => {
    const code = String(req.params.trackingCode || '').trim().toUpperCase();
    if (!code) {
      res.status(404).json({ success: false, message: 'Tracking code required' });
      return;
    }
    try {
      const r = await ownerQuery<{
        tracking_code: string;
        status: string;
        target_class: string;
        review_reason: string | null;
        created_at: Date;
        updated_at: Date;
      }>(
        `select tracking_code, status, target_class, review_reason, created_at, updated_at
         from parent_registration_submissions where tracking_code = $1 limit 1`,
        [code]
      );
      if (!r.rows[0]) {
        res.status(404).json({ success: false, message: 'Application not found for this tracking code.' });
        return;
      }
      res.json({ success: true, data: r.rows[0] });
    } catch {
      res.status(503).json({ success: false, message: 'Tracking service unavailable' });
    }
  });
}
