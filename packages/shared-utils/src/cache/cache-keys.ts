// ==============================================================================
// XyraTech School ERP — Standardized Redis Cache Keys
// Always tenant-scoped for school data; platform-scoped for global registries.
// ==============================================================================

export const CacheTTL = {
  SHORT_5M: 300,        // 5 minutes (dashboards, volatile summaries)
  MEDIUM_15M: 900,      // 15 minutes (class rosters, attendance daily summary)
  LONG_1H: 3600,        // 1 hour (school settings, academic structure, branding)
  DAY_24H: 86400,       // 24 hours (subscription plans, static catalogues)
} as const;

export const CacheKeys = {
  // Platform Super Admin Cache
  platformMetrics: () => 'platform:metrics:summary',
  platformSchoolsList: () => 'platform:schools:list',
  platformSchoolDetail: (schoolId: string) => `platform:school:${schoolId}:detail`,
  platformPlans: () => 'platform:subscription_plans',

  // Tenant / School Specific Cache
  schoolProfile: (schoolId: string) => `school:${schoolId}:profile`,
  schoolSettings: (schoolId: string) => `school:${schoolId}:settings`,
  schoolDashboardSummary: (schoolId: string) => `school:${schoolId}:dashboard:summary`,
  schoolAcademicYears: (schoolId: string) => `school:${schoolId}:academic_years`,
  schoolClasses: (schoolId: string) => `school:${schoolId}:classes`,
  schoolDepartments: (schoolId: string) => `school:${schoolId}:departments`,
  schoolTimetableCurrent: (schoolId: string) => `school:${schoolId}:timetable:current`,
  schoolStaffDirectory: (schoolId: string) => `school:${schoolId}:staff:directory`,

  // User / Session Temporary Cache
  userPermissions: (userId: string, schoolId: string) => `user:${userId}:school:${schoolId}:permissions`,
  schoolEntitlementVersion: (schoolId: string) => `school:${schoolId}:entitlements:v`,
  schoolEntitlementBundle: (schoolId: string, version: string, scopeKey: string) =>
    `school:${schoolId}:entitlements:${version}:${scopeKey}`,
  invitationPreview: (tokenHash: string) => `invite:preview:${tokenHash}`,
} as const;
