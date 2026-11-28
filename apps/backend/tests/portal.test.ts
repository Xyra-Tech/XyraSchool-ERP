import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createPortalApp, createPortalStateStore } from '../src/app';
import type { Express } from 'express';

async function loginAs(
  app: Express,
  identifier: string,
  password: string,
  rememberMe = false
) {
  return request(app)
    .post('/api/v1/portal/auth/login')
    .send({ identifier, password, rememberMe });
}

describe('XyraTech Parent & Student Portal API', () => {
  let app: Express;

  beforeEach(() => {
    const store = createPortalStateStore();
    app = createPortalApp(store);
  });

  describe('Unified Authentication & Session Management', () => {
    it('auto-detects PARENT across email, mobile, and username without pre-login role selection', async () => {
      const byEmail = await loginAs(app, 'parent@xyraschool.edu', 'Parent@2026');
      expect(byEmail.status).toBe(200);
      expect(byEmail.body.success).toBe(true);
      expect(byEmail.body.data.user.role).toBe('PARENT');
      expect(byEmail.body.data.user.linkedStudentIds).toEqual(['STU2026001', 'STU2026014']);

      const byMobile = await loginAs(app, '9845032110', 'Parent@2026');
      expect(byMobile.status).toBe(200);
      expect(byMobile.body.data.user.id).toBe('PAR-001');

      const byUsername = await loginAs(app, 'lakshmi.kumar', 'Parent@2026', true);
      expect(byUsername.status).toBe(200);
      expect(byUsername.body.data.rememberMe).toBe(true);
      expect(new Date(byUsername.body.data.expiresAt).getTime()).toBeGreaterThan(
        new Date(byEmail.body.data.expiresAt).getTime()
      );
    });

    it('auto-detects STUDENT across admission number, email, and mobile', async () => {
      const byAdm = await loginAs(app, 'STU2026001', 'Student@2026');
      expect(byAdm.status).toBe(200);
      expect(byAdm.body.data.user.role).toBe('STUDENT');
      expect(byAdm.body.data.user.id).toBe('USR-STU-001');

      const byEmail = await loginAs(app, 'aarav.kumar@student.xyraschool.edu', 'Student@2026');
      expect(byEmail.status).toBe(200);
      expect(byEmail.body.data.user.role).toBe('STUDENT');

      const byMobile = await loginAs(app, '9876511220', 'Student@2026');
      expect(byMobile.status).toBe(200);
      expect(byMobile.body.data.user.role).toBe('STUDENT');
    });

    it('rejects invalid credentials and revokes token cleanly on logout', async () => {
      const missing = await request(app).post('/api/v1/portal/auth/login').send({ identifier: 'a', password: '' });
      expect(missing.status).toBe(422);

      const wrong = await loginAs(app, 'parent@xyraschool.edu', 'WrongPass!');
      expect(wrong.status).toBe(401);

      const unauth = await request(app).get('/api/v1/portal/auth/me');
      expect(unauth.status).toBe(401);

      const login = await loginAs(app, 'parent@xyraschool.edu', 'Parent@2026');
      const token = login.body.data.token as string;

      const meOk = await request(app)
        .get('/api/v1/portal/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(meOk.status).toBe(200);
      expect(meOk.body.data.id).toBe('PAR-001');

      const logout = await request(app)
        .post('/api/v1/portal/auth/logout')
        .set('Authorization', `Bearer ${token}`);
      expect(logout.status).toBe(200);

      const meRevoked = await request(app)
        .get('/api/v1/portal/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(meRevoked.status).toBe(401);
    });

    it('supports forgot password -> OTP verification -> password reset', async () => {
      const unknown = await request(app)
        .post('/api/v1/portal/auth/forgot-password')
        .send({ identifier: 'unknown@example.com' });
      expect(unknown.status).toBe(404);

      const forgot = await request(app)
        .post('/api/v1/portal/auth/forgot-password')
        .send({ identifier: 'parent@xyraschool.edu' });
      expect(forgot.status).toBe(200);
      expect(forgot.body.data.devVerificationCodeHint).toBe('482910');

      const badOtp = await request(app)
        .post('/api/v1/portal/auth/verify-otp')
        .send({ identifier: 'parent@xyraschool.edu', otp: '000000' });
      expect(badOtp.status).toBe(400);

      const unverifiedReset = await request(app)
        .post('/api/v1/portal/auth/reset-password')
        .send({ identifier: 'parent@xyraschool.edu', otp: '482910', newPassword: 'NewParent@2026' });
      expect(unverifiedReset.status).toBe(400);

      const verifyOk = await request(app)
        .post('/api/v1/portal/auth/verify-otp')
        .send({ identifier: 'parent@xyraschool.edu', otp: '482910' });
      expect(verifyOk.status).toBe(200);

      const resetOk = await request(app)
        .post('/api/v1/portal/auth/reset-password')
        .send({ identifier: 'parent@xyraschool.edu', otp: '482910', newPassword: 'NewParent@2026' });
      expect(resetOk.status).toBe(200);

      const oldLogin = await loginAs(app, 'parent@xyraschool.edu', 'Parent@2026');
      expect(oldLogin.status).toBe(401);

      const newLogin = await loginAs(app, 'parent@xyraschool.edu', 'NewParent@2026');
      expect(newLogin.status).toBe(200);
    });
  });

  describe('Parent Multi-Child Access & Isolation', () => {
    it('allows parent to view all linked children and switch between their bundles without exposing internal admin records', async () => {
      const login = await loginAs(app, 'parent@xyraschool.edu', 'Parent@2026');
      const token = login.body.data.token as string;

      const childrenRes = await request(app)
        .get('/api/v1/portal/parent/children')
        .set('Authorization', `Bearer ${token}`);
      expect(childrenRes.status).toBe(200);
      expect(childrenRes.body.data).toHaveLength(2);
      expect(childrenRes.body.data.map((c: { studentId: string }) => c.studentId)).toEqual([
        'STU2026001',
        'STU2026014',
      ]);

      const child1 = await request(app)
        .get('/api/v1/portal/students/STU2026001/bundle')
        .set('Authorization', `Bearer ${token}`);
      expect(child1.status).toBe(200);
      expect(child1.body.data.student.admissionNumber).toBe('STU2026001');
      expect(child1.body.data.fees).toBeDefined();
      expect(child1.body.data.communications).toBeDefined();
      expect(child1.body.data.restrictedInternal).toBeUndefined();
      expect(child1.body.data.student.restrictedInternal).toBeUndefined();

      const child2 = await request(app)
        .get('/api/v1/portal/students/STU2026014/bundle')
        .set('Authorization', `Bearer ${token}`);
      expect(child2.status).toBe(200);
      expect(child2.body.data.student.fullName).toBe('Diya Kumar');
      expect(child2.body.data.fees).toBeDefined();
      expect(child2.body.data.restrictedInternal).toBeUndefined();
    });

    it('blocks parent from accessing unlinked student STU2026999 across all endpoints', async () => {
      const login = await loginAs(app, 'parent@xyraschool.edu', 'Parent@2026');
      const token = login.body.data.token as string;

      const bundleRes = await request(app)
        .get('/api/v1/portal/students/STU2026999/bundle')
        .set('Authorization', `Bearer ${token}`);
      expect(bundleRes.status).toBe(403);
      expect(bundleRes.body.code).toBe('FORBIDDEN_STUDENT_ACCESS');

      const feesRes = await request(app)
        .get('/api/v1/portal/students/STU2026999/fees')
        .set('Authorization', `Bearer ${token}`);
      expect(feesRes.status).toBe(403);

      const commGet = await request(app)
        .get('/api/v1/portal/students/STU2026999/communications')
        .set('Authorization', `Bearer ${token}`);
      expect(commGet.status).toBe(403);

      const commPost = await request(app)
        .post('/api/v1/portal/communications')
        .set('Authorization', `Bearer ${token}`)
        .send({
          studentId: 'STU2026999',
          recipientName: 'Principal',
          subject: 'Unauthorized probe',
          body: 'Attempting cross-student message write',
        });
      expect(commPost.status).toBe(403);
    });
  });

  describe('Student Role Isolation & Projection', () => {
    it('blocks student from parent, financial, communication, and other-student endpoints', async () => {
      const login = await loginAs(app, 'STU2026001', 'Student@2026');
      const token = login.body.data.token as string;

      const parentChildren = await request(app)
        .get('/api/v1/portal/parent/children')
        .set('Authorization', `Bearer ${token}`);
      expect(parentChildren.status).toBe(403);
      expect(parentChildren.body.code).toBe('FORBIDDEN_ROLE');

      const fees = await request(app)
        .get('/api/v1/portal/students/STU2026001/fees')
        .set('Authorization', `Bearer ${token}`);
      expect(fees.status).toBe(403);
      expect(fees.body.code).toBe('FORBIDDEN_ROLE');

      const comms = await request(app)
        .get('/api/v1/portal/students/STU2026001/communications')
        .set('Authorization', `Bearer ${token}`);
      expect(comms.status).toBe(403);

      const sendComm = await request(app)
        .post('/api/v1/portal/communications')
        .set('Authorization', `Bearer ${token}`)
        .send({
          studentId: 'STU2026001',
          recipientName: 'Class Teacher',
          subject: 'Test',
          body: 'Student should not access parent communication',
        });
      expect(sendComm.status).toBe(403);

      const siblingBundle = await request(app)
        .get('/api/v1/portal/students/STU2026014/bundle')
        .set('Authorization', `Bearer ${token}`);
      expect(siblingBundle.status).toBe(403);
      expect(siblingBundle.body.code).toBe('FORBIDDEN_STUDENT_ACCESS');
    });

    it('redacts fees, communications, fee notifications, and internal notes from student responses', async () => {
      const studentLogin = await loginAs(app, 'STU2026001', 'Student@2026');
      const studentToken = studentLogin.body.data.token as string;

      const studentBundle = await request(app)
        .get('/api/v1/portal/students/STU2026001/bundle')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(studentBundle.status).toBe(200);
      expect(studentBundle.body.data.student.admissionNumber).toBe('STU2026001');
      expect(studentBundle.body.data.fees).toBeUndefined();
      expect(studentBundle.body.data.communications).toBeUndefined();
      expect(studentBundle.body.data.restrictedInternal).toBeUndefined();

      const studentNotifs = await request(app)
        .get('/api/v1/portal/notifications')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(studentNotifs.status).toBe(200);
      const studentCategories = studentNotifs.body.data.map((n: { category: string }) => n.category);
      expect(studentCategories).not.toContain('Fees');
      expect(
        studentNotifs.body.data.some((n: { studentId?: string }) => n.studentId === 'STU2026014')
      ).toBe(false);

      const parentLogin = await loginAs(app, 'parent@xyraschool.edu', 'Parent@2026');
      const parentNotifs = await request(app)
        .get('/api/v1/portal/notifications')
        .set('Authorization', `Bearer ${parentLogin.body.data.token}`);
      expect(parentNotifs.status).toBe(200);
      expect(parentNotifs.body.data.some((n: { category: string }) => n.category === 'Fees')).toBe(
        true
      );
      expect(
        parentNotifs.body.data.some((n: { studentId?: string }) => n.studentId === 'STU2026014')
      ).toBe(true);
    });
  });

  describe('Interactive Portal Workflows', () => {
    it('persists homework submission, parent messaging, announcement read state, and notifications', async () => {
      const studentLogin = await loginAs(app, 'STU2026001', 'Student@2026');
      const studentToken = studentLogin.body.data.token as string;

      const hwRes = await request(app)
        .post('/api/v1/portal/students/STU2026001/homework/hw-1/submit')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          submissionNote: 'Solved all 15 linear equation problems and attached workings.',
          fileName: 'Aarav_Math_4_2.pdf',
        });
      expect(hwRes.status).toBe(200);
      expect(hwRes.body.data.status).toBe('Submitted');
      expect(hwRes.body.data.submittedFileName).toBe('Aarav_Math_4_2.pdf');

      const annRes = await request(app)
        .patch('/api/v1/portal/announcements/ann-1/read')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ isRead: true });
      expect(annRes.status).toBe(200);
      expect(annRes.body.data.isRead).toBe(true);

      const notifRes = await request(app)
        .patch('/api/v1/portal/notifications/notif-1/read')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(notifRes.status).toBe(200);
      expect(notifRes.body.data.isRead).toBe(true);

      const parentLogin = await loginAs(app, 'parent@xyraschool.edu', 'Parent@2026');
      const parentToken = parentLogin.body.data.token as string;

      const msgRes = await request(app)
        .post('/api/v1/portal/communications')
        .set('Authorization', `Bearer ${parentToken}`)
        .send({
          studentId: 'STU2026001',
          recipientName: 'Mrs. Priya Sharma',
          subject: 'PTM Slot Confirmation',
          body: 'Confirming our attendance at 10:15 AM on Saturday.',
        });
      expect(msgRes.status).toBe(201);
      expect(msgRes.body.data.deliveryStatus).toBe('Sent');
      expect(msgRes.body.data.senderName).toBe('Lakshmi Kumar');
    });
  });
});
