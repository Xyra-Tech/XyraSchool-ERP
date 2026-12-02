import { Router } from 'express';
import { PoolClient } from 'pg';
import { requireAuth, requirePermission } from '../auth';
import { withAdminDb } from '../db';
import { ApiError, asyncHandler } from '../errors';
import { SchoolCreateSchema, SchoolUpdateSchema } from '../schemas';
import { randomToken, sha256 } from '../security';

export const schoolsRouter = Router();
schoolsRouter.use(requireAuth);

const PORTAL_URL = process.env.PLATFORM_PORTAL_URL || 'http://localhost:3100';
const INVITATION_TTL_MS = 72 * 60 * 60 * 1000;

interface SchoolRow {
  id: string;
  code: string;
  name: string;
  registration_number: string | null;
  school_type: string;
  board_affiliation: string;
  email: string;
  phone: string;
  address_line: string;
  city: string;
  state: string;
  country: string;
  postal_code: string;
  website: string | null;
  principal_name: string;
  principal_email: string;
  principal_phone: string | null;
  contact_person_name: string;
  contact_person_email: string;
  contact_person_phone: string | null;
  logo_url: string | null;
  academic_year_label: string;
  status: string;
  plan_code: string;
  created_at: Date;
  activated_at: Date | null;
  suspended_at: Date | null;
  subscription_status?: string | null;
  trial_ends_at?: Date | null;
  user_count?: number;
  invitation_status?: string | null;
  invitation_email?: string | null;
}

function mapSchool(row: SchoolRow) {
  return {
    id: row.id,
    tenantId: row.id,
    code: row.code,
    name: row.name,
    registrationNumber: row.registration_number,
    schoolType: row.school_type,
    boardAffiliation: row.board_affiliation,
    email: row.email,
    phone: row.phone,
    addressLine: row.address_line,
    city: row.city,
    state: row.state,
    country: row.country,
    postalCode: row.postal_code,
    website: row.website,
    principalName: row.principal_name,
    principalEmail: row.principal_email,
    principalPhone: row.principal_phone,
    contactPersonName: row.contact_person_name,
    contactPersonEmail: row.contact_person_email,
    contactPersonPhone: row.contact_person_phone,
    logoUrl: row.logo_url,
    academicYearLabel: row.academic_year_label,
    status: row.status,
    planCode: row.plan_code,
    createdAt: row.created_at,
    activatedAt: row.activated_at,
    suspendedAt: row.suspended_at,
    subscriptionStatus: row.subscription_status ?? null,
    trialEndsAt: row.trial_ends_at ?? null,
    userCount: Number(row.user_count ?? 0),
    invitationStatus: row.invitation_status ?? null,
    invitationEmail: row.invitation_email ?? null,
  };
}

async function insertInvitation(
  client: PoolClient,
  schoolId: string,
  email: string,
  fullName: string,
  invitedBy: string | null
): Promise<{ token: string; expiresAt: Date; inviteUrl: string }> {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

  await client.query(
    `update school_admin_invitations set status = 'REVOKED'
     where school_id = $1 and status = 'PENDING'`,
    [schoolId]
  );

  await client.query(
    `insert into school_admin_invitations (school_id, email, full_name, token_hash, expires_at, invited_by)
     values ($1, $2, $3, $4, $5, $6)`,
    [schoolId, email, fullName, sha256(token), expiresAt, invitedBy]
  );

  return { token, expiresAt, inviteUrl: `${PORTAL_URL}/accept-invitation/${token}` };
}

async function writeAudit(
  client: PoolClient,
  entry: {
    actorId: string;
    actorEmail: string;
    actorRole: string;
    schoolId?: string | null;
    action: string;
    targetType: string;
    targetId?: string | null;
    result?: 'SUCCESS' | 'FAILURE';
    metadata?: Record<string, unknown>;
  }
) {
  await client.query(
    `insert into audit_logs (actor_id, actor_email, actor_role, school_id, action, target_type, target_id, result, metadata)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      entry.actorId,
      entry.actorEmail,
      entry.actorRole,
      entry.schoolId ?? null,
      entry.action,
      entry.targetType,
      entry.targetId ?? null,
      entry.result ?? 'SUCCESS',
      JSON.stringify(entry.metadata ?? {}),
    ]
  );
}

const LIST_SQL = `
  select s.*,
         sub.status as subscription_status,
         sub.trial_ends_at,
         (select count(*) from school_users u where u.school_id = s.id)::int as user_count,
         inv.status as invitation_status,
         inv.email::text as invitation_email
  from schools s
  left join lateral (
    select status, trial_ends_at from subscriptions where school_id = s.id order by created_at desc limit 1
  ) sub on true
  left join lateral (
    select status, email from school_admin_invitations where school_id = s.id order by created_at desc limit 1
  ) inv on true
  where ($1 = '' or s.name ilike '%' || $1 || '%' or s.code ilike '%' || $1 || '%' or s.city ilike '%' || $1 || '%')
    and ($2 = '' or s.status = $2)
  order by s.created_at desc
  limit 200
`;

schoolsRouter.get(
  '/',
  requirePermission('platform.schools.view'),
  asyncHandler(async (req, res) => {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim().toUpperCase();

    const rows = await withAdminDb(req.platformAdmin!.id, async (client) => {
      const result = await client.query<SchoolRow>(LIST_SQL, [search, status]);
      return result.rows;
    });

    res.json({ success: true, data: rows.map(mapSchool) });
  })
);

schoolsRouter.get(
  '/:schoolId',
  requirePermission('platform.schools.view'),
  asyncHandler(async (req, res) => {
    const schoolId = String(req.params.schoolId);

    const data = await withAdminDb(req.platformAdmin!.id, async (client) => {
      const schoolResult = await client.query<SchoolRow>(
        `select s.*,
                sub.status as subscription_status,
                sub.trial_ends_at,
                (select count(*) from school_users u where u.school_id = s.id)::int as user_count,
                inv.status as invitation_status,
                inv.email::text as invitation_email
         from schools s
         left join lateral (
           select status, trial_ends_at from subscriptions where school_id = s.id order by created_at desc limit 1
         ) sub on true
         left join lateral (
           select status, email from school_admin_invitations where school_id = s.id order by created_at desc limit 1
         ) inv on true
         where s.id = $1`,
        [schoolId]
      );

      const school = schoolResult.rows[0];
      if (!school) return null;

      const settings = await client.query(
        `select timezone, default_language, working_days, periods_per_day, period_minutes,
                attendance_mode, examination_mode, fee_cycle, notification_prefs, module_access
         from school_settings where school_id = $1`,
        [schoolId]
      );

      const subscription = await client.query(
        `select id, plan_code, status, starts_at, trial_ends_at, ends_at, created_at
         from subscriptions where school_id = $1 order by created_at desc limit 1`,
        [schoolId]
      );

      const invitations = await client.query(
        `select id, email::text as email, full_name, status, expires_at, accepted_at, created_at
         from school_admin_invitations where school_id = $1 order by created_at desc limit 5`,
        [schoolId]
      );

      const users = await client.query(
        `select id, email::text as email, full_name, status, is_school_admin, last_login_at, created_at
         from school_users where school_id = $1 order by created_at asc`,
        [schoolId]
      );

      const activity = await client.query(
        `select id::text, action, actor_email, result, created_at
         from audit_logs where school_id = $1 order by created_at desc limit 10`,
        [schoolId]
      );

      return {
        school: mapSchool(school),
        settings: settings.rows[0] ?? null,
        subscription: subscription.rows[0] ?? null,
        invitations: invitations.rows,
        users: users.rows,
        activity: activity.rows,
      };
    });

    if (!data) throw new ApiError(404, 'School not found', 'SCHOOL_NOT_FOUND');
    res.json({ success: true, data });
  })
);

schoolsRouter.post(
  '/',
  requirePermission('platform.schools.create'),
  asyncHandler(async (req, res) => {
    const parsed = SchoolCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(422, parsed.error.issues[0]?.message || 'Invalid school details', 'VALIDATION_ERROR', {
        issues: parsed.error.issues,
      });
    }
    const input = parsed.data;
    const admin = req.platformAdmin!;

    const result = await withAdminDb(admin.id, async (client) => {
      const plan = await client.query<{ code: string; modules: string[] }>(
        `select code, modules from subscription_plans where code = $1 and is_active`,
        [input.planCode]
      );
      if (!plan.rowCount) throw new ApiError(422, 'Selected subscription plan is not available', 'INVALID_PLAN');

      const duplicate = await client.query('select 1 from schools where code = $1', [input.code]);
      if (duplicate.rowCount) {
        throw new ApiError(409, `School code ${input.code} is already registered`, 'SCHOOL_CODE_TAKEN');
      }

      const inserted = await client.query<SchoolRow>(
        `insert into schools (
           code, name, registration_number, school_type, board_affiliation,
           email, phone, address_line, city, state, country, postal_code, website,
           principal_name, principal_email, principal_phone,
           contact_person_name, contact_person_email, contact_person_phone,
           logo_url, academic_year_label, status, plan_code, created_by
         ) values (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,'PROVISIONING',$22,$23
         ) returning *`,
        [
          input.code,
          input.name,
          input.registrationNumber || null,
          input.schoolType,
          input.boardAffiliation,
          input.email.toLowerCase(),
          input.phone,
          input.addressLine,
          input.city,
          input.state,
          input.country,
          input.postalCode,
          input.website || null,
          input.principalName,
          input.principalEmail.toLowerCase(),
          input.principalPhone || null,
          input.contactPersonName,
          input.contactPersonEmail.toLowerCase(),
          input.contactPersonPhone || null,
          input.logoUrl || null,
          input.academicYearLabel,
          input.planCode,
          admin.id,
        ]
      );

      const school = inserted.rows[0];

      await client.query(
        `insert into school_settings (school_id, module_access) values ($1, $2)`,
        [school.id, plan.rows[0].modules]
      );

      await client.query(
        `insert into subscriptions (school_id, plan_code, status, starts_at, trial_ends_at)
         values ($1, $2, 'TRIAL', now(), now() + interval '14 days')`,
        [school.id, input.planCode]
      );

      const invitation = await insertInvitation(
        client,
        school.id,
        input.adminEmail.toLowerCase(),
        input.adminFullName,
        admin.id
      );

      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        schoolId: school.id,
        action: 'SCHOOL_PROVISIONED',
        targetType: 'school',
        targetId: school.id,
        metadata: {
          code: school.code,
          name: school.name,
          planCode: input.planCode,
          administratorInvited: input.adminEmail.toLowerCase(),
          invitationExpiresAt: invitation.expiresAt.toISOString(),
        },
      });

      const activated = await client.query<SchoolRow>(
        `update schools set status = 'PENDING_ACTIVATION', updated_at = now()
         where id = $1 returning *`,
        [school.id]
      );

      return {
        school: mapSchool({ ...activated.rows[0], user_count: 0, invitation_status: 'PENDING' }),
        invitation,
      };
    });

    res.status(201).json({ success: true, data: result });
  })
);

schoolsRouter.patch(
  '/:schoolId',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const parsed = SchoolUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(422, parsed.error.issues[0]?.message || 'Invalid school details', 'VALIDATION_ERROR');
    }
    const input = parsed.data;
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);

    const updated = await withAdminDb(admin.id, async (client) => {
      const existing = await client.query<SchoolRow>('select * from schools where id = $1', [schoolId]);
      if (!existing.rowCount) throw new ApiError(404, 'School not found', 'SCHOOL_NOT_FOUND');

      const row = existing.rows[0];
      const next = {
        name: input.name ?? row.name,
        registration_number: input.registrationNumber ?? row.registration_number,
        school_type: input.schoolType ?? row.school_type,
        board_affiliation: input.boardAffiliation ?? row.board_affiliation,
        email: (input.email ?? row.email).toLowerCase(),
        phone: input.phone ?? row.phone,
        address_line: input.addressLine ?? row.address_line,
        city: input.city ?? row.city,
        state: input.state ?? row.state,
        country: input.country ?? row.country,
        postal_code: input.postalCode ?? row.postal_code,
        website: input.website !== undefined ? input.website || null : row.website,
        principal_name: input.principalName ?? row.principal_name,
        principal_email: (input.principalEmail ?? row.principal_email).toLowerCase(),
        principal_phone: input.principalPhone ?? row.principal_phone,
        contact_person_name: input.contactPersonName ?? row.contact_person_name,
        contact_person_email: (input.contactPersonEmail ?? row.contact_person_email).toLowerCase(),
        contact_person_phone: input.contactPersonPhone ?? row.contact_person_phone,
        logo_url: input.logoUrl !== undefined ? input.logoUrl || null : row.logo_url,
        academic_year_label: input.academicYearLabel ?? row.academic_year_label,
      };

      const result = await client.query<SchoolRow>(
        `update schools set
           name = $2, registration_number = $3, school_type = $4, board_affiliation = $5,
           email = $6, phone = $7, address_line = $8, city = $9, state = $10, country = $11,
           postal_code = $12, website = $13, principal_name = $14, principal_email = $15,
           principal_phone = $16, contact_person_name = $17, contact_person_email = $18,
           contact_person_phone = $19, logo_url = $20, academic_year_label = $21, updated_at = now()
         where id = $1 returning *`,
        [
          schoolId,
          next.name,
          next.registration_number,
          next.school_type,
          next.board_affiliation,
          next.email,
          next.phone,
          next.address_line,
          next.city,
          next.state,
          next.country,
          next.postal_code,
          next.website,
          next.principal_name,
          next.principal_email,
          next.principal_phone,
          next.contact_person_name,
          next.contact_person_email,
          next.contact_person_phone,
          next.logo_url,
          next.academic_year_label,
        ]
      );

      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        schoolId,
        action: 'SCHOOL_UPDATED',
        targetType: 'school',
        targetId: schoolId,
        metadata: { changed: Object.keys(input) },
      });

      return result.rows[0];
    });

    res.json({ success: true, data: mapSchool(updated) });
  })
);

type StatusAction = 'activate' | 'suspend' | 'archive';

schoolsRouter.post(
  '/:schoolId/:action',
  (req, res, next) => {
    const action = req.params.action as StatusAction;
    const permission =
      action === 'activate'
        ? 'platform.schools.activate'
        : action === 'suspend'
          ? 'platform.schools.suspend'
          : action === 'archive'
            ? 'platform.schools.archive'
            : null;

    if (!permission) {
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Unknown school action' });
      return;
    }
    requirePermission(permission)(req, res, next);
  },
  asyncHandler(async (req, res) => {
    const action = req.params.action as StatusAction;
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);

    const updated = await withAdminDb(admin.id, async (client) => {
      const existing = await client.query<SchoolRow>('select * from schools where id = $1', [schoolId]);
      if (!existing.rowCount) throw new ApiError(404, 'School not found', 'SCHOOL_NOT_FOUND');
      const school = existing.rows[0];

      if (action === 'activate') {
        if (school.status === 'ARCHIVED') {
          throw new ApiError(409, 'Archived schools cannot be activated', 'INVALID_TRANSITION');
        }
        const result = await client.query<SchoolRow>(
          `update schools set status = 'ACTIVE', activated_at = coalesce(activated_at, now()),
             suspended_at = null, updated_at = now()
           where id = $1 returning *`,
          [schoolId]
        );
        await client.query(
          `update subscriptions set status = 'ACTIVE', updated_at = now()
           where school_id = $1 and status = 'TRIAL' and trial_ends_at > now()`,
          [schoolId]
        );
        await writeAudit(client, {
          actorId: admin.id,
          actorEmail: admin.email,
          actorRole: admin.roles[0] || 'SUPER_ADMIN',
          schoolId,
          action: 'SCHOOL_ACTIVATED',
          targetType: 'school',
          targetId: schoolId,
        });
        return result.rows[0];
      }

      if (action === 'suspend') {
        if (school.status === 'ARCHIVED') {
          throw new ApiError(409, 'Archived schools cannot be suspended', 'INVALID_TRANSITION');
        }
        const result = await client.query<SchoolRow>(
          `update schools set status = 'SUSPENDED', suspended_at = now(), updated_at = now()
           where id = $1 returning *`,
          [schoolId]
        );
        await client.query(
          `update subscriptions set status = 'SUSPENDED', updated_at = now()
           where school_id = $1 and status in ('TRIAL', 'ACTIVE')`,
          [schoolId]
        );
        await writeAudit(client, {
          actorId: admin.id,
          actorEmail: admin.email,
          actorRole: admin.roles[0] || 'SUPER_ADMIN',
          schoolId,
          action: 'SCHOOL_SUSPENDED',
          targetType: 'school',
          targetId: schoolId,
        });
        return result.rows[0];
      }

      const result = await client.query<SchoolRow>(
        `update schools set status = 'ARCHIVED', updated_at = now() where id = $1 returning *`,
        [schoolId]
      );
      await client.query(
        `update school_admin_invitations set status = 'REVOKED'
         where school_id = $1 and status = 'PENDING'`,
        [schoolId]
      );
      await client.query(
        `update subscriptions set status = 'CANCELLED', updated_at = now()
         where school_id = $1 and status in ('TRIAL', 'ACTIVE', 'SUSPENDED')`,
        [schoolId]
      );
      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        schoolId,
        action: 'SCHOOL_ARCHIVED',
        targetType: 'school',
        targetId: schoolId,
      });
      return result.rows[0];
    });

    res.json({ success: true, data: mapSchool(updated) });
  })
);

schoolsRouter.post(
  '/:schoolId/invitations',
  requirePermission('platform.invitations.manage'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);

    const invitation = await withAdminDb(admin.id, async (client) => {
      const existing = await client.query<SchoolRow>('select * from schools where id = $1', [schoolId]);
      if (!existing.rowCount) throw new ApiError(404, 'School not found', 'SCHOOL_NOT_FOUND');
      const school = existing.rows[0];
      if (school.status === 'ARCHIVED') {
        throw new ApiError(409, 'Archived schools cannot receive invitations', 'INVALID_TRANSITION');
      }

      const latest = await client.query<{ email: string; full_name: string }>(
        `select email::text as email, full_name from school_admin_invitations
         where school_id = $1 order by created_at desc limit 1`,
        [schoolId]
      );
      if (!latest.rowCount) {
        throw new ApiError(409, 'No administrator contact is recorded for this school', 'NO_INVITATION_RECORD');
      }

      const issued = await insertInvitation(
        client,
        schoolId,
        latest.rows[0].email,
        latest.rows[0].full_name,
        admin.id
      );

      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        schoolId,
        action: 'SCHOOL_ADMIN_INVITATION_ISSUED',
        targetType: 'school_admin_invitation',
        targetId: schoolId,
        metadata: { email: latest.rows[0].email, expiresAt: issued.expiresAt.toISOString() },
      });

      return issued;
    });

    res.status(201).json({ success: true, data: invitation });
  })
);
