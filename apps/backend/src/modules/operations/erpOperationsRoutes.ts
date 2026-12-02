import { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { withSchoolDb } from '../../services/erpDb';
import { requireFeatureEntitlement } from '../../services/entitlementService';
import { recordDbAudit, submitWorkflowInstance } from '../workflow/workflowService';

const BookSchema = z.object({
  isbn: z.string().min(4),
  title: z.string().min(2),
  author: z.string().min(2),
  category: z.string().min(2),
  totalCopies: z.number().int().min(1),
});

const IssueBookSchema = z.object({
  bookId: z.string().uuid(),
  borrowerId: z.string().min(2),
  borrowerType: z.enum(['STUDENT', 'STAFF']).default('STUDENT'),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const InventoryItemSchema = z.object({
  sku: z.string().min(2),
  name: z.string().min(2),
  category: z.string().min(2),
  quantity: z.number().int().min(0),
  reorderLevel: z.number().int().min(0).default(5),
  supplierName: z.string().optional(),
  unitCost: z.number().min(0).default(0),
});

const PurchaseReqSchema = z.object({
  itemName: z.string().min(2),
  quantity: z.number().int().min(1),
  estimatedCost: z.number().min(0),
  justification: z.string().min(4),
});

const MaintenanceSchema = z.object({
  building: z.string().min(1),
  roomCode: z.string().min(1),
  issueTitle: z.string().min(3),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
});

const MealPlanSchema = z.object({
  dayOfWeek: z.string().min(3),
  mealType: z.enum(['BREAKFAST', 'LUNCH', 'SNACK']),
  menuItems: z.string().min(3),
  monthlyFee: z.number().min(0).default(0),
});

const IntegrationConfigSchema = z.object({
  category: z.enum(['PAYMENT', 'SMS', 'WHATSAPP', 'EMAIL', 'PUSH', 'GPS', 'RFID', 'BIOMETRIC', 'ACCOUNTING']),
  provider: z.string().min(2),
  mode: z.enum(['NOT_CONFIGURED', 'SANDBOX', 'LIVE']),
  config: z.record(z.unknown()).optional().default({}),
});

export function registerErpOperationsRoutes(
  app: Express,
  requireStaffAuth: (req: Request, res: Response, next: NextFunction) => void
) {
  // Library: Catalogue & Circulation
  app.get('/api/v1/staff/library/books', requireStaffAuth, requireFeatureEntitlement('library.manage', { allowReadInOverdue: true }), async (req, res) => {
    const actor = req.staffUser!;
    try {
      const data = await withSchoolDb(actor.schoolId, async (client) => {
        const [books, circ] = await Promise.all([
          client.query(`select * from library_books where school_id = $1 order by title`, [actor.schoolId]),
          client.query(`select * from library_circulation where school_id = $1 order by issued_at desc limit 100`, [actor.schoolId]),
        ]);
        return { books: books.rows, circulation: circ.rows };
      });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to load library' });
    }
  });

  app.post('/api/v1/staff/library/books', requireStaffAuth, requireFeatureEntitlement('library.manage', { mutating: true }), async (req, res) => {
    const actor = req.staffUser!;
    if (actor.role !== 'PRINCIPAL' && !actor.permissions.canManageOperations && !actor.permissions.canManageLibraryOps) {
      res.status(403).json({ success: false, message: 'Library management access required' });
      return;
    }
    const parsed = BookSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid book data' });
      return;
    }
    const d = parsed.data;
    try {
      const row = await withSchoolDb(actor.schoolId, async (client) => {
        const ins = await client.query(
          `insert into library_books (school_id, isbn, title, author, category, total_copies, available_copies)
           values ($1, $2, $3, $4, $5, $6, $6) returning *`,
          [actor.schoolId, d.isbn, d.title, d.author, d.category, d.totalCopies]
        );
        return ins.rows[0];
      });
      res.status(201).json({ success: true, data: row });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to add book' });
    }
  });

  app.post('/api/v1/staff/library/issue', requireStaffAuth, requireFeatureEntitlement('library.manage', { mutating: true }), async (req, res) => {
    const actor = req.staffUser!;
    if (actor.role !== 'PRINCIPAL' && !actor.permissions.canManageOperations && !actor.permissions.canManageLibraryOps) {
      res.status(403).json({ success: false, message: 'Library circulation access required' });
      return;
    }
    const parsed = IssueBookSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid issue request' });
      return;
    }
    const d = parsed.data;
    try {
      const circ = await withSchoolDb(actor.schoolId, async (client) => {
        const bk = await client.query(
          `select * from library_books where id = $1 and school_id = $2 for update`,
          [d.bookId, actor.schoolId]
        );
        if (!bk.rows[0] || bk.rows[0].available_copies < 1) {
          throw Object.assign(new Error('No available copies of this book'), { statusCode: 409 });
        }
        await client.query(
          `update library_books set available_copies = available_copies - 1 where id = $1`,
          [d.bookId]
        );
        const ins = await client.query(
          `insert into library_circulation (school_id, book_id, borrower_id, borrower_type, due_date)
           values ($1, $2, $3, $4, $5::date) returning *`,
          [actor.schoolId, d.bookId, d.borrowerId, d.borrowerType, d.dueDate]
        );
        return ins.rows[0];
      });
      res.status(201).json({ success: true, data: circ });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({ success: false, message: err?.message || 'Failed to issue book' });
    }
  });

  // Inventory & Workflow-Gated Purchase Requests
  app.get('/api/v1/staff/inventory', requireStaffAuth, requireFeatureEntitlement('inventory.manage', { allowReadInOverdue: true }), async (req, res) => {
    const actor = req.staffUser!;
    try {
      const data = await withSchoolDb(actor.schoolId, async (client) => {
        const [items, prs] = await Promise.all([
          client.query(`select * from inventory_items where school_id = $1 order by name`, [actor.schoolId]),
          client.query(`select * from purchase_requests where school_id = $1 order by created_at desc limit 100`, [actor.schoolId]),
        ]);
        return { items: items.rows, purchaseRequests: prs.rows };
      });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to load inventory' });
    }
  });

  app.post('/api/v1/staff/inventory/items', requireStaffAuth, requireFeatureEntitlement('inventory.manage', { mutating: true }), async (req, res) => {
    const actor = req.staffUser!;
    const parsed = InventoryItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid inventory item' });
      return;
    }
    const d = parsed.data;
    try {
      const row = await withSchoolDb(actor.schoolId, async (client) => {
        const ins = await client.query(
          `insert into inventory_items (school_id, sku, name, category, quantity, reorder_level, supplier_name, unit_cost)
           values ($1, $2, $3, $4, $5, $6, $7, $8) returning *`,
          [actor.schoolId, d.sku, d.name, d.category, d.quantity, d.reorderLevel, d.supplierName || null, d.unitCost]
        );
        return ins.rows[0];
      });
      res.status(201).json({ success: true, data: row });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to add inventory item' });
    }
  });

  app.post('/api/v1/staff/inventory/purchase-requests', requireStaffAuth, requireFeatureEntitlement('inventory.manage', { mutating: true }), async (req, res) => {
    const actor = req.staffUser!;
    const parsed = PurchaseReqSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid purchase request' });
      return;
    }
    const d = parsed.data;
    try {
      const wf = await submitWorkflowInstance(actor, {
        workflowCode: 'PURCHASE_REQUEST',
        entityType: 'PURCHASE_REQUEST',
        entityId: `PR-${Date.now()}`,
        title: `Purchase: ${d.itemName} (Qty ${d.quantity})`,
        summary: `${d.justification} — Est. ₹${d.estimatedCost}`,
        priority: d.estimatedCost > 25000 ? 'HIGH' : 'NORMAL',
      });
      const pr = await withSchoolDb(actor.schoolId, async (client) => {
        const ins = await client.query(
          `insert into purchase_requests (school_id, item_name, quantity, estimated_cost, justification, workflow_instance_id, requested_by)
           values ($1, $2, $3, $4, $5, $6, $7) returning *`,
          [actor.schoolId, d.itemName, d.quantity, d.estimatedCost, d.justification, wf.instance.id, actor.fullName]
        );
        return ins.rows[0];
      });
      res.status(201).json({ success: true, data: { purchaseRequest: pr, workflow: wf } });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to submit purchase request' });
    }
  });

  // Facilities & Maintenance
  app.get('/api/v1/staff/facilities/maintenance', requireStaffAuth, requireFeatureEntitlement('facilities.manage', { allowReadInOverdue: true }), async (req, res) => {
    const actor = req.staffUser!;
    try {
      const rows = await withSchoolDb(actor.schoolId, async (client) => {
        const r = await client.query(
          `select * from maintenance_requests where school_id = $1 order by created_at desc limit 100`,
          [actor.schoolId]
        );
        return r.rows;
      });
      res.json({ success: true, data: rows });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to load maintenance requests' });
    }
  });

  app.post('/api/v1/staff/facilities/maintenance', requireStaffAuth, requireFeatureEntitlement('facilities.manage', { mutating: true }), async (req, res) => {
    const actor = req.staffUser!;
    const parsed = MaintenanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid maintenance request' });
      return;
    }
    const d = parsed.data;
    try {
      const row = await withSchoolDb(actor.schoolId, async (client) => {
        const ins = await client.query(
          `insert into maintenance_requests (school_id, building, room_code, issue_title, priority, reported_by)
           values ($1, $2, $3, $4, $5, $6) returning *`,
          [actor.schoolId, d.building, d.roomCode, d.issueTitle, d.priority, actor.fullName]
        );
        return ins.rows[0];
      });
      res.status(201).json({ success: true, data: row });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to create maintenance request' });
    }
  });

  // Food & Meal Plans
  app.get('/api/v1/staff/meals/plans', requireStaffAuth, requireFeatureEntitlement('meals.manage', { allowReadInOverdue: true }), async (req, res) => {
    const actor = req.staffUser!;
    try {
      const rows = await withSchoolDb(actor.schoolId, async (client) => {
        const r = await client.query(`select * from meal_plans where school_id = $1 order by day_of_week, meal_type`, [actor.schoolId]);
        return r.rows;
      });
      res.json({ success: true, data: rows });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to load meal plans' });
    }
  });

  app.post('/api/v1/staff/meals/plans', requireStaffAuth, requireFeatureEntitlement('meals.manage', { mutating: true }), async (req, res) => {
    const actor = req.staffUser!;
    const parsed = MealPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid meal plan' });
      return;
    }
    const d = parsed.data;
    try {
      const row = await withSchoolDb(actor.schoolId, async (client) => {
        const ins = await client.query(
          `insert into meal_plans (school_id, day_of_week, meal_type, menu_items, monthly_fee)
           values ($1, $2, $3, $4, $5) returning *`,
          [actor.schoolId, d.dayOfWeek, d.mealType, d.menuItems, d.monthlyFee]
        );
        return ins.rows[0];
      });
      res.status(201).json({ success: true, data: row });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to save meal plan' });
    }
  });

  // Per-School Integration Adapters (honest NOT_CONFIGURED / SANDBOX / LIVE status)
  app.get('/api/v1/staff/integrations', requireStaffAuth, async (req, res) => {
    const actor = req.staffUser!;
    try {
      const rows = await withSchoolDb(actor.schoolId, async (client) => {
        const r = await client.query(`select id, school_id, category, provider, mode, updated_by, updated_at from school_integrations where school_id = $1 order by category`, [actor.schoolId]);
        return r.rows;
      });
      res.json({ success: true, data: rows });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to load integrations' });
    }
  });

  app.put('/api/v1/staff/integrations', requireStaffAuth, async (req, res) => {
    const actor = req.staffUser!;
    if (actor.role !== 'PRINCIPAL' && !actor.permissions.canManageAccounts) {
      res.status(403).json({ success: false, message: 'Integration configuration restricted to Principal or System Admin' });
      return;
    }
    const parsed = IntegrationConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid integration config' });
      return;
    }
    const d = parsed.data;
    try {
      const row = await withSchoolDb(actor.schoolId, async (client) => {
        const ins = await client.query(
          `insert into school_integrations (school_id, category, provider, mode, config_json, updated_by)
           values ($1, $2, $3, $4, $5::jsonb, $6)
           on conflict (school_id, category) do update
             set provider = excluded.provider, mode = excluded.mode, config_json = excluded.config_json, updated_by = excluded.updated_by, updated_at = now()
           returning id, school_id, category, provider, mode, updated_by, updated_at`,
          [actor.schoolId, d.category, d.provider, d.mode, JSON.stringify(d.config), actor.fullName]
        );
        await recordDbAudit(client, actor, {
          category: 'Integrations',
          action: 'INTEGRATION_UPDATED',
          targetType: 'SchoolIntegration',
          targetId: d.category,
          newValue: `${d.provider} (${d.mode})`,
        });
        return ins.rows[0];
      });
      res.json({ success: true, data: row });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to save integration config' });
    }
  });
}
