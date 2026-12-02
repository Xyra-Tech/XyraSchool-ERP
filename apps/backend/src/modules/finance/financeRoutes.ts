import crypto from 'node:crypto';
import { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { withSchoolDb } from '../../services/erpDb';
import { requireFeatureEntitlement, resolveSchoolEntitlements } from '../../services/entitlementService';
import { recordDbAudit, submitWorkflowInstance } from '../workflow/workflowService';

const FeeStructureSchema = z.object({
  classSectionId: z.string().min(1),
  category: z.string().min(2).max(120),
  amount: z.number().min(0),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lateFeePerDay: z.number().min(0).default(0),
});

const PaymentRecordSchema = z.object({
  studentCode: z.string().min(2),
  amount: z.number().positive(),
  paymentMode: z.enum(['CASH', 'CHEQUE', 'BANK_TRANSFER', 'UPI', 'CARD', 'NETBANKING']),
  idempotencyKey: z.string().min(4).max(120),
  notes: z.string().max(400).optional(),
});

const RefundRequestSchema = z.object({
  paymentId: z.string().uuid(),
  studentCode: z.string().min(2),
  amount: z.number().positive(),
  reason: z.string().min(5).max(500),
});

const CurriculumSchema = z.object({
  classSectionId: z.string().min(1),
  subjectCode: z.string().min(2),
  subjectName: z.string().min(2),
  unitTitle: z.string().min(3),
  learningOutcomes: z.string().min(5),
  completionPct: z.number().int().min(0).max(100),
});

const WebhookSchema = z.object({
  eventId: z.string().min(4),
  schoolId: z.string().min(2),
  studentCode: z.string().min(2),
  amount: z.number().positive(),
  paymentMode: z.enum(['UPI', 'CARD', 'NETBANKING']).default('UPI'),
  gatewayTxId: z.string().min(4),
});

export function registerFinanceAndCurriculumRoutes(
  app: Express,
  requireStaffAuth: (req: Request, res: Response, next: NextFunction) => void
) {
  const requireFinanceAccess = (req: Request, res: Response, next: NextFunction) => {
    const u = req.staffUser;
    if (!u) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }
    if (u.role === 'PRINCIPAL' || u.role === 'MANAGEMENT' || u.permissions.canManageFees) {
      next();
      return;
    }
    res.status(403).json({
      success: false,
      code: 'FORBIDDEN_FINANCE',
      message: 'Finance administration is restricted to Principal, Management, and Finance Staff.',
    });
  };

  // Finance overview, daily cashbook & reconciliation
  app.get('/api/v1/staff/finance/overview', requireStaffAuth, requireFeatureEntitlement('finance.fees', { allowReadInOverdue: true }), requireFinanceAccess, async (req, res) => {
    const actor = req.staffUser!;
    try {
      const data = await withSchoolDb(actor.schoolId, async (client) => {
        const [structRes, payRes, refRes] = await Promise.all([
          client.query(`select * from fee_structures where school_id = $1 order by due_date asc`, [actor.schoolId]),
          client.query(`select * from fee_payments where school_id = $1 order by paid_at desc limit 200`, [actor.schoolId]),
          client.query(`select * from fee_refunds where school_id = $1 order by created_at desc limit 100`, [actor.schoolId]),
        ]);
        const payments = payRes.rows;
        const totalCollected = payments
          .filter((p) => p.status === 'CAPTURED')
          .reduce((acc, p) => acc + Number(p.amount), 0);
        const byMode: Record<string, number> = {};
        for (const p of payments) {
          if (p.status === 'CAPTURED') {
            byMode[p.payment_mode] = (byMode[p.payment_mode] || 0) + Number(p.amount);
          }
        }
        return {
          structures: structRes.rows,
          payments,
          refunds: refRes.rows,
          summary: {
            totalCollected,
            paymentCount: payments.length,
            byMode,
            pendingRefunds: refRes.rows.filter((r) => r.status === 'PENDING').length,
          },
        };
      });
      res.json({ success: true, data });
    } catch (err) {
      console.error('[finance] overview error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to load finance overview' });
    }
  });

  app.post('/api/v1/staff/finance/structures', requireStaffAuth, requireFeatureEntitlement('finance.fees', { mutating: true }), requireFinanceAccess, async (req, res) => {
    const actor = req.staffUser!;
    const parsed = FeeStructureSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid fee structure' });
      return;
    }
    const d = parsed.data;
    try {
      const row = await withSchoolDb(actor.schoolId, async (client) => {
        const ins = await client.query(
          `insert into fee_structures (school_id, academic_year, class_section_id, category, amount, due_date, late_fee_per_day)
           values ($1, $2, $3, $4, $5, $6::date, $7) returning *`,
          [actor.schoolId, actor.academicYear, d.classSectionId, d.category, d.amount, d.dueDate, d.lateFeePerDay]
        );
        await recordDbAudit(client, actor, {
          category: 'Finance',
          action: 'FEE_STRUCTURE_CREATED',
          targetType: 'FeeStructure',
          targetId: ins.rows[0].id,
          newValue: `${d.classSectionId} ${d.category} ₹${d.amount}`,
        });
        return ins.rows[0];
      });
      res.status(201).json({ success: true, data: row });
    } catch (err) {
      console.error('[finance] structure error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to create fee structure' });
    }
  });

  // Record offline/cashier payment (idempotent)
  app.post('/api/v1/staff/finance/payments/record', requireStaffAuth, requireFeatureEntitlement('finance.fees', { mutating: true }), requireFinanceAccess, async (req, res) => {
    const actor = req.staffUser!;
    const parsed = PaymentRecordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid payment payload' });
      return;
    }
    const d = parsed.data;
    try {
      const result = await withSchoolDb(actor.schoolId, async (client) => {
        const existing = await client.query(
          `select * from fee_payments where school_id = $1 and idempotency_key = $2`,
          [actor.schoolId, d.idempotencyKey]
        );
        if (existing.rows[0]) {
          return { payment: existing.rows[0], duplicate: true };
        }
        const receipt = `RCPT-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
        const ins = await client.query(
          `insert into fee_payments (school_id, student_code, receipt_number, amount, payment_mode, idempotency_key, collected_by, notes)
           values ($1, $2, $3, $4, $5, $6, $7, $8) returning *`,
          [actor.schoolId, d.studentCode, receipt, d.amount, d.paymentMode, d.idempotencyKey, actor.fullName, d.notes || null]
        );
        await recordDbAudit(client, actor, {
          category: 'Finance',
          action: 'FEE_PAYMENT_RECORDED',
          targetType: 'FeePayment',
          targetId: receipt,
          newValue: `${d.studentCode} ₹${d.amount} (${d.paymentMode})`,
        });
        return { payment: ins.rows[0], duplicate: false };
      });
      res.status(result.duplicate ? 200 : 201).json({ success: true, data: result.payment, duplicate: result.duplicate });
    } catch (err) {
      console.error('[finance] record payment error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to record payment' });
    }
  });

  // Request fee refund -> routed through Central Workflow Engine
  app.post('/api/v1/staff/finance/refunds', requireStaffAuth, requireFeatureEntitlement('finance.fees', { mutating: true }), requireFinanceAccess, async (req, res) => {
    const actor = req.staffUser!;
    const parsed = RefundRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid refund request' });
      return;
    }
    const d = parsed.data;
    try {
      const wf = await submitWorkflowInstance(actor, {
        workflowCode: 'FEE_CONCESSION',
        entityType: 'FEE_REFUND',
        entityId: d.paymentId,
        title: `Fee Refund ₹${d.amount} — ${d.studentCode}`,
        summary: d.reason,
        priority: 'HIGH',
        payload: { paymentId: d.paymentId, studentCode: d.studentCode, amount: d.amount },
      });
      const refund = await withSchoolDb(actor.schoolId, async (client) => {
        const ins = await client.query(
          `insert into fee_refunds (school_id, payment_id, student_code, amount, reason, workflow_instance_id, requested_by)
           values ($1, $2, $3, $4, $5, $6, $7) returning *`,
          [actor.schoolId, d.paymentId, d.studentCode, d.amount, d.reason, wf.instance.id, actor.fullName]
        );
        return ins.rows[0];
      });
      res.status(201).json({ success: true, data: { refund, workflow: wf } });
    } catch (err) {
      console.error('[finance] refund error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to submit refund request' });
    }
  });

  // Verified, Idempotent Payment Gateway Webhook (#6 in Section 11)
  app.post('/api/v1/payments/webhook/:provider', async (req, res) => {
    const provider = String(req.params.provider || 'sandbox').toLowerCase();
    const configuredSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (process.env.NODE_ENV === 'production' && !configuredSecret) {
      res.status(503).json({
        success: false,
        code: 'WEBHOOK_SECRET_NOT_CONFIGURED',
        message: 'Payment gateway webhook secret is not configured for production.',
      });
      return;
    }
    const secret = configuredSecret || 'xyratech-sandbox-webhook-secret';
    const sig = String(req.headers['x-webhook-signature'] || '');
    const expectedSig = crypto.createHmac('sha256', secret).update(JSON.stringify(req.body || {})).digest('hex');

    if (!sig || sig.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      res.status(401).json({ success: false, code: 'INVALID_WEBHOOK_SIGNATURE', message: 'Webhook signature verification failed.' });
      return;
    }

    const parsed = WebhookSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid webhook payload' });
      return;
    }
    const d = parsed.data;

    // Verify target school exists and finance module is enabled before accepting payment webhook
    const ent = await resolveSchoolEntitlements(d.schoolId);
    if (!ent.ok) {
      res.status(ent.code === 'DB_UNAVAILABLE' ? 503 : 404).json({
        success: false,
        code: ent.code,
        message: 'Target school could not be verified for webhook payment.',
      });
      return;
    }
    if (!ent.bundle.schoolFeatureMap['finance.fees']) {
      res.status(403).json({
        success: false,
        code: 'FEATURE_DISABLED',
        message: 'Finance module is disabled for this school.',
      });
      return;
    }

    try {
      const outcome = await withSchoolDb(d.schoolId, async (client) => {
        const existingEvt = await client.query(
          `select id from payment_webhook_events where provider = $1 and event_id = $2`,
          [provider, d.eventId]
        );
        if (existingEvt.rows[0]) {
          return { duplicate: true };
        }
        await client.query(
          `insert into payment_webhook_events (school_id, provider, event_id, signature_valid, payload_json)
           values ($1, $2, $3, true, $4::jsonb)`,
          [d.schoolId, provider, d.eventId, JSON.stringify(req.body)]
        );
        const receipt = `WEB-${provider.toUpperCase()}-${String(Date.now()).slice(-6)}`;
        const payIns = await client.query(
          `insert into fee_payments (school_id, student_code, receipt_number, amount, payment_mode, gateway_provider, gateway_tx_id, idempotency_key, collected_by)
           values ($1, $2, $3, $4, $5, $6, $7, $8, 'Payment Gateway') returning *`,
          [d.schoolId, d.studentCode, receipt, d.amount, d.paymentMode, provider, d.gatewayTxId, `${provider}:${d.eventId}`]
        );
        return { duplicate: false, payment: payIns.rows[0] };
      });
      res.status(200).json({ success: true, ...outcome });
    } catch (err) {
      console.error('[finance] webhook processing error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Webhook processing error' });
    }
  });

  // Academics: Curriculum, Syllabus & Learning Outcomes
  app.get('/api/v1/staff/academics/curriculum', requireStaffAuth, requireFeatureEntitlement('academics.manage', { allowReadInOverdue: true }), async (req, res) => {
    const actor = req.staffUser!;
    try {
      const rows = await withSchoolDb(actor.schoolId, async (client) => {
        const r = await client.query(
          `select * from academic_curriculum where school_id = $1 order by class_section_id, subject_code, created_at`,
          [actor.schoolId]
        );
        return r.rows;
      });
      res.json({ success: true, data: rows });
    } catch (err) {
      console.error('[finance] curriculum load error:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to load curriculum' });
    }
  });

  app.post('/api/v1/staff/academics/curriculum', requireStaffAuth, requireFeatureEntitlement('academics.manage', { mutating: true }), async (req, res) => {
    const actor = req.staffUser!;
    const parsed = CurriculumSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid curriculum item' });
      return;
    }
    const d = parsed.data;
    try {
      const row = await withSchoolDb(actor.schoolId, async (client) => {
        const ins = await client.query(
          `insert into academic_curriculum (school_id, academic_year, class_section_id, subject_code, subject_name, unit_title, learning_outcomes, completion_pct, updated_by)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning *`,
          [actor.schoolId, actor.academicYear, d.classSectionId, d.subjectCode, d.subjectName, d.unitTitle, d.learningOutcomes, d.completionPct, actor.fullName]
        );
        return ins.rows[0];
      });
      res.status(201).json({ success: true, data: row });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to save curriculum item' });
    }
  });
}
