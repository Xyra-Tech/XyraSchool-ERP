import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { PoolClient } from 'pg';
import {
  FeatureConfigHistoryEntry,
  SchoolFeatureConfigBundle,
  WORKSPACE_ACTIONS,
  WORKDAY_MODULE_CATEGORIES,
  WorkdayModuleState,
  WorkspaceActionKey,
  WorkspaceActionSet,
  WorkspaceTemplateConfig,
} from '@xyratech/shared-types/staff';
import { CacheKeys, CacheService, CacheTTL } from '@xyratech/shared-utils/cache';
import { ownerQuery, withAdminDb } from '../modules/platform/db';
import { withSchoolDb } from './erpDb';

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
  workspace: {
    id: string;
    code: string;
    name: string;
    baseRole: string;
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
  actionMap: Record<string, WorkspaceActionSet>;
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

// =============================================================================
// Workday-Inspired Categories, Dependencies & Default Workspace Templates
// =============================================================================

export const FEATURE_CATEGORY_FALLBACK: Record<string, string> = {
  'academics.manage': 'Academic Management',
  'homework.manage': 'Academic Management',
  'students.manage': 'Student Management',
  'portal.student': 'Student Management',
  'staff.manage': 'Staff Management',
  'attendance.manage': 'Attendance Management',
  'exams.manage': 'Examinations & Results',
  'timetable.manage': 'Timetable Management',
  'admissions.manage': 'Admissions',
  'finance.fees': 'Fee & Finance Management',
  'finance.reports': 'Fee & Finance Management',
  'hr.manage': 'Human Resources',
  'hr.payroll': 'Payroll',
  'library.manage': 'Library',
  'transport.manage': 'Transport',
  'hostel.manage': 'Hostel',
  'meals.manage': 'Hostel',
  'inventory.manage': 'Inventory',
  'facilities.manage': 'Inventory',
  'communication.manage': 'Communication',
  'portal.parent': 'Communication',
  'certificates.manage': 'Certificates & Records',
  'analytics.view': 'Reports & Analytics',
};

export const WORKFLOW_MODULE_TO_FEATURE: Record<string, string> = {
  HR: 'hr.manage',
  ACADEMICS: 'academics.manage',
  ATTENDANCE: 'attendance.manage',
  EXAMS: 'exams.manage',
  FINANCE: 'finance.fees',
  INVENTORY: 'inventory.manage',
  PAYROLL: 'hr.payroll',
  ADMISSIONS: 'admissions.manage',
  TIMETABLE: 'timetable.manage',
  LIBRARY: 'library.manage',
  TRANSPORT: 'transport.manage',
  HOSTEL: 'hostel.manage',
  FACILITIES: 'facilities.manage',
  MEALS: 'meals.manage',
  CERTIFICATES: 'certificates.manage',
};

interface TemplateDef {
  code: string;
  name: string;
  description: string;
  baseRole: string;
}

export const DEFAULT_WORKSPACE_TEMPLATES: TemplateDef[] = [
  {
    code: 'PRINCIPAL',
    name: 'Principal Workspace',
    description: 'Executive school leadership, approvals, academic oversight & analytics.',
    baseRole: 'PRINCIPAL',
  },
  {
    code: 'HOD',
    name: 'HOD Workspace',
    description: 'Department oversight, faculty timetable review, marks moderation & leave.',
    baseRole: 'HOD',
  },
  {
    code: 'TEACHER',
    name: 'Teacher Workspace',
    description: 'Classroom teaching, attendance, homework, marks entry & parent updates.',
    baseRole: 'TEACHER',
  },
  {
    code: 'ADMINISTRATIVE',
    name: 'Administrative Workspace',
    description: 'Central school administration, students, admissions, timetables & operations.',
    baseRole: 'ADMINISTRATIVE_STAFF',
  },
  {
    code: 'FINANCE',
    name: 'Finance Workspace',
    description: 'Fee structures, collections, concessions, receipts & financial reporting.',
    baseRole: 'ADMINISTRATIVE_STAFF',
  },
  {
    code: 'HR',
    name: 'HR Workspace',
    description: 'Staff records, recruitment, leave approvals & payroll preparation.',
    baseRole: 'ADMINISTRATIVE_STAFF',
  },
  {
    code: 'OTHER_STAFF',
    name: 'Other Staff Workspace',
    description: 'Role-scoped campus operations: Library, Transport, Hostel & Facilities.',
    baseRole: 'OTHER_STAFF',
  },
  {
    code: 'PARENT',
    name: 'Parent Workspace',
    description: 'Linked child progress, attendance, fee payments, transport & circulars.',
    baseRole: 'PARENT',
  },
  {
    code: 'STUDENT',
    name: 'Student Workspace',
    description: 'Personal timetable, homework, learning materials, attendance & results.',
    baseRole: 'STUDENT',
  },
];

function makeActions(partial: Partial<WorkspaceActionSet> = {}): WorkspaceActionSet {
  return {
    view: partial.view ?? true,
    create: partial.create ?? false,
    edit: partial.edit ?? false,
    approve: partial.approve ?? false,
    publish: partial.publish ?? false,
    export: partial.export ?? false,
  };
}

const ALL_OFF_ACTIONS = makeActions({ view: false });

export function getDefaultWorkspaceModuleRule(
  workspaceCodeOrRole: string,
  featureKey: string
): { enabled: boolean; actions: WorkspaceActionSet } {
  const code = workspaceCodeOrRole.toUpperCase();

  if (code === 'PRINCIPAL') {
    return {
      enabled: true,
      actions: makeActions({
        view: true,
        create: !['portal.parent', 'portal.student', 'finance.reports'].includes(featureKey),
        edit: !['portal.parent', 'portal.student', 'finance.reports'].includes(featureKey),
        approve: true,
        publish: true,
        export: true,
      }),
    };
  }

  if (code === 'ADMINISTRATIVE' || code === 'ADMINISTRATIVE_STAFF') {
    if (['portal.parent', 'portal.student'].includes(featureKey)) {
      return { enabled: false, actions: { ...ALL_OFF_ACTIONS } };
    }
    return {
      enabled: true,
      actions: makeActions({
        view: true,
        create: true,
        edit: true,
        approve: ['admissions.manage', 'certificates.manage', 'finance.fees'].includes(featureKey),
        publish: ['timetable.manage', 'communication.manage', 'certificates.manage', 'exams.manage'].includes(featureKey),
        export: true,
      }),
    };
  }

  if (code === 'FINANCE') {
    const enabled = [
      'finance.fees',
      'finance.reports',
      'students.manage',
      'admissions.manage',
      'certificates.manage',
      'analytics.view',
      'communication.manage',
      'hr.payroll',
    ].includes(featureKey);
    if (!enabled) return { enabled: false, actions: { ...ALL_OFF_ACTIONS } };
    const primaryFinance = ['finance.fees', 'finance.reports'].includes(featureKey);
    return {
      enabled: true,
      actions: makeActions({
        view: true,
        create: primaryFinance || featureKey === 'hr.payroll' || featureKey === 'communication.manage',
        edit: primaryFinance,
        approve: featureKey === 'finance.fees',
        publish: false,
        export: true,
      }),
    };
  }

  if (code === 'HR') {
    const enabled = [
      'staff.manage',
      'hr.manage',
      'hr.payroll',
      'attendance.manage',
      'communication.manage',
      'analytics.view',
    ].includes(featureKey);
    if (!enabled) return { enabled: false, actions: { ...ALL_OFF_ACTIONS } };
    return {
      enabled: true,
      actions: makeActions({
        view: true,
        create: ['staff.manage', 'hr.manage', 'hr.payroll', 'communication.manage'].includes(featureKey),
        edit: ['staff.manage', 'hr.manage', 'hr.payroll'].includes(featureKey),
        approve: featureKey === 'hr.manage',
        publish: featureKey === 'communication.manage',
        export: true,
      }),
    };
  }

  if (code === 'HOD') {
    const enabled = [
      'academics.manage',
      'homework.manage',
      'students.manage',
      'attendance.manage',
      'exams.manage',
      'timetable.manage',
      'communication.manage',
      'analytics.view',
      'hr.manage',
      'library.manage',
      'certificates.manage',
      'staff.manage',
    ].includes(featureKey);
    if (!enabled) return { enabled: false, actions: { ...ALL_OFF_ACTIONS } };
    return {
      enabled: true,
      actions: makeActions({
        view: true,
        create: ['academics.manage', 'homework.manage', 'attendance.manage', 'exams.manage', 'communication.manage', 'hr.manage'].includes(featureKey),
        edit: ['academics.manage', 'homework.manage', 'attendance.manage', 'exams.manage', 'timetable.manage'].includes(featureKey),
        approve: ['attendance.manage', 'exams.manage', 'timetable.manage', 'hr.manage'].includes(featureKey),
        publish: ['communication.manage'].includes(featureKey),
        export: ['analytics.view', 'exams.manage', 'attendance.manage'].includes(featureKey),
      }),
    };
  }

  if (code === 'TEACHER') {
    const enabled = [
      'academics.manage',
      'homework.manage',
      'students.manage',
      'attendance.manage',
      'exams.manage',
      'timetable.manage',
      'communication.manage',
      'analytics.view',
      'hr.manage',
      'hr.payroll',
      'library.manage',
    ].includes(featureKey);
    if (!enabled) return { enabled: false, actions: { ...ALL_OFF_ACTIONS } };
    return {
      enabled: true,
      actions: makeActions({
        view: true,
        create: ['academics.manage', 'homework.manage', 'attendance.manage', 'exams.manage', 'communication.manage', 'hr.manage', 'timetable.manage'].includes(featureKey),
        edit: ['academics.manage', 'homework.manage', 'attendance.manage', 'exams.manage'].includes(featureKey),
        approve: false,
        publish: ['homework.manage'].includes(featureKey),
        export: ['analytics.view'].includes(featureKey),
      }),
    };
  }

  if (code === 'OTHER_STAFF') {
    const enabled = [
      'library.manage',
      'transport.manage',
      'hostel.manage',
      'inventory.manage',
      'facilities.manage',
      'meals.manage',
      'attendance.manage',
      'communication.manage',
      'students.manage',
      'hr.manage',
      'hr.payroll',
    ].includes(featureKey);
    if (!enabled) return { enabled: false, actions: { ...ALL_OFF_ACTIONS } };
    const isOps = ['library.manage', 'transport.manage', 'hostel.manage', 'inventory.manage', 'facilities.manage', 'meals.manage'].includes(featureKey);
    return {
      enabled: true,
      actions: makeActions({
        view: true,
        create: isOps || featureKey === 'hr.manage' || featureKey === 'attendance.manage',
        edit: isOps,
        approve: false,
        publish: false,
        export: isOps,
      }),
    };
  }

  if (code === 'MANAGEMENT') {
    const enabled = [
      'hr.payroll',
      'finance.fees',
      'finance.reports',
      'inventory.manage',
      'analytics.view',
      'communication.manage',
    ].includes(featureKey);
    if (!enabled) return { enabled: false, actions: { ...ALL_OFF_ACTIONS } };
    return {
      enabled: true,
      actions: makeActions({
        view: true,
        create: false,
        edit: false,
        approve: ['hr.payroll', 'inventory.manage', 'finance.fees'].includes(featureKey),
        publish: false,
        export: true,
      }),
    };
  }

  if (code === 'PARENT') {
    const enabled = [
      'portal.parent',
      'students.manage',
      'academics.manage',
      'attendance.manage',
      'homework.manage',
      'exams.manage',
      'timetable.manage',
      'finance.fees',
      'transport.manage',
      'communication.manage',
      'certificates.manage',
      'admissions.manage',
      'meals.manage',
      'library.manage',
      'hostel.manage',
    ].includes(featureKey);
    if (!enabled) return { enabled: false, actions: { ...ALL_OFF_ACTIONS } };
    return {
      enabled: true,
      actions: makeActions({
        view: true,
        create: ['communication.manage', 'certificates.manage', 'admissions.manage', 'finance.fees', 'homework.manage'].includes(featureKey),
        edit: featureKey === 'meals.manage',
        approve: false,
        publish: false,
        export: ['finance.fees', 'exams.manage'].includes(featureKey),
      }),
    };
  }

  if (code === 'STUDENT') {
    const enabled = [
      'portal.student',
      'students.manage',
      'academics.manage',
      'attendance.manage',
      'homework.manage',
      'exams.manage',
      'timetable.manage',
      'transport.manage',
      'communication.manage',
      'library.manage',
      'hostel.manage',
      'meals.manage',
    ].includes(featureKey);
    if (!enabled) return { enabled: false, actions: { ...ALL_OFF_ACTIONS } };
    return {
      enabled: true,
      actions: makeActions({
        view: true,
        create: featureKey === 'homework.manage',
        edit: false,
        approve: false,
        publish: false,
        export: ['exams.manage', 'timetable.manage'].includes(featureKey),
      }),
    };
  }

  return { enabled: true, actions: makeActions({ view: true }) };
}

export function resolveDefaultWorkspaceCode(actorRole?: string, designation?: string): string {
  if (!actorRole) return 'ADMINISTRATIVE';
  if (actorRole === 'ADMINISTRATIVE_STAFF') {
    const d = (designation || '').toLowerCase();
    if (d.includes('account') || d.includes('finance')) return 'FINANCE';
    if (d === 'hr administrator' || /\bhr\b/.test(d)) return 'HR';
    return 'ADMINISTRATIVE';
  }
  return actorRole;
}

function intersectActions(
  wsActions: WorkspaceActionSet,
  userOverrideActions?: Partial<WorkspaceActionSet> | null,
  readOnlyMode?: boolean,
  allowSelfRecordExport?: boolean
): WorkspaceActionSet {
  const result: WorkspaceActionSet = {
    view: wsActions.view && (userOverrideActions?.view ?? true),
    create: wsActions.create && (userOverrideActions?.create ?? true),
    edit: wsActions.edit && (userOverrideActions?.edit ?? true),
    approve: wsActions.approve && (userOverrideActions?.approve ?? true),
    publish: wsActions.publish && (userOverrideActions?.publish ?? true),
    export: wsActions.export && (userOverrideActions?.export ?? true),
  };
  if (readOnlyMode) {
    result.create = false;
    result.edit = false;
    result.approve = false;
    result.publish = false;
    if (allowSelfRecordExport === false) {
      result.export = false;
    }
  }
  return result;
}

// =============================================================================
// Cache Version Registry + Non-Production Fixture Store
// =============================================================================

const localSchoolVersionMap = new Map<string, number>();

export async function invalidateSchoolEntitlementCache(schoolId: string): Promise<void> {
  if (!schoolId) return;
  const next = (localSchoolVersionMap.get(schoolId) || 1) + 1;
  localSchoolVersionMap.set(schoolId, next);
  await CacheService.set(CacheKeys.schoolEntitlementVersion(schoolId), String(next), CacheTTL.DAY_24H);
  await CacheService.invalidateSchool(schoolId);
}

async function getSchoolCacheVersion(schoolId: string): Promise<string> {
  const cached = await CacheService.get<string>(CacheKeys.schoolEntitlementVersion(schoolId));
  if (cached) return String(cached);
  const local = localSchoolVersionMap.get(schoolId) || 1;
  localSchoolVersionMap.set(schoolId, local);
  return String(local);
}

interface FixtureConfigState {
  schoolModules: Record<string, boolean>;
  workspaces: WorkspaceTemplateConfig[];
  userWorkspaceMap: Record<string, string>;
  userOverrides: Array<{
    id: string;
    userId: string;
    featureKey: string;
    enabled: boolean | null;
    actions: Partial<WorkspaceActionSet> | null;
    reason: string | null;
    updatedAt: string;
  }>;
  history: FeatureConfigHistoryEntry[];
}

const fixtureConfigBySchool = new Map<string, FixtureConfigState>();

function buildInitialFixtureWorkspaces(
  catalog: Array<{ key: string }>,
  schoolId: string
): WorkspaceTemplateConfig[] {
  return DEFAULT_WORKSPACE_TEMPLATES.map((tpl) => {
    const modules: Record<string, { enabled: boolean; actions: WorkspaceActionSet }> = {};
    for (const c of catalog) {
      modules[c.key] = getDefaultWorkspaceModuleRule(tpl.code, c.key);
    }
    return {
      id: `ws-${schoolId}-${tpl.code.toLowerCase()}`,
      code: tpl.code,
      name: tpl.name,
      description: tpl.description,
      baseRole: tpl.baseRole,
      isSystem: true,
      isActive: true,
      userCount: 0,
      modules,
    };
  });
}

function getOrCreateFixtureConfig(schoolId: string, catalog: Array<{ key: string }>): FixtureConfigState {
  let state = fixtureConfigBySchool.get(schoolId);
  if (!state) {
    state = {
      schoolModules: {},
      workspaces: buildInitialFixtureWorkspaces(catalog, schoolId),
      userWorkspaceMap: {},
      userOverrides: [],
      history: [],
    };
    fixtureConfigBySchool.set(schoolId, state);
  }
  return state;
}

function isDemoFixtureFallbackAllowed(schoolIdOrCode: string): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  if (process.env.ALLOW_DEV_FIXTURE_FALLBACK === 'false') return false;
  if (
    schoolIdOrCode !== 'SCH-XYRA-01' &&
    schoolIdOrCode !== 'SCH-NORTH-02' &&
    schoolIdOrCode !== 'XYRA-BLR-01'
  ) {
    return false;
  }
  return true;
}

// =============================================================================
// Workspace Seeding Helper (PostgreSQL Idempotent Lazy Materialisation)
// =============================================================================

interface QueryLike {
  query: <T = any>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }>;
}

export async function ensureSchoolWorkspaces(
  client: QueryLike,
  schoolId: string,
  actorEmail = 'system@xyratech.com'
): Promise<void> {
  if (!UUID_RE.test(schoolId)) return;

  const existingRes = await client.query<{ code: string }>(
    `select code from school_workspaces where school_id = $1`,
    [schoolId]
  );
  const existingCodes = new Set(existingRes.rows.map((r) => r.code));
  const missingTemplates = DEFAULT_WORKSPACE_TEMPLATES.filter((t) => !existingCodes.has(t.code));
  if (missingTemplates.length === 0) return;

  const catRes = await client.query<{ key: string }>(`select key from feature_catalog`);
  const wsIdsByCode = new Map<string, string>();
  const wsRes = await client.query<{ id: string; code: string }>(
    `insert into school_workspaces (school_id, code, name, description, base_role, is_system, is_active, created_by)
     select $1, x.code, x.name, x.description, x.base_role, true, true, $2
     from unnest($3::text[], $4::text[], $5::text[], $6::text[]) as x(code, name, description, base_role)
     on conflict (school_id, code) do update set name = excluded.name
     returning id::text, code`,
    [
      schoolId,
      actorEmail,
      missingTemplates.map((t) => t.code),
      missingTemplates.map((t) => t.name),
      missingTemplates.map((t) => t.description),
      missingTemplates.map((t) => t.baseRole),
    ]
  );
  for (const row of wsRes.rows) wsIdsByCode.set(row.code, row.id);

  const modWsIds: string[] = [];
  const modFeatureKeys: string[] = [];
  const modEnableds: boolean[] = [];
  const modActions: string[] = [];

  for (const tpl of missingTemplates) {
    const wsId = wsIdsByCode.get(tpl.code);
    if (!wsId) continue;
    for (const c of catRes.rows) {
      const rule = getDefaultWorkspaceModuleRule(tpl.code, c.key);
      modWsIds.push(wsId);
      modFeatureKeys.push(c.key);
      modEnableds.push(rule.enabled);
      modActions.push(JSON.stringify(rule.actions));
    }
  }

  if (modWsIds.length > 0) {
    await client.query(
      `insert into school_workspace_modules (school_id, workspace_id, feature_key, enabled, actions_json, updated_by)
       select $1, x.ws_id::uuid, x.fkey, x.enabled, x.actions::jsonb, $2
       from unnest($3::text[], $4::text[], $5::boolean[], $6::text[]) as x(ws_id, fkey, enabled, actions)
       on conflict (workspace_id, feature_key) do nothing`,
      [schoolId, actorEmail, modWsIds, modFeatureKeys, modEnableds, modActions]
    );
  }
}

// =============================================================================
// 6-Layer Strict Entitlement Resolution
// Hierarchy: Platform -> Plan/Addon -> Group -> School -> Workspace -> User
// Most restrictive applicable rule ALWAYS wins.
// =============================================================================

function applyDependencyClosure(
  map: Record<string, boolean>,
  catalog: Array<{ key: string; depends_on?: string[] | null }>
): { effective: Record<string, boolean>; blockedBy: Record<string, string[]> } {
  const effective: Record<string, boolean> = { ...map };
  const blockedBy: Record<string, string[]> = {};
  const depsLookup = new Map<string, string[]>();
  for (const c of catalog) {
    depsLookup.set(c.key, Array.isArray(c.depends_on) ? c.depends_on : []);
  }

  let changed = true;
  let guard = 0;
  while (changed && guard < 12) {
    changed = false;
    guard += 1;
    for (const c of catalog) {
      if (!effective[c.key]) continue;
      const missing = (depsLookup.get(c.key) || []).filter((dep) => !effective[dep]);
      if (missing.length > 0) {
        effective[c.key] = false;
        blockedBy[c.key] = missing;
        changed = true;
      }
    }
  }
  return { effective, blockedBy };
}

export async function resolveSchoolEntitlements(
  schoolIdOrCode: string,
  actorRole?: string,
  options?: {
    allowFixtureFallback?: boolean;
    userId?: string;
    workspaceId?: string;
    designation?: string;
  }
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

    const catRes = await ownerQuery<{
      key: string;
      name: string;
      description: string;
      category: string;
      module_category: string | null;
      depends_on: string[] | null;
      is_available: boolean;
    }>(
      `select key, name, description, category, module_category, depends_on, is_available
       from feature_catalog
       order by coalesce(sort_order, 100), name`
    );

    if (!school) {
      const allowFixture = options?.allowFixtureFallback ?? true;
      if (allowFixture && isDemoFixtureFallbackAllowed(schoolIdOrCode)) {
        const fixState = getOrCreateFixtureConfig(schoolIdOrCode, catRes.rows);
        const wsCode = options?.workspaceId
          ? fixState.workspaces.find((w) => w.id === options.workspaceId)?.code || resolveDefaultWorkspaceCode(actorRole, options?.designation)
          : (options?.userId && fixState.userWorkspaceMap[options.userId]
              ? fixState.workspaces.find((w) => w.id === fixState.userWorkspaceMap[options.userId!])?.code
              : undefined) || resolveDefaultWorkspaceCode(actorRole, options?.designation);
        const activeWs = fixState.workspaces.find((w) => w.code === wsCode) || fixState.workspaces.find((w) => w.baseRole === actorRole) || null;

        const baseSchoolMap: Record<string, boolean> = {};
        for (const c of catRes.rows) {
          const schoolToggle = fixState.schoolModules[c.key] ?? true;
          baseSchoolMap[c.key] = Boolean(c.is_available) && schoolToggle;
        }
        const { effective: schoolFeatureMap } = applyDependencyClosure(baseSchoolMap, catRes.rows);

        const featureMap: Record<string, boolean> = {};
        const rawActionMap: Record<string, WorkspaceActionSet> = {};
        const roleDeniedFeatures: string[] = [];

        for (const c of catRes.rows) {
          if (!schoolFeatureMap[c.key]) {
            featureMap[c.key] = false;
            rawActionMap[c.key] = { ...ALL_OFF_ACTIONS };
            continue;
          }
          const wsRule = activeWs?.modules[c.key] ?? getDefaultWorkspaceModuleRule(wsCode, c.key);
          const userOvr = options?.userId
            ? fixState.userOverrides.find((u) => u.userId === options.userId && u.featureKey === c.key)
            : undefined;
          const userEnabled = userOvr?.enabled ?? true;
          const allowed = Boolean(wsRule.enabled) && Boolean(userEnabled);
          featureMap[c.key] = allowed;
          if (!allowed && (wsRule.enabled === false || userOvr?.enabled === false)) {
            roleDeniedFeatures.push(c.key);
          }
          rawActionMap[c.key] = allowed
            ? intersectActions(wsRule.actions, userOvr?.actions, false, true)
            : { ...ALL_OFF_ACTIONS };
        }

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
            workspace: activeWs
              ? { id: activeWs.id, code: activeWs.code, name: activeWs.name, baseRole: activeWs.baseRole }
              : null,
            limits: { maxStudents: null, maxStaff: null, storageLimitMb: 51200 },
            usage: { activeStaff: 0, activeStudents: 0 },
            enabledFeatures: Object.keys(featureMap).filter((k) => featureMap[k]),
            featureMap,
            schoolFeatureMap,
            actionMap: rawActionMap,
            roleDeniedFeatures,
            warning: null,
          },
        };
      }
      return { ok: false, code: 'SCHOOL_NOT_FOUND', message: 'School account does not exist.' };
    }

    // Check Redis / versioned cache for resolved school bundle
    const cacheVersion = await getSchoolCacheVersion(school.id);
    const cacheScope = [
      actorRole || 'NONE',
      options?.workspaceId || 'AUTO',
      options?.userId || 'ANON',
      options?.designation || 'NONE',
    ].join(':');
    const cacheKey = CacheKeys.schoolEntitlementBundle(school.id, cacheVersion, cacheScope);
    const cachedBundle = await CacheService.get<SchoolEntitlementBundle>(cacheKey);
    if (cachedBundle) {
      return { ok: true, bundle: cachedBundle };
    }

    await ensureSchoolWorkspaces({ query: (q, p) => ownerQuery<any>(q, p) }, school.id);

    const userUuid = options?.userId && UUID_RE.test(options.userId) ? options.userId : null;

    const [
      subRes,
      settingsRes,
      groupMemRes,
      ovrRes,
      schoolModRes,
      roleRestrRes,
      workspacesRes,
      userRowRes,
      userOvrRes,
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
      ownerQuery<{ feature_key: string; enabled: boolean }>(
        `select feature_key, enabled from school_module_settings where school_id = $1`,
        [school.id]
      ),
      ownerQuery<{ feature_key: string; role_code: string; enabled: boolean; expires_at: Date | null }>(
        `select feature_key, role_code, enabled, expires_at from school_role_feature_restrictions where school_id = $1`,
        [school.id]
      ),
      ownerQuery<{ id: string; code: string; name: string; base_role: string; is_active: boolean }>(
        `select id::text, code, name, base_role, is_active from school_workspaces where school_id = $1`,
        [school.id]
      ),
      userUuid
        ? ownerQuery<{ workspace_id: string | null; designation: string | null; role: string }>(
            `select workspace_id::text, designation, role from school_users where id = $1 and school_id = $2 limit 1`,
            [userUuid, school.id]
          )
        : Promise.resolve({ rows: [] as Array<{ workspace_id: string | null; designation: string | null; role: string }> }),
      userUuid
        ? ownerQuery<{ feature_key: string; enabled: boolean | null; actions_json: Partial<WorkspaceActionSet> | null }>(
            `select feature_key, enabled, actions_json from school_user_feature_overrides where user_id = $1 and school_id = $2`,
            [userUuid, school.id]
          )
        : Promise.resolve({ rows: [] as Array<{ feature_key: string; enabled: boolean | null; actions_json: Partial<WorkspaceActionSet> | null }> }),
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

    // Resolve active workspace for actor: explicit user.workspace_id -> option.workspaceId -> designation/role default
    const liveUser = userRowRes.rows[0];
    const preferredWsId = liveUser?.workspace_id || options?.workspaceId || null;
    const effectiveDesignation = liveUser?.designation || options?.designation;
    const effectiveRole = liveUser?.role || actorRole;
    const fallbackWsCode = resolveDefaultWorkspaceCode(effectiveRole, effectiveDesignation);

    const activeWorkspaceRow =
      (preferredWsId ? workspacesRes.rows.find((w) => w.id === preferredWsId && w.is_active) : undefined) ||
      workspacesRes.rows.find((w) => w.code === fallbackWsCode && w.is_active) ||
      workspacesRes.rows.find((w) => w.code === effectiveRole && w.is_active) ||
      null;

    const [planRes, planFeatRes, groupFeatRes, wsModsRes] = await Promise.all([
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
      activeWorkspaceRow
        ? ownerQuery<{ feature_key: string; enabled: boolean; actions_json: Partial<WorkspaceActionSet> | null }>(
            `select feature_key, enabled, actions_json from school_workspace_modules where workspace_id = $1`,
            [activeWorkspaceRow.id]
          )
        : Promise.resolve({ rows: [] as Array<{ feature_key: string; enabled: boolean; actions_json: Partial<WorkspaceActionSet> | null }> }),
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

    const schoolModuleMap = new Map<string, boolean>();
    for (const sm of schoolModRes.rows) {
      schoolModuleMap.set(sm.feature_key, sm.enabled);
    }

    const roleMap = new Map<string, boolean>();
    if (effectiveRole) {
      for (const rr of roleRestrRes.rows) {
        if (rr.role_code === effectiveRole && (!rr.expires_at || new Date(rr.expires_at) > now)) {
          roleMap.set(rr.feature_key, rr.enabled);
        }
      }
    }

    const wsModMap = new Map<string, { enabled: boolean; actions: WorkspaceActionSet }>();
    for (const wm of wsModsRes.rows) {
      wsModMap.set(wm.feature_key, {
        enabled: wm.enabled,
        actions: makeActions(wm.actions_json || {}),
      });
    }

    const userOvrMap = new Map<string, { enabled: boolean | null; actions: Partial<WorkspaceActionSet> | null }>();
    for (const uo of userOvrRes.rows) {
      userOvrMap.set(uo.feature_key, {
        enabled: uo.enabled,
        actions: uo.actions_json,
      });
    }

    // Layers 1..4 -> School-level effective map (before workspace/user restrictions)
    const rawSchoolFeatureMap: Record<string, boolean> = {};
    for (const cat of catRes.rows) {
      if (!cat.is_available || hardLocked) {
        rawSchoolFeatureMap[cat.key] = false;
        continue;
      }

      const inPlan = planSet.has(cat.key);
      const hasOverride = overrideMap.has(cat.key);
      const overrideVal = overrideMap.get(cat.key);
      const groupDenied = groupMap.has(cat.key) && groupMap.get(cat.key) === false;
      const schoolDenied = schoolModuleMap.has(cat.key) && schoolModuleMap.get(cat.key) === false;

      // Most-restrictive-wins hierarchy:
      // Platform -> Subscription plan (or Super Admin pilot commercial addon) -> Group -> Individual School
      const planAllowed = inPlan || (hasOverride && overrideVal === true);
      if (!planAllowed || groupDenied || (hasOverride && overrideVal === false) || schoolDenied) {
        rawSchoolFeatureMap[cat.key] = false;
      } else {
        rawSchoolFeatureMap[cat.key] = true;
      }
    }

    const { effective: schoolFeatureMap } = applyDependencyClosure(rawSchoolFeatureMap, catRes.rows);

    // Layers 5..6 -> Workspace -> User-specific permissions
    const featureMap: Record<string, boolean> = {};
    const actionMap: Record<string, WorkspaceActionSet> = {};
    const roleDeniedFeatures: string[] = [];

    for (const cat of catRes.rows) {
      if (!schoolFeatureMap[cat.key]) {
        featureMap[cat.key] = false;
        actionMap[cat.key] = { ...ALL_OFF_ACTIONS };
        continue;
      }

      const fallbackRule = getDefaultWorkspaceModuleRule(
        activeWorkspaceRow?.code || fallbackWsCode,
        cat.key
      );
      const wsRule = wsModMap.get(cat.key) || fallbackRule;
      const legacyRoleDenied = Boolean(effectiveRole && roleMap.has(cat.key) && roleMap.get(cat.key) === false);
      const userOvr = userOvrMap.get(cat.key);
      const userDenied = userOvr?.enabled === false;

      // Never allow workspace/user to bypass higher-level denial; most restrictive rule wins
      const workspaceAllowed = wsRule.enabled && !legacyRoleDenied;
      const userAllowed = workspaceAllowed && !userDenied;

      featureMap[cat.key] = userAllowed;
      if (!userAllowed && (legacyRoleDenied || !wsRule.enabled || userDenied)) {
        roleDeniedFeatures.push(cat.key);
      }

      actionMap[cat.key] = userAllowed
        ? intersectActions(wsRule.actions, userOvr?.actions, readOnlyMode, allowSelfRecordExport)
        : { ...ALL_OFF_ACTIONS };
    }

    const defLang = settingsRes.rows[0]?.default_language === 'ta' ? 'ta' : 'en';

    const bundle: SchoolEntitlementBundle = {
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
      workspace: activeWorkspaceRow
        ? {
            id: activeWorkspaceRow.id,
            code: activeWorkspaceRow.code,
            name: activeWorkspaceRow.name,
            baseRole: activeWorkspaceRow.base_role,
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
      actionMap,
      roleDeniedFeatures,
      warning,
    };

    await CacheService.set(cacheKey, bundle, CacheTTL.SHORT_5M);
    return { ok: true, bundle };
  } catch (err) {
    // Log safely without exposing DB credentials or raw SQL strings to clients
    console.error(
      '[entitlementService] lookup failed safely (fail-closed):',
      err instanceof Error ? err.message : 'Unknown error'
    );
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
  options?: { allowFixtureFallback?: boolean; userId?: string; workspaceId?: string; designation?: string }
): Promise<SchoolEntitlementBundle | null> {
  const res = await resolveSchoolEntitlements(schoolIdOrCode, actorRole, options);
  return res.ok ? res.bundle : null;
}

export function requireFeatureEntitlement(
  featureKey: string,
  options?: {
    allowReadInOverdue?: boolean;
    mutating?: boolean;
    action?: WorkspaceActionKey;
  }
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

    const result = await resolveSchoolEntitlements(schoolId, actorRole, {
      userId: actor.id,
      workspaceId: actor.workspaceId,
      designation: req.staffUser?.designation,
    });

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
          ? `The "${featureKey}" module is restricted for your workspace or user permissions at this school.`
          : `The "${featureKey}" module is disabled for this school or excluded from the active subscription (${bundle.subscription.planName}).`,
      });
      return;
    }

    if (options?.action && bundle.actionMap[featureKey] && !bundle.actionMap[featureKey][options.action]) {
      res.status(403).json({
        success: false,
        code: 'ACTION_NOT_PERMITTED',
        featureKey,
        action: options.action,
        message: `Your workspace does not permit the "${options.action}" action in "${featureKey}".`,
      });
      return;
    }

    const actions = bundle.actionMap[featureKey];
    if (actions && !options?.action) {
      const lowerPath = req.path.toLowerCase();
      let requiredAction: WorkspaceActionKey = 'view';
      if (lowerPath.includes('/export')) {
        requiredAction = 'export';
      } else if (req.method === 'POST') {
        if (lowerPath.endsWith('/publish')) requiredAction = 'publish';
        else if (/(?:\/approve|\/decide|\/review|\/hod-review)$/.test(lowerPath)) requiredAction = 'approve';
        else requiredAction = 'create';
      } else if (req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') {
        requiredAction = 'edit';
      }
      if (!actions[requiredAction]) {
        res.status(403).json({
          success: false,
          code: 'ACTION_NOT_PERMITTED',
          featureKey,
          action: requiredAction,
          message: `Your workspace does not permit the "${requiredAction}" action on "${featureKey}".`,
        });
        return;
      }
    }

    next();
  };
}

// =============================================================================
// Workday-Inspired Feature & Workspace Configuration Service
// Shared cleanly by Platform Super Admin APIs and School Admin APIs
// =============================================================================

export interface ConfigActor {
  id: string;
  email: string;
  role: string;
  isSuperAdmin: boolean;
}

async function runSchoolOrAdminDb<T>(
  schoolId: string,
  actor: ConfigActor,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  if (actor.isSuperAdmin) {
    return withAdminDb(actor.id, fn);
  }
  return withSchoolDb(schoolId, fn);
}

async function recordConfigHistory(
  client: PoolClient,
  params: {
    schoolId: string;
    scope: 'SCHOOL_MODULE' | 'WORKSPACE' | 'WORKSPACE_MODULE' | 'USER_PERMISSION' | 'GROUP' | 'PLAN' | 'ROLE_RESTRICTION';
    targetId: string;
    targetName?: string;
    featureKey?: string;
    actor: ConfigActor;
    previousValue: unknown;
    newValue: unknown;
    reason?: string;
  }
): Promise<void> {
  await client.query(
    `insert into feature_configuration_history
       (school_id, scope, target_id, target_name, feature_key, actor_id, actor_email, actor_role, previous_value, new_value, reason)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11)`,
    [
      params.schoolId,
      params.scope,
      params.targetId,
      params.targetName || null,
      params.featureKey || null,
      params.actor.id,
      params.actor.email,
      params.actor.role,
      JSON.stringify(params.previousValue ?? null),
      JSON.stringify(params.newValue ?? null),
      params.reason || null,
    ]
  );

  if (params.actor.isSuperAdmin) {
    await client.query(
      `insert into audit_logs (actor_id, actor_email, actor_role, school_id, action, target_type, target_id, result, metadata)
       values ($1, $2, $3, $4, $5, $6, $7, 'SUCCESS', $8::jsonb)`,
      [
        params.actor.id,
        params.actor.email,
        params.actor.role,
        params.schoolId,
        `FEATURE_CONFIG_${params.scope}`,
        params.scope.toLowerCase(),
        params.featureKey || params.targetId,
        JSON.stringify({
          targetName: params.targetName,
          previousValue: params.previousValue,
          newValue: params.newValue,
          reason: params.reason,
        }),
      ]
    );
  } else {
    await client.query(
      `insert into erp_audit_logs
         (school_id, actor_id, actor_name, actor_role, category, action, target_type, target_id, previous_value, new_value, reason)
       values ($1, $2, $3, $4, 'FeatureConfiguration', $5, $6, $7, $8, $9, $10)`,
      [
        params.schoolId,
        params.actor.id,
        params.actor.email,
        params.actor.role,
        `UPDATED_${params.scope}`,
        params.targetName || params.scope,
        params.featureKey || params.targetId,
        params.previousValue ? JSON.stringify(params.previousValue).slice(0, 300) : null,
        params.newValue ? JSON.stringify(params.newValue).slice(0, 300) : null,
        params.reason || null,
      ]
    );
  }
}

export async function getSchoolFeatureConfiguration(
  schoolIdOrCode: string,
  options?: { actorRole?: string; actorId?: string }
): Promise<SchoolFeatureConfigBundle | null> {
  const catRes = await ownerQuery<{
    key: string;
    name: string;
    description: string;
    module_category: string | null;
    depends_on: string[] | null;
    is_available: boolean;
  }>(
    `select key, name, description, module_category, depends_on, is_available
     from feature_catalog
     order by coalesce(sort_order, 100), name`
  );

  if (!UUID_RE.test(schoolIdOrCode) && isDemoFixtureFallbackAllowed(schoolIdOrCode)) {
    const fix = getOrCreateFixtureConfig(schoolIdOrCode, catRes.rows);
    const entRes = await resolveSchoolEntitlements(schoolIdOrCode, options?.actorRole);
    if (!entRes.ok) return null;
    const rawMap: Record<string, boolean> = {};
    for (const c of catRes.rows) {
      rawMap[c.key] = Boolean(c.is_available) && (fix.schoolModules[c.key] ?? true);
    }
    const { blockedBy } = applyDependencyClosure(rawMap, catRes.rows);

    const modules: WorkdayModuleState[] = catRes.rows.map((c) => {
      const enabled = Boolean(entRes.bundle.schoolFeatureMap[c.key]);
      return {
        key: c.key,
        name: c.name,
        description: c.description,
        moduleCategory: c.module_category || FEATURE_CATEGORY_FALLBACK[c.key] || 'Academic Management',
        dependsOn: Array.isArray(c.depends_on) ? c.depends_on : [],
        activeWorkflowCount: 0,
        platformAvailable: c.is_available,
        planAllowed: true,
        planAddon: false,
        groupAllowed: true,
        schoolEnabled: fix.schoolModules[c.key] ?? true,
        platformLocked: false,
        dependencyBlockedBy: blockedBy[c.key] || [],
        workspaceEnabled: options?.actorId ? Boolean(entRes.bundle.featureMap[c.key]) : enabled,
        effectiveEnabled: Boolean(entRes.bundle.schoolFeatureMap[c.key]),
        actions: entRes.bundle.actionMap[c.key] || makeActions({ view: true }),
        lockReason: !c.is_available
          ? 'Unavailable at platform level'
          : (blockedBy[c.key] || []).length > 0
            ? `Requires: ${blockedBy[c.key].join(', ')}`
            : null,
      };
    });

    return {
      schoolId: schoolIdOrCode,
      schoolName: entRes.bundle.branding.displayName,
      planCode: entRes.bundle.subscription.planCode,
      planName: entRes.bundle.subscription.planName,
      group: entRes.bundle.group,
      subscriptionStatus: entRes.bundle.subscription.status,
      readOnlyMode: entRes.bundle.subscription.readOnlyMode,
      hardLocked: false,
      subscriptionWarning: entRes.bundle.warning,
      categories: [...WORKDAY_MODULE_CATEGORIES],
      modules,
      workspaces: fix.workspaces,
      users: [],
      userOverrides: fix.userOverrides,
      history: fix.history,
    };
  }

  const schoolRes = await ownerQuery<any>(
    `select id::text, code, name, display_name, plan_code, status from schools where id::text = $1 or code = $1 limit 1`,
    [schoolIdOrCode]
  );
  const school = schoolRes.rows[0];
  if (!school) return null;

  await ensureSchoolWorkspaces({ query: (q, p) => ownerQuery<any>(q, p) }, school.id);

  const entRes = await resolveSchoolEntitlements(school.id, options?.actorRole, { userId: options?.actorId });
  if (!entRes.ok) return null;
  const bundle = entRes.bundle;

  const [
    planFeatRes,
    ovrRes,
    schoolModRes,
    groupFeatRes,
    wsRes,
    wsModRes,
    usersRes,
    userOvrRes,
    wfCountRes,
    histRes,
  ] = await Promise.all([
    ownerQuery<{ feature_key: string }>(`select feature_key from plan_features where plan_code = $1`, [
      bundle.subscription.planCode,
    ]),
    ownerQuery<{ feature_key: string; enabled: boolean; expires_at: Date | null }>(
      `select feature_key, enabled, expires_at from school_feature_overrides where school_id = $1`,
      [school.id]
    ),
    ownerQuery<{ feature_key: string; enabled: boolean }>(
      `select feature_key, enabled from school_module_settings where school_id = $1`,
      [school.id]
    ),
    bundle.group
      ? ownerQuery<{ feature_key: string; enabled: boolean; expires_at: Date | null }>(
          `select feature_key, enabled, expires_at from school_group_feature_settings where group_id = $1`,
          [bundle.group.id]
        )
      : Promise.resolve({ rows: [] as Array<{ feature_key: string; enabled: boolean; expires_at: Date | null }> }),
    ownerQuery<{
      id: string;
      code: string;
      name: string;
      description: string;
      base_role: string;
      is_system: boolean;
      is_active: boolean;
    }>(
      `select id::text, code, name, description, base_role, is_system, is_active
       from school_workspaces where school_id = $1 order by is_system desc, name asc`,
      [school.id]
    ),
    ownerQuery<{ workspace_id: string; feature_key: string; enabled: boolean; actions_json: Partial<WorkspaceActionSet> }>(
      `select workspace_id::text, feature_key, enabled, actions_json
       from school_workspace_modules where school_id = $1`,
      [school.id]
    ),
    ownerQuery<{
      id: string;
      full_name: string;
      email: string;
      role: string;
      designation: string;
      workspace_id: string | null;
      status: string;
    }>(
      `select id::text, full_name, email::text, role, designation, workspace_id::text, status
       from school_users where school_id = $1 order by created_at asc`,
      [school.id]
    ),
    ownerQuery<{
      id: string;
      user_id: string;
      feature_key: string;
      enabled: boolean | null;
      actions_json: Partial<WorkspaceActionSet> | null;
      reason: string | null;
      updated_at: Date;
    }>(
      `select id::text, user_id::text, feature_key, enabled, actions_json, reason, updated_at
       from school_user_feature_overrides where school_id = $1 order by updated_at desc`,
      [school.id]
    ),
    ownerQuery<{ module: string; cnt: number }>(
      `select upper(module) as module, count(*)::int as cnt
       from workflow_instances
       where school_id = $1 and status in ('PENDING', 'IN_REVIEW', 'RETURNED', 'ESCALATED')
       group by upper(module)`,
      [school.id]
    ),
    ownerQuery<any>(
      `select id, scope, target_id, target_name, feature_key, actor_email, actor_role, previous_value, new_value, reason, created_at
       from feature_configuration_history
       where school_id = $1
       order by created_at desc limit 60`,
      [school.id]
    ),
  ]);

  const now = new Date();
  const planSet = new Set(planFeatRes.rows.map((r) => r.feature_key));
  const ovrMap = new Map<string, boolean>();
  for (const o of ovrRes.rows) {
    if (!o.expires_at || new Date(o.expires_at) > now) ovrMap.set(o.feature_key, o.enabled);
  }
  const schoolModMap = new Map(schoolModRes.rows.map((r) => [r.feature_key, r.enabled]));
  const groupDeniedSet = new Set(
    groupFeatRes.rows
      .filter((g) => g.enabled === false && (!g.expires_at || new Date(g.expires_at) > now))
      .map((g) => g.feature_key)
  );

  const activeWfByFeature = new Map<string, number>();
  for (const row of wfCountRes.rows) {
    const fKey = WORKFLOW_MODULE_TO_FEATURE[row.module];
    if (fKey) activeWfByFeature.set(fKey, (activeWfByFeature.get(fKey) || 0) + row.cnt);
  }

  const preDepMap: Record<string, boolean> = {};
  for (const c of catRes.rows) {
    const planAllowed = planSet.has(c.key) || ovrMap.get(c.key) === true;
    const groupAllowed = !groupDeniedSet.has(c.key);
    const superLockedOff = ovrMap.get(c.key) === false;
    const schoolEnabled = schoolModMap.get(c.key) ?? true;
    preDepMap[c.key] = Boolean(c.is_available && planAllowed && groupAllowed && !superLockedOff && schoolEnabled);
  }
  const { blockedBy } = applyDependencyClosure(preDepMap, catRes.rows);

  const accountHardLocked =
    ['SUSPENDED', 'ARCHIVED'].includes(school.status) ||
    bundle.group?.status === 'SUSPENDED' ||
    ['SUSPENDED', 'CANCELLED', 'EXPIRED'].includes(bundle.subscription.status);

  const modules: WorkdayModuleState[] = catRes.rows.map((c) => {
    const inPlan = planSet.has(c.key);
    const planAddon = !inPlan && ovrMap.get(c.key) === true;
    const planAllowed = inPlan || planAddon;
    const groupAllowed = !groupDeniedSet.has(c.key);
    const superLockedOff = ovrMap.get(c.key) === false;
    const schoolEnabled = (schoolModMap.get(c.key) ?? true) && !superLockedOff;
    const deps = blockedBy[c.key] || [];
    let lockReason: string | null = null;
    if (accountHardLocked) {
      lockReason = bundle.warning || `School or subscription is ${bundle.subscription.status.toLowerCase()}`;
    } else if (!c.is_available) {
      lockReason = 'Unavailable at platform level';
    } else if (!planAllowed) {
      lockReason = `Not included in ${bundle.subscription.planName} plan`;
    } else if (!groupAllowed) {
      lockReason = `Restricted by Trust / Group (${bundle.group?.name || 'Group'})`;
    } else if (superLockedOff) {
      lockReason = 'Locked by XyraTech Platform Support';
    } else if (deps.length > 0) {
      lockReason = `Requires dependent module: ${deps.join(', ')}`;
    }

    return {
      key: c.key,
      name: c.name,
      description: c.description,
      moduleCategory: c.module_category || FEATURE_CATEGORY_FALLBACK[c.key] || 'Academic Management',
      dependsOn: Array.isArray(c.depends_on) ? c.depends_on : [],
      activeWorkflowCount: activeWfByFeature.get(c.key) || 0,
      platformAvailable: c.is_available,
      planAllowed,
      planAddon,
      groupAllowed,
      schoolEnabled,
      platformLocked: superLockedOff,
      dependencyBlockedBy: deps,
      workspaceEnabled: options?.actorId
        ? Boolean(bundle.featureMap[c.key])
        : Boolean(bundle.schoolFeatureMap[c.key]),
      effectiveEnabled: Boolean(bundle.schoolFeatureMap[c.key]),
      actions: bundle.actionMap[c.key] || makeActions({ view: true }),
      lockReason,
    };
  });

  const wsModLookup = new Map<string, { enabled: boolean; actions: WorkspaceActionSet }>();
  for (const m of wsModRes.rows) {
    wsModLookup.set(`${m.workspace_id}:${m.feature_key}`, {
      enabled: m.enabled,
      actions: makeActions(m.actions_json || {}),
    });
  }

  const workspaces: WorkspaceTemplateConfig[] = wsRes.rows.map((w) => {
    const mods: Record<string, { enabled: boolean; actions: WorkspaceActionSet }> = {};
    for (const c of catRes.rows) {
      const rule = wsModLookup.get(`${w.id}:${c.key}`) || getDefaultWorkspaceModuleRule(w.code, c.key);
      mods[c.key] = rule;
    }
    const assignedCount = usersRes.rows.filter(
      (u) => u.workspace_id === w.id || (!u.workspace_id && resolveDefaultWorkspaceCode(u.role, u.designation) === w.code)
    ).length;

    return {
      id: w.id,
      code: w.code,
      name: w.name,
      description: w.description,
      baseRole: w.base_role,
      isSystem: w.is_system,
      isActive: w.is_active,
      userCount: assignedCount,
      modules: mods,
    };
  });

  return {
    schoolId: school.id,
    schoolName: school.display_name || school.name,
    planCode: bundle.subscription.planCode,
    planName: bundle.subscription.planName,
    group: bundle.group,
    subscriptionStatus: bundle.subscription.status,
    readOnlyMode: bundle.subscription.readOnlyMode,
    hardLocked: accountHardLocked,
    subscriptionWarning: bundle.warning,
    categories: [...WORKDAY_MODULE_CATEGORIES],
    modules,
    workspaces,
    users: usersRes.rows.map((u) => ({
      id: u.id,
      fullName: u.full_name,
      email: u.email,
      role: u.role,
      designation: u.designation,
      workspaceId: u.workspace_id,
      status: u.status,
    })),
    userOverrides: userOvrRes.rows.map((u) => ({
      id: u.id,
      userId: u.user_id,
      featureKey: u.feature_key,
      enabled: u.enabled,
      actions: u.actions_json,
      reason: u.reason,
      updatedAt: u.updated_at instanceof Date ? u.updated_at.toISOString() : String(u.updated_at),
    })),
    history: histRes.rows.map((h) => ({
      id: h.id,
      scope: h.scope,
      targetId: h.target_id,
      targetName: h.target_name,
      featureKey: h.feature_key,
      actorEmail: h.actor_email,
      actorRole: h.actor_role,
      previousValue: h.previous_value,
      newValue: h.new_value,
      reason: h.reason,
      createdAt: h.created_at instanceof Date ? h.created_at.toISOString() : String(h.created_at),
    })),
  };
}

export async function updateSchoolModulesConfig(
  schoolId: string,
  updates: Array<{ featureKey: string; enabled: boolean }>,
  reason: string | undefined,
  actor: ConfigActor
): Promise<{ ok: true } | { ok: false; status: number; code: string; message: string }> {
  if (!UUID_RE.test(schoolId) && isDemoFixtureFallbackAllowed(schoolId)) {
    const catRes = await ownerQuery<{ key: string }>(`select key from feature_catalog`);
    const fix = getOrCreateFixtureConfig(schoolId, catRes.rows);
    for (const u of updates) {
      const prev = fix.schoolModules[u.featureKey] ?? true;
      fix.schoolModules[u.featureKey] = u.enabled;
      fix.history.unshift({
        id: `hist-${Date.now()}-${Math.random()}`,
        scope: 'SCHOOL_MODULE',
        targetId: u.featureKey,
        targetName: u.featureKey,
        featureKey: u.featureKey,
        actorEmail: actor.email,
        actorRole: actor.role,
        previousValue: { enabled: prev },
        newValue: { enabled: u.enabled },
        reason: reason || 'Updated module status',
        createdAt: new Date().toISOString(),
      });
    }
    await invalidateSchoolEntitlementCache(schoolId);
    return { ok: true };
  }

  if (!UUID_RE.test(schoolId)) {
    return { ok: false, status: 404, code: 'SCHOOL_NOT_FOUND', message: 'School not found.' };
  }

  // Enforce hierarchy guard before committing changes:
  // School Admins can never enable a module locked at platform, plan, or group level.
  if (!actor.isSuperAdmin) {
    const currentConfig = await getSchoolFeatureConfiguration(schoolId);
    if (!currentConfig) {
      return { ok: false, status: 404, code: 'SCHOOL_NOT_FOUND', message: 'School not found.' };
    }
    for (const upd of updates) {
      const mod = currentConfig.modules.find((m) => m.key === upd.featureKey);
      if (!mod) {
        return { ok: false, status: 422, code: 'UNKNOWN_MODULE', message: `Unknown module: ${upd.featureKey}` };
      }
      if (upd.enabled && (!mod.platformAvailable || !mod.planAllowed || !mod.groupAllowed)) {
        return {
          ok: false,
          status: 403,
          code: 'HIGHER_LEVEL_LOCKED',
          message: `"${mod.name}" cannot be enabled because it is locked at ${
            !mod.platformAvailable ? 'Platform' : !mod.planAllowed ? 'Subscription Plan' : 'School Group'
          } level.`,
        };
      }
    }
  }

  await runSchoolOrAdminDb(schoolId, actor, async (client) => {
    const subRes = await client.query<{ plan_code: string }>(
      `select coalesce(
         (select plan_code from subscriptions where school_id = $1 order by created_at desc limit 1),
         (select plan_code from schools where id = $1 limit 1)
       ) as plan_code`,
      [schoolId]
    );
    const activePlanCode = subRes.rows[0]?.plan_code || 'STARTER';
    const planFeatRes = await client.query<{ feature_key: string }>(
      `select feature_key from plan_features where plan_code = $1`,
      [activePlanCode]
    );
    const planSet = new Set(planFeatRes.rows.map((r) => r.feature_key));

    for (const upd of updates) {
      const prevModRes = await client.query<{ enabled: boolean }>(
        `select enabled from school_module_settings where school_id = $1 and feature_key = $2`,
        [schoolId, upd.featureKey]
      );
      const prevOvrRes = await client.query<{ enabled: boolean; expires_at: Date | null }>(
        `select enabled, expires_at from school_feature_overrides where school_id = $1 and feature_key = $2 limit 1`,
        [schoolId, upd.featureKey]
      );
      const ovrRow = prevOvrRes.rows[0];
      const activeOvr =
        ovrRow && (!ovrRow.expires_at || new Date(ovrRow.expires_at) > new Date())
          ? ovrRow.enabled
          : undefined;
      const inPlan = planSet.has(upd.featureKey);
      const prevEffective =
        (prevModRes.rows[0]?.enabled ?? true) &&
        (inPlan || activeOvr === true) &&
        activeOvr !== false;

      if (actor.isSuperAdmin) {
        if (upd.enabled) {
          if (!inPlan) {
            await client.query(
              `insert into school_feature_overrides (school_id, feature_key, enabled, expires_at, reason, updated_by)
               values ($1, $2, true, null, $3, $4)
               on conflict (school_id, feature_key) do update
                 set enabled = true, expires_at = null, reason = excluded.reason, updated_by = excluded.updated_by, updated_at = now()`,
              [schoolId, upd.featureKey, reason || 'Enabled as Super Admin add-on', actor.email]
            );
          } else {
            await client.query(
              `delete from school_feature_overrides where school_id = $1 and feature_key = $2 and enabled = false`,
              [schoolId, upd.featureKey]
            );
          }
        } else {
          await client.query(
            `delete from school_feature_overrides where school_id = $1 and feature_key = $2 and enabled = true`,
            [schoolId, upd.featureKey]
          );
        }
      }

      await client.query(
        `insert into school_module_settings (school_id, feature_key, enabled, reason, updated_by, updated_at)
         values ($1, $2, $3, $4, $5, now())
         on conflict (school_id, feature_key) do update
           set enabled = excluded.enabled, reason = excluded.reason, updated_by = excluded.updated_by, updated_at = now()`,
        [schoolId, upd.featureKey, upd.enabled, reason || null, actor.email]
      );
      await recordConfigHistory(client, {
        schoolId,
        scope: 'SCHOOL_MODULE',
        targetId: upd.featureKey,
        targetName: upd.featureKey,
        featureKey: upd.featureKey,
        actor,
        previousValue: { enabled: prevEffective },
        newValue: { enabled: upd.enabled },
        reason,
      });
    }
  });

  await invalidateSchoolEntitlementCache(schoolId);
  return { ok: true };
}

export async function saveWorkspaceTemplateConfig(
  schoolId: string,
  workspaceId: string,
  payload: {
    name?: string;
    description?: string;
    isActive?: boolean;
    modules?: Array<{
      featureKey: string;
      enabled: boolean;
      actions: Partial<WorkspaceActionSet>;
    }>;
  },
  reason: string | undefined,
  actor: ConfigActor
): Promise<{ ok: true } | { ok: false; status: number; code: string; message: string }> {
  if (!UUID_RE.test(schoolId) && isDemoFixtureFallbackAllowed(schoolId)) {
    const catRes = await ownerQuery<{ key: string }>(`select key from feature_catalog`);
    const fix = getOrCreateFixtureConfig(schoolId, catRes.rows);
    const ws = fix.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return { ok: false, status: 404, code: 'WORKSPACE_NOT_FOUND', message: 'Workspace not found.' };
    if (payload.name) ws.name = payload.name.trim();
    if (payload.description !== undefined) ws.description = payload.description.trim();
    if (typeof payload.isActive === 'boolean') ws.isActive = payload.isActive;
    for (const m of payload.modules || []) {
      const prev = ws.modules[m.featureKey];
      const next = { enabled: m.enabled, actions: makeActions(m.actions) };
      ws.modules[m.featureKey] = next;
      fix.history.unshift({
        id: `hist-${Date.now()}-${Math.random()}`,
        scope: 'WORKSPACE_MODULE',
        targetId: ws.code,
        targetName: ws.name,
        featureKey: m.featureKey,
        actorEmail: actor.email,
        actorRole: actor.role,
        previousValue: prev || null,
        newValue: next,
        reason: reason || `Updated ${ws.name}`,
        createdAt: new Date().toISOString(),
      });
    }
    await invalidateSchoolEntitlementCache(schoolId);
    return { ok: true };
  }

  if (!UUID_RE.test(schoolId)) {
    return { ok: false, status: 404, code: 'SCHOOL_NOT_FOUND', message: 'School not found.' };
  }

  const currentCfg = await getSchoolFeatureConfiguration(schoolId);
  if (!currentCfg) {
    return { ok: false, status: 404, code: 'SCHOOL_NOT_FOUND', message: 'School not found.' };
  }

  // Enforce hierarchy: workspace cannot enable any module disabled at school/group/plan/platform level
  for (const modUpd of payload.modules || []) {
    if (modUpd.enabled) {
      const schoolMod = currentCfg.modules.find((m) => m.key === modUpd.featureKey);
      if (!schoolMod) {
        return { ok: false, status: 422, code: 'UNKNOWN_MODULE', message: `Unknown module: ${modUpd.featureKey}` };
      }
      if (!schoolMod.effectiveEnabled) {
        return {
          ok: false,
          status: 403,
          code: 'HIGHER_LEVEL_LOCKED',
          message: `"${schoolMod.name}" is disabled at school, group, or subscription level and cannot be enabled in a workspace.`,
        };
      }
    }
  }

  const result = await runSchoolOrAdminDb(schoolId, actor, async (client) => {
    const wsRes = await client.query<{ id: string; code: string; name: string; is_active: boolean }>(
      `select id::text, code, name, is_active from school_workspaces where id = $1 and school_id = $2 limit 1`,
      [workspaceId, schoolId]
    );
    const ws = wsRes.rows[0];
    if (!ws) {
      return { ok: false as const, status: 404, code: 'WORKSPACE_NOT_FOUND', message: 'Workspace not found in this school.' };
    }

    if (payload.name || payload.description !== undefined || typeof payload.isActive === 'boolean') {
      await client.query(
        `update school_workspaces
         set name = coalesce($3, name),
             description = coalesce($4, description),
             is_active = coalesce($5, is_active),
             updated_at = now()
         where id = $1 and school_id = $2`,
        [workspaceId, schoolId, payload.name?.trim() || null, payload.description ?? null, payload.isActive ?? null]
      );
      await recordConfigHistory(client, {
        schoolId,
        scope: 'WORKSPACE',
        targetId: ws.code,
        targetName: payload.name?.trim() || ws.name,
        actor,
        previousValue: { name: ws.name, isActive: ws.is_active },
        newValue: { name: payload.name?.trim() || ws.name, isActive: payload.isActive ?? ws.is_active },
        reason,
      });
    }

    for (const modUpd of payload.modules || []) {
      const prevRes = await client.query<{ enabled: boolean; actions_json: WorkspaceActionSet }>(
        `select enabled, actions_json from school_workspace_modules where workspace_id = $1 and feature_key = $2`,
        [workspaceId, modUpd.featureKey]
      );
      const prevVal = prevRes.rows[0] || getDefaultWorkspaceModuleRule(ws.code, modUpd.featureKey);
      const nextActions = makeActions(modUpd.actions);

      await client.query(
        `insert into school_workspace_modules (school_id, workspace_id, feature_key, enabled, actions_json, reason, updated_by, updated_at)
         values ($1, $2, $3, $4, $5::jsonb, $6, $7, now())
         on conflict (workspace_id, feature_key) do update
           set enabled = excluded.enabled, actions_json = excluded.actions_json, reason = excluded.reason,
               updated_by = excluded.updated_by, updated_at = now()`,
        [schoolId, workspaceId, modUpd.featureKey, modUpd.enabled, JSON.stringify(nextActions), reason || null, actor.email]
      );

      await recordConfigHistory(client, {
        schoolId,
        scope: 'WORKSPACE_MODULE',
        targetId: ws.code,
        targetName: ws.name,
        featureKey: modUpd.featureKey,
        actor,
        previousValue: prevVal,
        newValue: { enabled: modUpd.enabled, actions: nextActions },
        reason,
      });
    }

    return { ok: true as const };
  });

  if (result.ok) {
    await invalidateSchoolEntitlementCache(schoolId);
  }
  return result;
}

export async function createCustomWorkspaceTemplate(
  schoolId: string,
  payload: {
    name: string;
    description?: string;
    baseRole: string;
    cloneFromWorkspaceId?: string;
  },
  actor: ConfigActor
): Promise<{ ok: true; workspace: WorkspaceTemplateConfig } | { ok: false; status: number; code: string; message: string }> {
  if (!VALID_ERP_ROLES.has(payload.baseRole)) {
    return { ok: false, status: 422, code: 'INVALID_ROLE', message: 'Invalid base role for workspace template.' };
  }
  const codeSlug = `CUSTOM_${payload.name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 24)}_${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  if (!UUID_RE.test(schoolId) && isDemoFixtureFallbackAllowed(schoolId)) {
    const catRes = await ownerQuery<{ key: string }>(`select key from feature_catalog`);
    const fix = getOrCreateFixtureConfig(schoolId, catRes.rows);
    const source = payload.cloneFromWorkspaceId
      ? fix.workspaces.find((w) => w.id === payload.cloneFromWorkspaceId)
      : undefined;
    const modules: Record<string, { enabled: boolean; actions: WorkspaceActionSet }> = {};
    for (const c of catRes.rows) {
      modules[c.key] = source?.modules[c.key]
        ? { enabled: source.modules[c.key].enabled, actions: { ...source.modules[c.key].actions } }
        : getDefaultWorkspaceModuleRule(payload.baseRole, c.key);
    }
    const created: WorkspaceTemplateConfig = {
      id: `ws-${schoolId}-${codeSlug.toLowerCase()}`,
      code: codeSlug,
      name: payload.name.trim(),
      description: payload.description?.trim() || '',
      baseRole: payload.baseRole,
      isSystem: false,
      isActive: true,
      userCount: 0,
      modules,
    };
    fix.workspaces.push(created);
    await invalidateSchoolEntitlementCache(schoolId);
    return { ok: true, workspace: created };
  }

  if (!UUID_RE.test(schoolId)) {
    return { ok: false, status: 404, code: 'SCHOOL_NOT_FOUND', message: 'School not found.' };
  }

  const created = await runSchoolOrAdminDb(schoolId, actor, async (client) => {
    await ensureSchoolWorkspaces(client, schoolId, actor.email);
    const insRes = await client.query<{ id: string }>(
      `insert into school_workspaces (school_id, code, name, description, base_role, is_system, is_active, created_by)
       values ($1, $2, $3, $4, $5, false, true, $6)
       returning id::text`,
      [schoolId, codeSlug, payload.name.trim(), payload.description?.trim() || '', payload.baseRole, actor.email]
    );
    const wsId = insRes.rows[0].id;
    const catRes = await client.query<{ key: string }>(`select key from feature_catalog`);
    const sourceRows = payload.cloneFromWorkspaceId
      ? (
          await client.query<{ feature_key: string; enabled: boolean; actions_json: WorkspaceActionSet }>(
            `select feature_key, enabled, actions_json from school_workspace_modules where workspace_id = $1 and school_id = $2`,
            [payload.cloneFromWorkspaceId, schoolId]
          )
        ).rows
      : [];
    const sourceMap = new Map(sourceRows.map((r) => [r.feature_key, r]));
    const modules: Record<string, { enabled: boolean; actions: WorkspaceActionSet }> = {};

    for (const c of catRes.rows) {
      const cloned = sourceMap.get(c.key);
      const rule = cloned
        ? { enabled: cloned.enabled, actions: makeActions(cloned.actions_json) }
        : getDefaultWorkspaceModuleRule(payload.baseRole, c.key);
      modules[c.key] = rule;
      await client.query(
        `insert into school_workspace_modules (school_id, workspace_id, feature_key, enabled, actions_json, updated_by)
         values ($1, $2, $3, $4, $5::jsonb, $6)`,
        [schoolId, wsId, c.key, rule.enabled, JSON.stringify(rule.actions), actor.email]
      );
    }

    await recordConfigHistory(client, {
      schoolId,
      scope: 'WORKSPACE',
      targetId: codeSlug,
      targetName: payload.name.trim(),
      actor,
      previousValue: null,
      newValue: { name: payload.name.trim(), baseRole: payload.baseRole, clonedFrom: payload.cloneFromWorkspaceId || null },
      reason: `Created custom workspace "${payload.name.trim()}"`,
    });

    return {
      id: wsId,
      code: codeSlug,
      name: payload.name.trim(),
      description: payload.description?.trim() || '',
      baseRole: payload.baseRole,
      isSystem: false,
      isActive: true,
      userCount: 0,
      modules,
    } satisfies WorkspaceTemplateConfig;
  });

  await invalidateSchoolEntitlementCache(schoolId);
  return { ok: true, workspace: created };
}

export async function resetWorkspaceTemplateToDefault(
  schoolId: string,
  workspaceId: string,
  reason: string | undefined,
  actor: ConfigActor
): Promise<{ ok: true } | { ok: false; status: number; code: string; message: string }> {
  if (!UUID_RE.test(schoolId) && isDemoFixtureFallbackAllowed(schoolId)) {
    const catRes = await ownerQuery<{ key: string }>(`select key from feature_catalog`);
    const fix = getOrCreateFixtureConfig(schoolId, catRes.rows);
    const ws = fix.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return { ok: false, status: 404, code: 'WORKSPACE_NOT_FOUND', message: 'Workspace not found.' };
    for (const c of catRes.rows) {
      ws.modules[c.key] = getDefaultWorkspaceModuleRule(ws.code, c.key);
    }
    fix.history.unshift({
      id: `hist-${Date.now()}`,
      scope: 'WORKSPACE',
      targetId: ws.code,
      targetName: ws.name,
      actorEmail: actor.email,
      actorRole: actor.role,
      previousValue: { action: 'customized' },
      newValue: { action: 'restored_default' },
      reason: reason || 'Restored default workspace configuration',
      createdAt: new Date().toISOString(),
    });
    await invalidateSchoolEntitlementCache(schoolId);
    return { ok: true };
  }

  if (!UUID_RE.test(schoolId)) {
    return { ok: false, status: 404, code: 'SCHOOL_NOT_FOUND', message: 'School not found.' };
  }

  const result = await runSchoolOrAdminDb(schoolId, actor, async (client) => {
    const wsRes = await client.query<{ id: string; code: string; name: string; base_role: string; is_system: boolean }>(
      `select id::text, code, name, base_role, is_system from school_workspaces where id = $1 and school_id = $2 limit 1`,
      [workspaceId, schoolId]
    );
    const ws = wsRes.rows[0];
    if (!ws) {
      return { ok: false as const, status: 404, code: 'WORKSPACE_NOT_FOUND', message: 'Workspace not found.' };
    }
    const templateKey = ws.is_system ? ws.code : ws.base_role;
    const catRes = await client.query<{ key: string }>(`select key from feature_catalog`);

    for (const c of catRes.rows) {
      const def = getDefaultWorkspaceModuleRule(templateKey, c.key);
      await client.query(
        `insert into school_workspace_modules (school_id, workspace_id, feature_key, enabled, actions_json, reason, updated_by, updated_at)
         values ($1, $2, $3, $4, $5::jsonb, $6, $7, now())
         on conflict (workspace_id, feature_key) do update
           set enabled = excluded.enabled, actions_json = excluded.actions_json, reason = excluded.reason,
               updated_by = excluded.updated_by, updated_at = now()`,
        [schoolId, workspaceId, c.key, def.enabled, JSON.stringify(def.actions), reason || 'Restored default', actor.email]
      );
    }

    await recordConfigHistory(client, {
      schoolId,
      scope: 'WORKSPACE',
      targetId: ws.code,
      targetName: ws.name,
      actor,
      previousValue: { reset: false },
      newValue: { reset: true, templateKey },
      reason: reason || 'Restored default workspace configuration',
    });

    return { ok: true as const };
  });

  if (result.ok) {
    await invalidateSchoolEntitlementCache(schoolId);
  }
  return result;
}

export async function saveUserWorkspaceAndOverrides(
  schoolId: string,
  userId: string,
  payload: {
    workspaceId?: string | null;
    overrides?: Array<{
      featureKey: string;
      enabled?: boolean | null;
      actions?: Partial<WorkspaceActionSet> | null;
      clear?: boolean;
    }>;
  },
  reason: string | undefined,
  actor: ConfigActor
): Promise<{ ok: true } | { ok: false; status: number; code: string; message: string }> {
  if (!UUID_RE.test(schoolId)) {
    return { ok: false, status: 404, code: 'SCHOOL_NOT_FOUND', message: 'School not found.' };
  }

  const cfg = await getSchoolFeatureConfiguration(schoolId);
  if (!cfg) return { ok: false, status: 404, code: 'SCHOOL_NOT_FOUND', message: 'School not found.' };

  for (const ovr of payload.overrides || []) {
    if (!ovr.clear && ovr.enabled === true) {
      const schoolMod = cfg.modules.find((m) => m.key === ovr.featureKey);
      if (schoolMod && !schoolMod.effectiveEnabled) {
        return {
          ok: false,
          status: 403,
          code: 'HIGHER_LEVEL_LOCKED',
          message: `"${schoolMod.name}" is disabled at school, group, or subscription level and cannot be enabled per user.`,
        };
      }
    }
  }

  const result = await runSchoolOrAdminDb(schoolId, actor, async (client) => {
    const userRes = await client.query<{ id: string; full_name: string; email: string; workspace_id: string | null }>(
      `select id::text, full_name, email::text, workspace_id::text from school_users where id = $1 and school_id = $2 limit 1`,
      [userId, schoolId]
    );
    const u = userRes.rows[0];
    if (!u) {
      return { ok: false as const, status: 404, code: 'USER_NOT_FOUND', message: 'User not found in this school.' };
    }

    if (payload.workspaceId !== undefined) {
      if (payload.workspaceId) {
        const wsCheck = await client.query<{ id: string }>(
          `select id::text from school_workspaces where id = $1 and school_id = $2 limit 1`,
          [payload.workspaceId, schoolId]
        );
        if (!wsCheck.rows[0]) {
          return { ok: false as const, status: 404, code: 'WORKSPACE_NOT_FOUND', message: 'Workspace not found in this school.' };
        }
      }
      await client.query(
        `update school_users set workspace_id = $3::uuid, updated_at = now() where id = $1 and school_id = $2`,
        [userId, schoolId, payload.workspaceId || null]
      );
      await recordConfigHistory(client, {
        schoolId,
        scope: 'USER_PERMISSION',
        targetId: u.id,
        targetName: u.full_name,
        actor,
        previousValue: { workspaceId: u.workspace_id },
        newValue: { workspaceId: payload.workspaceId || null },
        reason: reason || 'Assigned user workspace',
      });
    }

    for (const ovr of payload.overrides || []) {
      const prevRes = await client.query<{ enabled: boolean | null; actions_json: Partial<WorkspaceActionSet> | null }>(
        `select enabled, actions_json from school_user_feature_overrides where user_id = $1 and school_id = $2 and feature_key = $3`,
        [userId, schoolId, ovr.featureKey]
      );
      const prevVal = prevRes.rows[0] || null;
      if (ovr.clear) {
        await client.query(
          `delete from school_user_feature_overrides where user_id = $1 and school_id = $2 and feature_key = $3`,
          [userId, schoolId, ovr.featureKey]
        );
      } else {
        await client.query(
          `insert into school_user_feature_overrides (school_id, user_id, feature_key, enabled, actions_json, reason, updated_by, updated_at)
           values ($1, $2, $3, $4, $5::jsonb, $6, $7, now())
           on conflict (user_id, feature_key) do update
             set enabled = excluded.enabled, actions_json = excluded.actions_json, reason = excluded.reason,
                 updated_by = excluded.updated_by, updated_at = now()`,
          [
            schoolId,
            userId,
            ovr.featureKey,
            ovr.enabled ?? null,
            ovr.actions ? JSON.stringify(ovr.actions) : null,
            reason || null,
            actor.email,
          ]
        );
      }

      await recordConfigHistory(client, {
        schoolId,
        scope: 'USER_PERMISSION',
        targetId: u.id,
        targetName: u.full_name,
        featureKey: ovr.featureKey,
        actor,
        previousValue: prevVal,
        newValue: ovr.clear ? { cleared: true } : { enabled: ovr.enabled ?? null, actions: ovr.actions ?? null },
        reason,
      });
    }

    return { ok: true as const };
  });

  if (result.ok) {
    await invalidateSchoolEntitlementCache(schoolId);
  }
  return result;
}
