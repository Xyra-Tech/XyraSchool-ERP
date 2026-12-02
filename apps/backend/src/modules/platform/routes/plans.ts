import { Router } from 'express';
import { requireAuth, requirePermission } from '../auth';
import { withAdminDb } from '../db';
import { asyncHandler } from '../errors';

export const plansRouter = Router();
plansRouter.use(requireAuth);

plansRouter.get(
  '/',
  requirePermission('platform.plans.view'),
  asyncHandler(async (req, res) => {
    const rows = await withAdminDb(req.platformAdmin!.id, async (client) => {
      const result = await client.query(
        `select code, name, description, price_monthly, currency, max_users, max_students, modules
         from subscription_plans where is_active order by price_monthly asc`
      );
      return result.rows;
    });

    res.json({ success: true, data: rows });
  })
);
