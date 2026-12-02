import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createPortalApp } from '../src/app';
import { createPlatformApp } from '../src/modules/platform/app';
import { ownerQuery } from '../src/modules/platform/db';
import { hashPassword, verifyPassword } from '../src/modules/platform/security';

describe('Phase 0 & Phase 1: Auth Integration, Tenant Isolation & Central Workflow Engine', () => {
  const app = createPortalApp();
  const platformApp = createPlatformApp();

  it('allows a Super Admin provisioned school_users admin to authenticate via /api/v1/staff/auth/login and blocks inactive accounts', async () => {
    // Ensure a test school + active school_user exist in PostgreSQL
    const schoolCode = `TST-${Date.now()}`;
    const email = `admin.${Date.now()}@testschool.edu`;
    const pw = 'SchoolAdmin@2026';

    const schoolRes = await ownerQuery<{ id: string }>(
      `insert into schools (
         code, name, status, email, phone, address_line, city, state, postal_code,
         principal_name, principal_email, contact_person_name, contact_person_email,
         academic_year_label, plan_code, created_by
       )
       values ($1, $2, 'ACTIVE', $3, '9876543210', '100 Main St', 'Bengaluru', 'Karnataka', '560001',
               'Dr Principal', $3, 'Test Admin', $3, '2026-2027', 'ENTERPRISE', null)
       returning id::text`,
      [schoolCode, 'Test Parity Academy', email]
    );
    const schoolId = schoolRes.rows[0].id;

    const userRes = await ownerQuery<{ id: string }>(
      `insert into school_users (school_id, email, full_name, password_hash, status, is_school_admin, role)
       values ($1, $2, 'Test School Admin', $3, 'ACTIVE', true, 'ADMINISTRATIVE_STAFF') returning id::text`,
      [schoolId, email, hashPassword(pw)]
    );
    const userId = userRes.rows[0].id;

    try {
      // 1. Login via real staff login endpoint
      const loginRes = await request(app)
        .post('/api/v1/staff/auth/login')
        .send({ identifier: email, password: pw, rememberMe: false });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.user.schoolId).toBe(schoolId);
      const token = loginRes.body.data.token as string;

      // 1b. School-managed staff accounts are written to school_users and can log in after restart.
      const teacherEmail = `teacher.${Date.now()}@testschool.edu`;
      const teacherUsername = `teacher${Date.now()}`;
      const teacherPassword = 'TeacherSecure@2026!';
      const createTeacher = await request(app)
        .post('/api/v1/staff/admin/accounts')
        .set('Authorization', `Bearer ${token}`)
        .send({
          accountKind: 'STAFF',
          fullName: 'Persistent Test Teacher',
          email: teacherEmail,
          mobile: '9876543211',
          username: teacherUsername,
          password: teacherPassword,
          staffRole: 'TEACHER',
          department: 'Science',
        });
      expect(createTeacher.status).toBe(201);
      expect(createTeacher.body.data.persisted).toBe(true);
      const teacherId = createTeacher.body.data.account.id as string;
      const persistedTeacher = await ownerQuery<{ password_hash: string; status: string }>(
        `select password_hash, status from school_users where id = $1 and school_id = $2`,
        [teacherId, schoolId]
      );
      expect(persistedTeacher.rows[0]?.status).toBe('ACTIVE');
      expect(verifyPassword(teacherPassword, persistedTeacher.rows[0]?.password_hash || '')).toBe(true);

      const listedAccounts = await request(app)
        .get('/api/v1/staff/admin/accounts')
        .set('Authorization', `Bearer ${token}`);
      expect(listedAccounts.status).toBe(200);
      expect(listedAccounts.body.data.some((a: any) => a.id === teacherId)).toBe(true);

      const teacherLogin = await request(app)
        .post('/api/v1/staff/auth/login')
        .send({ identifier: teacherUsername, password: teacherPassword, rememberMe: false });
      expect(teacherLogin.status).toBe(200);
      const teacherSession = teacherLogin.body.data.token as string;

      const resetTeacherPassword = await request(app)
        .post(`/api/v1/staff/admin/accounts/${teacherId}/reset-password`)
        .set('Authorization', `Bearer ${token}`)
        .send({ newPassword: 'TeacherReset@2026!' });
      expect(resetTeacherPassword.status).toBe(200);
      const revokedTeacherSession = await request(app)
        .get('/api/v1/staff/workflow/my-work')
        .set('Authorization', `Bearer ${teacherSession}`);
      expect(revokedTeacherSession.status).toBe(401);

      // 2. School admin cannot access Super Admin platform APIs (#8)
      const platRes = await request(platformApp)
        .get('/api/v1/platform/schools')
        .set('Authorization', `Bearer ${token}`);
      expect(platRes.status).toBe(401);

      // 3. Submit a workflow instance via central workflow engine (persisted in PostgreSQL with RLS)
      const wfSub = await request(app)
        .post('/api/v1/staff/workflow/instances')
        .set('Authorization', `Bearer ${token}`)
        .send({
          workflowCode: 'PARENT_SERVICE_REQUEST',
          entityType: 'SERVICE_REQUEST',
          entityId: 'SR-001',
          title: 'Bonafide Certificate Request',
          summary: 'Need bonafide for passport renewal',
        });
      expect(wfSub.status).toBe(201);
      const taskId = wfSub.body.data.task.id as string;
      const instanceId = wfSub.body.data.instance.id as string;

      // 4. Reject without reason -> 422 REASON_REQUIRED
      const badReject = await request(app)
        .post(`/api/v1/staff/workflow/tasks/${taskId}/act`)
        .set('Authorization', `Bearer ${token}`)
        .send({ action: 'REJECT', reason: '' });
      expect(badReject.status).toBe(422);

      // 5. Reject WITH reason -> succeeds & preserves immutable history (#5)
      const okReject = await request(app)
        .post(`/api/v1/staff/workflow/tasks/${taskId}/act`)
        .set('Authorization', `Bearer ${token}`)
        .send({ action: 'REJECT', reason: 'Missing parent ID proof' });
      expect(okReject.status).toBe(200);
      expect(okReject.body.data.status).toBe('REJECTED');

      // 6. Duplicate action on same task -> 409 DUPLICATE_WORKFLOW_ACTION
      const dupAct = await request(app)
        .post(`/api/v1/staff/workflow/tasks/${taskId}/act`)
        .set('Authorization', `Bearer ${token}`)
        .send({ action: 'APPROVE' });
      expect(dupAct.status).toBe(409);

      // 7. Verify immutable history is preserved
      const histRes = await request(app)
        .get(`/api/v1/staff/workflow/instances/${instanceId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(histRes.status).toBe(200);
      expect(histRes.body.data.history.length).toBeGreaterThanOrEqual(2);

      // 8. Suspend account -> protected API immediately rejects (#9)
      await ownerQuery(`update school_users set status = 'SUSPENDED' where id = $1`, [userId]);
      const blockedRes = await request(app)
        .get('/api/v1/staff/workflow/my-work')
        .set('Authorization', `Bearer ${token}`);
      expect(blockedRes.status).toBe(403);
    } finally {
      await ownerQuery(`delete from school_sessions where school_id = $1`, [schoolId]);
      await ownerQuery(`delete from workflow_instances where school_id = $1`, [schoolId]);
      await ownerQuery(`delete from workflow_definitions where school_id = $1`, [schoolId]);
      await ownerQuery(`delete from erp_notifications where school_id = $1`, [schoolId]);
      await ownerQuery(`delete from erp_audit_logs where school_id = $1`, [schoolId]);
      await ownerQuery(`delete from schools where id = $1`, [schoolId]);
    }
  });
});
