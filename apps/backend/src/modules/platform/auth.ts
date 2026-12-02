import { NextFunction, Request, Response } from 'express';
import { ownerQuery } from './db';
import { sha256 } from './security';

export interface AdminIdentity {
  id: string;
  email: string;
  fullName: string;
  preferredLanguage: 'en' | 'ta';
  roles: string[];
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      platformAdmin?: AdminIdentity;
    }
  }
}

import { QueryResultRow } from 'pg';

interface IdentityRow extends QueryResultRow {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  preferred_language: string | null;
  roles: string[];
  permissions: string[];
}

export async function buildIdentity(adminId: string): Promise<AdminIdentity | null> {
  const result = await ownerQuery<IdentityRow>(
    `select a.id,
            a.email::text as email,
            a.full_name,
            a.is_active,
            coalesce(a.preferred_language, 'en') as preferred_language,
            coalesce(array_agg(distinct ar.role_code) filter (where ar.role_code is not null), '{}') as roles,
            coalesce(array_agg(distinct rp.permission_code) filter (where rp.permission_code is not null), '{}') as permissions
     from platform_admins a
     left join platform_admin_roles ar on ar.admin_id = a.id
     left join platform_role_permissions rp on rp.role_code = ar.role_code
     where a.id = $1
     group by a.id`,
    [adminId]
  );

  const row = result.rows[0];
  if (!row || !row.is_active) return null;

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    preferredLanguage: row.preferred_language === 'ta' ? 'ta' : 'en',
    roles: row.roles,
    permissions: row.permissions,
  };
}

export function bearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = bearerToken(req);
    if (!token) {
      res.status(401).json({ success: false, code: 'UNAUTHENTICATED', message: 'Platform session required' });
      return;
    }

    const result = await ownerQuery<{ admin_id: string }>(
      `select s.admin_id
       from platform_sessions s
       join platform_admins a on a.id = s.admin_id
       where s.token_hash = $1
         and s.revoked_at is null
         and s.expires_at > now()
         and a.is_active`,
      [sha256(token)]
    );

    const adminId = result.rows[0]?.admin_id;
    if (!adminId) {
      res.status(401).json({ success: false, code: 'SESSION_EXPIRED', message: 'Session expired or revoked' });
      return;
    }

    const identity = await buildIdentity(adminId);
    if (!identity) {
      res.status(403).json({ success: false, code: 'ACCOUNT_DISABLED', message: 'Account is inactive' });
      return;
    }

    req.platformAdmin = identity;
    next();
  } catch (error) {
    next(error);
  }
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.platformAdmin) {
      res.status(401).json({ success: false, code: 'UNAUTHENTICATED', message: 'Platform session required' });
      return;
    }
    if (!req.platformAdmin.permissions.includes(permission)) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_PERMISSION',
        message: `Your platform role does not permit ${permission}.`,
      });
      return;
    }
    next();
  };
}
