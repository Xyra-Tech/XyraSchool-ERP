import { StaffTopRole, StaffUser } from '@xyratech/shared-types/staff';
import { ownerQuery } from '../modules/platform/db';
import { sha256, verifyPassword } from '../modules/platform/security';

interface DbSchoolUserRow {
  id: string;
  school_id: string;
  school_code: string;
  school_name: string;
  school_status: string;
  email: string;
  full_name: string;
  password_hash: string;
  status: string;
  is_school_admin: boolean;
  role: string;
  designation: string;
  department: string | null;
  mobile: string | null;
  username: string | null;
  employee_id: string | null;
  permissions_json: Record<string, boolean> | null;
}

export type DbAuthResult =
  | { ok: true; user: StaffUser }
  | { ok: false; status: 401 | 403; code?: string; message: string }
  | null; // null means no matching DB user (fall back to in-memory/test accounts)

function buildStaffUserFromDbRow(row: DbSchoolUserRow, effectiveRole: StaffTopRole): StaffUser {
  const perms = row.permissions_json || {};
  const isPrincipalOrAdmin = effectiveRole === 'PRINCIPAL' || row.is_school_admin;
  return {
    id: row.id,
    employeeId: row.employee_id || `EMP-${row.id.slice(0, 6).toUpperCase()}`,
    role: effectiveRole,
    fullName: row.full_name,
    email: row.email,
    mobile: row.mobile || '',
    username: row.username || row.email.split('@')[0],
    designation: row.designation || (row.is_school_admin ? 'School Administrator' : effectiveRole),
    department: row.department || 'Administration',
    qualification: 'B.Ed / M.A.',
    joiningDate: '2026-01-01',
    employmentStatus: 'Active',
    schoolId: row.school_id,
    schoolName: row.school_name,
    schoolCode: row.school_code,
    academicYearId: 'AY-2026-27',
    academicYear: '2026–2027',
    accountStatus: row.status === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED',
    assignedClassSections: [],
    assignedSubjectCodes: [],
    permissions: {
      canMarkAttendance: effectiveRole === 'PRINCIPAL' || Boolean(perms.canMarkAttendance),
      canSubmitAttendanceCorrection: effectiveRole === 'PRINCIPAL' || Boolean(perms.canSubmitAttendanceCorrection),
      canCreateAssignments: effectiveRole === 'PRINCIPAL' || Boolean(perms.canCreateAssignments),
      canEvaluateAssignments: effectiveRole === 'PRINCIPAL' || Boolean(perms.canEvaluateAssignments),
      canEnterMarks: effectiveRole === 'PRINCIPAL' || Boolean(perms.canEnterMarks),
      canSubmitMarksForApproval: effectiveRole === 'PRINCIPAL' || Boolean(perms.canSubmitMarksForApproval),
      canPublishAnnouncements: isPrincipalOrAdmin || Boolean(perms.canPublishAnnouncements),
      canCommunicateWithParents: isPrincipalOrAdmin || Boolean(perms.canCommunicateWithParents),
      canViewParentContact: isPrincipalOrAdmin || Boolean(perms.canViewParentContact),
      canViewDepartmentOverview: effectiveRole === 'PRINCIPAL' || effectiveRole === 'HOD' || Boolean(perms.canViewDepartmentOverview),
      canApproveDepartmentAttendanceCorrections: effectiveRole === 'PRINCIPAL' || effectiveRole === 'HOD',
      canApproveDepartmentLeave: effectiveRole === 'PRINCIPAL' || effectiveRole === 'HOD',
      canReviewDepartmentMarks: effectiveRole === 'PRINCIPAL' || effectiveRole === 'HOD',
      canReturnDepartmentMarks: effectiveRole === 'PRINCIPAL' || effectiveRole === 'HOD',
      canSendDepartmentAnnouncements: effectiveRole === 'PRINCIPAL' || effectiveRole === 'HOD',
      canExportReports: isPrincipalOrAdmin || Boolean(perms.canExportReports),
      adminDesignation: row.is_school_admin ? 'System Administrator' : undefined,
      canManageAccounts: row.is_school_admin || Boolean(perms.canManageAccounts),
      canResetPasswords: row.is_school_admin || Boolean(perms.canResetPasswords),
      canManageAdmissions: row.is_school_admin || Boolean(perms.canManageAdmissions),
      canManageStudents: row.is_school_admin || Boolean(perms.canManageStudents),
      canManageStaffRecords: row.is_school_admin || Boolean(perms.canManageStaffRecords),
      canManageAcademics: row.is_school_admin || Boolean(perms.canManageAcademics),
      canManageFees: row.is_school_admin || Boolean(perms.canManageFees),
      canApplyFeeDiscounts: row.is_school_admin || Boolean(perms.canApplyFeeDiscounts),
      canManageOperations: row.is_school_admin || Boolean(perms.canManageOperations),
      canApproveGovernanceRequests: effectiveRole === 'PRINCIPAL' || Boolean(perms.canApproveGovernanceRequests),
      canManageTimetable: row.is_school_admin || effectiveRole === 'PRINCIPAL' || Boolean(perms.canManageTimetable),
      canManageHr: row.is_school_admin || Boolean(perms.canManageHr),
      canPreparePayroll: row.is_school_admin || Boolean(perms.canPreparePayroll),
      canProcessSalaryPayments: row.is_school_admin || Boolean(perms.canProcessSalaryPayments),
      canApproveFinalPayroll: effectiveRole === 'MANAGEMENT' || Boolean(perms.canApproveFinalPayroll),
    },
    preferences: {
      emailNotifications: true,
      smsAlerts: true,
      attendanceReminders: true,
      assignmentDeadlines: true,
      marksReminders: true,
      compactDensity: false,
    },
  };
}

export async function authenticateDbSchoolUser(
  identifier: string,
  password: string,
  selectedRole?: StaffTopRole
): Promise<DbAuthResult> {
  try {
    const q = identifier.trim().toLowerCase();
    const res = await ownerQuery<DbSchoolUserRow>(
      `select u.id::text, u.school_id::text, s.code as school_code, s.name as school_name,
              s.status as school_status, u.email::text, u.full_name, u.password_hash,
              u.status, u.is_school_admin, u.role, u.designation, u.department,
              u.mobile, u.username, u.employee_id, u.permissions_json
       from school_users u
       join schools s on s.id = u.school_id
       where lower(u.email::text) = $1
          or lower(coalesce(u.username, '')) = $1
          or lower(coalesce(u.employee_id, '')) = $1
       limit 5`,
      [q]
    );

    if (res.rows.length === 0) return null;

    const matched = res.rows.find((row) => verifyPassword(password, row.password_hash));
    if (!matched) {
      return {
        ok: false,
        status: 401,
        message: 'Invalid staff credentials. Verify your email/username and password.',
      };
    }

    if (matched.school_status !== 'ACTIVE') {
      return {
        ok: false,
        status: 403,
        code: 'SCHOOL_INACTIVE',
        message: `School account (${matched.school_name}) is ${matched.school_status.toLowerCase()}. Contact XyraTech Platform Support.`,
      };
    }

    if (matched.status !== 'ACTIVE') {
      return {
        ok: false,
        status: 403,
        code: 'ACCOUNT_SUSPENDED',
        message: 'Account suspended or inactive. Please contact School Administration.',
      };
    }

    const assignedRole = (matched.role || 'ADMINISTRATIVE_STAFF') as StaffTopRole;
    if (selectedRole && selectedRole !== assignedRole) {
      return {
        ok: false,
        status: 403,
        code: 'ROLE_MISMATCH',
        message: `The selected login role (${selectedRole}) is not assigned to this account.`,
      };
    }

    await ownerQuery(`update school_users set last_login_at = now() where id = $1`, [matched.id]);

    return {
      ok: true,
      user: buildStaffUserFromDbRow(matched, assignedRole),
    };
  } catch (err) {
    // If DB is unavailable in isolated unit tests, allow fallback to in-memory store
    if (process.env.NODE_ENV === 'test') return null;
    console.error('[schoolAuthService] DB auth error:', err);
    return null;
  }
}

export async function saveDbSchoolSession(
  token: string,
  user: StaffUser,
  expiresAt: Date,
  ip?: string,
  userAgent?: string
): Promise<void> {
  try {
    await ownerQuery(
      `insert into school_sessions (school_id, user_id, user_type, role, token_hash, user_json, ip_address, user_agent, expires_at)
       values ($1, $2, 'STAFF', $3, $4, $5::jsonb, $6, $7, $8)
       on conflict (token_hash) do nothing`,
      [
        user.schoolId,
        user.id,
        user.role,
        sha256(token),
        JSON.stringify(user),
        ip || null,
        userAgent ? userAgent.slice(0, 250) : null,
        expiresAt,
      ]
    );
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[schoolAuthService] saveDbSchoolSession error:', err);
    }
  }
}

export async function resolveDbSchoolSession(token: string): Promise<{
  user: StaffUser;
  inactiveReason?: string;
} | null> {
  try {
    const res = await ownerQuery<{
      user_json: StaffUser | null;
      user_id: string;
      school_id: string;
      expires_at: Date;
      revoked_at: Date | null;
      user_status: string | null;
      school_status: string | null;
    }>(
      `select ss.user_json, ss.user_id, ss.school_id, ss.expires_at, ss.revoked_at,
              u.status as user_status, s.status as school_status
       from school_sessions ss
       left join school_users u on u.id::text = ss.user_id
       left join schools s on s.id::text = ss.school_id
       where ss.token_hash = $1
       limit 1`,
      [sha256(token)]
    );

    const row = res.rows[0];
    if (!row) return null;
    if (row.revoked_at || new Date(row.expires_at) < new Date()) return null;
    if (row.user_status && row.user_status !== 'ACTIVE') {
      return { user: row.user_json!, inactiveReason: 'Staff account is suspended or inactive.' };
    }
    if (row.school_status && row.school_status !== 'ACTIVE') {
      return { user: row.user_json!, inactiveReason: 'School account is suspended or inactive.' };
    }
    return row.user_json ? { user: row.user_json } : null;
  } catch {
    return null;
  }
}

export async function revokeDbSchoolSession(token: string): Promise<void> {
  try {
    await ownerQuery(`update school_sessions set revoked_at = now() where token_hash = $1`, [
      sha256(token),
    ]);
  } catch {
    // Non-fatal in test mode
  }
}
