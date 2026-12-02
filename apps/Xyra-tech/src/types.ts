export interface PlatformAdmin {
  id: string;
  email: string;
  fullName: string;
  preferredLanguage?: 'en' | 'ta';
  roles: string[];
  permissions: string[];
}

export interface SchoolGroup {
  id: string;
  name: string;
  code: string;
  description: string;
  shared_plan_code: string | null;
  status: string;
  created_at: string;
  schools: Array<{
    id: string;
    code: string;
    name: string;
    city: string;
    state: string;
    status: string;
    plan_code: string;
  }>;
  features: Array<{
    feature_key: string;
    enabled: boolean;
    expires_at: string | null;
    reason: string | null;
  }>;
  auditLogs?: Array<{
    id: number;
    actor_email: string | null;
    action: string;
    target_id: string | null;
    details: Record<string, unknown>;
    created_at: string;
  }>;
}

export type SchoolStatus = 'PROVISIONING' | 'PENDING_ACTIVATION' | 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';

export interface School {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  registrationNumber: string | null;
  schoolType: string;
  boardAffiliation: string;
  email: string;
  phone: string;
  addressLine: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  website: string | null;
  principalName: string;
  principalEmail: string;
  principalPhone: string | null;
  contactPersonName: string;
  contactPersonEmail: string;
  contactPersonPhone: string | null;
  logoUrl: string | null;
  academicYearLabel: string;
  status: SchoolStatus;
  planCode: string;
  createdAt: string;
  activatedAt: string | null;
  suspendedAt: string | null;
  subscriptionStatus: string | null;
  trialEndsAt: string | null;
  userCount: number;
  invitationStatus: string | null;
  invitationEmail: string | null;
}

export interface Invitation {
  token: string;
  expiresAt: string;
  inviteUrl: string;
}

export interface SchoolDetail {
  school: School;
  settings: {
    timezone: string;
    default_language: string;
    working_days: number[];
    periods_per_day: number;
    period_minutes: number;
    attendance_mode: string;
    examination_mode: string;
    fee_cycle: string;
    notification_prefs: Record<string, boolean>;
    module_access: string[];
  } | null;
  subscription: {
    id: string;
    plan_code: string;
    status: string;
    starts_at: string;
    trial_ends_at: string | null;
    ends_at: string | null;
    created_at: string;
  } | null;
  invitations: Array<{
    id: string;
    email: string;
    full_name: string;
    status: string;
    expires_at: string;
    accepted_at: string | null;
    created_at: string;
  }>;
  users: Array<{
    id: string;
    email: string;
    full_name: string;
    status: string;
    is_school_admin: boolean;
    last_login_at: string | null;
    created_at: string;
  }>;
  activity: Array<{ id: string; action: string; actor_email: string | null; result: string; created_at: string }>;
}

export interface DashboardData {
  schools: { total: number; active: number; suspended: number; pending: number; archived: number };
  subscriptions: { trial: number; active: number; expired: number; expiringSoon: number };
  users: { schoolUsers: number; schoolAdmins: number; pendingInvitations: number };
  trend: Array<{ month: string; total: number }>;
  plans: Array<{ code: string; name: string; total: number }>;
  activities: Array<{
    id: string;
    action: string;
    actor_email: string | null;
    school_name: string | null;
    result: string;
    created_at: string;
  }>;
}

export interface AuditLog {
  id: string;
  actor_email: string | null;
  actor_role: string | null;
  school_id: string | null;
  school_name: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  result: string;
  ip_address: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Plan {
  code: string;
  name: string;
  description: string;
  price_monthly: string;
  currency: string;
  max_users: number | null;
  max_students: number | null;
  modules: string[];
}
