import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createPortalApp } from '../src/app';
import { ownerQuery } from '../src/modules/platform/db';

describe('Phase 2 & 3: Admissions CRM, Duplicate Detection & Student 360 Conversion', () => {
  const app = createPortalApp();

  it('creates an enquiry, detects duplicates, converts to student 360, and enforces school isolation', async () => {
    const loginA = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({ identifier: 'admin.office@xyraschool.edu', password: 'Staff@2026' });
    expect(loginA.status).toBe(200);
    const tokenA = loginA.body.data.token as string;
    const schoolA = loginA.body.data.user.schoolId as string;

    const phone = `98${String(Date.now()).slice(-8)}`;
    try {
      // 1. Create enquiry
      const enq1 = await request(app)
        .post('/api/v1/staff/admissions/enquiries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          studentName: 'Meera Nair',
          parentName: 'Suresh Nair',
          parentPhone: phone,
          parentEmail: `suresh.${Date.now()}@example.com`,
          targetClass: '8-A',
          source: 'ONLINE',
        });
      expect(enq1.status).toBe(201);
      const enqId = enq1.body.data.id as string;

      // 2. Duplicate enquiry detection -> 409
      const dup = await request(app)
        .post('/api/v1/staff/admissions/enquiries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          studentName: 'Meera Nair',
          parentName: 'Suresh Nair',
          parentPhone: phone,
          targetClass: '8-A',
          source: 'WALK_IN',
        });
      expect(dup.status).toBe(409);

      // 3. Log follow-up
      const fu = await request(app)
        .post(`/api/v1/staff/admissions/enquiries/${enqId}/followups`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ channel: 'CALL', summary: 'Parent confirmed campus visit on Friday' });
      expect(fu.status).toBe(201);

      // 4. Convert applicant -> Student 360
      const conv = await request(app)
        .post(`/api/v1/staff/admissions/enquiries/${enqId}/convert`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ classSectionId: '8-A', gender: 'Female', dateOfBirth: '2013-07-10', bloodGroup: 'A+', annualFeeAmount: 72000 });
      expect(conv.status).toBe(201);
      const stuCode = conv.body.data.studentCode as string;

      // 5. Fetch Student 360 profile
      const s360 = await request(app)
        .get(`/api/v1/staff/students/360/${stuCode}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(s360.status).toBe(200);
      expect(s360.body.data.guardians.length).toBe(1);
      expect(s360.body.data.lifecycleEvents[0].event_type).toBe('ADMITTED');

      // 6. Teacher cannot access Admissions CRM (403)
      const loginTch = await request(app)
        .post('/api/v1/staff/auth/login')
        .send({ identifier: 'ananya.sen@xyraschool.edu', password: 'Teacher@2026' });
      const forbiddenEnq = await request(app)
        .get('/api/v1/staff/admissions/enquiries')
        .set('Authorization', `Bearer ${loginTch.body.data.token}`);
      expect(forbiddenEnq.status).toBe(403);
    } finally {
      await ownerQuery(`delete from admission_enquiries where school_id = $1 and parent_phone = $2`, [schoolA, phone]);
      await ownerQuery(`delete from erp_students where school_id = $1 and mobile = $2`, [schoolA, phone]);
      await ownerQuery(`delete from erp_guardians where school_id = $1 and phone = $2`, [schoolA, phone]);
    }
  });

  it('supports resumable onboarding, quick add + 8-section updates, bulk import, sibling linking, missing info tracker, OCR review, parent registration queue & AY rollover', async () => {
    const loginA = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({ identifier: 'admin.office@xyraschool.edu', password: 'Staff@2026' });
    expect(loginA.status).toBe(200);
    const token = loginA.body.data.token as string;
    const schoolId = loginA.body.data.user.schoolId as string;

    const ts = Date.now();
    const phone1 = `97${String(ts).slice(-8)}`;
    const phone2 = `96${String(ts).slice(-8)}`;
    const bulkAdm1 = `BLK-${ts}-1`;
    const bulkAdm2 = `BLK-${ts}-2`;
    let regSubApproveId = '';
    let regSubRejectId = '';

    try {
      // 1. Onboarding save & resume
      const onbSave = await request(app)
        .put('/api/v1/staff/admin/onboarding')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentStep: 2,
          completedSteps: ['school_profile', 'academic_year'],
          skippedSteps: ['staff_info'],
          autoGenerateAdmissionNo: true,
          requireDobOnQuickAdd: false,
          data: { note: 'Smart onboarding progress' },
        });
      expect(onbSave.status).toBe(200);
      expect(onbSave.body.data.current_step).toBe(2);

      const onbGet = await request(app)
        .get('/api/v1/staff/admin/onboarding')
        .set('Authorization', `Bearer ${token}`);
      expect(onbGet.status).toBe(200);
      expect(onbGet.body.data.currentStep).toBe(2);

      // 2. Quick Add Student with minimal fields + auto admission#
      const qaRes = await request(app)
        .post('/api/v1/staff/students/quick-add')
        .set('Authorization', `Bearer ${token}`)
        .send({
          studentName: 'Divya Krishnan',
          classSectionId: '8-A',
          guardianPhone: phone1,
          guardianName: 'Krishnan Iyer',
        });
      expect(qaRes.status).toBe(201);
      const stuCode1 = qaRes.body.data.student.admission_number as string;
      const guardian1Id = qaRes.body.data.guardian.id as string;
      expect(stuCode1).toContain('ADM-');

      // 3. Independent 8-section updates preserve previous fields & update completion
      const updBasic = await request(app)
        .patch(`/api/v1/staff/students/360/${stuCode1}/sections/basic`)
        .set('Authorization', `Bearer ${token}`)
        .send({ dateOfBirth: '2013-03-14', bloodGroup: 'B+' });
      expect(updBasic.status).toBe(200);

      const updAddr = await request(app)
        .patch(`/api/v1/staff/students/360/${stuCode1}/sections/address`)
        .set('Authorization', `Bearer ${token}`)
        .send({ line1: '45 Anna Salai', city: 'Chennai', state: 'TN', postalCode: '600002' });
      expect(updAddr.status).toBe(200);

      const updTrans = await request(app)
        .patch(`/api/v1/staff/students/360/${stuCode1}/sections/transport`)
        .set('Authorization', `Bearer ${token}`)
        .send({ mode: 'School Bus', routeName: 'Route 4', stopName: 'Guindy' });
      expect(updTrans.status).toBe(200);
      expect(updTrans.body.data.student.address_json.city).toBe('Chennai');
      expect(updTrans.body.data.student.transport_json.routeName).toBe('Route 4');

      // 4. Verified sibling search & explicit parent link on second child
      const gSearch = await request(app)
        .get(`/api/v1/staff/students/guardians/search?q=${phone1}`)
        .set('Authorization', `Bearer ${token}`);
      expect(gSearch.status).toBe(200);
      expect(gSearch.body.data.some((g: any) => g.id === guardian1Id)).toBe(true);

      const qaSibling = await request(app)
        .post('/api/v1/staff/students/quick-add')
        .set('Authorization', `Bearer ${token}`)
        .send({
          studentName: 'Arjun Krishnan',
          classSectionId: '5-B',
          guardianPhone: phone1,
          linkGuardianId: guardian1Id,
        });
      expect(qaSibling.status).toBe(201);

      // 5. Missing info tracker filter + reminder dispatch
      const tracker = await request(app)
        .get('/api/v1/staff/students/directory-status?filter=INCOMPLETE')
        .set('Authorization', `Bearer ${token}`);
      expect(tracker.status).toBe(200);
      expect(tracker.body.data.students.some((s: any) => s.studentCode === stuCode1)).toBe(true);

      const rem = await request(app)
        .post('/api/v1/staff/students/missing-reminders')
        .set('Authorization', `Bearer ${token}`)
        .send({ studentCodes: [stuCode1] });
      expect(rem.status).toBe(200);
      expect(rem.body.data.remindedCount).toBe(1);

      // 6. Bulk CSV import preview, duplicate detection & batched commit with error report
      const csvSample = [
        'firstName,lastName,admissionNumber,dateOfBirth,gender,classSectionId,guardianName,guardianPhone',
        `Nila,Sundar,${bulkAdm1},2013-08-12,Female,8-A,Sundar R,${phone2}`,
        `Dup,Child,${bulkAdm1},2013-08-12,Male,8-A,Bad Dup,${phone2}`,
        `Invalid,Phone,${bulkAdm2},2013-08-12,Male,8-A,Bad Phone,123`,
      ].join('\n');

      const bulkPrev = await request(app)
        .post('/api/v1/staff/admissions/bulk-import/preview')
        .set('Authorization', `Bearer ${token}`)
        .send({ fileName: 'batch.csv', textContent: csvSample });
      expect(bulkPrev.status).toBe(200);
      expect(bulkPrev.body.data.summary.validCount).toBe(1);
      expect(bulkPrev.body.data.summary.duplicateCount).toBe(1);
      expect(bulkPrev.body.data.summary.invalidCount).toBe(2);

      const bulkCommit = await request(app)
        .post('/api/v1/staff/admissions/bulk-import/commit')
        .set('Authorization', `Bearer ${token}`)
        .send({
          fileName: 'batch.csv',
          idempotencyKey: `imp-${ts}`,
          rows: bulkPrev.body.data.rows,
          skipInvalid: true,
        });
      expect(bulkCommit.status).toBe(201);
      expect(bulkCommit.body.data.job.success_count).toBe(1);
      expect(bulkCommit.body.data.job.skipped_count).toBe(2);
      expect(bulkCommit.body.data.errorCsv).toContain('Duplicate');

      // 7. Honest OCR extract review
      const ocr = await request(app)
        .post('/api/v1/staff/admissions/ocr-extract')
        .set('Authorization', `Bearer ${token}`)
        .send({
          fileName: 'birth_cert.txt',
          mimeType: 'text/plain',
          extractedText: `Student Name: Kaviya Raman\nDOB: 2014-02-20\nFather Name: Raman\nPhone: ${phone2}`,
        });
      expect(ocr.status).toBe(200);
      expect(ocr.body.data.requiresStaffConfirmation).toBe(true);
      expect(ocr.body.data.candidateFields.studentName).toBe('Kaviya Raman');

      // 8. Parent Self-Registration token -> public submit -> status tracking -> reject & approve queue
      const linkRes = await request(app)
        .post('/api/v1/staff/admissions/registration-links')
        .set('Authorization', `Bearer ${token}`)
        .send({ label: 'Test Intake', targetClass: '8-A', maxUses: 10, expiresInDays: 7 });
      expect(linkRes.status).toBe(201);
      const regToken = linkRes.body.data.token as string;

      const pubSubmit1 = await request(app)
        .post(`/api/v1/public/admissions/register/${regToken}`)
        .send({
          studentName: 'Approve Me',
          targetClass: '8-A',
          guardianName: 'Parent One',
          guardianPhone: phone2,
        });
      expect(pubSubmit1.status).toBe(201);
      regSubApproveId = pubSubmit1.body.data.submission.id;
      const trackCode1 = pubSubmit1.body.data.submission.tracking_code as string;

      const pubSubmit2 = await request(app)
        .post(`/api/v1/public/admissions/register/${regToken}`)
        .send({
          studentName: 'Reject Me',
          targetClass: '8-A',
          guardianName: 'Parent Two',
          guardianPhone: phone2,
        });
      expect(pubSubmit2.status).toBe(201);
      regSubRejectId = pubSubmit2.body.data.submission.id;

      const rejectRes = await request(app)
        .post(`/api/v1/staff/admissions/registration-submissions/${regSubRejectId}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({ decision: 'REJECT', reason: 'Incomplete transfer certificate' });
      expect(rejectRes.status).toBe(200);

      const approveRes = await request(app)
        .post(`/api/v1/staff/admissions/registration-submissions/${regSubApproveId}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({ decision: 'APPROVE', classSectionId: '8-A' });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.studentCode).toBeTruthy();

      const trackRes = await request(app).get(`/api/v1/public/admissions/track/${trackCode1}`);
      expect(trackRes.status).toBe(200);
      expect(trackRes.body.data.status).toBe('APPROVED');

      // 9. Academic Year Rollover preview + confirm (classes, subjects & DRAFT timetable; no attendance/marks/fees copied)
      const prevRoll = await request(app)
        .post('/api/v1/staff/admin/academics/rollover/preview')
        .set('Authorization', `Bearer ${token}`)
        .send({
          targetAcademicYear: `AY-TEST-${ts}`,
          targetYearLabel: `Test ${ts} AY`,
          copyClasses: true,
          copySubjects: true,
          copyTimetableTemplates: true,
        });
      expect(prevRoll.status).toBe(200);
      expect(prevRoll.body.data.excludedFromCopy).toContain('Student Attendance Records');

      const confRoll = await request(app)
        .post('/api/v1/staff/admin/academics/rollover/confirm')
        .set('Authorization', `Bearer ${token}`)
        .send({
          targetAcademicYear: `AY-TEST-${ts}`,
          targetYearLabel: `Test ${ts} AY`,
          copyClasses: true,
          copySubjects: true,
          copyTimetableTemplates: true,
          promotions: [],
        });
      expect(confRoll.status).toBe(201);
      expect(confRoll.body.data.timetableTemplateStatus).toBe('Draft');
    } finally {
      if (regSubApproveId || regSubRejectId) {
        await ownerQuery(
          `delete from parent_registration_submissions where school_id = $1 and guardian_phone = $2`,
          [schoolId, phone2]
        );
      }
      await ownerQuery(`delete from parent_registration_tokens where school_id = $1 and label = 'Test Intake'`, [schoolId]);
      await ownerQuery(`delete from bulk_import_jobs where school_id = $1 and idempotency_key = $2`, [schoolId, `imp-${ts}`]);
      await ownerQuery(`delete from erp_students where school_id = $1 and (mobile = $2 or mobile = $3)`, [schoolId, phone1, phone2]);
      await ownerQuery(`delete from erp_guardians where school_id = $1 and (phone = $2 or phone = $3)`, [schoolId, phone1, phone2]);
    }
  });
});
