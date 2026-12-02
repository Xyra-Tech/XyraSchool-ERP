import { Router } from 'express';
import { buildIdentity, bearerToken, requireAuth } from '../auth';
import { ownerQuery } from '../db';
import { ApiError, asyncHandler } from '../errors';
import { LoginSchema } from '../schemas';
import { randomToken, sha256, verifyPassword } from '../security';

export const authRouter = Router();

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function throttle(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return;
  }
  entry.count += 1;
  if (entry.count > 12) {
    throw new ApiError(429, 'Too many login attempts. Try again in a minute.', 'RATE_LIMITED');
  }
}

import { QueryResultRow } from 'pg';

interface AdminRow extends QueryResultRow {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  is_active: boolean;
  failed_login_attempts: number;
  locked_until: Date | null;
}

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(422, parsed.error.issues[0]?.message || 'Invalid credentials format', 'VALIDATION_ERROR');
    }

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const userAgent = String(req.headers['user-agent'] || 'unknown').slice(0, 300);
    throttle(ip);

    const email = parsed.data.email.toLowerCase();
    const result = await ownerQuery<AdminRow>(
      `select id, email::text as email, full_name, password_hash, is_active, failed_login_attempts, locked_until
       from platform_admins where email = $1`,
      [email]
    );

    const admin = result.rows[0];
    if (!admin) {
      await ownerQuery(
        `insert into audit_logs (actor_email, actor_role, action, target_type, result, ip_address, user_agent, metadata)
         values ($1, 'UNKNOWN', 'PLATFORM_LOGIN_ATTEMPT', 'platform_admin', 'FAILURE', $2, $3,
                 jsonb_build_object('reason', 'unknown-account'))`,
        [email, ip, userAgent]
      );
      throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (!admin.is_active) {
      throw new ApiError(403, 'This platform account has been suspended.', 'ACCOUNT_SUSPENDED');
    }

    if (admin.locked_until && new Date(admin.locked_until) > new Date()) {
      throw new ApiError(
        429,
        'Account temporarily locked after repeated failed attempts. Try again in 15 minutes.',
        'ACCOUNT_LOCKED'
      );
    }

    if (!verifyPassword(parsed.data.password, admin.password_hash)) {
      const failed = admin.failed_login_attempts + 1;
      const lock = failed >= 5;
      await ownerQuery(
        `update platform_admins
         set failed_login_attempts = $2,
             locked_until = case when $3 then now() + interval '15 minutes' else locked_until end,
             updated_at = now()
         where id = $1`,
        [admin.id, lock ? 0 : failed, lock]
      );
      await ownerQuery(
        `insert into audit_logs (actor_id, actor_email, actor_role, action, target_type, target_id, result, ip_address, user_agent, metadata)
         values ($1, $2, 'SUPER_ADMIN', 'PLATFORM_LOGIN_ATTEMPT', 'platform_admin', $6, 'FAILURE', $3, $4,
                 jsonb_build_object('reason', 'invalid-password', 'locked', $5))`,
        [admin.id, admin.email, ip, userAgent, lock, admin.id]
      );
      throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const identity = await buildIdentity(admin.id);
    if (!identity) {
      throw new ApiError(403, 'This platform account is inactive.', 'ACCOUNT_SUSPENDED');
    }

    const token = randomToken(32);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    await ownerQuery(
      `insert into platform_sessions (admin_id, token_hash, ip_address, user_agent, expires_at)
       values ($1, $2, $3, $4, $5)`,
      [admin.id, sha256(token), ip, userAgent, expiresAt]
    );
    await ownerQuery(
      `update platform_admins
       set failed_login_attempts = 0, locked_until = null, last_login_at = now(), updated_at = now()
       where id = $1`,
      [admin.id]
    );
    await ownerQuery(
      `insert into audit_logs (actor_id, actor_email, actor_role, action, target_type, target_id, result, ip_address, user_agent, metadata)
       values ($1, $2, $3, 'PLATFORM_LOGIN', 'platform_admin', $6, 'SUCCESS', $4, $5, '{}'::jsonb)`,
      [admin.id, identity.email, identity.roles[0] || 'SUPER_ADMIN', ip, userAgent, admin.id]
    );

    res.json({ success: true, data: { token, expiresAt: expiresAt.toISOString(), admin: identity } });
  })
);

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, data: req.platformAdmin });
});

authRouter.patch(
  '/language',
  requireAuth,
  asyncHandler(async (req, res) => {
    const language = req.body?.language === 'ta' ? 'ta' : req.body?.language === 'en' ? 'en' : null;
    if (!language) {
      throw new ApiError(422, 'language must be en or ta', 'VALIDATION_ERROR');
    }
    await ownerQuery(
      `update platform_admins set preferred_language = $2, updated_at = now() where id = $1`,
      [req.platformAdmin!.id, language]
    );
    res.json({ success: true, data: { preferredLanguage: language } });
  })
);

authRouter.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    const token = bearerToken(req);
    if (token) {
      await ownerQuery(`update platform_sessions set revoked_at = now() where token_hash = $1`, [sha256(token)]);
    }
    await ownerQuery(
      `insert into audit_logs (actor_id, actor_email, actor_role, action, target_type, target_id, result)
       values ($1, $2, $3, 'PLATFORM_LOGOUT', 'platform_admin', $4, 'SUCCESS')`,
      [req.platformAdmin!.id, req.platformAdmin!.email, req.platformAdmin!.roles[0] || 'SUPER_ADMIN', req.platformAdmin!.id]
    );
    res.json({ success: true });
  })
);
