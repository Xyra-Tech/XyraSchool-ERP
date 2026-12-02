import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createPortalApp, createPortalStateStore } from '../src/app';

import type { StaffTopRole } from '@xyratech/shared-types/staff';

async function staffLogin(
  app: Express,
  identifier: string,
  password: string,
  selectedRole?: StaffTopRole
) {
  return request(app)
    .post('/api/v1/staff/auth/login')
    .send(selectedRole ? { identifier, password, selectedRole } : { identifier, password });
}

describe('XyraTech School Staff & Teacher Portal API', () => {
  let app: Express;

  beforeEach(() => {
    app = createPortalApp(createPortalStateStore());
  });

  describe('Shared /staff/login Authentication, Status & Recovery', () => {
    it('routes Principal and Teachers via one unified login endpoint without pre-login role selection', async () => {
      const principalRes = await staffLogin(app, 'principal@xyraschool.edu', 'Principal@2026');
      expect(principalRes.status).toBe(200);
      expect(principalRes.body.data.user.role).toBe('PRINCIPAL');
      expect(principalRes.body.data.user.employeeId).toBe('EMP-PRN-001');

      const teacherByEmail = await staffLogin(app, 'priya.sharma@xyraschool.edu', 'Teacher@2026');
      expect(teacherByEmail.status).toBe(200);
      expect(teacherByEmail.body.data.user.role).toBe('TEACHER');
      expect(teacherByEmail.body.data.user.teacherType).toBe('CLASS_TEACHER');

      const teacherByEmpId = await staffLogin(app, 'EMP-TCH-112', 'Teacher@2026');
      expect(teacherByEmpId.status).toBe(200);
      expect(teacherByEmpId.body.data.user.teacherType).toBe('HEAD_OF_DEPARTMENT');

      const assistantRes = await staffLogin(app, '9845010119', 'Teacher@2026');
      expect(assistantRes.status).toBe(200);
      expect(assistantRes.body.data.user.teacherType).toBe('ASSISTANT_TEACHER');
    });

    it('rejects suspended staff accounts, supports password reset, and revokes logout tokens', async () => {
      const suspended = await staffLogin(app, 'suresh.menon@xyraschool.edu', 'Teacher@2026');
      expect(suspended.status).toBe(403);
      expect(suspended.body.code).toBe('ACCOUNT_SUSPENDED');

      const forgot = await request(app)
        .post('/api/v1/staff/auth/forgot-password')
        .send({ identifier: 'priya.sharma' });
      expect(forgot.status).toBe(200);
      expect(forgot.body.data.devVerificationCodeHint).toBe('482910');

      const verify = await request(app)
        .post('/api/v1/staff/auth/verify-otp')
        .send({ identifier: 'priya.sharma', otp: '482910' });
      expect(verify.status).toBe(200);

      const reset = await request(app)
        .post('/api/v1/staff/auth/reset-password')
        .send({ identifier: 'priya.sharma', otp: '482910', newPassword: 'NewTeacher@2026' });
      expect(reset.status).toBe(200);

      const relogin = await staffLogin(app, 'priya.sharma', 'NewTeacher@2026');
      expect(relogin.status).toBe(200);
      const token = relogin.body.data.token as string;

      await request(app)
        .post('/api/v1/staff/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      await request(app)
        .get('/api/v1/staff/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });
  });

  describe('Teacher Class Scopes & Restricted Student Profile Access', () => {
    it('restricts classes, student directory, and individual Student Profiles to assigned sections', async () => {
      const priyaLogin = await staffLogin(app, 'priya.sharma@xyraschool.edu', 'Teacher@2026');
      const priyaToken = priyaLogin.body.data.token as string;

      const classesRes = await request(app)
        .get('/api/v1/staff/teacher/classes')
        .set('Authorization', `Bearer ${priyaToken}`);
      expect(classesRes.status).toBe(200);
      expect(classesRes.body.data.map((c: { classSectionId: string }) => c.classSectionId)).toEqual([
        '8-A',
        '8-B',
      ]);

      const dirRes = await request(app)
        .get('/api/v1/staff/teacher/students')
        .set('Authorization', `Bearer ${priyaToken}`);
      expect(dirRes.status).toBe(200);
      const ids = dirRes.body.data.map((s: { studentId: string }) => s.studentId);
      expect(ids).toContain('STU2026001');
      expect(ids).toContain('STU2026007');
      expect(ids).not.toContain('STU2026999');

      // Horizontal access blocked on unassigned student
      const unauthProfile = await request(app)
        .get('/api/v1/staff/teacher/students/STU2026999')
        .set('Authorization', `Bearer ${priyaToken}`);
      expect(unauthProfile.status).toBe(403);
      expect(unauthProfile.body.code).toBe('FORBIDDEN_STUDENT_ACCESS');

      // Class teacher sees parent contact phone, never sees fees or confidential admin notes
      const stuProfile = await request(app)
        .get('/api/v1/staff/teacher/students/STU2026001')
        .set('Authorization', `Bearer ${priyaToken}`);
      expect(stuProfile.status).toBe(200);
      expect(stuProfile.body.data.canViewParentContact).toBe(true);
      expect(stuProfile.body.data.profile.parents.fatherPhone).toBeDefined();
      expect(stuProfile.body.data.fees).toBeUndefined();
      expect(stuProfile.body.data.restrictedInternal).toBeUndefined();

      // HoD Science without parent contact permission has phone numbers stripped
      const hodLogin = await staffLogin(app, 'vikram.joshi@xyraschool.edu', 'Teacher@2026');
      const hodProfile = await request(app)
        .get('/api/v1/staff/teacher/students/STU2026001')
        .set('Authorization', `Bearer ${hodLogin.body.data.token}`);
      expect(hodProfile.status).toBe(200);
      expect(hodProfile.body.data.canViewParentContact).toBe(false);
      expect(hodProfile.body.data.profile.parents.fatherPhone).toBeUndefined();
    });
  });

  describe('Attendance Marking, Duplicate Prevention & Correction Workflow', () => {
    it('prevents duplicate submissions and unauthorized roles while syncing central records', async () => {
      const assistant = await staffLogin(app, 'ananya.sen@xyraschool.edu', 'Teacher@2026');
      await request(app)
        .post('/api/v1/staff/teacher/attendance')
        .set('Authorization', `Bearer ${assistant.body.data.token}`)
        .send({
          classSectionId: '8-A',
          date: '2026-11-28',
          entries: [{ studentId: 'STU2026001', status: 'PRESENT' }],
        })
        .expect(403);

      const priya = await staffLogin(app, 'priya.sharma@xyraschool.edu', 'Teacher@2026');
      const token = priya.body.data.token as string;

      // Duplicate submission on 8-A today (already logged) is rejected with 409
      const dup = await request(app)
        .post('/api/v1/staff/teacher/attendance')
        .set('Authorization', `Bearer ${token}`)
        .send({
          classSectionId: '8-A',
          date: '2026-11-27',
          entries: [{ studentId: 'STU2026001', status: 'PRESENT' }],
        });
      expect(dup.status).toBe(409);

      // Fresh 8-B attendance succeeds
      const fresh = await request(app)
        .post('/api/v1/staff/teacher/attendance')
        .set('Authorization', `Bearer ${token}`)
        .send({
          classSectionId: '8-B',
          date: '2026-11-27',
          entries: [
            { studentId: 'STU2026007', status: 'PRESENT' },
            { studentId: 'STU2026008', status: 'ABSENT', remarks: 'Fever' },
          ],
        });
      expect(fresh.status).toBe(201);

      // Correction request -> Principal approves -> updates attendance row
      const corrRes = await request(app)
        .post('/api/v1/staff/teacher/attendance/correction-requests')
        .set('Authorization', `Bearer ${token}`)
        .send({
          classSectionId: '8-A',
          date: '2026-11-27',
          studentId: 'STU2026004',
          requestedStatus: 'HALF_DAY',
          reason: 'Student reported in afternoon session with parent note.',
        });
      expect(corrRes.status).toBe(201);

      const principal = await staffLogin(app, 'principal@xyraschool.edu', 'Principal@2026');
      const resolve = await request(app)
        .post(`/api/v1/staff/principal/correction-requests/${corrRes.body.data.id}/resolve`)
        .set('Authorization', `Bearer ${principal.body.data.token}`)
        .send({ decision: 'Approved' });
      expect(resolve.status).toBe(200);
      expect(resolve.body.data.status).toBe('Approved');
    });
  });

  describe('Assignments, Marks Validation & Principal Approval Gate', () => {
    it('creates homework across central student profiles and validates marks prior to approval', async () => {
      const priya = await staffLogin(app, 'priya.sharma@xyraschool.edu', 'Teacher@2026');
      const priyaToken = priya.body.data.token as string;

      // Cross-class creation blocked
      await request(app)
        .post('/api/v1/staff/teacher/assignments')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({
          classSectionId: '5-B',
          subjectCode: 'MAT-802',
          title: 'Unauthorized 5B Homework',
          instructions: 'Should be rejected for Grade 8 teacher.',
          assignedDate: '2026-11-27',
          dueDate: '2026-12-01',
          maxMarks: 20,
          status: 'Published',
        })
        .expect(403);

      // Valid assignment creation syncs into central STU2026001 student homework
      const hwCreate = await request(app)
        .post('/api/v1/staff/teacher/assignments')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({
          classSectionId: '8-A',
          subjectCode: 'MAT-802',
          title: 'Mensuration Cube Set 5.1',
          instructions: 'Compute lateral and total surface area for Q1-Q8.',
          assignedDate: '2026-11-27',
          dueDate: '2026-12-04',
          maxMarks: 20,
          status: 'Published',
        });
      expect(hwCreate.status).toBe(201);

      // Out-of-bounds marks rejected
      const examsRes = await request(app)
        .get('/api/v1/staff/teacher/examinations')
        .set('Authorization', `Bearer ${priyaToken}`);
      const draftExam = examsRes.body.data.find((e: { id: string }) => e.id === 'texam-1');
      expect(draftExam).toBeDefined();

      const badRows = draftExam.rows.map((r: { studentId: string }) => ({
        studentId: r.studentId,
        theoryObtained: 999, // > max 60
        practicalObtained: 15,
        internalObtained: 15,
        remarks: 'Test',
      }));
      await request(app)
        .post('/api/v1/staff/teacher/examinations/texam-1/marks')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({ action: 'draft', rows: badRows })
        .expect(422);

      // Incomplete submit rejected
      const incompleteRows = draftExam.rows.map((r: { studentId: string }, idx: number) => ({
        studentId: r.studentId,
        theoryObtained: idx === 0 ? null : 50,
        practicalObtained: 16,
        internalObtained: 16,
        remarks: 'Good',
      }));
      await request(app)
        .post('/api/v1/staff/teacher/examinations/texam-1/marks')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({ action: 'submit', rows: incompleteRows })
        .expect(422);

      // Complete submission moves status to Submitted for Approval (NOT Results Published)
      const completeRows = draftExam.rows.map((r: { studentId: string }) => ({
        studentId: r.studentId,
        theoryObtained: 54,
        practicalObtained: 18,
        internalObtained: 18,
        remarks: 'Strong performance',
      }));
      const subRes = await request(app)
        .post('/api/v1/staff/teacher/examinations/texam-1/marks')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({ action: 'submit', rows: completeRows });
      expect(subRes.status).toBe(200);
      expect(subRes.body.data.status).toBe('Submitted for Approval');

      // Teacher cannot approve/publish marks directly
      await request(app)
        .post('/api/v1/staff/principal/examinations/texam-1/approve')
        .set('Authorization', `Bearer ${priyaToken}`)
        .expect(403);

      // Principal approves and publishes
      const principal = await staffLogin(app, 'principal@xyraschool.edu', 'Principal@2026');
      const appRes = await request(app)
        .post('/api/v1/staff/principal/examinations/texam-1/approve')
        .set('Authorization', `Bearer ${principal.body.data.token}`);
      expect(appRes.status).toBe(200);
      expect(appRes.body.data.status).toBe('Results Published');
    });
  });

  describe('Parent Communication & Announcements RBAC', () => {
    it('enforces announcement and parent messaging permissions and mirrors messages to Parent Portal', async () => {
      const assistant = await staffLogin(app, 'ananya.sen@xyraschool.edu', 'Teacher@2026');
      await request(app)
        .get('/api/v1/staff/teacher/communication')
        .set('Authorization', `Bearer ${assistant.body.data.token}`)
        .expect(403);

      const priya = await staffLogin(app, 'priya.sharma@xyraschool.edu', 'Teacher@2026');
      const priyaToken = priya.body.data.token as string;

      // Priya does not have canPublishAnnouncements
      await request(app)
        .post('/api/v1/staff/teacher/announcements')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({
          title: 'Unauthorized Notice',
          category: 'Academic',
          priority: 'Normal',
          targetAudience: 'ALL',
          content: 'Teachers without publishing permission should be rejected.',
        })
        .expect(403);

      // HOD Vikram cannot publish school-wide announcements directly without authorization (403)
      const hod = await staffLogin(app, 'vikram.joshi@xyraschool.edu', 'Teacher@2026', 'HOD');
      expect(hod.status).toBe(200);
      await request(app)
        .post('/api/v1/staff/teacher/announcements')
        .set('Authorization', `Bearer ${hod.body.data.token}`)
        .send({
          title: 'School-wide Unscoped Notice',
          category: 'Academic',
          priority: 'Important',
          targetAudience: 'ALL',
          content: 'HOD should use department communication rather than school-wide notices.',
        })
        .expect(403);

      // HOD Vikram CAN publish scoped Department Announcements
      const deptAnn = await request(app)
        .post('/api/v1/staff/hod/department/communication')
        .set('Authorization', `Bearer ${hod.body.data.token}`)
        .send({
          title: 'Science Olympiad Prep Clinic',
          priority: 'Important',
          content: 'Sessions begin next Tuesday in Sci Lab 2 at 02:00 PM.',
        });
      expect(deptAnn.status).toBe(201);
      expect(deptAnn.body.data.title).toContain('[Science Dept]');

      // Principal CAN publish school-wide announcements
      const principal = await staffLogin(app, 'principal@xyraschool.edu', 'Principal@2026', 'PRINCIPAL');
      await request(app)
        .post('/api/v1/staff/teacher/announcements')
        .set('Authorization', `Bearer ${principal.body.data.token}`)
        .send({
          title: 'Annual Academic Assembly',
          category: 'Academic',
          priority: 'Important',
          targetAudience: 'ALL',
          content: 'All staff and students gather at 09:00 AM in the Auditorium.',
        })
        .expect(201);

      // Priya sends message to STU2026001 parent -> visible in Parent Portal bundle
      await request(app)
        .post('/api/v1/staff/teacher/communication')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({
          studentId: 'STU2026001',
          category: 'Academic Progress',
          subject: 'Olympiad Math Practice Sheet',
          body: 'Aarav completed all advanced algebra sheets ahead of schedule.',
        })
        .expect(201);

      const parentLogin = await request(app)
        .post('/api/v1/portal/auth/login')
        .send({ identifier: 'parent@xyraschool.edu', password: 'Parent@2026' });
      const parentBundle = await request(app)
        .get('/api/v1/portal/students/STU2026001/bundle')
        .set('Authorization', `Bearer ${parentLogin.body.data.token}`);
      expect(parentBundle.status).toBe(200);
      expect(
        parentBundle.body.data.communications.some(
          (m: { subject: string }) => m.subject === 'Olympiad Math Practice Sheet'
        )
      ).toBe(true);
    });
  });

  describe('Explicit Role Selection, Multi-Account & Multi-School Isolation', () => {
    it('validates selectedRole accurately across all 5 login roles and multi-account employees', async () => {
      // Mismatched role rejected with 403 ROLE_MISMATCH
      const wrongRole = await staffLogin(app, 'priya.sharma@xyraschool.edu', 'Teacher@2026', 'HOD');
      expect(wrongRole.status).toBe(403);
      expect(wrongRole.body.code).toBe('ROLE_MISMATCH');

      // HOD cannot masquerade as Principal or automatically degrade into Teacher when selecting wrong role
      const hodAsTeacher = await staffLogin(app, 'vikram.joshi@xyraschool.edu', 'Teacher@2026', 'TEACHER');
      expect(hodAsTeacher.status).toBe(403);
      expect(hodAsTeacher.body.code).toBe('ROLE_MISMATCH');

      // Valid logins for all 5 selectable roles
      const hodOk = await staffLogin(app, 'vikram.joshi@xyraschool.edu', 'Teacher@2026', 'HOD');
      expect(hodOk.status).toBe(200);
      expect(hodOk.body.data.user.role).toBe('HOD');

      const adminOk = await staffLogin(app, 'admin.office@xyraschool.edu', 'Staff@2026', 'ADMINISTRATIVE_STAFF');
      expect(adminOk.status).toBe(200);
      expect(adminOk.body.data.user.role).toBe('ADMINISTRATIVE_STAFF');

      const otherOk = await staffLogin(app, 'library.staff@xyraschool.edu', 'Staff@2026', 'OTHER_STAFF');
      expect(otherOk.status).toBe(200);
      expect(otherOk.body.data.user.role).toBe('OTHER_STAFF');

      // Same employeeId EMP-TCH-104 holds separate Teacher & Other Staff (Exam Cell) accounts with distinct dashboards
      const empTeacher = await staffLogin(app, 'EMP-TCH-104', 'Teacher@2026', 'TEACHER');
      expect(empTeacher.status).toBe(200);
      expect(empTeacher.body.data.user.id).toBe('STF-TCH-104');

      const empExamCell = await staffLogin(app, 'EMP-TCH-104', 'Staff@2026', 'OTHER_STAFF');
      expect(empExamCell.status).toBe(200);
      expect(empExamCell.body.data.user.id).toBe('STF-OPS-104');
      expect(empExamCell.body.data.user.role).toBe('OTHER_STAFF');
    });

    it('enforces multi-school isolation and revokes access on expired substitute assignments', async () => {
      const priya = await staffLogin(app, 'priya.sharma@xyraschool.edu', 'Teacher@2026', 'TEACHER');
      const priyaToken = priya.body.data.token as string;

      // Cross-school student profile blocked with 403 FORBIDDEN_SCHOOL_SCOPE
      const crossSchool = await request(app)
        .get('/api/v1/staff/teacher/students/STU-SCH2-001')
        .set('Authorization', `Bearer ${priyaToken}`);
      expect(crossSchool.status).toBe(403);
      expect(crossSchool.body.code).toBe('FORBIDDEN_SCHOOL_SCOPE');

      // School 2 Principal can access School 2 student STU-SCH2-001
      const northPrincipal = await staffLogin(app, 'principal.north@northbranch.edu', 'Principal@2026', 'PRINCIPAL');
      expect(northPrincipal.status).toBe(200);
      const sch2Student = await request(app)
        .get('/api/v1/staff/teacher/students/STU-SCH2-001')
        .set('Authorization', `Bearer ${northPrincipal.body.data.token}`);
      expect(sch2Student.status).toBe(200);

      // Priya has Expired substitute assignment asg-exp-1 (7-C) & Historical AY-2025-26 in history, not Active access
      const histRes = await request(app)
        .get('/api/v1/staff/teacher/assignments-history')
        .set('Authorization', `Bearer ${priyaToken}`);
      expect(histRes.status).toBe(200);
      expect(histRes.body.data.all.some((a: { id: string; status: string }) => a.id === 'asg-exp-1' && a.status === 'Expired')).toBe(true);
      expect(histRes.body.data.all.some((a: { academicYearId: string; status: string }) => a.academicYearId === 'AY-2025-26' && a.status === 'Historical')).toBe(true);
      expect(histRes.body.data.active.some((a: { id: string }) => a.id === 'asg-exp-1')).toBe(false);
    });
  });

  describe('Class Teacher Workspace & Teacher Extensions (Lesson Plans, Leave, Remarks)', () => {
    it('provides Class Teacher 8-A workspace with audit logging and blocks non-class-teachers', async () => {
      const assistant = await staffLogin(app, 'ananya.sen@xyraschool.edu', 'Teacher@2026', 'TEACHER');
      await request(app)
        .get('/api/v1/staff/teacher/class-teacher/workspace')
        .set('Authorization', `Bearer ${assistant.body.data.token}`)
        .expect(403);

      const priya = await staffLogin(app, 'priya.sharma@xyraschool.edu', 'Teacher@2026', 'TEACHER');
      const priyaToken = priya.body.data.token as string;

      const ws = await request(app)
        .get('/api/v1/staff/teacher/class-teacher/workspace')
        .set('Authorization', `Bearer ${priyaToken}`);
      expect(ws.status).toBe(200);
      expect(ws.body.data.classSectionId).toBe('8-A');
      expect(ws.body.data.subjectTeacherRemarks.length).toBeGreaterThan(0);

      // Class teacher updates basic profile info (house)
      const patchRes = await request(app)
        .patch('/api/v1/staff/teacher/class-teacher/students/STU2026001')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({ house: 'Sapphire Blue House' });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.house).toBe('Sapphire Blue House');

      // Class teacher creates discipline recommendation
      const discRes = await request(app)
        .post('/api/v1/staff/teacher/class-teacher/discipline')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({
          studentId: 'STU2026004',
          severity: 'Observation',
          summary: 'Repeated late arrival during first assembly period.',
          actionRequested: 'Inform parents via diary note',
        });
      expect(discRes.status).toBe(201);

      // Lesson plan, leave & remarks endpoints work
      const lpRes = await request(app)
        .post('/api/v1/staff/teacher/lesson-plans')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({
          subjectCode: 'MAT-802',
          subjectName: 'Mathematics',
          classSectionId: '8-A',
          unitTitle: 'Unit 6: Mensuration',
          topic: 'Surface Area of Cylinders',
          plannedDate: '2026-12-03',
          status: 'Planned',
          teachingMethod: '3D paper net model demonstration',
        });
      expect(lpRes.status).toBe(201);

      const leaveRes = await request(app)
        .post('/api/v1/staff/teacher/leave')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({
          leaveType: 'Casual Leave',
          startDate: '2026-12-10',
          endDate: '2026-12-10',
          reason: 'Family medical appointment.',
        });
      expect(leaveRes.status).toBe(201);
      expect(leaveRes.body.data.status).toBe('Pending');
    });
  });

  describe('HOD Portal — Combined Teaching + Scoped Department Governance & Marks Return Workflow', () => {
    it('enforces HOD portal boundaries, retains HOD teaching access, and handles Return -> Resubmit -> Approve flow', async () => {
      const priya = await staffLogin(app, 'priya.sharma@xyraschool.edu', 'Teacher@2026', 'TEACHER');
      const priyaToken = priya.body.data.token as string;

      // Standard teacher cannot access HOD dashboard or audit logs
      await request(app)
        .get('/api/v1/staff/hod/dashboard')
        .set('Authorization', `Bearer ${priyaToken}`)
        .expect(403);
      await request(app)
        .get('/api/v1/staff/hod/audit-logs')
        .set('Authorization', `Bearer ${priyaToken}`)
        .expect(403);

      const hod = await staffLogin(app, 'vikram.joshi@xyraschool.edu', 'Teacher@2026', 'HOD');
      const hodToken = hod.body.data.token as string;

      // HOD retains full Teacher workspace functionality using the same HOD account
      const hodTeacherDash = await request(app)
        .get('/api/v1/staff/teacher/dashboard')
        .set('Authorization', `Bearer ${hodToken}`);
      expect(hodTeacherDash.status).toBe(200);
      expect(hodTeacherDash.body.data.stats.assignedClassesCount).toBeGreaterThanOrEqual(2);

      // HOD who is designated Class Teacher for 8-B can access their Class Teacher Workspace & 8-B parent contacts
      expect(hod.body.data.user.classTeacherOf).toBe('8-B');
      const hodCtWorkspace = await request(app)
        .get('/api/v1/staff/teacher/class-teacher/workspace')
        .set('Authorization', `Bearer ${hodToken}`);
      expect(hodCtWorkspace.status).toBe(200);
      expect(hodCtWorkspace.body.data.classSectionId).toBe('8-B');
      expect(hodCtWorkspace.body.data.students.some((s: { studentId: string }) => s.studentId === 'STU2026007')).toBe(true);

      const hod8bProfile = await request(app)
        .get('/api/v1/staff/teacher/students/STU2026007')
        .set('Authorization', `Bearer ${hodToken}`);
      expect(hod8bProfile.status).toBe(200);
      expect(hod8bProfile.body.data.canViewParentContact).toBe(true);
      expect(hod8bProfile.body.data.profile.parents.fatherPhone).toBeDefined();

      // HOD cannot edit basic info on a class where they are NOT Class Teacher (8-A)
      await request(app)
        .patch('/api/v1/staff/teacher/class-teacher/students/STU2026001')
        .set('Authorization', `Bearer ${hodToken}`)
        .send({ house: 'Ruby' })
        .expect(403);

      // HOD accesses Science department governance dashboard & monitoring
      const hodDash = await request(app)
        .get('/api/v1/staff/hod/dashboard')
        .set('Authorization', `Bearer ${hodToken}`);
      expect(hodDash.status).toBe(200);
      expect(hodDash.body.data.departmentName).toBe('Science');
      expect(hodDash.body.data.departmentTeachers.some((t: { employeeId: string }) => t.employeeId === 'EMP-TCH-125')).toBe(true);

      const deptStudents = await request(app)
        .get('/api/v1/staff/hod/department/students')
        .set('Authorization', `Bearer ${hodToken}`);
      expect(deptStudents.status).toBe(200);
      expect(deptStudents.body.data.some((s: { studentId: string }) => s.studentId === 'STU2026001')).toBe(true);

      // HOD cannot inspect or return Mathematics (non-Science) exam texam-1
      await request(app)
        .post('/api/v1/staff/hod/examinations/texam-1/return')
        .set('Authorization', `Bearer ${hodToken}`)
        .send({ reason: 'Should fail cross-department boundary.' })
        .expect(403);

      // HOD returns Science teacher Kavitha Rao's submitted exam texam-6 for correction (without overwriting marks)
      const returnRes = await request(app)
        .post('/api/v1/staff/hod/examinations/texam-6/return')
        .set('Authorization', `Bearer ${hodToken}`)
        .send({ reason: 'Verify Viva score entry for student 2 before final moderation.' });
      expect(returnRes.status).toBe(200);
      expect(returnRes.body.data.status).toBe('Returned for Correction');
      expect(returnRes.body.data.returnHistory.length).toBeGreaterThanOrEqual(1);

      // Kavitha Rao edits and resubmits texam-6 -> transitions cleanly to 'Resubmitted'
      const kavitha = await staffLogin(app, 'kavitha.rao@xyraschool.edu', 'Teacher@2026', 'TEACHER');
      const kavithaToken = kavitha.body.data.token as string;
      const resubmitRes = await request(app)
        .post('/api/v1/staff/teacher/examinations/texam-6/marks')
        .set('Authorization', `Bearer ${kavithaToken}`)
        .send({
          action: 'submit',
          rows: returnRes.body.data.rows.map((r: { studentId: string }) => ({
            studentId: r.studentId,
            theoryObtained: 50,
            practicalObtained: 18,
            internalObtained: 17,
            remarks: 'Rechecked viva score and verified.',
          })),
        });
      expect(resubmitRes.status).toBe(200);
      expect(resubmitRes.body.data.status).toBe('Resubmitted');

      // Principal can approve 'Resubmitted' exam to 'Results Published'
      const principal = await staffLogin(app, 'principal@xyraschool.edu', 'Principal@2026', 'PRINCIPAL');
      const finalApprove = await request(app)
        .post('/api/v1/staff/principal/examinations/texam-6/approve')
        .set('Authorization', `Bearer ${principal.body.data.token}`);
      expect(finalApprove.status).toBe(200);
      expect(finalApprove.body.data.status).toBe('Results Published');

      // HOD reviews and approves Science dept leave request leave-1 & inspects audit logs
      const leaveResolve = await request(app)
        .post('/api/v1/staff/hod/leave/leave-1/resolve')
        .set('Authorization', `Bearer ${hodToken}`)
        .send({ decision: 'Approved', comment: 'Substitution covered by Dr. Joshi.' });
      expect(leaveResolve.status).toBe(200);
      expect(leaveResolve.body.data.status).toBe('Approved');

      const auditRes = await request(app)
        .get('/api/v1/staff/hod/audit-logs')
        .set('Authorization', `Bearer ${hodToken}`);
      expect(auditRes.status).toBe(200);
      expect(auditRes.body.data.some((a: { action: string }) => a.action === 'RETURNED_MARKS_FOR_CORRECTION')).toBe(true);
      expect(auditRes.body.data.some((a: { action: string }) => a.action === 'APPROVED_STAFF_LEAVE')).toBe(true);
    });
  });

  describe('Administrative Staff Central Operations, Divided Permissions & Principal Governance', () => {
    it('enforces sub-permission boundaries across Accountant, Admission Officer & Office Admin accounts', async () => {
      // Accountant: allowed fees & concessions ONLY; blocked from accounts, students & academics
      const accountant = await staffLogin(app, 'accountant@xyraschool.edu', 'Staff@2026', 'ADMINISTRATIVE_STAFF');
      expect(accountant.status).toBe(200);
      const accToken = accountant.body.data.token as string;

      await request(app).get('/api/v1/staff/admin/fees').set('Authorization', `Bearer ${accToken}`).expect(200);
      await request(app).get('/api/v1/staff/admin/accounts').set('Authorization', `Bearer ${accToken}`).expect(403);
      await request(app).get('/api/v1/staff/admin/students').set('Authorization', `Bearer ${accToken}`).expect(403);
      await request(app).get('/api/v1/staff/admin/staff').set('Authorization', `Bearer ${accToken}`).expect(403);

      // Admission Officer: allowed admissions & student records ONLY; blocked from fees & accounts
      const admissions = await staffLogin(app, 'admissions@xyraschool.edu', 'Staff@2026', 'ADMINISTRATIVE_STAFF');
      expect(admissions.status).toBe(200);
      const admToken = admissions.body.data.token as string;

      await request(app).get('/api/v1/staff/admin/students').set('Authorization', `Bearer ${admToken}`).expect(200);
      await request(app).get('/api/v1/staff/admin/fees').set('Authorization', `Bearer ${admToken}`).expect(403);
      await request(app).get('/api/v1/staff/admin/accounts').set('Authorization', `Bearer ${admToken}`).expect(403);

      // Admission Officer admits new student + creates Student/Parent portal logins
      const admitRes = await request(app)
        .post('/api/v1/staff/admin/students/admit')
        .set('Authorization', `Bearer ${admToken}`)
        .send({
          firstName: 'Niharika',
          lastName: 'Reddy',
          gender: 'Female',
          classSectionId: '8-A',
          fatherName: 'Srinivas Reddy',
          fatherPhone: '+91 98450 55441',
          motherName: 'Pallavi Reddy',
          studentEmail: 'niharika.reddy@xyraschool.edu',
          parentEmail: 'srinivas.reddy@xyraschool.edu',
          createLogins: true,
          annualFeeAmount: 75000,
        });
      expect(admitRes.status).toBe(201);
      const admittedId = admitRes.body.data.profile.studentId as string;

      // Newly generated Parent account logs straight into Student-Parent Portal
      const newParentLogin = await request(app)
        .post('/api/v1/portal/auth/login')
        .send({ identifier: 'srinivas.reddy@xyraschool.edu', password: 'Parent@2026' });
      expect(newParentLogin.status).toBe(200);
      expect(newParentLogin.body.data.user.linkedStudentIds).toContain(admittedId);

      // Accountant records payment for newly admitted student
      const payRes = await request(app)
        .post(`/api/v1/staff/admin/fees/${admittedId}/payment`)
        .set('Authorization', `Bearer ${accToken}`)
        .send({ amount: 15000, method: 'UPI', feeType: 'Admission Term 1' });
      expect(payRes.status).toBe(201);
      expect(payRes.body.data.fees.pendingBalance).toBe(60000);
    });

    it('routes sensitive Admin actions to Principal Approval Hub and preserves Principal teaching access', async () => {
      const admin = await staffLogin(app, 'admin.office@xyraschool.edu', 'Staff@2026', 'ADMINISTRATIVE_STAFF');
      const adminToken = admin.body.data.token as string;

      // Admin creates a sensitive Principal login -> held SUSPENDED pending Principal approval
      const createPrn = await request(app)
        .post('/api/v1/staff/admin/accounts')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          accountKind: 'STAFF',
          staffRole: 'PRINCIPAL',
          fullName: 'Dr. Anirudh Kulkarni',
          email: 'anirudh.principal@xyraschool.edu',
          mobile: '9845099111',
          username: 'anirudh.kulkarni',
          password: 'Principal@2026',
          department: 'School Administration',
        });
      expect(createPrn.status).toBe(201);
      expect(createPrn.body.data.pendingApproval).toBe(true);
      expect(createPrn.body.data.account.accountStatus).toBe('SUSPENDED');

      const govId = createPrn.body.data.governanceRequest.id as string;

      // Held SUSPENDED until Principal approves
      const preApproveLogin = await staffLogin(app, 'anirudh.principal@xyraschool.edu', 'Principal@2026', 'PRINCIPAL');
      expect(preApproveLogin.status).toBe(403);

      // Admin proposes HOD appointment -> queued for Principal sign-off
      const proposeHod = await request(app)
        .post('/api/v1/staff/admin/assignments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          employeeId: 'EMP-TCH-119',
          assignmentType: 'HOD',
          departmentName: 'English & Humanities',
        });
      expect(proposeHod.status).toBe(202);
      expect(proposeHod.body.pendingPrincipalApproval).toBe(true);

      // Admin assigns a Subject Teacher duty to Principal EMP-PRN-001 (works within same account!)
      const prnTeachAssign = await request(app)
        .post('/api/v1/staff/admin/assignments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          employeeId: 'EMP-PRN-001',
          assignmentType: 'SUBJECT_TEACHER',
          classSectionId: '8-A',
          subjectCode: 'LDR-801',
        });
      expect(prnTeachAssign.status).toBe(201);

      // Rule #7: Principal cannot be assigned as HOD through the HOD role
      const prnAsHod = await request(app)
        .post('/api/v1/staff/admin/assignments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          employeeId: 'EMP-PRN-001',
          assignmentType: 'HOD',
          departmentName: 'Science',
        });
      expect(prnAsHod.status).toBe(400);
      expect(prnAsHod.body.code).toBe('PRINCIPAL_CANNOT_BE_HOD');

      // Principal logs in: holds highest authority, sees extended oversight, teaches subjects, but is NOT Class Teacher for any class
      const principal = await staffLogin(app, 'principal@xyraschool.edu', 'Principal@2026', 'PRINCIPAL');
      const prnToken = principal.body.data.token as string;
      expect(principal.body.data.user.classTeacherOf).toBeFalsy();
      expect(principal.body.data.user.assignedSubjectCodes).toContain('LDR-801');

      // Rule: Principal cannot be assigned as HOD
      await request(app)
        .post('/api/v1/staff/principal/assignments')
        .set('Authorization', `Bearer ${prnToken}`)
        .send({
          employeeId: 'EMP-PRN-001',
          assignmentType: 'HOD',
          departmentName: 'Mathematics',
        })
        .expect(400);

      // Rule: Principal cannot be assigned as Class Teacher for any class
      const prnAsCt = await request(app)
        .post('/api/v1/staff/principal/assignments')
        .set('Authorization', `Bearer ${prnToken}`)
        .send({
          employeeId: 'EMP-PRN-001',
          assignmentType: 'CLASS_TEACHER',
          classSectionId: '7-C',
          academicYearId: 'AY-2026-27',
        });
      expect(prnAsCt.status).toBe(400);
      expect(prnAsCt.body.code).toBe('PRINCIPAL_CANNOT_BE_CLASS_TEACHER');

      // Rule: Principal MAY take classes for particular subjects
      const prnAsSubject = await request(app)
        .post('/api/v1/staff/principal/assignments')
        .set('Authorization', `Bearer ${prnToken}`)
        .send({
          employeeId: 'EMP-PRN-001',
          assignmentType: 'SUBJECT_TEACHER',
          classSectionId: '8-B',
          subjectCode: 'LDR-801',
          academicYearId: 'AY-2026-27',
        });
      expect(prnAsSubject.status).toBe(201);

      const extOverview = await request(app)
        .get('/api/v1/staff/principal/extended-overview')
        .set('Authorization', `Bearer ${prnToken}`);
      expect(extOverview.status).toBe(200);
      expect(extOverview.body.data.pendingGovernanceRequests.length).toBeGreaterThanOrEqual(2);

      // Principal retains highest authority across management & approves new Principal account -> account becomes ACTIVE cleanly!
      const approveRes = await request(app)
        .post(`/api/v1/staff/principal/governance/${govId}/resolve`)
        .set('Authorization', `Bearer ${prnToken}`)
        .send({ decision: 'Approved' });
      expect(approveRes.status).toBe(200);

      const postApproveLogin = await staffLogin(app, 'anirudh.principal@xyraschool.edu', 'Principal@2026', 'PRINCIPAL');
      expect(postApproveLogin.status).toBe(200);

      // Principal retains Personal Teaching workspace within Principal session
      const prnTeachDash = await request(app)
        .get('/api/v1/staff/teacher/dashboard')
        .set('Authorization', `Bearer ${prnToken}`);
      expect(prnTeachDash.status).toBe(200);
    });

    it('isolates Other Staff operational portal from Admin, Principal, and Academic grading APIs', async () => {
      const other = await staffLogin(app, 'library.staff@xyraschool.edu', 'Staff@2026', 'OTHER_STAFF');
      expect(other.status).toBe(200);
      const opsToken = other.body.data.token as string;

      const opsDash = await request(app)
        .get('/api/v1/staff/operations/dashboard')
        .set('Authorization', `Bearer ${opsToken}`);
      expect(opsDash.status).toBe(200);
      expect(opsDash.body.data.libraryCatalog.length).toBeGreaterThan(0);

      const libToggle = await request(app)
        .post('/api/v1/staff/operations/library/lib-1/toggle')
        .set('Authorization', `Bearer ${opsToken}`)
        .send({ action: 'issue', borrower: 'STU2026001' });
      expect(libToggle.status).toBe(200);
      expect(libToggle.body.data.availableCopies).toBe(13);

      // Strictly blocked from Admin Finance, HOD & Principal Governance
      await request(app).get('/api/v1/staff/admin/fees').set('Authorization', `Bearer ${opsToken}`).expect(403);
      await request(app).get('/api/v1/staff/hod/dashboard').set('Authorization', `Bearer ${opsToken}`).expect(403);
      await request(app).get('/api/v1/staff/principal/extended-overview').set('Authorization', `Bearer ${opsToken}`).expect(403);
    });
  });

  describe('HR, Payroll Workflow, Management Approval & Confidentiality Controls', () => {
    it('enforces full 4-stage payroll workflow, separation of duties, return loops & confidential payslips', async () => {
      // 1. HR & Payroll Admin prepares December 2026 Draft cycle
      const payrollAdmin = await staffLogin(app, 'payroll@xyraschool.edu', 'Staff@2026', 'ADMINISTRATIVE_STAFF');
      expect(payrollAdmin.status).toBe(200);
      const payAdminToken = payrollAdmin.body.data.token as string;

      const createRun = await request(app)
        .post('/api/v1/staff/admin/hr/payroll/runs')
        .set('Authorization', `Bearer ${payAdminToken}`)
        .send({ financialYear: 'FY 2026-27', monthLabel: 'December 2026', monthKey: '2026-12' });
      expect(createRun.status).toBe(201);
      const runId = createRun.body.data.id as string;

      // Payslip generation MUST fail on unapproved Draft run (409 PAYSLIP_UNAPPROVED_CYCLE)
      const earlySlips = await request(app)
        .post(`/api/v1/staff/admin/hr/payroll/${runId}/generate-payslips`)
        .set('Authorization', `Bearer ${payAdminToken}`);
      expect(earlySlips.status).toBe(409);

      // Finance Officer CANNOT disburse payment before final Management approval (409 PAYROLL_NOT_APPROVED)
      const financeOfficer = await staffLogin(app, 'accountant@xyraschool.edu', 'Staff@2026', 'ADMINISTRATIVE_STAFF');
      const finToken = financeOfficer.body.data.token as string;
      const earlyPay = await request(app)
        .post(`/api/v1/staff/admin/hr/payroll/${runId}/pay`)
        .set('Authorization', `Bearer ${finToken}`);
      expect(earlyPay.status).toBe(409);

      // Payroll Admin adjusts bonus & submits for Principal Review
      await request(app)
        .patch(`/api/v1/staff/admin/hr/payroll/${runId}/adjustments`)
        .set('Authorization', `Bearer ${payAdminToken}`)
        .send({ employeeId: 'EMP-TCH-104', bonusAllowance: 2000, otherDeduction: 0 })
        .expect(200);

      await request(app)
        .post(`/api/v1/staff/admin/hr/payroll/${runId}/submit-principal`)
        .set('Authorization', `Bearer ${payAdminToken}`)
        .expect(200);

      // Management CANNOT approve before Principal review completes (409 PRINCIPAL_REVIEW_REQUIRED)
      const mgmt = await staffLogin(app, 'management@xyraschool.edu', 'Management@2026', 'MANAGEMENT');
      expect(mgmt.status).toBe(200);
      const mgmtToken = mgmt.body.data.token as string;

      // Management stays strictly isolated from Admin student/fee/teacher endpoints (403)
      await request(app).get('/api/v1/staff/admin/fees').set('Authorization', `Bearer ${mgmtToken}`).expect(403);
      await request(app).get('/api/v1/staff/teacher/students').set('Authorization', `Bearer ${mgmtToken}`).expect(403);

      await request(app)
        .post(`/api/v1/staff/management/payroll/${runId}/decide`)
        .set('Authorization', `Bearer ${mgmtToken}`)
        .send({ decision: 'Approve' })
        .expect(409);

      // 2. Principal performs intermediate review & forwards to Management
      const principal = await staffLogin(app, 'principal@xyraschool.edu', 'Principal@2026', 'PRINCIPAL');
      const prnToken = principal.body.data.token as string;

      // Principal CANNOT grant Final Management Approval (403)
      await request(app)
        .post(`/api/v1/staff/management/payroll/${runId}/decide`)
        .set('Authorization', `Bearer ${prnToken}`)
        .send({ decision: 'Approve' })
        .expect(403);

      const prnReview = await request(app)
        .post(`/api/v1/staff/principal/payroll/${runId}/review`)
        .set('Authorization', `Bearer ${prnToken}`)
        .send({ decision: 'Forward', remarks: 'Attendance and bonus verified.' });
      expect(prnReview.status).toBe(200);
      expect(prnReview.body.data.status).toBe('Reviewed by Principal');

      // 3. Management rejects -> returns to Payroll Admin -> Payroll Admin updates & resubmits -> Principal forwards -> Management Approves!
      const mgmtReject = await request(app)
        .post(`/api/v1/staff/management/payroll/${runId}/decide`)
        .set('Authorization', `Bearer ${mgmtToken}`)
        .send({ decision: 'Reject', reason: 'Verify year-end bonus calculation for Math department.' });
      expect(mgmtReject.status).toBe(200);
      expect(mgmtReject.body.data.status).toBe('Rejected / Returned');

      await request(app)
        .patch(`/api/v1/staff/admin/hr/payroll/${runId}/adjustments`)
        .set('Authorization', `Bearer ${payAdminToken}`)
        .send({ employeeId: 'EMP-TCH-104', bonusAllowance: 1500, otherDeduction: 0 })
        .expect(200);

      await request(app)
        .post(`/api/v1/staff/admin/hr/payroll/${runId}/submit-principal`)
        .set('Authorization', `Bearer ${payAdminToken}`)
        .expect(200);

      await request(app)
        .post(`/api/v1/staff/principal/payroll/${runId}/review`)
        .set('Authorization', `Bearer ${prnToken}`)
        .send({ decision: 'Forward', remarks: 'Corrected bonus verified.' })
        .expect(200);

      const mgmtApprove = await request(app)
        .post(`/api/v1/staff/management/payroll/${runId}/decide`)
        .set('Authorization', `Bearer ${mgmtToken}`)
        .send({ decision: 'Approve' });
      expect(mgmtApprove.status).toBe(200);
      expect(mgmtApprove.body.data.status).toBe('Approved for Payment');

      // 4. Separate Authorization: Payroll Admin (without canProcessSalaryPayments) CANNOT disburse (403)
      await request(app)
        .post(`/api/v1/staff/admin/hr/payroll/${runId}/pay`)
        .set('Authorization', `Bearer ${payAdminToken}`)
        .expect(403);

      // Finance Officer (with canProcessSalaryPayments) disburses Approved cycle -> Paid!
      const payOk = await request(app)
        .post(`/api/v1/staff/admin/hr/payroll/${runId}/pay`)
        .set('Authorization', `Bearer ${finToken}`);
      expect(payOk.status).toBe(200);
      expect(payOk.body.data.status).toBe('Paid');

      // 5. Confidentiality & Staff Self-Service Payslips
      const priya = await staffLogin(app, 'priya.sharma@xyraschool.edu', 'Teacher@2026', 'TEACHER');
      const priyaToken = priya.body.data.token as string;

      const mySlips = await request(app)
        .get('/api/v1/staff/payroll/my-payslips')
        .set('Authorization', `Bearer ${priyaToken}`);
      expect(mySlips.status).toBe(200);
      expect(mySlips.body.data.payslips.some((s: { monthLabel: string }) => s.monthLabel === 'December 2026')).toBe(true);
      expect(mySlips.body.data.payslips.every((s: { employeeId: string }) => s.employeeId === 'EMP-TCH-104')).toBe(true);

      // Priya CANNOT inspect HOD Vikram Joshi's individual confidential salary
      await request(app)
        .get('/api/v1/staff/payroll/employees/EMP-TCH-112/payslips')
        .set('Authorization', `Bearer ${priyaToken}`)
        .expect(403);
    });
  });

  describe('Other Staff Designation-Based Portal, Duty Workflows & Strict Privacy Boundaries', () => {
    it('routes diverse Other Staff designations under single OTHER_STAFF login with tailored modules & zero academic leakage', async () => {
      // Librarian, Driver, School Nurse, Security Staff & Lab Assistant all authenticate with selectedRole: OTHER_STAFF
      const nurse = await staffLogin(app, 'nurse@xyraschool.edu', 'Staff@2026', 'OTHER_STAFF');
      expect(nurse.status).toBe(200);
      const nurseToken = nurse.body.data.token as string;

      const nurseDash = await request(app)
        .get('/api/v1/staff/operations/dashboard')
        .set('Authorization', `Bearer ${nurseToken}`);
      expect(nurseDash.status).toBe(200);
      expect(nurseDash.body.data.category).toBe('School Nurse');
      expect(nurseDash.body.data.dutyStudents.length).toBeGreaterThan(0);
      // Duty roster strictly omits fees or academic exam scores
      expect(nurseDash.body.data.dutyStudents[0].fees).toBeUndefined();
      expect(nurseDash.body.data.dutyStudents[0].examinations).toBeUndefined();

      // School Nurse logs First-Aid event & submits shift work report
      const firstAid = await request(app)
        .post('/api/v1/staff/operations/logs')
        .set('Authorization', `Bearer ${nurseToken}`)
        .send({
          recordType: 'Student First-Aid Visit',
          subjectOrAsset: 'Aarav Kumar (STU2026001)',
          notes: 'Mild headache checked; rested 20 minutes.',
        });
      expect(firstAid.status).toBe(201);

      const workRep = await request(app)
        .post('/api/v1/staff/operations/work-reports')
        .set('Authorization', `Bearer ${nurseToken}`)
        .send({
          title: 'Daily Infirmary Summary',
          summary: 'Checked 2 minor sports scrapes and updated cold-pack stock.',
        });
      expect(workRep.status).toBe(201);

      // Driver sees assigned route & does NOT get unnecessary student contact roster
      const driver = await staffLogin(app, 'driver@xyraschool.edu', 'Staff@2026', 'OTHER_STAFF');
      expect(driver.status).toBe(200);
      const driverDash = await request(app)
        .get('/api/v1/staff/operations/dashboard')
        .set('Authorization', `Bearer ${driver.body.data.token}`);
      expect(driverDash.status).toBe(200);
      expect(driverDash.body.data.category).toBe('Driver');
      expect(driverDash.body.data.assignedRoute.routeNumber).toBe('RT-04');
      expect(driverDash.body.data.dutyStudents.length).toBe(0);

      // Admin allocates new Hostel Warden designation under OTHER_STAFF & assigns a duty without adding new code roles
      const admin = await staffLogin(app, 'admin.office@xyraschool.edu', 'Staff@2026', 'ADMINISTRATIVE_STAFF');
      const adminToken = admin.body.data.token as string;
      const newOps = await request(app)
        .post('/api/v1/staff/admin/accounts')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          accountKind: 'STAFF',
          staffRole: 'OTHER_STAFF',
          fullName: 'Mr. Prakash Shetty',
          email: 'warden@xyraschool.edu',
          mobile: '9845099777',
          username: 'prakash.warden',
          department: 'Campus Residential Hostel',
          designation: 'Hostel Warden',
          otherStaffCategory: 'Hostel Warden',
          canAccessDutyStudentRoster: true,
        });
      expect(newOps.status).toBe(201);
      const wardenEmpId = newOps.body.data.account.employeeId as string;

      const assignDuty = await request(app)
        .post('/api/v1/staff/admin/other-staff/duties')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          employeeId: wardenEmpId,
          title: 'Evening hostel roll-call & lighting check',
          category: 'Hostel Warden',
          location: 'Boys Residential Wing',
          scheduledTime: '07:30 PM',
          priority: 'High',
        });
      expect(assignDuty.status).toBe(201);
      const dutyId = assignDuty.body.data.id as string;

      // Newly provisioned Warden logs in via OTHER_STAFF, completes duty, checks in, and gets own payslips; blocked from teacher marks!
      const wardenLogin = await staffLogin(app, 'warden@xyraschool.edu', 'XyraPass@2026', 'OTHER_STAFF');
      expect(wardenLogin.status).toBe(200);
      const wToken = wardenLogin.body.data.token as string;

      await request(app)
        .patch(`/api/v1/staff/operations/duties/${dutyId}`)
        .set('Authorization', `Bearer ${wToken}`)
        .send({ status: 'Completed' })
        .expect(200);

      await request(app).get('/api/v1/staff/teacher/students').set('Authorization', `Bearer ${wToken}`).expect(403);
      await request(app).get('/api/v1/staff/teacher/students/STU2026001').set('Authorization', `Bearer ${wToken}`).expect(403);
      await request(app).get('/api/v1/staff/admin/hr-payroll/workspace').set('Authorization', `Bearer ${wToken}`).expect(403);
    });
  });

  describe('Centralized Timetable Management, Auto-Generation, HOD Review, Swaps & Substitutes', () => {
    it('enforces full centralized timetable workflow, impossible-constraint blocking, HOD review, Principal publish, swaps & substitutes', async () => {
      // 1. RBAC: Non-academic Admin Staff & Teachers cannot operate central timetable system (403)
      const accountant = await staffLogin(app, 'accountant@xyraschool.edu', 'Staff@2026', 'ADMINISTRATIVE_STAFF');
      await request(app)
        .get('/api/v1/staff/timetable/central/workspace')
        .set('Authorization', `Bearer ${accountant.body.data.token}`)
        .expect(403);

      const priya = await staffLogin(app, 'priya.sharma@xyraschool.edu', 'Teacher@2026', 'TEACHER');
      const priyaToken = priya.body.data.token as string;
      await request(app)
        .get('/api/v1/staff/timetable/central/workspace')
        .set('Authorization', `Bearer ${priyaToken}`)
        .expect(403);

      // 2. Admin Office (with canManageAcademics) accesses central workspace & creates v2 Draft
      const admin = await staffLogin(app, 'admin.office@xyraschool.edu', 'Staff@2026', 'ADMINISTRATIVE_STAFF');
      const adminToken = admin.body.data.token as string;

      const centralRes = await request(app)
        .get('/api/v1/staff/timetable/central/workspace')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(centralRes.status).toBe(200);
      expect(centralRes.body.data.versions.length).toBeGreaterThanOrEqual(1);
      const publishedV1Id = centralRes.body.data.publishedVersionId as string;

      // Published v1 cannot be mutated directly without cloning or Principal Emergency Override (409)
      await request(app)
        .patch(`/api/v1/staff/timetable/central/versions/${publishedV1Id}/structure`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          saturdayMode: 'Off',
          schoolOpenTime: '09:00 AM',
          schoolCloseTime: '03:30 PM',
          periodDurationMinutes: 40,
          periodsPerDay: 8,
          saturdayPeriods: 0,
          assemblyTime: '08:45 AM',
          shortBreakLabel: 'Short Break',
          shortBreakAfterPeriod: 2,
          shortBreakDurationMinutes: 15,
          lunchBreakLabel: 'Lunch Break',
          lunchBreakAfterPeriod: 4,
          lunchBreakDurationMinutes: 45,
          rooms: ['Rm 204', 'Rm 206', 'Rm 108', 'Rm 112'],
          labs: ['Sci Lab 1', 'Sci Lab 2', 'Math Lab'],
        })
        .expect(409);

      // Create v2 Draft
      const draftCreate = await request(app)
        .post('/api/v1/staff/timetable/central/versions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Term II Master Schedule (Mon–Sat)',
          academicYearId: 'AY-2026-27',
          mode: 'Regular',
          cloneFromVersionId: publishedV1Id,
        });
      expect(draftCreate.status).toBe(201);
      const v2Id = draftCreate.body.data.id as string;

      // 3. Impossible Constraint Detection: setting periodsPerDay to 2 on a 25-period class schedule blocks generation cleanly (409)
      await request(app)
        .patch(`/api/v1/staff/timetable/central/versions/${v2Id}/structure`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          saturdayMode: 'Off',
          schoolOpenTime: '09:00 AM',
          schoolCloseTime: '11:30 AM',
          periodDurationMinutes: 45,
          periodsPerDay: 2,
          saturdayPeriods: 0,
          assemblyTime: '08:45 AM',
          shortBreakLabel: 'Short Break',
          shortBreakAfterPeriod: 1,
          shortBreakDurationMinutes: 15,
          lunchBreakLabel: 'Lunch',
          lunchBreakAfterPeriod: 2,
          lunchBreakDurationMinutes: 30,
          rooms: ['Rm 204', 'Rm 206', 'Rm 108', 'Rm 112'],
          labs: ['Sci Lab 1', 'Sci Lab 2'],
        })
        .expect(200);

      const impossibleGen = await request(app)
        .post(`/api/v1/staff/timetable/central/versions/${v2Id}/auto-generate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ preserveLocked: false });
      expect(impossibleGen.status).toBe(409);
      expect(impossibleGen.body.code).toBe('IMPOSSIBLE_TIMETABLE_CONSTRAINTS');
      expect(impossibleGen.body.data.impossibleReasons.length).toBeGreaterThan(0);

      // Restore valid 8-period Mon-Fri + Sat structure & regenerate conflict-free!
      await request(app)
        .patch(`/api/v1/staff/timetable/central/versions/${v2Id}/structure`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
          saturdayMode: 'Half Day',
          schoolOpenTime: '08:15 AM',
          schoolCloseTime: '03:00 PM',
          periodDurationMinutes: 45,
          periodsPerDay: 6,
          saturdayPeriods: 4,
          assemblyTime: '08:00 AM',
          shortBreakLabel: 'Morning Recess',
          shortBreakAfterPeriod: 2,
          shortBreakDurationMinutes: 20,
          lunchBreakLabel: 'Lunch Break',
          lunchBreakAfterPeriod: 4,
          lunchBreakDurationMinutes: 35,
          rooms: ['Rm 204', 'Rm 206', 'Rm 108', 'Rm 112'],
          labs: ['Sci Lab 1', 'Sci Lab 2', 'Math Lab'],
        })
        .expect(200);

      const validGen = await request(app)
        .post(`/api/v1/staff/timetable/central/versions/${v2Id}/auto-generate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ preserveLocked: false });
      expect(validGen.status).toBe(200);
      expect(
        validGen.body.data.conflicts.filter((c: { severity: string }) => c.severity === 'Error').length
      ).toBe(0);

      // Lock first slot & regenerate unlocked slots -> locked entry ID/slot stays intact
      const firstSlot = validGen.body.data.entries[0] as { id: string; day: string; periodNumber: number; subjectCode: string };
      await request(app)
        .patch(`/api/v1/staff/timetable/central/versions/${v2Id}/slot`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ action: 'TOGGLE_LOCK', entryId: firstSlot.id, isLocked: true })
        .expect(200);

      const regenUnlocked = await request(app)
        .post(`/api/v1/staff/timetable/central/versions/${v2Id}/auto-generate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ preserveLocked: true });
      expect(regenUnlocked.status).toBe(200);
      expect(regenUnlocked.body.data.entries.some((e: { id: string; isLocked?: boolean }) => e.id === firstSlot.id && e.isLocked)).toBe(true);

      // Admin CANNOT publish directly (403 FORBIDDEN_PRINCIPAL_ONLY)
      await request(app)
        .post(`/api/v1/staff/timetable/central/versions/${v2Id}/publish`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(403);

      // Submit for mandatory HOD Review
      const subHod = await request(app)
        .post(`/api/v1/staff/timetable/central/versions/${v2Id}/submit-hod`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(subHod.status).toBe(200);
      expect(subHod.body.data.status).toBe('Submitted for HOD Review');

      // Principal CANNOT publish before mandatory HOD verification completes (409 HOD_REVIEW_PENDING)
      const principal = await staffLogin(app, 'principal@xyraschool.edu', 'Principal@2026', 'PRINCIPAL');
      const prnToken = principal.body.data.token as string;
      await request(app)
        .post(`/api/v1/staff/timetable/central/versions/${v2Id}/publish`)
        .set('Authorization', `Bearer ${prnToken}`)
        .expect(409);

      // 4. HOD Review Isolation: Science HOD (Vikram Joshi) CANNOT review Mathematics department (403 FORBIDDEN_DEPARTMENT_SCOPE)
      const hod = await staffLogin(app, 'vikram.joshi@xyraschool.edu', 'Teacher@2026', 'HOD');
      const hodToken = hod.body.data.token as string;
      await request(app)
        .post(`/api/v1/staff/timetable/central/versions/${v2Id}/hod-review`)
        .set('Authorization', `Bearer ${hodToken}`)
        .send({ department: 'Mathematics', decision: 'Verified' })
        .expect(403);

      // HOD verifies Science & inspects HOD Timetable Workspace
      const hodWs = await request(app)
        .get('/api/v1/staff/hod/timetable/workspace')
        .set('Authorization', `Bearer ${hodToken}`);
      expect(hodWs.status).toBe(200);
      expect(hodWs.body.data.departmentName).toBe('Science');

      const hodVerifySci = await request(app)
        .post(`/api/v1/staff/timetable/central/versions/${v2Id}/hod-review`)
        .set('Authorization', `Bearer ${hodToken}`)
        .send({ department: 'Science', decision: 'Verified', comments: 'Science labs and load look balanced.' });
      expect(hodVerifySci.status).toBe(200);

      // Principal completes oversight sign-offs for remaining departments without dedicated HODs, then Publishes v2!
      const deptsToSign = (hodVerifySci.body.data.hodReviews as Array<{ department: string; decision: string }>)
        .filter((r) => r.decision !== 'Verified')
        .map((r) => r.department);
      for (const dName of deptsToSign) {
        await request(app)
          .post(`/api/v1/staff/timetable/central/versions/${v2Id}/hod-review`)
          .set('Authorization', `Bearer ${prnToken}`)
          .send({ department: dName, decision: 'Verified', comments: 'Principal department oversight verified.' })
          .expect(200);
      }

      const publishV2 = await request(app)
        .post(`/api/v1/staff/timetable/central/versions/${v2Id}/publish`)
        .set('Authorization', `Bearer ${prnToken}`)
        .send({});
      expect(publishV2.status).toBe(200);
      expect(publishV2.body.data.status).toBe('Published');

      // 5. Teacher Workspace, Period Swaps & Substitute Teacher Scheduling
      const teacherWs = await request(app)
        .get('/api/v1/staff/teacher/timetable/workspace')
        .set('Authorization', `Bearer ${priyaToken}`);
      expect(teacherWs.status).toBe(200);
      expect(teacherWs.body.data.publishedVersionNumber).toBe(2);
      expect(teacherWs.body.data.slots.length).toBeGreaterThan(0);

      // Find a fresh conflict-free swap pair in 8-A on newly published v2 & submit -> approve!
      const v2Entries = publishV2.body.data.entries as Array<{
        classSectionId: string;
        day: string;
        periodNumber: number;
        teacherEmployeeId: string;
        isDoublePeriodContinuation?: boolean;
      }>;
      const priya8A = v2Entries.find(
        (e) => e.classSectionId === '8-A' && e.teacherEmployeeId === 'EMP-TCH-104'
      );
      const colleague8A = v2Entries.find(
        (e) =>
          e.classSectionId === '8-A' &&
          e.teacherEmployeeId !== 'EMP-TCH-104' &&
          !e.isDoublePeriodContinuation &&
          !v2Entries.some(
            (x) => x.teacherEmployeeId === 'EMP-TCH-104' && x.day === e.day && x.periodNumber === e.periodNumber
          ) &&
          Boolean(priya8A) &&
          !v2Entries.some(
            (x) =>
              x.teacherEmployeeId === e.teacherEmployeeId &&
              x.day === priya8A!.day &&
              x.periodNumber === priya8A!.periodNumber
          )
      );
      expect(priya8A).toBeDefined();
      expect(colleague8A).toBeDefined();

      const swapCreate = await request(app)
        .post('/api/v1/staff/teacher/timetable/swaps')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({
          classSectionId: '8-A',
          fromDay: priya8A!.day,
          fromPeriod: priya8A!.periodNumber,
          targetTeacherEmployeeId: colleague8A!.teacherEmployeeId,
          targetDay: colleague8A!.day,
          targetPeriod: colleague8A!.periodNumber,
          reason: 'Mathematics diagnostic assessment morning adjustment.',
        });
      expect(swapCreate.status).toBe(201);
      expect(swapCreate.body.data.hasConflict).toBe(false);

      const swapApprove = await request(app)
        .post(`/api/v1/staff/timetable/swaps/${swapCreate.body.data.id}/review`)
        .set('Authorization', `Bearer ${prnToken}`)
        .send({ decision: 'Approved', comment: 'Verified conflict-free exchange.' });
      expect(swapApprove.status).toBe(200);
      expect(swapApprove.body.data.status).toBe('Approved');

      // Substitute Teacher Assignment on an active slot of Dr. Vikram Joshi (Science HOD)
      const hodSlot = publishV2.body.data.entries.find(
        (e: { teacherEmployeeId: string }) => e.teacherEmployeeId === 'EMP-TCH-112'
      );
      expect(hodSlot).toBeDefined();

      const candRes = await request(app)
        .get('/api/v1/staff/timetable/substitutes/candidates')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({
          absentTeacherEmployeeId: 'EMP-TCH-112',
          day: hodSlot.day,
          periodNumber: hodSlot.periodNumber,
          date: '2026-11-28',
          department: hodSlot.department,
        });
      expect(candRes.status).toBe(200);
      const freeCandidate = (candRes.body.data as Array<{ employeeId: string; isFreeAtSlot: boolean }>).find(
        (c) => c.isFreeAtSlot
      );
      expect(freeCandidate).toBeDefined();

      const subCreate = await request(app)
        .post('/api/v1/staff/timetable/substitutes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          date: '2026-11-28',
          day: hodSlot.day,
          periodNumber: hodSlot.periodNumber,
          classSectionId: hodSlot.classSectionId,
          absentTeacherEmployeeId: 'EMP-TCH-112',
          substituteTeacherEmployeeId: freeCandidate!.employeeId,
          reason: 'Attending state Science symposium',
        });
      expect(subCreate.status).toBe(201);

      // Principal Emergency Override on Published v2 updates portal cleanly
      const emgRes = await request(app)
        .post(`/api/v1/staff/timetable/central/versions/${v2Id}/emergency-override`)
        .set('Authorization', `Bearer ${prnToken}`)
        .send({
          day: 'Friday',
          periodNumber: 1,
          classSectionId: '8-A',
          subjectCode: 'LDR-801',
          subjectName: 'Special Principal Assembly & Workshop',
          teacherEmployeeId: 'EMP-PRN-001',
          teacherName: 'Dr. Rajeshwar Rao',
          room: 'Rm 204',
          reason: 'Board exam preparedness briefing',
        });
      expect(emgRes.status).toBe(200);
      expect(emgRes.body.data.emergencyNote).toBe('Board exam preparedness briefing');
    });
  });
});
