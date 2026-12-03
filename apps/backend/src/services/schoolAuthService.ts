import { PortalUser } from '@xyratech/shared-types/portal';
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
  preferred_language: string | null;
  linked_student_codes: string[] | null;
  workspace_id: string | null;
}

export type DbAuthResult =
  | { ok: true; user: StaffUser }
  | { ok: false; status: 401 | 403 | 503; code?: string; message: string }
  | { ok: false; status: 404; notFound: true };

export type DbPortalAuthResult =
  | { ok: true; user: PortalUser }
  | { ok: false; status: 401 | 403 | 503; code?: string; message: string }
  | { ok: false; status: 404; notFound: true };

export type DbSessionResolveResult =
  | { status: 'ACTIVE'; userType: 'STAFF' | 'PORTAL'; staffUser?: StaffUser; portalUser?: PortalUser }
  | { status: 'INACTIVE'; reason: string }
  | { status: 'REVOKED_OR_EXPIRED' }
  | { status: 'NOT_FOUND' }
  | { status: 'DB_ERROR' };

const STAFF_ROLES = new Set<string>([
  'PRINCIPAL',
  'HOD',
  'TEACHER',
  'ADMINISTRATIVE_STAFF',
  'OTHER_STAFF',
  'MANAGEMENT',
]);

function buildStaffUserFromDbRow(row: DbSchoolUserRow, effectiveRole: StaffTopRole): StaffUser {
  const perms = row.permissions_json || {};
  const isPrincipal = effectiveRole === 'PRINCIPAL';
  const isHod = effectiveRole === 'HOD';
  const isTeacher = effectiveRole === 'TEACHER';
  const isAdmin = row.is_school_admin;
  const isAcademicStaff = isPrincipal || isHod || isTeacher;
  const isPrincipalOrAdmin = isPrincipal || isAdmin;
  const effectiveDesignation = row.designation || (isAdmin ? 'School Administrator' : effectiveRole);
  const isAcadCoord = effectiveDesignation === 'Academic Coordinator';
  const p = (key: string, defaultVal: boolean): boolean =>
    perms[key] !== undefined ? Boolean(perms[key]) : defaultVal;

  return {
    id: row.id,
    employeeId: row.employee_id || `EMP-${row.id.slice(0, 6).toUpperCase()}`,
    role: effectiveRole,
    fullName: row.full_name,
    email: row.email,
    mobile: row.mobile || '',
    username: row.username || row.email.split('@')[0],
    designation: effectiveDesignation,
    department: row.department || 'Administration',
    qualification: 'B.Ed / M.A.',
    joiningDate: '2026-01-01',
    employmentStatus: 'Active',
    schoolId: row.school_id,
    schoolName: row.school_name,
    schoolCode: row.school_code,
    preferredLanguage: row.preferred_language === 'ta' ? 'ta' : 'en',
    workspaceId: row.workspace_id || undefined,
    academicYearId: 'AY-2026-27',
    academicYear: '2026–2027',
    accountStatus: row.status === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED',
    assignedClassSections: [],
    assignedSubjectCodes: [],
    permissions: {
      canMarkAttendance: p('canMarkAttendance', isAcademicStaff),
      canSubmitAttendanceCorrection: p('canSubmitAttendanceCorrection', isAcademicStaff),
      canCreateAssignments: p('canCreateAssignments', isAcademicStaff),
      canEvaluateAssignments: p('canEvaluateAssignments', isAcademicStaff),
      canEnterMarks: p('canEnterMarks', isAcademicStaff),
      canSubmitMarksForApproval: p('canSubmitMarksForApproval', isAcademicStaff),
      canPublishAnnouncements: p('canPublishAnnouncements', isPrincipalOrAdmin),
      canCommunicateWithParents: p('canCommunicateWithParents', isPrincipalOrAdmin || isHod || isTeacher),
      canViewParentContact: p('canViewParentContact', isPrincipalOrAdmin),
      canViewDepartmentOverview: p('canViewDepartmentOverview', isPrincipal || isHod),
      canApproveDepartmentAttendanceCorrections: p('canApproveDepartmentAttendanceCorrections', isPrincipal || isHod),
      canApproveDepartmentLeave: p('canApproveDepartmentLeave', isPrincipal || isHod),
      canReviewDepartmentMarks: p('canReviewDepartmentMarks', isPrincipal || isHod),
      canReturnDepartmentMarks: p('canReturnDepartmentMarks', isPrincipal || isHod),
      canSendDepartmentAnnouncements: p('canSendDepartmentAnnouncements', isPrincipal || isHod),
      canExportReports: p('canExportReports', isPrincipalOrAdmin || isHod || effectiveRole === 'MANAGEMENT'),
      adminDesignation: isAdmin ? 'System Administrator' : undefined,
      canManageAccounts: p('canManageAccounts', isPrincipalOrAdmin),
      canResetPasswords: p('canResetPasswords', isPrincipalOrAdmin),
      canManageAdmissions: p('canManageAdmissions', isPrincipalOrAdmin),
      canManageStudents: p('canManageStudents', isPrincipalOrAdmin),
      canManageStaffRecords: p('canManageStaffRecords', isPrincipalOrAdmin),
      canManageAcademics: p('canManageAcademics', isPrincipalOrAdmin || isAcadCoord),
      canManageFees: p('canManageFees', isPrincipalOrAdmin),
      canApplyFeeDiscounts: p('canApplyFeeDiscounts', isPrincipalOrAdmin),
      canManageOperations: p('canManageOperations', isPrincipalOrAdmin),
      canApproveGovernanceRequests: p('canApproveGovernanceRequests', isPrincipal),
      canManageTimetable: p('canManageTimetable', isPrincipalOrAdmin || isAcadCoord),
      canManageHr: p('canManageHr', isPrincipalOrAdmin),
      canPreparePayroll: p('canPreparePayroll', isPrincipalOrAdmin),
      canProcessSalaryPayments: p('canProcessSalaryPayments', isPrincipalOrAdmin),
      canApproveFinalPayroll: p('canApproveFinalPayroll', effectiveRole === 'MANAGEMENT' || isPrincipal),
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
      `select u.id::text, u.school_id::text, s.code as school_code, coalesce(s.display_name, s.name) as school_name,
              s.status as school_status, u.email::text, u.full_name, u.password_hash,
              u.status, u.is_school_admin, u.role, u.designation, u.department,
              u.mobile, u.username, u.employee_id, u.permissions_json,
              u.preferred_language, u.linked_student_codes, u.workspace_id::text as workspace_id
       from school_users u
       join schools s on s.id = u.school_id
       where (lower(u.email::text) = $1
          or lower(coalesce(u.username, '')) = $1
          or lower(coalesce(u.employee_id, '')) = $1
          or lower(coalesce(u.mobile, '')) = $1)
         and u.role not in ('PARENT', 'STUDENT')
       limit 5`,
      [q]
    );

    if (res.rows.length === 0) return { ok: false, status: 404, notFound: true };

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
    if (!STAFF_ROLES.has(assignedRole)) {
      return {
        ok: false,
        status: 403,
        code: 'INVALID_ROLE',
        message: 'Staff role assignment is invalid.',
      };
    }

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
    // Do NOT silently fall back to mock accounts when database fails!
    console.error('[schoolAuthService] DB auth error (fail-closed):', err instanceof Error ? err.message : 'DB error');
    return {
      ok: false,
      status: 503,
      code: 'AUTH_SERVICE_UNAVAILABLE',
      message: 'Authentication service is temporarily unavailable. Please retry shortly.',
    };
  }
}

export async function authenticateDbPortalUser(
  identifier: string,
  password: string
): Promise<DbPortalAuthResult> {
  try {
    const q = identifier.trim().toLowerCase();
    const res = await ownerQuery<DbSchoolUserRow>(
      `select u.id::text, u.school_id::text, s.code as school_code, coalesce(s.display_name, s.name) as school_name,
              s.status as school_status, u.email::text, u.full_name, u.password_hash,
              u.status, u.is_school_admin, u.role, u.designation, u.department,
              u.mobile, u.username, u.employee_id, u.permissions_json,
              u.preferred_language, u.linked_student_codes, u.workspace_id::text as workspace_id
       from school_users u
       join schools s on s.id = u.school_id
       where (lower(u.email::text) = $1
          or lower(coalesce(u.username, '')) = $1
          or lower(coalesce(u.employee_id, '')) = $1
          or lower(coalesce(u.mobile, '')) = $1)
         and u.role in ('PARENT', 'STUDENT')
       limit 5`,
      [q]
    );

    if (res.rows.length === 0) return { ok: false, status: 404, notFound: true };

    const matched = res.rows.find((row) => verifyPassword(password, row.password_hash));
    if (!matched) {
      return {
        ok: false,
        status: 401,
        message: 'Invalid portal credentials. Please verify your registered email/mobile/username and password.',
      };
    }

    if (matched.school_status !== 'ACTIVE') {
      return {
        ok: false,
        status: 403,
        code: 'SCHOOL_INACTIVE',
        message: `School account (${matched.school_name}) is ${matched.school_status.toLowerCase()}. Contact School Administration.`,
      };
    }

    if (matched.status !== 'ACTIVE') {
      return {
        ok: false,
        status: 403,
        code: 'ACCOUNT_SUSPENDED',
        message: 'Portal account is suspended or inactive.',
      };
    }

    // Validate linked student codes from DB (guardian relationship or explicit linkage)
    const linkedSet = new Set<string>(matched.linked_student_codes || []);
    if (matched.role === 'PARENT') {
      const sgRes = await ownerQuery<{ student_code: string }>(
        `select st.student_code
         from student_guardians sg
         join erp_guardians g on g.id = sg.guardian_id
         join erp_students st on st.id = sg.student_id
         where sg.school_id = $1 and (lower(coalesce(g.email, '')) = lower($2) or g.phone = $3)`,
        [matched.school_id, matched.email, matched.mobile || '']
      );
      for (const r of sgRes.rows) linkedSet.add(r.student_code);
    } else if (matched.role === 'STUDENT' && matched.employee_id) {
      linkedSet.add(matched.employee_id);
    }

    await ownerQuery(`update school_users set last_login_at = now() where id = $1`, [matched.id]);

    return {
      ok: true,
      user: {
        id: matched.id,
        role: matched.role as 'PARENT' | 'STUDENT',
        fullName: matched.full_name,
        email: matched.email,
        mobile: matched.mobile || '',
        username: matched.username || matched.email.split('@')[0],
        linkedStudentIds: Array.from(linkedSet),
        schoolId: matched.school_id,
        schoolName: matched.school_name,
        schoolCode: matched.school_code,
        preferredLanguage: matched.preferred_language === 'ta' ? 'ta' : 'en',
        workspaceId: matched.workspace_id || undefined,
        preferences: {
          emailNotifications: true,
          smsAlerts: true,
          assignmentReminders: true,
          feeReminders: matched.role === 'PARENT',
        },
      },
    };
  } catch (err) {
    console.error('[schoolAuthService] DB portal auth error (fail-closed):', err instanceof Error ? err.message : 'DB error');
    return {
      ok: false,
      status: 503,
      code: 'AUTH_SERVICE_UNAVAILABLE',
      message: 'Authentication service is temporarily unavailable.',
    };
  }
}

export async function saveDbSchoolSession(
  token: string,
  user: StaffUser | PortalUser,
  userType: 'STAFF' | 'PORTAL',
  expiresAt: Date,
  ip?: string,
  userAgent?: string
): Promise<void> {
  const schoolId = 'schoolId' in user && user.schoolId ? user.schoolId : user.schoolCode;
  await ownerQuery(
    `insert into school_sessions (school_id, user_id, user_type, role, token_hash, user_json, ip_address, user_agent, expires_at)
     values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9)
     on conflict (token_hash) do nothing`,
    [
      schoolId,
      user.id,
      userType,
      user.role,
      sha256(token),
      JSON.stringify(user),
      ip || null,
      userAgent ? userAgent.slice(0, 250) : null,
      expiresAt,
    ]
  ).catch((err) => {
    if (process.env.NODE_ENV === 'production') throw err;
    console.error('[schoolAuthService] saveDbSchoolSession warning:', err instanceof Error ? err.message : 'error');
  });
}

export async function resolveDbSchoolSession(
  token: string,
  expectedType?: 'STAFF' | 'PORTAL'
): Promise<DbSessionResolveResult> {
  try {
    const res = await ownerQuery<{
      user_json: any;
      user_id: string;
      school_id: string;
      user_type: 'STAFF' | 'PORTAL';
      role: string;
      expires_at: Date;
      revoked_at: Date | null;
      user_status: string | null;
      school_status: string | null;
      preferred_language: string | null;
      workspace_id: string | null;
      user_role_live: string | null;
      is_school_admin_live: boolean | null;
    }>(
      `select ss.user_json, ss.user_id, ss.school_id, ss.user_type, ss.role, ss.expires_at, ss.revoked_at,
              u.status as user_status, s.status as school_status, u.preferred_language,
              u.workspace_id::text as workspace_id, u.role as user_role_live, u.is_school_admin as is_school_admin_live
       from school_sessions ss
       left join school_users u on u.id::text = ss.user_id and u.school_id::text = ss.school_id
       left join schools s on s.id::text = ss.school_id or s.code = ss.school_id
       where ss.token_hash = $1
       limit 1`,
      [sha256(token)]
    );

    const row = res.rows[0];
    if (!row) return { status: 'NOT_FOUND' };
    if (row.revoked_at || new Date(row.expires_at) < new Date()) {
      return { status: 'REVOKED_OR_EXPIRED' };
    }
    if (expectedType && row.user_type !== expectedType) {
      return { status: 'REVOKED_OR_EXPIRED' };
    }
    if (row.user_status && row.user_status !== 'ACTIVE') {
      return { status: 'INACTIVE', reason: 'Account is suspended or inactive.' };
    }
    if (row.school_status && row.school_status !== 'ACTIVE') {
      return { status: 'INACTIVE', reason: 'School account is suspended or inactive.' };
    }
    if (!row.user_json) return { status: 'NOT_FOUND' };

    const hydrated = {
      ...row.user_json,
      preferredLanguage: row.preferred_language === 'ta' ? 'ta' : (row.user_json.preferredLanguage || 'en'),
      workspaceId: row.workspace_id !== null ? row.workspace_id : row.user_json.workspaceId,
    };
    return row.user_type === 'PORTAL'
      ? { status: 'ACTIVE', userType: 'PORTAL', portalUser: hydrated as PortalUser }
      : { status: 'ACTIVE', userType: 'STAFF', staffUser: hydrated as StaffUser };
  } catch (err) {
    console.error('[schoolAuthService] resolveDbSchoolSession error:', err instanceof Error ? err.message : 'DB error');
    return { status: 'DB_ERROR' };
  }
}

export async function revokeDbSchoolSession(token: string): Promise<void> {
  try {
    await ownerQuery(`update school_sessions set revoked_at = now() where token_hash = $1`, [
      sha256(token),
    ]);
  } catch (err) {
    console.error('[schoolAuthService] revokeDbSchoolSession warning:', err instanceof Error ? err.message : 'error');
  }
}

export async function updateDbUserPreferredLanguage(
  userId: string,
  schoolId: string,
  language: 'en' | 'ta'
): Promise<void> {
  try {
    await ownerQuery(
      `update school_users set preferred_language = $3, updated_at = now() where id::text = $1 and school_id::text = $2`,
      [userId, schoolId, language]
    );
    await ownerQuery(
      `update school_sessions set user_json = jsonb_set(coalesce(user_json, '{}'::jsonb), '{preferredLanguage}', to_jsonb($3::text))
       where user_id = $1 and school_id = $2 and revoked_at is null`,
      [userId, schoolId, language]
    );
  } catch {
    // Non-fatal for in-memory test fixture accounts
  }
}
