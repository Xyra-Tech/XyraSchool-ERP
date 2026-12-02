import { Router } from 'express';
import { requireAuth, requirePermission } from '../auth';
import { withAdminDb } from '../db';
import { asyncHandler } from '../errors';

export const auditRouter = Router();
auditRouter.use(requireAuth);

auditRouter.get(
  '/',
  requirePermission('platform.audit.view'),
  asyncHandler(async (req, res) => {
    const schoolId = String(req.query.schoolId || '').trim();
    const action = String(req.query.action || '').trim();
    const limit = Math.min(Math.max(Number(req.query.limit || 100), 1), 500);

    const rows = await withAdminDb(req.platformAdmin!.id, async (client) => {
      const result = await client.query(
        `select l.id::text, l.actor_id, l.actor_email, l.actor_role, l.school_id,
                s.name as school_name, l.action, l.target_type, l.target_id,
                l.result, l.ip_address, l.metadata, l.created_at
         from audit_logs l
         left join schools s on s.id = l.school_id
         where ($1 = '' or l.school_id = $1::uuid)
           and ($2 = '' or l.action = $2)
         order by l.created_at desc
         limit $3`,
        [schoolId, action, limit]
      );
      return result.rows;
    });

    res.json({ success: true, data: rows });
  })
);
