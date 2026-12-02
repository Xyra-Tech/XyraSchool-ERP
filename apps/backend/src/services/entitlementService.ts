import { NextFunction, Request, Response } from 'express';
import { ownerQuery } from '../modules/platform/db';

export interface SchoolBranding {
  schoolId: string;
  code: string;
  name: string;
  displayName: string;
  logoUrl: string | null;
  profileImageUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  tagline: string | null;
  description: string | null;
  addressLine: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  phone: string;
  email: string;
  website: string | null;
  principalName: string;
  registrationNumber: string | null;
  academicYearLabel: string;
  defaultLanguage: 'en' | 'ta';
  platformAttribution: string;
}

export interface SchoolEntitlementBundle {
  branding: SchoolBranding;
  subscription: {
    id: string | null;
    planCode: string;
    planName: string;
    status: string;
    paymentStatus: string;
    startsAt: string | null;
    trialEndsAt: string | null;
    graceEndsAt: string | null;
    renewalDate: string | null;
    discountPct: number;
    gracePeriodDays: number;
    readOnlyInOverdue: boolean;
    readOnlyMode: boolean;
    allowSelfRecordExport: boolean;
  };
  group: {
    id: string;
    name: string;
    code: string;
    status: string;
  } | null;
  limits: {
    maxStudents: number | null;
    maxStaff: number | null;
    storageLimitMb: number;
  };
  usage: {
    activeStaff: number;
    activeStudents: number;
  };
  enabledFeatures: string[];
  featureMap: Record<string, boolean>;
  schoolFeatureMap: Record<string, boolean>;
  roleDeniedFeatures: string[];
  warning: string | null;
}

export type EntitlementLookupResult =
  | { ok: true; bundle: SchoolEntitlementBundle }
  | { ok: false; code: 'SCHOOL_NOT_FOUND' | 'DB_UNAVAILABLE'; message: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const VALID_ERP_ROLES = new Set([
  'PRINCIPAL',
  'HOD',
  'TEACHER',
  'ADMINISTRATIVE_STAFF',
  'OTHER_STAFF',
  'MANAGEMENT',
  'PARENT',
  'STUDENT',
]);

function isDemoFixtureFallbackAllowed(schoolIdOrCode: string): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  if (schoolIdOrCode !== 'SCH-XYRA-01' && schoolIdOrCode !== 'XYRA-BLR-01') return false;
  return process.env.NODE_ENV === 'test' || process.env.SEED_DEMO_DATA === 'true' || process.env.ALLOW_DEV_FIXTURE_FALLBACK === 'true';
}

export async function resolveSchoolEntitlements(
  schoolIdOrCode: string,
  actorRole?: string,
  options?: { allowFixtureFallback?: boolean }
): Promise<EntitlementLookupResult> {
  if (!schoolIdOrCode || !schoolIdOrCode.trim()) {
    return { ok: false, code: 'SCHOOL_NOT_FOUND', message: 'Missing school identifier.' };
  }

  try {
    const isUuid = UUID_RE.test(schoolIdOrCode);
    const schoolRes = await ownerQuery<any>(
      isUuid
        ? `select * from schools where id = $1 limit 1`
        : `select * from schools where code = $1 limit 1`,
      [schoolIdOrCode]
    );
    const school = schoolRes.rows[0];

    const catRes = await ownerQuery<{ key: string; is_available: boolean }>(
      `select key, is_available from feature_catalog`
    );

    if (!school) {
      const allowFixture = options?.allowFixtureFallback ?? true;
      if (allowFixture && isDemoFixtureFallbackAllowed(schoolIdOrCode)) {
        const allMap: Record<string, boolean> = {};
        for (const c of catRes.rows) allMap[c.key] = c.is_available;
        return {
          ok: true,
          bundle: {
            branding: {
              schoolId: schoolIdOrCode,
              code: 'XYRA-BLR-01',
              name: 'XyraTech Public Academy',
              displayName: 'XyraTech Public Academy',
              logoUrl: null,
              profileImageUrl: null,
              primaryColor: '#0284c7',
              secondaryColor: '#0f172a',
              tagline: 'Excellence in Holistic Education',
              description: null,
              addressLine: '12th Main, Indiranagar',
              city: 'Bengaluru',
              state: 'Karnataka',
              country: 'India',
              postalCode: '560038',
              phone: '080-4123-9800',
              email: 'office@xyraschool.edu',
              website: 'https://xyraschool.edu',
              principalName: 'Dr. Rajeshwar Rao',
              registrationNumber: null,
              academicYearLabel: '2026–2027',
              defaultLanguage: 'en',
              platformAttribution: 'Powered by XyraTech School ERP',
            },
            subscription: {
              id: null,
              planCode: 'ENTERPRISE',
              planName: 'Enterprise',
              status: 'ACTIVE',
              paymentStatus: 'PAID',
              startsAt: null,
              trialEndsAt: null,
              graceEndsAt: null,
              renewalDate: null,
              discountPct: 0,
              gracePeriodDays: 7,
              readOnlyInOverdue: true,
              readOnlyMode: false,
              allowSelfRecordExport: true,
            },
            group: null,
            limits: { maxStudents: null, maxStaff: null, storageLimitMb: 51200 },
            usage: { activeStaff: 0, activeStudents: 0 },
            enabledFeatures: Object.keys(allMap).filter((k) => allMap[k]),
            featureMap: allMap,
            schoolFeatureMap: { ...allMap },
            roleDeniedFeatures: [],
            warning: null,
          },
        };
      }
      return { ok: false, code: 'SCHOOL_NOT_FOUND', message: 'School account does not exist.' };
    }

    const [
      subRes,
      settingsRes,
      groupMemRes,
      ovrRes,
      roleRestrRes,
      staffCountRes,
      studentCountRes,
    ] = await Promise.all([
      ownerQuery<any>(
        `select * from subscriptions where school_id = $1 order by created_at desc limit 1`,
        [school.id]
      ),
      ownerQuery<{ default_language: string }>(
        `select default_language from school_settings where school_id = $1 limit 1`,
        [school.id]
      ),
      ownerQuery<{ group_id: string; group_name: string; group_code: string; group_status: string; shared_plan_code: string | null }>(
        `select g.id::text as group_id, g.name as group_name, g.code as group_code,
                g.status as group_status, g.shared_plan_code
         from school_group_memberships m
         join school_groups g on g.id = m.group_id
         where m.school_id = $1
         limit 1`,
        [school.id]
      ),
      ownerQuery<{ feature_key: string; enabled: boolean; expires_at: Date | null }>(
        `select feature_key, enabled, expires_at from school_feature_overrides where school_id = $1`,
        [school.id]
      ),
      ownerQuery<{ feature_key: string; role_code: string; enabled: boolean; expires_at: Date | null }>(
        `select feature_key, role_code, enabled, expires_at from school_role_feature_restrictions where school_id = $1`,
        [school.id]
      ),
      ownerQuery<{ cnt: number }>(
        `select count(*)::int as cnt from school_users where school_id = $1 and status = 'ACTIVE'`,
        [school.id]
      ),
      ownerQuery<{ cnt: number }>(
        `select count(*)::int as cnt from erp_students where school_id = $1 and status = 'ACTIVE'`,
        [school.id]
      ),
    ]);

    const sub = subRes.rows[0];
    const effectivePlanCode = sub?.plan_code || school.plan_code;
    const groupRow = groupMemRes.rows[0] || null;

    const [planRes, planFeatRes, groupFeatRes] = await Promise.all([
      ownerQuery<any>(
        `select * from subscription_plans where code = $1 limit 1`,
        [effectivePlanCode]
      ),
      ownerQuery<{ feature_key: string }>(
        `select feature_key from plan_features where plan_code = $1`,
        [effectivePlanCode]
      ),
      groupRow
        ? ownerQuery<{ feature_key: string; enabled: boolean; expires_at: Date | null }>(
            `select feature_key, enabled, expires_at from school_group_feature_settings where group_id = $1`,
            [groupRow.group_id]
          )
        : Promise.resolve({ rows: [] as Array<{ feature_key: string; enabled: boolean; expires_at: Date | null }> }),
    ]);

    const plan = planRes.rows[0];
    let subStatus: string = sub?.status || 'ACTIVE';
    const subPaymentStatus: string = sub?.payment_status || 'PAID';
    const readOnlyInOverdue: boolean = sub?.read_only_in_overdue ?? true;
    const gracePeriodDays: number = Number(sub?.grace_period_days ?? 7);
    const allowSelfRecordExport: boolean = sub?.allow_self_record_export ?? true;
    const now = new Date();

    let warning: string | null = null;
    let hardLocked = false;
    let readOnlyMode = false;

    if (school.status === 'SUSPENDED' || school.status === 'ARCHIVED') {
      hardLocked = true;
      warning = `School account is ${school.status.toLowerCase()}. Restricted modules are locked while all data is preserved.`;
    } else if (groupRow && groupRow.group_status === 'SUSPENDED') {
      hardLocked = true;
      warning = `Trust / School Group (${groupRow.group_name}) is suspended. Modules are temporarily locked while records are preserved.`;
    } else if (['SUSPENDED', 'CANCELLED', 'EXPIRED'].includes(subStatus)) {
      hardLocked = true;
      warning = `Subscription is ${subStatus.toLowerCase()}. Please renew your plan to restore full module access.`;
    } else if (subStatus === 'TRIAL' && sub?.trial_ends_at && new Date(sub.trial_ends_at) < now) {
      const graceEnd = sub?.grace_ends_at
        ? new Date(sub.grace_ends_at)
        : new Date(new Date(sub.trial_ends_at).getTime() + gracePeriodDays * 24 * 60 * 60 * 1000);
      if (graceEnd >= now) {
        subStatus = 'GRACE_PERIOD';
        warning = `Trial expired; currently in grace period until ${graceEnd.toLocaleDateString('en-IN')}.`;
      } else {
        subStatus = 'EXPIRED';
        hardLocked = true;
        warning = 'Trial period has expired. Please upgrade or contact XyraTech support.';
      }
    } else if (subStatus === 'GRACE_PERIOD' && sub?.grace_ends_at && new Date(sub.grace_ends_at) < now) {
      subStatus = 'OVERDUE';
      if (readOnlyInOverdue) {
        readOnlyMode = true;
        warning = 'Grace period has ended and payment is overdue. Portal is in read-only mode for records until invoice settlement.';
      } else {
        hardLocked = true;
        warning = 'Grace period has ended and payment is overdue. Modules are locked until payment is settled.';
      }
    } else if (subStatus === 'OVERDUE' || subPaymentStatus === 'OVERDUE' || subPaymentStatus === 'FAILED') {
      if (readOnlyInOverdue) {
        readOnlyMode = true;
        warning = `Subscription payment is ${subPaymentStatus === 'FAILED' ? 'failed' : 'overdue'}. New changes are restricted (read-only) while existing records remain safe.`;
      } else {
        hardLocked = true;
        warning = 'Subscription payment is overdue. Restricted modules are paused until payment is cleared.';
      }
    } else if (['PAYMENT_DUE', 'GRACE_PERIOD'].includes(subStatus) || subPaymentStatus === 'PENDING') {
      warning = `Subscription payment is ${subStatus === 'ACTIVE' ? 'pending' : subStatus.replace('_', ' ').toLowerCase()}. Please settle your invoice to avoid service interruption.`;
    } else if (subStatus === 'RENEWED' && !warning && subPaymentStatus !== 'PAID') {
      readOnlyMode = true;
      warning = 'Renewal payment pending confirmation.';
    }

    const planSet = new Set(planFeatRes.rows.map((r) => r.feature_key));

    const groupMap = new Map<string, boolean>();
    for (const gf of groupFeatRes.rows) {
      if (!gf.expires_at || new Date(gf.expires_at) > now) {
        groupMap.set(gf.feature_key, gf.enabled);
      }
    }

    const overrideMap = new Map<string, boolean>();
    for (const ovr of ovrRes.rows) {
      if (!ovr.expires_at || new Date(ovr.expires_at) > now) {
        overrideMap.set(ovr.feature_key, ovr.enabled);
      }
    }

    const roleMap = new Map<string, boolean>();
    if (actorRole) {
      for (const rr of roleRestrRes.rows) {
        if (rr.role_code === actorRole && (!rr.expires_at || new Date(rr.expires_at) > now)) {
          roleMap.set(rr.feature_key, rr.enabled);
        }
      }
    }

    const schoolFeatureMap: Record<string, boolean> = {};
    const featureMap: Record<string, boolean> = {};
    const roleDeniedFeatures: string[] = [];

    for (const cat of catRes.rows) {
      // Layer 1 & 2: Platform availability & subscription hard lock
      if (!cat.is_available || hardLocked) {
        schoolFeatureMap[cat.key] = false;
        featureMap[cat.key] = false;
        continue;
      }

      // Layer 3 & 4: Subscription Plan -> School Group -> Individual School Exception/Restriction
      const inPlan = planSet.has(cat.key);
      const hasGroupSetting = groupMap.has(cat.key);
      const groupEnabled = groupMap.get(cat.key);
      const hasSchoolOverride = overrideMap.has(cat.key);
      const schoolOverrideEnabled = overrideMap.get(cat.key);

      let schoolAllowed: boolean;
      if (hasSchoolOverride) {
        // Explicit school restriction always takes precedence over group grant;
        // explicit school override granted by Super Admin may serve as an authorized exception.
        schoolAllowed = Boolean(schoolOverrideEnabled);
      } else if (hasGroupSetting) {
        // Group restriction applies to all group schools; group grant cannot bypass higher-level subscription plan
        schoolAllowed = inPlan && Boolean(groupEnabled);
      } else {
        schoolAllowed = inPlan;
      }

      schoolFeatureMap[cat.key] = schoolAllowed;

      // Layer 5: Role-specific restriction (NEVER overrides a school/group/plan denial!)
      if (!schoolAllowed) {
        featureMap[cat.key] = false;
      } else if (actorRole && roleMap.has(cat.key) && roleMap.get(cat.key) === false) {
        featureMap[cat.key] = false;
        roleDeniedFeatures.push(cat.key);
      } else {
        featureMap[cat.key] = true;
      }
    }

    const defLang = settingsRes.rows[0]?.default_language === 'ta' ? 'ta' : 'en';

    return {
      ok: true,
      bundle: {
        branding: {
          schoolId: school.id,
          code: school.code,
          name: school.name,
          displayName: school.display_name || school.name,
          logoUrl: school.logo_url,
          profileImageUrl: school.profile_image_url,
          primaryColor: school.primary_color || '#0284c7',
          secondaryColor: school.secondary_color || '#0f172a',
          tagline: school.tagline,
          description: school.description,
          addressLine: school.address_line,
          city: school.city,
          state: school.state,
          country: school.country,
          postalCode: school.postal_code,
          phone: school.phone,
          email: school.email,
          website: school.website,
          principalName: school.principal_name,
          registrationNumber: school.registration_number,
          academicYearLabel: school.academic_year_label,
          defaultLanguage: defLang,
          platformAttribution: 'Powered by XyraTech School ERP',
        },
        subscription: {
          id: sub?.id || null,
          planCode: effectivePlanCode,
          planName: plan?.name || effectivePlanCode,
          status: subStatus,
          paymentStatus: subPaymentStatus,
          startsAt: sub?.starts_at || null,
          trialEndsAt: sub?.trial_ends_at || null,
          graceEndsAt: sub?.grace_ends_at || null,
          renewalDate: sub?.renewal_date || null,
          discountPct: Number(sub?.discount_pct || 0),
          gracePeriodDays,
          readOnlyInOverdue,
          readOnlyMode,
          allowSelfRecordExport,
        },
        group: groupRow
          ? {
              id: groupRow.group_id,
              name: groupRow.group_name,
              code: groupRow.group_code,
              status: groupRow.group_status,
            }
          : null,
        limits: {
          maxStudents: sub?.custom_student_limit ?? plan?.max_students ?? null,
          maxStaff: sub?.custom_staff_limit ?? plan?.max_staff ?? null,
          storageLimitMb: plan?.storage_limit_mb ?? 5120,
        },
        usage: {
          activeStaff: staffCountRes.rows[0]?.cnt ?? 0,
          activeStudents: studentCountRes.rows[0]?.cnt ?? 0,
        },
        enabledFeatures: Object.keys(featureMap).filter((k) => featureMap[k]),
        featureMap,
        schoolFeatureMap,
        roleDeniedFeatures,
        warning,
      },
    };
  } catch (err) {
    // Log safely without exposing DB credentials or raw SQL strings to clients
    console.error('[entitlementService] lookup failed safely (fail-closed):', err instanceof Error ? err.message : 'Unknown error');
    return {
      ok: false,
      code: 'DB_UNAVAILABLE',
      message: 'Entitlement verification service is temporarily unavailable.',
    };
  }
}

export async function getSchoolBrandingAndEntitlements(
  schoolIdOrCode: string,
  actorRole?: string,
  options?: { allowFixtureFallback?: boolean }
): Promise<SchoolEntitlementBundle | null> {
  const res = await resolveSchoolEntitlements(schoolIdOrCode, actorRole, options);
  return res.ok ? res.bundle : null;
}

export function requireFeatureEntitlement(
  featureKey: string,
  options?: { allowReadInOverdue?: boolean; mutating?: boolean }
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const actor = req.staffUser || req.portalUser;
    if (!actor) {
      res.status(401).json({ success: false, code: 'UNAUTHENTICATED', message: 'Unauthorized' });
      return;
    }

    const actorRole = actor.role;
    if (!actorRole || !VALID_ERP_ROLES.has(actorRole)) {
      res.status(403).json({
        success: false,
        code: 'INVALID_ROLE',
        message: 'Access denied. Authenticated role is not recognized.',
      });
      return;
    }

    const schoolId = req.staffUser?.schoolId || req.portalUser?.schoolId || req.portalUser?.schoolCode;
    if (!schoolId) {
      res.status(403).json({
        success: false,
        code: 'INVALID_SCHOOL_MEMBERSHIP',
        message: 'Authenticated account does not belong to a valid school.',
      });
      return;
    }

    const result = await resolveSchoolEntitlements(schoolId, actorRole);

    // CRITICAL FAIL-CLOSED: Deny request whenever entitlement information cannot be verified!
    if (!result.ok) {
      const status = result.code === 'DB_UNAVAILABLE' ? 503 : 403;
      const clientCode = result.code === 'DB_UNAVAILABLE' ? 'ENTITLEMENT_UNAVAILABLE' : 'INVALID_SCHOOL_MEMBERSHIP';
      res.status(status).json({
        success: false,
        code: clientCode,
        message: result.message,
      });
      return;
    }

    const bundle = result.bundle;

    if (
      bundle.subscription.readOnlyMode &&
      (options?.mutating || (req.method !== 'GET' && req.method !== 'HEAD')) &&
      !(options?.allowReadInOverdue && req.method === 'GET')
    ) {
      res.status(403).json({
        success: false,
        code: 'SUBSCRIPTION_READ_ONLY',
        message:
          bundle.warning ||
          'Subscription payment is overdue. Write operations are disabled while existing records remain viewable.',
      });
      return;
    }

    if (!bundle.featureMap[featureKey]) {
      const roleBlocked = bundle.roleDeniedFeatures.includes(featureKey);
      res.status(403).json({
        success: false,
        code: roleBlocked ? 'ROLE_FEATURE_DISABLED' : 'FEATURE_DISABLED',
        featureKey,
        message: roleBlocked
          ? `The "${featureKey}" module has been restricted for the ${actorRole} role at this school.`
          : `The "${featureKey}" module is not enabled on your school's current subscription (${bundle.subscription.planName}).`,
      });
      return;
    }

    next();
  };
}
