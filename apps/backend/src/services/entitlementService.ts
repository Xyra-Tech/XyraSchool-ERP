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
  };
  limits: {
    maxStudents: number | null;
    maxStaff: number | null;
    storageLimitMb: number;
  };
  enabledFeatures: string[];
  featureMap: Record<string, boolean>;
  warning: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getSchoolBrandingAndEntitlements(
  schoolIdOrCode: string
): Promise<SchoolEntitlementBundle | null> {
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
      // Fallback for default in-memory dev/test school ('SCH-XYRA-01') when no matching DB row exists
      const allMap: Record<string, boolean> = {};
      for (const c of catRes.rows) allMap[c.key] = c.is_available;
      return {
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
        },
        limits: { maxStudents: null, maxStaff: null, storageLimitMb: 51200 },
        enabledFeatures: Object.keys(allMap).filter((k) => allMap[k]),
        featureMap: allMap,
        warning: null,
      };
    }

    const [subRes, planRes, planFeatRes, ovrRes] = await Promise.all([
      ownerQuery<any>(
        `select * from subscriptions where school_id = $1 order by created_at desc limit 1`,
        [school.id]
      ),
      ownerQuery<any>(
        `select * from subscription_plans where code = $1 limit 1`,
        [school.plan_code]
      ),
      ownerQuery<{ feature_key: string }>(
        `select feature_key from plan_features where plan_code = $1`,
        [school.plan_code]
      ),
      ownerQuery<{ feature_key: string; enabled: boolean; expires_at: Date | null }>(
        `select feature_key, enabled, expires_at from school_feature_overrides where school_id = $1`,
        [school.id]
      ),
    ]);

    const sub = subRes.rows[0];
    const plan = planRes.rows[0];
    const subStatus: string = sub?.status || 'ACTIVE';
    const now = new Date();

    let warning: string | null = null;
    let hardLocked = false;

    if (school.status === 'SUSPENDED' || school.status === 'ARCHIVED') {
      hardLocked = true;
      warning = `School account is ${school.status.toLowerCase()}. Modules are locked while data is preserved.`;
    } else if (['SUSPENDED', 'CANCELLED', 'EXPIRED'].includes(subStatus)) {
      hardLocked = true;
      warning = `Subscription is ${subStatus.toLowerCase()}. Please renew your plan to restore full module access.`;
    } else if (subStatus === 'TRIAL' && sub?.trial_ends_at && new Date(sub.trial_ends_at) < now) {
      if (sub?.grace_ends_at && new Date(sub.grace_ends_at) >= now) {
        warning = `Trial expired; currently in grace period until ${new Date(sub.grace_ends_at).toLocaleDateString('en-IN')}.`;
      } else {
        hardLocked = true;
        warning = 'Trial period has expired. Please upgrade or contact XyraTech support.';
      }
    } else if (['PAYMENT_DUE', 'GRACE_PERIOD', 'OVERDUE'].includes(subStatus)) {
      warning = `Subscription payment is ${subStatus.replace('_', ' ').toLowerCase()}. Please settle your invoice to avoid service interruption.`;
    }

    const planSet = new Set(planFeatRes.rows.map((r) => r.feature_key));
    const overrideMap = new Map<string, boolean>();
    for (const ovr of ovrRes.rows) {
      if (!ovr.expires_at || new Date(ovr.expires_at) > now) {
        overrideMap.set(ovr.feature_key, ovr.enabled);
      }
    }

    const featureMap: Record<string, boolean> = {};
    for (const cat of catRes.rows) {
      if (!cat.is_available || hardLocked) {
        featureMap[cat.key] = false;
      } else if (overrideMap.has(cat.key)) {
        featureMap[cat.key] = overrideMap.get(cat.key)!;
      } else {
        featureMap[cat.key] = planSet.has(cat.key);
      }
    }

    return {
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
        platformAttribution: 'Powered by XyraTech School ERP',
      },
      subscription: {
        id: sub?.id || null,
        planCode: sub?.plan_code || school.plan_code,
        planName: plan?.name || school.plan_code,
        status: subStatus,
        paymentStatus: sub?.payment_status || 'PAID',
        startsAt: sub?.starts_at || null,
        trialEndsAt: sub?.trial_ends_at || null,
        graceEndsAt: sub?.grace_ends_at || null,
        renewalDate: sub?.renewal_date || null,
        discountPct: Number(sub?.discount_pct || 0),
      },
      limits: {
        maxStudents: sub?.custom_student_limit ?? plan?.max_students ?? null,
        maxStaff: sub?.custom_staff_limit ?? plan?.max_staff ?? null,
        storageLimitMb: plan?.storage_limit_mb ?? 5120,
      },
      enabledFeatures: Object.keys(featureMap).filter((k) => featureMap[k]),
      featureMap,
      warning,
    };
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[entitlementService] error:', err);
    }
    return null;
  }
}

export function requireFeatureEntitlement(featureKey: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const schoolId = req.staffUser?.schoolId || req.portalUser?.schoolCode;
    if (!schoolId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }
    const bundle = await getSchoolBrandingAndEntitlements(schoolId);
    if (!bundle) {
      next();
      return;
    }
    if (!bundle.featureMap[featureKey]) {
      res.status(403).json({
        success: false,
        code: 'FEATURE_DISABLED',
        featureKey,
        message: `The "${featureKey}" module is not enabled on your school's current subscription (${bundle.subscription.planName}). Contact your School Administrator or XyraTech Support.`,
      });
      return;
    }
    next();
  };
}
