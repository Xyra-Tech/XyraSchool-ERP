import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createPortalApp } from '../src/app';
import { createPlatformApp } from '../src/modules/platform/app';
import { ownerQuery } from '../src/modules/platform/db';
import { hashPassword, randomToken, sha256 } from '../src/modules/platform/security';

describe('School Branding, Subscription Entitlements & Billing', () => {
  const app = createPortalApp();
  const platformApp = createPlatformApp();

  it('isolates school branding, enforces plan & override entitlements on APIs, and handles subscription lifecycle', async () => {
    // Create temporary platform admin session for Super Admin API calls
    const adminRes = await ownerQuery<{ id: string }>(
      `select id::text from platform_admins where is_active = true limit 1`
    );
    const adminId = adminRes.rows[0].id;
    const platToken = randomToken();
    await ownerQuery(
      `insert into platform_sessions (admin_id, token_hash, expires_at) values ($1, $2, now() + interval '1 hour')`,
      [adminId, sha256(platToken)]
    );

    const codeA = `GV-${Date.now()}`;
    const emailA = `admin.${Date.now()}@greenvalley.edu`;
    const pw = 'SchoolAdmin@2026';

    const schoolRes = await ownerQuery<{ id: string }>(
      `insert into schools (
         code, name, display_name, primary_color, secondary_color, tagline,
         status, email, phone, address_line, city, state, postal_code,
         principal_name, principal_email, contact_person_name, contact_person_email,
         academic_year_label, plan_code, created_by
       )
       values ($1, 'Green Valley Matriculation Higher Secondary School', 'Green Valley MHSS', '#15803d', '#052e16', 'Grow with Wisdom',
               'ACTIVE', $2, '9876500001', '12 Park Rd', 'Chennai', 'TN', '600001',
               'Dr. Kavitha', $2, 'Admin GV', $2, '2026-2027', 'STARTER', $3)
       returning id::text`,
      [codeA, emailA, adminId]
    );
    const schoolId = schoolRes.rows[0].id;

    await ownerQuery(
      `insert into subscriptions (school_id, plan_code, status, payment_status) values ($1, 'STARTER', 'ACTIVE', 'PAID')`,
      [schoolId]
    );
    await ownerQuery(
      `insert into school_users (school_id, email, full_name, password_hash, status, is_school_admin, role)
       values ($1, $2, 'Green Valley Admin', $3, 'ACTIVE', true, 'ADMINISTRATIVE_STAFF')`,
      [schoolId, emailA, hashPassword(pw)]
    );

    try {
      // 1. Staff login resolves Green Valley's own branding + STARTER plan entitlements
      const loginRes = await request(app)
        .post('/api/v1/staff/auth/login')
        .send({ identifier: emailA, password: pw });
      expect(loginRes.status).toBe(200);
      const staffToken = loginRes.body.data.token as string;

      const ctxRes = await request(app)
        .get('/api/v1/staff/school-context')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(ctxRes.status).toBe(200);
      expect(ctxRes.body.data.branding.displayName).toBe('Green Valley MHSS');
      expect(ctxRes.body.data.branding.primaryColor).toBe('#15803d');
      expect(ctxRes.body.data.branding.platformAttribution).toContain('XyraTech');
      expect(ctxRes.body.data.featureMap['finance.fees']).toBe(true);
      expect(ctxRes.body.data.featureMap['library.manage']).toBe(false);

      // 2. STARTER plan blocks library API on backend (403 FEATURE_DISABLED)
      const blockedLib = await request(app)
        .get('/api/v1/staff/library/books')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(blockedLib.status).toBe(403);
      expect(blockedLib.body.code).toBe('FEATURE_DISABLED');

      // 3. Super Admin grants individual override for library.manage -> immediately unlocked!
      const ovrRes = await request(platformApp)
        .put(`/api/v1/platform/schools/${schoolId}/overrides`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({ featureKey: 'library.manage', enabled: true, reason: 'Pilot library access' });
      expect(ovrRes.status).toBe(200);
      expect(ovrRes.body.data.featureMap['library.manage']).toBe(true);

      const allowedLib = await request(app)
        .get('/api/v1/staff/library/books')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(allowedLib.status).toBe(200);

      // 4. Super Admin suspends subscription -> modules locked, data preserved, warning shown
      const suspRes = await request(platformApp)
        .patch(`/api/v1/platform/schools/${schoolId}/subscription`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({ status: 'SUSPENDED', paymentStatus: 'OVERDUE' });
      expect(suspRes.status).toBe(200);
      expect(suspRes.body.data.warning).toBeTruthy();

      const lockedLib = await request(app)
        .get('/api/v1/staff/library/books')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(lockedLib.status).toBe(403);

      // 5. Issue invoice & record payment -> reactivates subscription
      const invRes = await request(platformApp)
        .post(`/api/v1/platform/schools/${schoolId}/invoices`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({ planCode: 'STARTER', amount: 4999, discountAmount: 500, dueDate: '2026-12-31' });
      expect(invRes.status).toBe(201);

      const payRes = await request(platformApp)
        .post(`/api/v1/platform/schools/${schoolId}/payments`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({
          invoiceId: invRes.body.data.id,
          amount: 4499,
          provider: 'RAZORPAY',
          idempotencyKey: `sub-pay-${Date.now()}`,
        });
      expect(payRes.status).toBe(201);

      const reactivatedCtx = await request(app)
        .get('/api/v1/staff/school-context')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(reactivatedCtx.body.data.subscription.status).toBe('ACTIVE');
    } finally {
      await ownerQuery(`delete from platform_sessions where token_hash = $1`, [sha256(platToken)]);
      await ownerQuery(`delete from school_sessions where school_id = $1`, [schoolId]);
      await ownerQuery(`delete from schools where id = $1`, [schoolId]);
    }
  });
});
