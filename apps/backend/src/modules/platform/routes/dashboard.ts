import { Router } from 'express';
import { requireAuth, requirePermission } from '../auth';
import { withAdminDb } from '../db';
import { asyncHandler } from '../errors';

export const dashboardRouter = Router();

dashboardRouter.get(
  '/',
  requireAuth,
  requirePermission('platform.dashboard.view'),
  asyncHandler(async (req, res) => {
    const adminId = req.platformAdmin!.id;

    const data = await withAdminDb(adminId, async (client) => {
      const totals = await client.query<{
        total: string;
        active: string;
        suspended: string;
        pending: string;
        archived: string;
      }>(`select count(*)::text as total,
                count(*) filter (where status = 'ACTIVE')::text as active,
                count(*) filter (where status = 'SUSPENDED')::text as suspended,
                count(*) filter (where status in ('PROVISIONING', 'PENDING_ACTIVATION'))::text as pending,
                count(*) filter (where status = 'ARCHIVED')::text as archived
         from schools`);

      const subscriptions = await client.query<{
        trial: string;
        active: string;
        expired: string;
        expiring: string;
      }>(`select count(*) filter (where status = 'TRIAL')::text as trial,
                count(*) filter (where status = 'ACTIVE')::text as active,
                count(*) filter (where status = 'EXPIRED')::text as expired,
                count(*) filter (where status in ('TRIAL', 'ACTIVE')
                                 and coalesce(trial_ends_at, ends_at) between now() and now() + interval '30 days')::text as expiring
         from subscriptions`);

      const users = await client.query<{ school_users: string; admins: string; pending_invites: string }>(
        `select (select count(*) from school_users)::text as school_users,
                (select count(*) from school_users where is_school_admin and status = 'ACTIVE')::text as admins,
                (select count(*) from school_admin_invitations where status = 'PENDING' and expires_at > now())::text as pending_invites`
      );

      const trend = await client.query<{ month: string; total: string }>(
        `select to_char(date_trunc('month', created_at), 'Mon YYYY') as month, count(*)::text as total
         from schools
         where created_at >= date_trunc('month', now()) - interval '5 months'
         group by date_trunc('month', created_at)
         order by date_trunc('month', created_at)`
      );

      const plans = await client.query<{ code: string; name: string; total: string }>(
        `select p.code, p.name, count(s.id)::text as total
         from subscription_plans p
         left join schools s on s.plan_code = p.code and s.status <> 'ARCHIVED'
         group by p.code, p.name
         order by p.code`
      );

      const activities = await client.query<{
        id: string;
        action: string;
        actor_email: string | null;
        school_name: string | null;
        result: string;
        created_at: Date;
      }>(`select l.id::text, l.action, l.actor_email, s.name as school_name, l.result, l.created_at
          from audit_logs l
          left join schools s on s.id = l.school_id
          order by l.created_at desc
          limit 8`);

      return {
        schools: {
          total: Number(totals.rows[0]?.total || 0),
          active: Number(totals.rows[0]?.active || 0),
          suspended: Number(totals.rows[0]?.suspended || 0),
          pending: Number(totals.rows[0]?.pending || 0),
          archived: Number(totals.rows[0]?.archived || 0),
        },
        subscriptions: {
          trial: Number(subscriptions.rows[0]?.trial || 0),
          active: Number(subscriptions.rows[0]?.active || 0),
          expired: Number(subscriptions.rows[0]?.expired || 0),
          expiringSoon: Number(subscriptions.rows[0]?.expiring || 0),
        },
        users: {
          schoolUsers: Number(users.rows[0]?.school_users || 0),
          schoolAdmins: Number(users.rows[0]?.admins || 0),
          pendingInvitations: Number(users.rows[0]?.pending_invites || 0),
        },
        trend: trend.rows.map((row: any) => ({ month: row.month, total: Number(row.total) })),
        plans: plans.rows.map((row: any) => ({ code: row.code, name: row.name, total: Number(row.total) })),
        activities: activities.rows,
      };
    });

    res.json({ success: true, data });
  })
);
