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
      const plansRes = await client.query(
        `select code, name, description, price_monthly, price_annual, billing_cycle, trial_days,
                currency, max_users, max_students, max_staff, storage_limit_mb, modules
         from subscription_plans where is_active order by price_monthly asc`
      );
      const pfRes = await client.query(`select plan_code, feature_key from plan_features`);
      const featMap = new Map<string, string[]>();
      for (const pf of pfRes.rows) {
        const arr = featMap.get(pf.plan_code) || [];
        arr.push(pf.feature_key);
        featMap.set(pf.plan_code, arr);
      }
      return plansRes.rows.map((p) => ({
        ...p,
        features: featMap.get(p.code) || [],
      }));
    });

    res.json({ success: true, data: rows });
  })
);

plansRouter.get(
  '/features',
  requirePermission('platform.plans.view'),
  asyncHandler(async (req, res) => {
    const rows = await withAdminDb(req.platformAdmin!.id, async (client) => {
      const r = await client.query(
        `select key, name, description, category, module_category, sort_order, depends_on, is_available, default_limit
         from feature_catalog order by coalesce(sort_order, 100), name`
      );
      return r.rows;
    });
    res.json({ success: true, data: rows });
  })
);

plansRouter.put(
  '/:code/features',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const code = String(req.params.code).toUpperCase();
    const features: string[] = Array.isArray(req.body?.features) ? req.body.features : [];
    const affectedSchoolIds = await withAdminDb(req.platformAdmin!.id, async (client) => {
      await client.query(`delete from plan_features where plan_code = $1`, [code]);
      for (const f of features) {
        await client.query(
          `insert into plan_features (plan_code, feature_key) values ($1, $2) on conflict do nothing`,
          [code, f]
        );
      }
      const sRes = await client.query<{ id: string }>(
        `select id::text from schools where plan_code = $1`,
        [code]
      );
      return sRes.rows.map((r) => r.id);
    });
    const { invalidateSchoolEntitlementCache } = await import('../../../services/entitlementService');
    await Promise.all(affectedSchoolIds.map((sid) => invalidateSchoolEntitlementCache(sid)));
    res.json({ success: true, data: { code, features } });
  })
);
