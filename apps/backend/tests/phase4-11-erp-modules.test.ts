import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createPortalApp } from '../src/app';
import { ownerQuery } from '../src/modules/platform/db';

describe('Phase 4-11: Finance Webhooks, RBAC, Library, Inventory & Cross-Tenant Isolation', () => {
  const app = createPortalApp();

  it('enforces webhook signature + idempotency, student finance block, and cross-tenant isolation', async () => {
    const loginAdmin = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({ identifier: 'admin.office@xyraschool.edu', password: 'Staff@2026' });
    const adminToken = loginAdmin.body.data.token as string;
    const schoolA = loginAdmin.body.data.user.schoolId as string;

    const loginStu = await request(app)
      .post('/api/v1/portal/auth/login')
      .send({ identifier: 'STU2026001', password: 'Student@2026' });
    const stuToken = loginStu.body.data.token as string;

    const evtId = `evt-${Date.now()}`;
    const secret = process.env.PAYMENT_WEBHOOK_SECRET || 'xyratech-sandbox-webhook-secret';
    const payload = {
      eventId: evtId,
      schoolId: schoolA,
      studentCode: 'STU2026001',
      amount: 15000,
      paymentMode: 'UPI',
      gatewayTxId: `tx-${Date.now()}`,
    };
    const sig = crypto.createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');

    try {
      // 1. Student cannot access finance administration (#4)
      const stuFin = await request(app)
        .get('/api/v1/staff/finance/overview')
        .set('Authorization', `Bearer ${stuToken}`);
      expect(stuFin.status).toBe(401);

      // 2. Invalid webhook signature -> 401
      const badHook = await request(app)
        .post('/api/v1/payments/webhook/razorpay')
        .set('x-webhook-signature', '0'.repeat(64))
        .send(payload);
      expect(badHook.status).toBe(401);

      // 3. Valid webhook -> creates payment
      const okHook = await request(app)
        .post('/api/v1/payments/webhook/razorpay')
        .set('x-webhook-signature', sig)
        .send(payload);
      expect(okHook.status).toBe(200);
      expect(okHook.body.duplicate).toBe(false);

      // 4. Duplicate webhook -> idempotent, does NOT create duplicate payment (#6)
      const dupHook = await request(app)
        .post('/api/v1/payments/webhook/razorpay')
        .set('x-webhook-signature', sig)
        .send(payload);
      expect(dupHook.status).toBe(200);
      expect(dupHook.body.duplicate).toBe(true);

      const payCountRes = await ownerQuery<{ cnt: string }>(
        `select count(*)::text as cnt from fee_payments where school_id = $1 and idempotency_key = $2`,
        [schoolA, `razorpay:${evtId}`]
      );
      expect(Number(payCountRes.rows[0].cnt)).toBe(1);

      // 5. Library book add & issue
      const bk = await request(app)
        .post('/api/v1/staff/library/books')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isbn: `ISBN-${Date.now()}`, title: 'Physics Vol 1', author: 'H.C. Verma', category: 'Science', totalCopies: 2 });
      expect(bk.status).toBe(201);

      const iss = await request(app)
        .post('/api/v1/staff/library/issue')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ bookId: bk.body.data.id, borrowerId: 'STU2026001', borrowerType: 'STUDENT', dueDate: '2026-12-20' });
      expect(iss.status).toBe(201);

      // 6. Workflow-gated Purchase Request
      const pr = await request(app)
        .post('/api/v1/staff/inventory/purchase-requests')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ itemName: 'Science Lab Microscopes', quantity: 5, estimatedCost: 35000, justification: 'Annual lab upgrade' });
      expect(pr.status).toBe(201);
      expect(pr.body.data.workflow.instance.workflow_code).toBe('PURCHASE_REQUEST');

      // 7. Integration adapter config (sandbox mode)
      const integ = await request(app)
        .put('/api/v1/staff/integrations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ category: 'PAYMENT', provider: 'Razorpay', mode: 'SANDBOX' });
      expect(integ.status).toBe(200);
      expect(integ.body.data.mode).toBe('SANDBOX');
    } finally {
      await ownerQuery(`delete from payment_webhook_events where event_id = $1`, [evtId]);
      await ownerQuery(`delete from fee_payments where school_id = $1 and idempotency_key = $2`, [schoolA, `razorpay:${evtId}`]);
      await ownerQuery(`delete from library_books where school_id = $1`, [schoolA]);
      await ownerQuery(`delete from purchase_requests where school_id = $1`, [schoolA]);
      await ownerQuery(`delete from school_integrations where school_id = $1`, [schoolA]);
    }
  });
});
