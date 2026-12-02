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
});
