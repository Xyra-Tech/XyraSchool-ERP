import { Router } from 'express';
import { PoolClient } from 'pg';
import { requireAuth, requirePermission } from '../auth';
import { withAdminDb } from '../db';
import { ApiError, asyncHandler } from '../errors';
import { SchoolCreateSchema, SchoolUpdateSchema } from '../schemas';
import { randomToken, sha256 } from '../security';
import {
  createCustomWorkspaceTemplate,
  ensureSchoolWorkspaces,
  getDefaultWorkspaceModuleRule,
  getSchoolBrandingAndEntitlements,
  getSchoolFeatureConfiguration,
  invalidateSchoolEntitlementCache,
  resetWorkspaceTemplateToDefault,
  saveUserWorkspaceAndOverrides,
  saveWorkspaceTemplateConfig,
  updateSchoolModulesConfig,
} from '../../../services/entitlementService';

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

    await invalidateSchoolEntitlementCache(schoolId);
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
      next('route');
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
           where school_id = $1 and (status = 'SUSPENDED' or (status = 'TRIAL' and trial_ends_at > now()))`,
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

    await invalidateSchoolEntitlementCache(schoolId);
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

// School Entitlements, Overrides, Invoices & Subscription Lifecycle
schoolsRouter.get(
  '/:schoolId/entitlements',
  requirePermission('platform.schools.view'),
  asyncHandler(async (req, res) => {
    const schoolId = String(req.params.schoolId);
    const bundle = await getSchoolBrandingAndEntitlements(schoolId);
    if (!bundle) throw new ApiError(404, 'School not found', 'SCHOOL_NOT_FOUND');

    const extra = await withAdminDb(req.platformAdmin!.id, async (client) => {
      const catalogRes = await client.query(`select key, name, description, category, module_category, sort_order, depends_on, is_available from feature_catalog order by coalesce(sort_order, 100), name`);
      const ovrRes = await client.query(`select * from school_feature_overrides where school_id = $1 order by updated_at desc`, [schoolId]);
      const roleRestrRes = await client.query(`select * from school_role_feature_restrictions where school_id = $1 order by updated_at desc`, [schoolId]);
      const roleHistRes = await client.query(`select * from role_restriction_history where school_id = $1 order by created_at desc limit 50`, [schoolId]);
      const groupMemRes = await client.query(
        `select g.*, gf.feature_key as gf_key, gf.enabled as gf_enabled, gf.expires_at as gf_expires_at, gf.reason as gf_reason
         from school_group_memberships m
         join school_groups g on g.id = m.group_id
         left join school_group_feature_settings gf on gf.group_id = g.id
         where m.school_id = $1`,
        [schoolId]
      );
      const invRes = await client.query(`select * from subscription_invoices where school_id = $1 order by created_at desc limit 50`, [schoolId]);
      const payRes = await client.query(`select * from subscription_payments where school_id = $1 order by paid_at desc limit 50`, [schoolId]);
      const evtRes = await client.query(`select * from subscription_events where school_id = $1 order by created_at desc limit 50`, [schoolId]);
      const groupFeatures = groupMemRes.rows
        .filter((r) => Boolean(r.gf_key))
        .map((r) => ({
          feature_key: r.gf_key,
          enabled: r.gf_enabled,
          expires_at: r.gf_expires_at,
          reason: r.gf_reason,
        }));
      return {
        catalog: catalogRes.rows,
        overrides: ovrRes.rows,
        roleRestrictions: roleRestrRes.rows,
        roleRestrictionHistory: roleHistRes.rows,
        groupFeatures,
        invoices: invRes.rows,
        payments: payRes.rows,
        events: evtRes.rows,
      };
    });

    res.json({ success: true, data: { ...bundle, ...extra } });
  })
);

schoolsRouter.put(
  '/:schoolId/branding',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const { displayName, logoUrl, profileImageUrl, primaryColor, secondaryColor, tagline, description, defaultLanguage } = req.body || {};

    await withAdminDb(admin.id, async (client) => {
      await client.query(
        `update schools
         set display_name = coalesce($2, display_name),
             logo_url = coalesce($3, logo_url),
             profile_image_url = coalesce($4, profile_image_url),
             primary_color = coalesce($5, primary_color),
             secondary_color = coalesce($6, secondary_color),
             tagline = coalesce($7, tagline),
             description = coalesce($8, description),
             updated_at = now()
         where id = $1`,
        [schoolId, displayName || null, logoUrl || null, profileImageUrl || null, primaryColor || null, secondaryColor || null, tagline || null, description || null]
      );
      if (defaultLanguage === 'en' || defaultLanguage === 'ta') {
        await client.query(
          `update school_settings set default_language = $2, updated_at = now() where school_id = $1`,
          [schoolId, defaultLanguage]
        );
      }
      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        schoolId,
        action: 'SCHOOL_BRANDING_UPDATED',
        targetType: 'school',
        targetId: schoolId,
        metadata: { displayName, primaryColor, secondaryColor, defaultLanguage },
      });
    });

    await invalidateSchoolEntitlementCache(schoolId);
    const updated = await getSchoolBrandingAndEntitlements(schoolId);
    res.json({ success: true, data: updated });
  })
);

schoolsRouter.put(
  '/:schoolId/overrides',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const { featureKey, enabled, expiresAt, reason } = req.body || {};
    if (!featureKey || typeof enabled !== 'boolean') {
      throw new ApiError(422, 'featureKey and enabled (boolean) are required', 'VALIDATION_ERROR');
    }

    await withAdminDb(admin.id, async (client) => {
      const prevRes = await client.query<{ enabled: boolean }>(
        `select enabled from school_feature_overrides where school_id = $1 and feature_key = $2`,
        [schoolId, featureKey]
      );
      await client.query(
        `insert into school_feature_overrides (school_id, feature_key, enabled, expires_at, reason, updated_by)
         values ($1, $2, $3, $4::timestamptz, $5, $6)
         on conflict (school_id, feature_key) do update
           set enabled = excluded.enabled, expires_at = excluded.expires_at, reason = excluded.reason,
               updated_by = excluded.updated_by, updated_at = now()`,
        [schoolId, featureKey, enabled, expiresAt || null, reason || null, admin.email]
      );
      // Mirror school-level module setting so School Admin UI reflects the current state consistently
      await client.query(
        `insert into school_module_settings (school_id, feature_key, enabled, reason, updated_by, updated_at)
         values ($1, $2, $3, $4, $5, now())
         on conflict (school_id, feature_key) do update
           set enabled = excluded.enabled, reason = excluded.reason, updated_by = excluded.updated_by, updated_at = now()`,
        [schoolId, featureKey, enabled, reason || null, admin.email]
      );
      await client.query(
        `insert into feature_configuration_history
           (school_id, scope, target_id, target_name, feature_key, actor_id, actor_email, actor_role, previous_value, new_value, reason)
         values ($1, 'SCHOOL_MODULE', $2, $2, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8)`,
        [
          schoolId,
          featureKey,
          admin.id,
          admin.email,
          admin.roles[0] || 'SUPER_ADMIN',
          JSON.stringify(prevRes.rows[0] ?? null),
          JSON.stringify({ enabled, expiresAt: expiresAt || null }),
          reason || null,
        ]
      );
      await client.query(
        `insert into subscription_events (school_id, event_type, actor_email, details)
         values ($1, 'FEATURE_OVERRIDE', $2, $3::jsonb)`,
        [schoolId, admin.email, JSON.stringify({ featureKey, enabled, expiresAt, reason })]
      );
      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        schoolId,
        action: 'SCHOOL_FEATURE_OVERRIDE',
        targetType: 'feature_override',
        targetId: featureKey,
        metadata: { enabled, expiresAt, reason },
      });
    });

    await invalidateSchoolEntitlementCache(schoolId);
    const bundle = await getSchoolBrandingAndEntitlements(schoolId);
    res.json({ success: true, data: bundle });
  })
);

schoolsRouter.patch(
  '/:schoolId/subscription',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const {
      planCode,
      status,
      paymentStatus,
      trialEndsAt,
      graceEndsAt,
      renewalDate,
      discountPct,
      customStudentLimit,
      customStaffLimit,
      gracePeriodDays,
      readOnlyInOverdue,
      allowSelfRecordExport,
    } = req.body || {};

    await withAdminDb(admin.id, async (client) => {
      if (planCode) {
        await client.query(`update schools set plan_code = $2, updated_at = now() where id = $1`, [schoolId, planCode]);
      }
      await client.query(
        `update subscriptions
         set plan_code = coalesce($2, plan_code),
             status = coalesce($3, status),
             payment_status = coalesce($4, payment_status),
             trial_ends_at = coalesce($5::timestamptz, trial_ends_at),
             grace_ends_at = coalesce($6::timestamptz, grace_ends_at),
             renewal_date = coalesce($7::timestamptz, renewal_date),
             discount_pct = coalesce($8, discount_pct),
             custom_student_limit = coalesce($9, custom_student_limit),
             custom_staff_limit = coalesce($10, custom_staff_limit),
             grace_period_days = coalesce($11, grace_period_days),
             read_only_in_overdue = coalesce($12, read_only_in_overdue),
             allow_self_record_export = coalesce($13, allow_self_record_export),
             updated_at = now()
         where school_id = $1`,
        [
          schoolId,
          planCode || null,
          status || null,
          paymentStatus || null,
          trialEndsAt || null,
          graceEndsAt || null,
          renewalDate || null,
          typeof discountPct === 'number' ? discountPct : null,
          typeof customStudentLimit === 'number' ? customStudentLimit : null,
          typeof customStaffLimit === 'number' ? customStaffLimit : null,
          typeof gracePeriodDays === 'number' ? gracePeriodDays : null,
          typeof readOnlyInOverdue === 'boolean' ? readOnlyInOverdue : null,
          typeof allowSelfRecordExport === 'boolean' ? allowSelfRecordExport : null,
        ]
      );
      await client.query(
        `insert into subscription_events (school_id, event_type, actor_email, details)
         values ($1, 'SUBSCRIPTION_UPDATED', $2, $3::jsonb)`,
        [schoolId, admin.email, JSON.stringify({ planCode, status, paymentStatus, discountPct, gracePeriodDays, readOnlyInOverdue })]
      );
      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        schoolId,
        action: 'SCHOOL_SUBSCRIPTION_UPDATED',
        targetType: 'subscription',
        targetId: schoolId,
        metadata: { planCode, status, paymentStatus, discountPct, gracePeriodDays, readOnlyInOverdue },
      });
    });

    await invalidateSchoolEntitlementCache(schoolId);
    const bundle = await getSchoolBrandingAndEntitlements(schoolId);
    res.json({ success: true, data: bundle });
  })
);

// =============================================================================
// Workday-Inspired Module & Workspace Configuration Endpoints (Super Admin)
// =============================================================================

schoolsRouter.get(
  '/:schoolId/feature-config',
  requirePermission('platform.schools.view'),
  asyncHandler(async (req, res) => {
    const schoolId = String(req.params.schoolId);
    const cfg = await getSchoolFeatureConfiguration(schoolId);
    if (!cfg) throw new ApiError(404, 'School not found', 'SCHOOL_NOT_FOUND');
    res.json({ success: true, data: cfg });
  })
);

schoolsRouter.put(
  '/:schoolId/modules',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const updates = Array.isArray(req.body?.updates)
      ? req.body.updates
      : req.body?.featureKey && typeof req.body?.enabled === 'boolean'
        ? [{ featureKey: String(req.body.featureKey), enabled: Boolean(req.body.enabled) }]
        : [];
    if (updates.length === 0) {
      throw new ApiError(422, 'Provide updates array with { featureKey, enabled }', 'VALIDATION_ERROR');
    }
    const result = await updateSchoolModulesConfig(schoolId, updates, req.body?.reason, {
      id: admin.id,
      email: admin.email,
      role: admin.roles[0] || 'SUPER_ADMIN',
      isSuperAdmin: true,
    });
    if (!result.ok) throw new ApiError(result.status, result.message, result.code);
    const cfg = await getSchoolFeatureConfiguration(schoolId);
    res.json({ success: true, data: cfg });
  })
);

schoolsRouter.post(
  '/:schoolId/workspaces',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const { name, description, baseRole, cloneFromWorkspaceId } = req.body || {};
    if (!name || !baseRole) {
      throw new ApiError(422, 'Workspace name and baseRole are required', 'VALIDATION_ERROR');
    }
    const created = await createCustomWorkspaceTemplate(
      schoolId,
      { name: String(name), description: description ? String(description) : undefined, baseRole: String(baseRole), cloneFromWorkspaceId },
      { id: admin.id, email: admin.email, role: admin.roles[0] || 'SUPER_ADMIN', isSuperAdmin: true }
    );
    if (!created.ok) throw new ApiError(created.status, created.message, created.code);
    const cfg = await getSchoolFeatureConfiguration(schoolId);
    res.status(201).json({ success: true, data: cfg, workspace: created.workspace });
  })
);

schoolsRouter.put(
  '/:schoolId/workspaces/:workspaceId',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const workspaceId = String(req.params.workspaceId);
    const result = await saveWorkspaceTemplateConfig(schoolId, workspaceId, req.body || {}, req.body?.reason, {
      id: admin.id,
      email: admin.email,
      role: admin.roles[0] || 'SUPER_ADMIN',
      isSuperAdmin: true,
    });
    if (!result.ok) throw new ApiError(result.status, result.message, result.code);
    const cfg = await getSchoolFeatureConfiguration(schoolId);
    res.json({ success: true, data: cfg });
  })
);

schoolsRouter.post(
  '/:schoolId/workspaces/:workspaceId/reset',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const workspaceId = String(req.params.workspaceId);
    const result = await resetWorkspaceTemplateToDefault(schoolId, workspaceId, req.body?.reason, {
      id: admin.id,
      email: admin.email,
      role: admin.roles[0] || 'SUPER_ADMIN',
      isSuperAdmin: true,
    });
    if (!result.ok) throw new ApiError(result.status, result.message, result.code);
    const cfg = await getSchoolFeatureConfiguration(schoolId);
    res.json({ success: true, data: cfg });
  })
);

schoolsRouter.put(
  '/:schoolId/users/:userId/permissions',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const userId = String(req.params.userId);
    const result = await saveUserWorkspaceAndOverrides(schoolId, userId, req.body || {}, req.body?.reason, {
      id: admin.id,
      email: admin.email,
      role: admin.roles[0] || 'SUPER_ADMIN',
      isSuperAdmin: true,
    });
    if (!result.ok) throw new ApiError(result.status, result.message, result.code);
    const cfg = await getSchoolFeatureConfiguration(schoolId);
    res.json({ success: true, data: cfg });
  })
);

schoolsRouter.put(
  '/:schoolId/role-restrictions',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const { featureKey, roles, enabled, expiresAt, reason } = req.body || {};
    const roleList: string[] = Array.isArray(roles)
      ? roles.map((r) => String(r).trim()).filter(Boolean)
      : req.body?.roleCode
        ? [String(req.body.roleCode).trim()]
        : [];

    if (!featureKey || roleList.length === 0 || typeof enabled !== 'boolean') {
      throw new ApiError(422, 'featureKey, roles (non-empty array), and enabled (boolean) are required', 'VALIDATION_ERROR');
    }

    await withAdminDb(admin.id, async (client) => {
      await ensureSchoolWorkspaces(client, schoolId, admin.email);
      for (const roleCode of roleList) {
        await client.query(
          `insert into school_role_feature_restrictions (school_id, feature_key, role_code, enabled, expires_at, reason, updated_by)
           values ($1, $2, $3, $4, $5::timestamptz, $6, $7)
           on conflict (school_id, feature_key, role_code) do update
             set enabled = excluded.enabled, expires_at = excluded.expires_at, reason = excluded.reason,
                 updated_by = excluded.updated_by, updated_at = now()`,
          [schoolId, featureKey, roleCode, enabled, expiresAt || null, reason || null, admin.email]
        );
        await client.query(
          `insert into role_restriction_history (school_id, feature_key, role_code, enabled, expires_at, reason, actor_email)
           values ($1, $2, $3, $4, $5::timestamptz, $6, $7)`,
          [schoolId, featureKey, roleCode, enabled, expiresAt || null, reason || null, admin.email]
        );
        // Sync into corresponding configurable workspace template
        const wsRes = await client.query<{ id: string }>(
          `select id::text from school_workspaces where school_id = $1 and (code = $2 or base_role = $2) order by is_system desc limit 1`,
          [schoolId, roleCode]
        );
        if (wsRes.rows[0]) {
          const defRule = getDefaultWorkspaceModuleRule(roleCode, featureKey);
          await client.query(
            `insert into school_workspace_modules (school_id, workspace_id, feature_key, enabled, actions_json, reason, updated_by, updated_at)
             values ($1, $2, $3, $4, $5::jsonb, $6, $7, now())
             on conflict (workspace_id, feature_key) do update
               set enabled = excluded.enabled, reason = excluded.reason, updated_by = excluded.updated_by, updated_at = now()`,
            [schoolId, wsRes.rows[0].id, featureKey, enabled, JSON.stringify(defRule.actions), reason || null, admin.email]
          );
        }
      }
      await client.query(
        `insert into subscription_events (school_id, event_type, actor_email, details)
         values ($1, 'ROLE_RESTRICTION_UPDATED', $2, $3::jsonb)`,
        [schoolId, admin.email, JSON.stringify({ featureKey, roles: roleList, enabled, expiresAt, reason })]
      );
      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        schoolId,
        action: 'SCHOOL_ROLE_RESTRICTION_UPDATED',
        targetType: 'role_restriction',
        targetId: featureKey,
        metadata: { roles: roleList, enabled, expiresAt, reason },
      });
    });

    await invalidateSchoolEntitlementCache(schoolId);
    const bundle = await getSchoolBrandingAndEntitlements(schoolId);
    res.json({ success: true, data: bundle });
  })
);

schoolsRouter.delete(
  '/:schoolId/role-restrictions',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const { featureKey, roleCode, reason } = req.body || {};
    if (!featureKey || !roleCode) {
      throw new ApiError(422, 'featureKey and roleCode are required', 'VALIDATION_ERROR');
    }

    await withAdminDb(admin.id, async (client) => {
      await client.query(
        `delete from school_role_feature_restrictions where school_id = $1 and feature_key = $2 and role_code = $3`,
        [schoolId, featureKey, roleCode]
      );
      await client.query(
        `insert into role_restriction_history (school_id, feature_key, role_code, enabled, reason, actor_email)
         values ($1, $2, $3, true, $4, $5)`,
        [schoolId, featureKey, roleCode, reason || 'Role restriction cleared', admin.email]
      );
      const wsRes = await client.query<{ id: string }>(
        `select id::text from school_workspaces where school_id = $1 and (code = $2 or base_role = $2) order by is_system desc limit 1`,
        [schoolId, roleCode]
      );
      if (wsRes.rows[0]) {
        const defRule = getDefaultWorkspaceModuleRule(roleCode, featureKey);
        await client.query(
          `insert into school_workspace_modules (school_id, workspace_id, feature_key, enabled, actions_json, reason, updated_by, updated_at)
           values ($1, $2, $3, $4, $5::jsonb, $6, $7, now())
           on conflict (workspace_id, feature_key) do update
             set enabled = excluded.enabled, actions_json = excluded.actions_json, reason = excluded.reason,
                 updated_by = excluded.updated_by, updated_at = now()`,
          [schoolId, wsRes.rows[0].id, featureKey, defRule.enabled, JSON.stringify(defRule.actions), reason || 'Restored default', admin.email]
        );
      }
      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        schoolId,
        action: 'SCHOOL_ROLE_RESTRICTION_CLEARED',
        targetType: 'role_restriction',
        targetId: featureKey,
        metadata: { roleCode, reason },
      });
    });

    await invalidateSchoolEntitlementCache(schoolId);
    const bundle = await getSchoolBrandingAndEntitlements(schoolId);
    res.json({ success: true, data: bundle });
  })
);

schoolsRouter.post(
  '/:schoolId/invoices',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const { planCode, amount, discountAmount = 0, dueDate } = req.body || {};
    if (!planCode || typeof amount !== 'number' || !dueDate) {
      throw new ApiError(422, 'planCode, amount, and dueDate are required', 'VALIDATION_ERROR');
    }
    const netAmount = Math.max(0, amount - discountAmount);
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

    const inv = await withAdminDb(admin.id, async (client) => {
      const ins = await client.query(
        `insert into subscription_invoices (school_id, invoice_number, plan_code, amount, discount_amount, net_amount, due_date)
         values ($1, $2, $3, $4, $5, $6, $7::date) returning *`,
        [schoolId, invoiceNumber, planCode, amount, discountAmount, netAmount, dueDate]
      );
      return ins.rows[0];
    });
    res.status(201).json({ success: true, data: inv });
  })
);

schoolsRouter.post(
  '/:schoolId/payments',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const schoolId = String(req.params.schoolId);
    const { invoiceId, amount, provider = 'MANUAL', providerTxId, idempotencyKey } = req.body || {};
    if (typeof amount !== 'number' || !idempotencyKey) {
      throw new ApiError(422, 'amount and idempotencyKey are required', 'VALIDATION_ERROR');
    }

    const payment = await withAdminDb(admin.id, async (client) => {
      const dup = await client.query(
        `select * from subscription_payments where idempotency_key = $1`,
        [idempotencyKey]
      );
      if (dup.rows[0]) return dup.rows[0];

      const ins = await client.query(
        `insert into subscription_payments (school_id, invoice_id, amount, provider, provider_tx_id, idempotency_key, recorded_by)
         values ($1, $2, $3, $4, $5, $6, $7) returning *`,
        [schoolId, invoiceId || null, amount, provider, providerTxId || null, idempotencyKey, admin.email]
      );
      if (invoiceId) {
        await client.query(
          `update subscription_invoices set status = 'PAID', paid_at = now() where id = $1 and school_id = $2`,
          [invoiceId, schoolId]
        );
      }
      await client.query(
        `update subscriptions set status = 'ACTIVE', payment_status = 'PAID', updated_at = now() where school_id = $1`,
        [schoolId]
      );
      return ins.rows[0];
    });
    await invalidateSchoolEntitlementCache(schoolId);
    res.status(201).json({ success: true, data: payment });
  })
);

// =============================================================================
// Trust / Multi-School Group Controls (/api/v1/platform/groups)
// =============================================================================
export const groupsRouter = Router();
groupsRouter.use(requireAuth);

groupsRouter.get(
  '/',
  requirePermission('platform.schools.view'),
  asyncHandler(async (req, res) => {
    const groups = await withAdminDb(req.platformAdmin!.id, async (client) => {
      const gRes = await client.query(`select * from school_groups order by created_at desc`);
      const mRes = await client.query(
        `select m.group_id, s.id, s.code, s.name, s.city, s.state, s.status, s.plan_code
         from school_group_memberships m
         join schools s on s.id = m.school_id
         order by s.name`
      );
      const fRes = await client.query(`select * from school_group_feature_settings order by feature_key`);
      return gRes.rows.map((g) => ({
        ...g,
        schools: mRes.rows.filter((m) => m.group_id === g.id),
        features: fRes.rows.filter((f) => f.group_id === g.id),
      }));
    });
    res.json({ success: true, data: groups });
  })
);

groupsRouter.post(
  '/',
  requirePermission('platform.schools.create'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const { name, code, description = '', sharedPlanCode, schoolIds = [] } = req.body || {};
    if (!name || !code) {
      throw new ApiError(422, 'Group name and unique code are required', 'VALIDATION_ERROR');
    }

    const group = await withAdminDb(admin.id, async (client) => {
      const ins = await client.query(
        `insert into school_groups (name, code, description, shared_plan_code, created_by)
         values ($1, $2, $3, $4, $5) returning *`,
        [String(name).trim(), String(code).trim().toUpperCase(), String(description), sharedPlanCode || null, admin.id]
      );
      const grp = ins.rows[0];
      if (Array.isArray(schoolIds)) {
        for (const sid of schoolIds) {
          await client.query(
            `insert into school_group_memberships (group_id, school_id, added_by)
             values ($1, $2, $3)
             on conflict (school_id) do update set group_id = excluded.group_id, added_by = excluded.added_by, added_at = now()`,
            [grp.id, sid, admin.email]
          );
        }
      }
      await client.query(
        `insert into school_group_audit_logs (group_id, actor_email, action, target_id, details)
         values ($1, $2, 'GROUP_CREATED', $3, $4::jsonb)`,
        [grp.id, admin.email, grp.code, JSON.stringify({ name, sharedPlanCode, schoolIds })]
      );
      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        action: 'SCHOOL_GROUP_CREATED',
        targetType: 'school_group',
        targetId: grp.id,
        metadata: { name, code: grp.code, sharedPlanCode },
      });
      return grp;
    });
    res.status(201).json({ success: true, data: group });
  })
);

groupsRouter.get(
  '/:groupId',
  requirePermission('platform.schools.view'),
  asyncHandler(async (req, res) => {
    const groupId = String(req.params.groupId);
    const data = await withAdminDb(req.platformAdmin!.id, async (client) => {
      const gRes = await client.query(`select * from school_groups where id = $1 limit 1`, [groupId]);
      const mRes = await client.query(
        `select m.id as membership_id, m.added_at, m.added_by, s.*
         from school_group_memberships m
         join schools s on s.id = m.school_id
         where m.group_id = $1
         order by s.name`,
        [groupId]
      );
      const fRes = await client.query(`select * from school_group_feature_settings where group_id = $1 order by feature_key`, [groupId]);
      const aRes = await client.query(`select * from school_group_audit_logs where group_id = $1 order by created_at desc limit 100`, [groupId]);
      if (!gRes.rows[0]) return null;
      return {
        ...gRes.rows[0],
        schools: mRes.rows,
        features: fRes.rows,
        auditLogs: aRes.rows,
      };
    });
    if (!data) throw new ApiError(404, 'School group not found', 'GROUP_NOT_FOUND');
    res.json({ success: true, data });
  })
);

groupsRouter.post(
  '/:groupId/schools',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const groupId = String(req.params.groupId);
    const schoolIds: string[] = Array.isArray(req.body?.schoolIds)
      ? req.body.schoolIds
      : req.body?.schoolId
        ? [String(req.body.schoolId)]
        : [];
    if (schoolIds.length === 0) {
      throw new ApiError(422, 'schoolId or schoolIds array is required', 'VALIDATION_ERROR');
    }

    await withAdminDb(admin.id, async (client) => {
      for (const sid of schoolIds) {
        await client.query(
          `insert into school_group_memberships (group_id, school_id, added_by)
           values ($1, $2, $3)
           on conflict (school_id) do update set group_id = excluded.group_id, added_by = excluded.added_by, added_at = now()`,
          [groupId, sid, admin.email]
        );
      }
      await client.query(
        `insert into school_group_audit_logs (group_id, actor_email, action, target_id, details)
         values ($1, $2, 'SCHOOLS_ADDED_TO_GROUP', $1, $3::jsonb)`,
        [groupId, admin.email, JSON.stringify({ schoolIds })]
      );
      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        action: 'SCHOOL_GROUP_MEMBER_ADDED',
        targetType: 'school_group',
        targetId: groupId,
        metadata: { schoolIds },
      });
    });

    await Promise.all(schoolIds.map((sid) => invalidateSchoolEntitlementCache(sid)));
    res.json({ success: true, message: 'Schools added to trust/group.' });
  })
);

groupsRouter.delete(
  '/:groupId/schools/:schoolId',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const groupId = String(req.params.groupId);
    const schoolId = String(req.params.schoolId);

    await withAdminDb(admin.id, async (client) => {
      await client.query(
        `delete from school_group_memberships where group_id = $1 and school_id = $2`,
        [groupId, schoolId]
      );
      await client.query(
        `insert into school_group_audit_logs (group_id, actor_email, action, target_id, details)
         values ($1, $2, 'SCHOOL_REMOVED_FROM_GROUP', $3, '{}'::jsonb)`,
        [groupId, admin.email, schoolId]
      );
      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        schoolId,
        action: 'SCHOOL_GROUP_MEMBER_REMOVED',
        targetType: 'school_group',
        targetId: groupId,
        metadata: { schoolId },
      });
    });

    await invalidateSchoolEntitlementCache(schoolId);
    res.json({ success: true, message: 'School removed from group.' });
  })
);

groupsRouter.put(
  '/:groupId/features',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const groupId = String(req.params.groupId);
    const { featureKey, enabled, expiresAt, reason } = req.body || {};
    if (!featureKey || typeof enabled !== 'boolean') {
      throw new ApiError(422, 'featureKey and enabled (boolean) are required', 'VALIDATION_ERROR');
    }

    const memberIds = await withAdminDb(admin.id, async (client) => {
      await client.query(
        `insert into school_group_feature_settings (group_id, feature_key, enabled, expires_at, reason, updated_by)
         values ($1, $2, $3, $4::timestamptz, $5, $6)
         on conflict (group_id, feature_key) do update
           set enabled = excluded.enabled, expires_at = excluded.expires_at, reason = excluded.reason,
               updated_by = excluded.updated_by, updated_at = now()`,
        [groupId, featureKey, enabled, expiresAt || null, reason || null, admin.email]
      );
      await client.query(
        `insert into school_group_audit_logs (group_id, actor_email, action, target_id, details)
         values ($1, $2, 'GROUP_FEATURE_UPDATED', $3, $4::jsonb)`,
        [groupId, admin.email, featureKey, JSON.stringify({ enabled, expiresAt, reason })]
      );
      await client.query(
        `insert into subscription_events (school_id, event_type, actor_email, details)
         select m.school_id, 'GROUP_FEATURE_SETTING', $2, $3::jsonb
         from school_group_memberships m where m.group_id = $1`,
        [groupId, admin.email, JSON.stringify({ groupId, featureKey, enabled, expiresAt, reason })]
      );
      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        action: 'SCHOOL_GROUP_FEATURE_UPDATED',
        targetType: 'school_group',
        targetId: groupId,
        metadata: { featureKey, enabled, expiresAt, reason },
      });
      const mRes = await client.query<{ school_id: string }>(
        `select school_id::text from school_group_memberships where group_id = $1`,
        [groupId]
      );
      return mRes.rows.map((r) => r.school_id);
    });

    await Promise.all(memberIds.map((sid) => invalidateSchoolEntitlementCache(sid)));
    res.json({ success: true, message: 'Group feature configuration updated.' });
  })
);

groupsRouter.put(
  '/:groupId/subscription',
  requirePermission('platform.schools.update'),
  asyncHandler(async (req, res) => {
    const admin = req.platformAdmin!;
    const groupId = String(req.params.groupId);
    const { sharedPlanCode, status, applyToMembers = true } = req.body || {};

    const memberIds = await withAdminDb(admin.id, async (client) => {
      await client.query(
        `update school_groups
         set shared_plan_code = coalesce($2, shared_plan_code),
             status = coalesce($3, status),
             updated_at = now()
         where id = $1`,
        [groupId, sharedPlanCode || null, status || null]
      );
      if (applyToMembers && sharedPlanCode) {
        await client.query(
          `update schools set plan_code = $2, updated_at = now()
           where id in (select school_id from school_group_memberships where group_id = $1)`,
          [groupId, sharedPlanCode]
        );
        await client.query(
          `update subscriptions set plan_code = $2, updated_at = now()
           where school_id in (select school_id from school_group_memberships where group_id = $1)`,
          [groupId, sharedPlanCode]
        );
      }
      await client.query(
        `insert into school_group_audit_logs (group_id, actor_email, action, target_id, details)
         values ($1, $2, 'GROUP_SUBSCRIPTION_UPDATED', $1, $3::jsonb)`,
        [groupId, admin.email, JSON.stringify({ sharedPlanCode, status, applyToMembers })]
      );
      await writeAudit(client, {
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.roles[0] || 'SUPER_ADMIN',
        action: 'SCHOOL_GROUP_SUBSCRIPTION_UPDATED',
        targetType: 'school_group',
        targetId: groupId,
        metadata: { sharedPlanCode, status, applyToMembers },
      });
      const mRes = await client.query<{ school_id: string }>(
        `select school_id::text from school_group_memberships where group_id = $1`,
        [groupId]
      );
      return mRes.rows.map((r) => r.school_id);
    });

    await Promise.all(memberIds.map((sid) => invalidateSchoolEntitlementCache(sid)));
    res.json({ success: true, message: 'Group subscription settings updated.' });
  })
);
