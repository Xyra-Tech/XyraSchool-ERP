import { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  actOnWorkflowTask,
  getMyWorkDashboard,
  getWorkflowInstanceDetail,
  resubmitWorkflowInstance,
  submitWorkflowInstance,
  withdrawWorkflowInstance,
} from './workflowService';
import { withSchoolDb } from '../../services/erpDb';

const SubmitSchema = z.object({
  workflowCode: z.string().min(2),
  entityType: z.string().min(2),
  entityId: z.string().min(1),
  title: z.string().min(3).max(200),
  summary: z.string().max(1000).optional(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional(),
  department: z.string().optional(),
  payload: z.record(z.unknown()).optional(),
});

const ActSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'RETURN', 'DELEGATE']),
  reason: z.string().max(500).optional(),
  comment: z.string().max(500).optional(),
  delegateToUserId: z.string().optional(),
});

export function registerCentralWorkflowRoutes(
  app: Express,
  requireStaffAuth: (req: Request, res: Response, next: NextFunction) => void
) {
  app.get('/api/v1/staff/workflow/my-work', requireStaffAuth, async (req, res) => {
    try {
      const data = await getMyWorkDashboard(req.staffUser!);
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({ success: false, message: err?.message || 'Failed to load My Work' });
    }
  });

  app.post('/api/v1/staff/workflow/instances', requireStaffAuth, async (req, res) => {
    const parsed = SubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid workflow request' });
      return;
    }
    try {
      const data = await submitWorkflowInstance(req.staffUser!, parsed.data);
      res.status(201).json({ success: true, data });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({ success: false, code: err?.code, message: err?.message || 'Failed to submit workflow' });
    }
  });

  app.get('/api/v1/staff/workflow/instances/:instanceId', requireStaffAuth, async (req, res) => {
    try {
      const detail = await getWorkflowInstanceDetail(req.staffUser!, String(req.params.instanceId));
      if (!detail) {
        res.status(404).json({ success: false, message: 'Workflow instance not found' });
        return;
      }
      res.json({ success: true, data: detail });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({ success: false, message: err?.message || 'Failed to load workflow detail' });
    }
  });

  app.post('/api/v1/staff/workflow/tasks/:taskId/act', requireStaffAuth, async (req, res) => {
    const parsed = ActSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid task action' });
      return;
    }
    try {
      const data = await actOnWorkflowTask(req.staffUser!, String(req.params.taskId), parsed.data.action, parsed.data);
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({
        success: false,
        code: err?.code,
        message: err?.message || 'Failed to process workflow task',
      });
    }
  });

  app.post('/api/v1/staff/workflow/instances/:instanceId/withdraw', requireStaffAuth, async (req, res) => {
    try {
      const data = await withdrawWorkflowInstance(req.staffUser!, String(req.params.instanceId), req.body?.reason);
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({ success: false, message: err?.message || 'Failed to withdraw request' });
    }
  });

  app.post('/api/v1/staff/workflow/instances/:instanceId/resubmit', requireStaffAuth, async (req, res) => {
    try {
      const data = await resubmitWorkflowInstance(req.staffUser!, String(req.params.instanceId), req.body?.comment);
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({ success: false, message: err?.message || 'Failed to resubmit request' });
    }
  });

  app.post('/api/v1/staff/workflow/notifications/:id/read', requireStaffAuth, async (req, res) => {
    try {
      await withSchoolDb(req.staffUser!.schoolId, async (client) => {
        await client.query(
          `update erp_notifications set is_read = true, read_at = now() where id = $1 and school_id = $2`,
          [req.params.id, req.staffUser!.schoolId]
        );
      });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to mark notification read' });
    }
  });

  app.get('/api/v1/staff/workflow/audit-logs', requireStaffAuth, async (req, res) => {
    const actor = req.staffUser!;
    if (actor.role !== 'PRINCIPAL' && actor.role !== 'MANAGEMENT' && !actor.permissions.canManageAccounts) {
      res.status(403).json({ success: false, message: 'Audit log access restricted' });
      return;
    }
    try {
      const rows = await withSchoolDb(actor.schoolId, async (client) => {
        const r = await client.query(
          `select * from erp_audit_logs where school_id = $1 order by created_at desc limit 100`,
          [actor.schoolId]
        );
        return r.rows;
      });
      res.json({ success: true, data: rows });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to load audit logs' });
    }
  });
}
