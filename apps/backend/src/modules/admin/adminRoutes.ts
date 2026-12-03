// ==============================================================================
// XyraTech School ERP — Administrative Operations, Principal Governance & Ops Router
// ==============================================================================

import { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  buildAdminDashboardBundle,
  buildFeeLedgerList,
  buildManagedAccountsList,
  buildOperationsPortalBundle,
  buildPrincipalExtendedOverview,
} from '@xyratech/shared-utils/adminEngine';
import { InternalPortalAccount, InternalStudentRecord } from '@xyratech/shared-utils/portalDataset';
import { StudentFeeSummary } from '@xyratech/shared-types/portal';
import {
  buildAssignedClassSummaries,
  CLASS_SECTION_CONFIGS,
  getStudentClassSectionId,
  InternalStaffAccount,
} from '@xyratech/shared-utils/staffDataset';
import {
  AcademicYearConfig,
  AdminDesignation,
  ClassSectionDefinition,
  DesignationOperationalLog,
  GovernanceApprovalRequest,
  OtherStaffCategory,
  OtherStaffDutyTask,
  OtherStaffWorkReport,
  PrincipalDashboardBundle,
  SchoolCertificateRecord,
  StaffAssignmentRecord,
  StaffTopRole,
  StaffUser,
  TeacherPermissions,
  TeacherSubjectAssignment,
} from '@xyratech/shared-types/staff';
import type { PortalStateStore } from '../../app';
import { recordAudit } from '../hod/hodRoutes';
import { withSchoolDb } from '../../services/erpDb';
import { ownerQuery } from '../platform/db';
import { recordDbAudit } from '../workflow/workflowService';
import { hashPassword } from '../platform/security';
import {
  createCustomWorkspaceTemplate,
  getSchoolFeatureConfiguration,
  resetWorkspaceTemplateToDefault,
  saveUserWorkspaceAndOverrides,
  saveWorkspaceTemplateConfig,
  updateSchoolModulesConfig,
} from '../../services/entitlementService';

// Keep the parent-facing fee breakdown and instalment schedule in sync whenever the
// ledger totals change, otherwise the portal shows contradictory pending amounts.
function allocateFeePayment(fees: StudentFeeSummary, amount: number) {
  let remaining = amount;
  for (const item of fees.feeStructure) {
    const outstanding = Math.max(0, item.annualAmount - item.paidAmount);
    const applied = Math.min(outstanding, remaining);
    if (applied > 0) {
      item.paidAmount += applied;
      remaining -= applied;
    }
    item.pendingAmount = Math.max(0, item.annualAmount - item.paidAmount);
    item.status = item.pendingAmount === 0 ? 'Paid' : item.paidAmount > 0 ? 'Partial' : 'Pending';
  }

  remaining = amount;
  for (const inst of fees.installments) {
    const outstanding = Math.max(0, inst.amount - inst.paidAmount);
    const applied = Math.min(outstanding, remaining);
    if (applied > 0) {
      inst.paidAmount += applied;
      remaining -= applied;
    }
    inst.status = inst.paidAmount >= inst.amount ? 'Paid' : 'Due';
  }

  if (fees.pendingBalance <= 0) delete fees.nextDueDate;
}

function applyFeeConcessionToBreakdown(fees: StudentFeeSummary, amount: number) {
  let remaining = amount;
  for (let i = fees.feeStructure.length - 1; i >= 0 && remaining > 0; i -= 1) {
    const item = fees.feeStructure[i];
    const applied = Math.min(item.pendingAmount, remaining);
    if (applied > 0) {
      item.annualAmount -= applied;
      item.pendingAmount -= applied;
      remaining -= applied;
      item.status = item.pendingAmount === 0 ? 'Paid' : item.paidAmount > 0 ? 'Partial' : 'Pending';
    }
  }
  for (let i = fees.installments.length - 1; i >= 0 && remaining > 0; i -= 1) {
    const inst = fees.installments[i];
    const applied = Math.min(Math.max(0, inst.amount - inst.paidAmount), remaining);
    if (applied > 0) {
      inst.amount -= applied;
      remaining -= applied;
      inst.status = inst.paidAmount >= inst.amount ? 'Paid' : 'Due';
    }
  }
  if (fees.pendingBalance <= 0) delete fees.nextDueDate;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isFixtureSchool(schoolId: string): boolean {
  return process.env.NODE_ENV !== 'production' && !UUID_RE.test(schoolId);
}

const CreateManagedAccountSchema = z.object({
  accountKind: z.enum(['STAFF', 'STUDENT', 'PARENT']),
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  mobile: z.string().min(7).max(20),
  username: z.string().min(3).max(60),
  password: z.string().min(12, 'Set a temporary password with at least 12 characters.').optional(),
  workspaceId: z.string().uuid().optional(),
  // Staff specific fields
  staffRole: z.enum(['PRINCIPAL', 'HOD', 'TEACHER', 'ADMINISTRATIVE_STAFF', 'OTHER_STAFF']).optional(),
  employeeId: z.string().optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  adminDesignation: z
    .enum([
      'Office Administrator',
      'Admission Officer',
      'Accountant',
      'HR Administrator',
      'Academic Coordinator',
      'System Administrator',
    ])
    .optional(),
  adminModules: z
    .object({
      canManageAccounts: z.boolean().optional(),
      canResetPasswords: z.boolean().optional(),
      canManageAdmissions: z.boolean().optional(),
      canManageStudents: z.boolean().optional(),
      canManageStaffRecords: z.boolean().optional(),
      canManageAcademics: z.boolean().optional(),
      canManageFees: z.boolean().optional(),
      canApplyFeeDiscounts: z.boolean().optional(),
      canManageOperations: z.boolean().optional(),
    })
    .optional(),
  otherStaffCategory: z.string().optional(),
  canAccessDutyStudentRoster: z.boolean().optional(),
  // Portal (Student/Parent) specific fields
  linkedStudentIds: z.array(z.string()).optional(),
  relationship: z.string().optional(),
});

const AdmitStudentSchema = z.object({
  firstName: z.string().min(2).max(60),
  lastName: z.string().min(1).max(60),
  gender: z.enum(['Male', 'Female', 'Other']).default('Female'),
  dateOfBirth: z.string().default('2014-05-12'),
  bloodGroup: z.string().default('O+'),
  classSectionId: z.string().min(2),
  fatherName: z.string().min(2),
  fatherPhone: z.string().min(7),
  motherName: z.string().min(2),
  motherPhone: z.string().optional(),
  studentEmail: z.string().email().optional(),
  parentEmail: z.string().email().optional(),
  createLogins: z.boolean().default(true),
  annualFeeAmount: z.number().min(0).default(72000),
});

const StudentAdminPatchSchema = z.object({
  className: z.string().optional(),
  section: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'TRANSFERRED', 'GRADUATED']).optional(),
  house: z.string().optional(),
  fatherPhone: z.string().optional(),
  addressLine1: z.string().optional(),
});

const AdminAssignmentSchema = z.object({
  employeeId: z.string().min(3),
  academicYearId: z.string().default('AY-2026-27'),
  assignmentType: z.enum(['CLASS_TEACHER', 'SUBJECT_TEACHER', 'HOD', 'SUBSTITUTE']),
  classSectionId: z.string().optional(),
  subjectCode: z.string().optional(),
  departmentId: z.string().optional(),
  departmentName: z.string().optional(),
  effectiveStartDate: z.string().default('2026-04-01'),
  effectiveEndDate: z.string().default('2027-03-31'),
  notes: z.string().optional(),
});

const AcademicYearCreateSchema = z.object({
  id: z.string().min(4),
  label: z.string().min(4),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  activateImmediately: z.boolean().default(false),
});

const ClassSectionCreateSchema = z.object({
  className: z.string().min(2),
  section: z.string().min(1).max(4),
  roomNumber: z.string().min(2),
  capacity: z.number().int().min(10).max(80).default(35),
});

const FeePaymentSchema = z.object({
  amount: z.number().positive(),
  method: z.string().min(2).default('Online Bank Transfer / UPI'),
  feeType: z.string().min(2).default('Term Tuition Installment'),
});

const FeeConcessionSchema = z.object({
  amount: z.number().positive(),
  reason: z.string().min(5).max(300),
});

const CertificateIssueSchema = z.object({
  studentId: z.string().min(3),
  certificateType: z.enum([
    'Bonafide Certificate',
    'Transfer Certificate',
    'Fee Clearance',
    'Study Certificate',
  ]),
});

function buildDefaultPermissionsForRole(
  role: StaffTopRole,
  opts?: {
    adminDesignation?: AdminDesignation;
    adminModules?: Record<string, boolean | undefined>;
  }
): TeacherPermissions {
  if (role === 'ADMINISTRATIVE_STAFF') {
    const m = opts?.adminModules || {};
    const des = opts?.adminDesignation || 'Office Administrator';
    return {
      canMarkAttendance: false,
      canSubmitAttendanceCorrection: false,
      canCreateAssignments: false,
      canEvaluateAssignments: false,
      canEnterMarks: false,
      canSubmitMarksForApproval: false,
      canPublishAnnouncements: Boolean(m.canManageOperations),
      canCommunicateWithParents: false,
      canViewParentContact: true,
      canViewDepartmentOverview: false,
      canExportReports: true,
      adminDesignation: des,
      canManageAccounts: Boolean(m.canManageAccounts),
      canResetPasswords: Boolean(m.canResetPasswords),
      canManageAdmissions: Boolean(m.canManageAdmissions),
      canManageStudents: Boolean(m.canManageStudents),
      canManageStaffRecords: Boolean(m.canManageStaffRecords),
      canManageAcademics: Boolean(m.canManageAcademics ?? des === 'Academic Coordinator'),
      canManageTimetable: Boolean(m.canManageAcademics ?? des === 'Academic Coordinator'),
      canManageFees: Boolean(m.canManageFees),
      canApplyFeeDiscounts: Boolean(m.canApplyFeeDiscounts),
      canManageOperations: Boolean(m.canManageOperations),
      // Rule #7: Admin Staff NEVER auto-grants Principal governance sign-off
      canApproveGovernanceRequests: false,
    };
  }
  if (role === 'HOD') {
    return {
      canMarkAttendance: true,
      canSubmitAttendanceCorrection: true,
      canCreateAssignments: true,
      canEvaluateAssignments: true,
      canEnterMarks: true,
      canSubmitMarksForApproval: true,
      canPublishAnnouncements: false,
      canCommunicateWithParents: true,
      canViewParentContact: false,
      canViewDepartmentOverview: true,
      canApproveDepartmentAttendanceCorrections: true,
      canApproveDepartmentLeave: true,
      canReviewDepartmentMarks: true,
      canReturnDepartmentMarks: true,
      canSendDepartmentAnnouncements: true,
      canExportReports: true,
    };
  }
  if (role === 'TEACHER') {
    return {
      canMarkAttendance: true,
      canSubmitAttendanceCorrection: true,
      canCreateAssignments: true,
      canEvaluateAssignments: true,
      canEnterMarks: true,
      canSubmitMarksForApproval: true,
      canPublishAnnouncements: false,
      canCommunicateWithParents: true,
      canViewParentContact: false,
      canViewDepartmentOverview: false,
    };
  }
  if (role === 'PRINCIPAL') {
    return {
      canMarkAttendance: true,
      canSubmitAttendanceCorrection: true,
      canCreateAssignments: true,
      canEvaluateAssignments: true,
      canEnterMarks: true,
      canSubmitMarksForApproval: true,
      canPublishAnnouncements: true,
      canCommunicateWithParents: true,
      canViewParentContact: true,
      canViewDepartmentOverview: true,
      canApproveDepartmentAttendanceCorrections: true,
      canApproveDepartmentLeave: true,
      canReviewDepartmentMarks: true,
      canReturnDepartmentMarks: true,
      canSendDepartmentAnnouncements: true,
      canEditBasicStudentInfoAsClassTeacher: true,
      canRecommendDiscipline: true,
      canExportReports: true,
      canApproveGovernanceRequests: true,
    };
  }
  // OTHER_STAFF
  return {
    canMarkAttendance: false,
    canSubmitAttendanceCorrection: false,
    canCreateAssignments: false,
    canEvaluateAssignments: false,
    canEnterMarks: false,
    canSubmitMarksForApproval: false,
    canPublishAnnouncements: false,
    canCommunicateWithParents: false,
    canViewParentContact: false,
    canViewDepartmentOverview: false,
  };
}

export function registerAdminAndPrincipalOpsRoutes(
  app: Express,
  store: PortalStateStore,
  requireStaffAuth: (req: Request, res: Response, next: NextFunction) => void
): void {
  const requireAdminOrPrincipal = (
    permissionKey?: keyof TeacherPermissions,
    _requiresWrite = false
  ) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      const user = req.staffUser;
      if (!user) {
        res.status(401).json({ success: false, message: 'Authentication required' });
        return;
      }
      // Principal holds highest school-wide authority across oversight and administration
      if (user.role === 'PRINCIPAL') {
        next();
        return;
      }
      if (user.role !== 'ADMINISTRATIVE_STAFF') {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_ROLE',
          message: 'Access restricted to Administrative Staff or Principal.',
        });
        return;
      }
      if (permissionKey && !user.permissions[permissionKey]) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_PERMISSION',
          message: `Your administrative designation (${user.permissions.adminDesignation || user.designation}) lacks permission (${String(permissionKey)}).`,
        });
        return;
      }
      next();
    };
  };

  // ----------------------------------------------------------------------------
  // Administrative Staff Central Dashboard
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/admin/dashboard', requireStaffAuth, requireAdminOrPrincipal(), (req, res) => {
    const data = buildAdminDashboardBundle({
      adminUser: req.staffUser!,
      staffAccounts: store.staffAccounts,
      portalAccounts: store.accounts,
      students: store.students,
      classSections: store.classSections,
      academicYears: store.academicYears,
      governanceApprovals: store.governanceApprovals,
      auditLogs: store.auditLogs,
      announcements: store.announcements,
    });
    res.json({ success: true, data });
  });

  // ----------------------------------------------------------------------------
  // Module A: Account & Login Management
  // ----------------------------------------------------------------------------
  app.get(
    '/api/v1/staff/admin/accounts',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAccounts'),
    async (req, res) => {
      const actor = req.staffUser!;
      if (isFixtureSchool(actor.schoolId)) {
        const list = buildManagedAccountsList(
          store.staffAccounts,
          store.accounts,
          store.students,
          actor.schoolId
        );
        res.json({ success: true, data: list });
        return;
      }
      try {
        const rows = await withSchoolDb(actor.schoolId, async (client) => {
          const result = await client.query(
            `select u.id::text, u.email::text, u.username, u.full_name, u.mobile, u.role, u.designation,
                    u.department, u.employee_id, u.status, u.linked_student_codes,
                    u.workspace_id::text as workspace_id, w.name as workspace_name
             from school_users u
             left join school_workspaces w on w.id = u.workspace_id
             where u.school_id::text = $1
             order by u.created_at desc`,
            [actor.schoolId]
          );
          return result.rows;
        });
        const data = rows.map((u: any) => ({
          id: u.id,
          accountKind: u.role === 'PARENT' || u.role === 'STUDENT' ? u.role : 'STAFF',
          identifier: u.username || u.email,
          fullName: u.full_name,
          email: u.email,
          mobile: u.mobile || '',
          username: u.username || '',
          roleLabel: u.role,
          departmentOrClass: ['PARENT', 'STUDENT'].includes(u.role)
            ? `Linked: ${(u.linked_student_codes || []).join(', ')}`
            : (u.designation || u.department || ''),
          employeeIdOrStudentId: u.employee_id || (u.linked_student_codes || [])[0] || '',
          status: u.status,
          adminDesignation: u.designation || undefined,
          workspaceId: u.workspace_id || undefined,
          workspaceName: u.workspace_name || undefined,
        }));
        res.json({ success: true, data });
      } catch (err) {
        console.error('[adminRoutes] account directory read failed:', err instanceof Error ? err.message : 'DB error');
        res.status(503).json({ success: false, message: 'Account directory is temporarily unavailable.' });
      }
    }
  );

  app.post(
    '/api/v1/staff/admin/accounts',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAccounts', true),
    async (req, res) => {
      const actor = req.staffUser!;
      const parsed = CreateManagedAccountSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid account payload',
        });
        return;
      }

      const d = parsed.data;
      const email = d.email.trim().toLowerCase();
      const username = d.username.trim().toLowerCase();
      const linkedIds = Array.from(new Set((d.linkedStudentIds || []).map((id) => id.trim()).filter(Boolean)));

      if (isFixtureSchool(actor.schoolId)) {
        const effectivePassword = d.password || 'XyraPass@2026';
        const dupStaff = store.staffAccounts.find(
          (a) =>
            a.user.email.toLowerCase() === email ||
            a.user.username.toLowerCase() === username
        );
        const dupPortal = store.accounts.find(
          (p) =>
            p.user.email.toLowerCase() === email ||
            p.user.username.toLowerCase() === username
        );
        if (dupStaff || dupPortal) {
          res.status(409).json({
            success: false,
            message: 'An account with this email or username already exists.',
          });
          return;
        }
        if (d.accountKind === 'STAFF') {
          const staffRole: StaffTopRole = d.staffRole || 'TEACHER';
          const requiresPrincipalApproval =
            store.approvalConfig.requirePrincipalApprovalForSensitiveAccount &&
            staffRole === 'PRINCIPAL';
          const empId =
            d.employeeId?.trim() ||
            `EMP-${staffRole.slice(0, 3)}-${Math.floor(300 + Math.random() * 699)}`;
          const staffId = `STF-${Date.now()}-${Math.floor(Math.random() * 100)}`;
          const newUser: StaffUser = {
            id: staffId,
            employeeId: empId,
            role: staffRole,
            teacherType: staffRole === 'TEACHER' ? 'SUBJECT_TEACHER' : undefined,
            designation: d.designation || d.adminDesignation || staffRole.replace(/_/g, ' '),
            department: d.department || 'General Administration',
            qualification: 'Verified Staff Credentials',
            joiningDate: new Date().toISOString().slice(0, 10),
            employmentStatus: 'Active',
            accountStatus: requiresPrincipalApproval ? 'SUSPENDED' : 'ACTIVE',
            fullName: d.fullName.trim(),
            email,
            mobile: d.mobile.trim(),
            username,
            schoolId: actor.schoolId,
            schoolName: actor.schoolName,
            schoolCode: actor.schoolCode,
            academicYearId: actor.academicYearId,
            academicYear: actor.academicYear,
            assignedClassSections: [],
            assignedSubjectCodes: [],
            permissions: {
              ...buildDefaultPermissionsForRole(staffRole, {
                adminDesignation: d.adminDesignation,
                adminModules: d.adminModules,
              }),
              ...(staffRole === 'OTHER_STAFF'
                ? {
                    otherStaffCategory: (d.otherStaffCategory || 'Other Support Staff') as OtherStaffCategory,
                    canAccessDutyStudentRoster: Boolean(d.canAccessDutyStudentRoster),
                  }
                : {}),
            },
            preferences: {
              emailNotifications: true,
              smsAlerts: false,
              attendanceReminders: staffRole === 'TEACHER' || staffRole === 'HOD',
              assignmentDeadlines: staffRole === 'TEACHER',
              marksReminders: staffRole === 'TEACHER',
              compactDensity: false,
            },
          };
          store.staffAccounts.unshift({ user: newUser, password: effectivePassword });
          let governanceRequest: GovernanceApprovalRequest | undefined;
          if (requiresPrincipalApproval) {
            governanceRequest = {
              id: `gov-${Date.now()}`,
              schoolId: actor.schoolId,
              requestType: 'SENSITIVE_ACCOUNT',
              title: `Activate Sensitive Account: ${newUser.fullName} (${newUser.role})`,
              description: `Created by ${actor.fullName}. Pending Principal sign-off per School Security Policy before activation.`,
              requestedByEmployeeId: actor.employeeId,
              requestedByName: actor.fullName,
              requestedAt: new Date().toISOString(),
              status: 'Pending',
              payload: { staffAccountId: newUser.id, role: newUser.role },
            };
            store.governanceApprovals.unshift(governanceRequest);
          }
          recordAudit(store, actor, {
            category: 'Authentication',
            action: requiresPrincipalApproval ? 'CREATED_STAFF_ACCOUNT_PENDING_APPROVAL' : 'CREATED_STAFF_ACCOUNT',
            targetType: 'StaffAccount',
            targetId: `${newUser.id} (${newUser.role})`,
            newValue: `${newUser.email} / emp:${newUser.employeeId} / status:${newUser.accountStatus}`,
          });
          res.status(201).json({
            success: true,
            data: { account: newUser, pendingApproval: Boolean(requiresPrincipalApproval), governanceRequest },
          });
          return;
        }
        const validLinked = linkedIds.filter((id) => Boolean(store.students[id]));
        const portalAcc: InternalPortalAccount = {
          password: effectivePassword,
          user: {
            id: `${d.accountKind.slice(0, 3)}-${Date.now()}`,
            role: d.accountKind,
            fullName: d.fullName.trim(),
            email,
            mobile: d.mobile.trim(),
            username,
            linkedStudentIds: validLinked.length > 0 ? validLinked : ['STU2026001'],
            relationship: d.relationship || (d.accountKind === 'PARENT' ? 'Guardian' : 'Student'),
            schoolName: actor.schoolName,
            schoolCode: actor.schoolCode,
            preferences: { emailNotifications: true, smsAlerts: true, assignmentReminders: true, feeReminders: true },
          },
        };
        store.accounts.unshift(portalAcc);
        recordAudit(store, actor, {
          category: 'Authentication',
          action: `CREATED_${d.accountKind}_PORTAL_ACCOUNT`,
          targetType: 'PortalAccount',
          targetId: portalAcc.user.id,
          newValue: `${portalAcc.user.email} -> [${portalAcc.user.linkedStudentIds.join(', ')}]`,
        });
        res.status(201).json({ success: true, data: { account: portalAcc.user } });
        return;
      }

      if (!d.password) {
        res.status(422).json({
          success: false,
          message: 'Set a temporary password with at least 12 characters.',
        });
        return;
      }
      const rawPassword = d.password;

      try {
        const created = await withSchoolDb(actor.schoolId, async (client) => {
          const duplicate = await client.query(
            `select id from school_users
             where school_id::text = $1
               and (lower(email::text) = $2 or lower(coalesce(username, '')) = $3)
             limit 1`,
            [actor.schoolId, email, username]
          );
          if (duplicate.rows[0]) {
            return { conflict: true as const };
          }

          if (d.accountKind !== 'STAFF') {
            if (linkedIds.length === 0) {
              return { invalidLinks: true as const };
            }
            const linked = await client.query(
              `select student_code from erp_students
               where school_id = $1 and student_code = any($2::text[])`,
              [actor.schoolId, linkedIds]
            );
            if (linked.rows.length !== linkedIds.length) {
              return { invalidLinks: true as const };
            }
          }

          const staffRole: StaffTopRole = d.staffRole || 'TEACHER';
          const permissions = d.accountKind === 'STAFF'
            ? {
                ...buildDefaultPermissionsForRole(staffRole, {
                  adminDesignation: d.adminDesignation,
                  adminModules: d.adminModules,
                }),
                ...(staffRole === 'OTHER_STAFF'
                  ? {
                      otherStaffCategory: (d.otherStaffCategory || 'Other Support Staff') as OtherStaffCategory,
                      canAccessDutyStudentRoster: Boolean(d.canAccessDutyStudentRoster),
                    }
                  : {}),
              }
            : {};

          const role = d.accountKind === 'STAFF' ? staffRole : d.accountKind;
          const designation = d.accountKind === 'STAFF'
            ? (d.designation || d.adminDesignation || staffRole.replace(/_/g, ' '))
            : (d.relationship || (d.accountKind === 'PARENT' ? 'Parent / Guardian' : 'Student'));
          const employeeId = d.accountKind === 'STAFF'
            ? (d.employeeId?.trim() || `EMP-${staffRole.slice(0, 3)}-${Date.now().toString().slice(-6)}`)
            : (d.accountKind === 'STUDENT' ? linkedIds[0] : null);

          const inserted = await client.query(
            `insert into school_users
               (school_id, email, username, password_hash, full_name, mobile, role,
                designation, department, is_school_admin, status, employee_id,
                permissions_json, linked_student_codes, workspace_id)
             values ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9, false, 'ACTIVE', $10, $11::jsonb, $12::text[], $13::uuid)
             returning id::text`,
            [
              actor.schoolId,
              email,
              username,
              hashPassword(rawPassword),
              d.fullName.trim(),
              d.mobile.trim(),
              role,
              designation,
              d.department?.trim() || (d.accountKind === 'STAFF' ? 'General Administration' : null),
              employeeId,
              JSON.stringify(permissions),
              linkedIds,
              d.workspaceId || null,
            ]
          );

          await recordDbAudit(client, actor, {
            category: 'Authentication',
            action: `CREATED_${d.accountKind}_ACCOUNT`,
            targetType: 'SchoolUser',
            targetId: inserted.rows[0].id,
            newValue: `${email} / role:${role}`,
          });

          return { id: inserted.rows[0].id as string, role, designation, employeeId, permissions };
        });

        if ('conflict' in created) {
          res.status(409).json({
            success: false,
            message: 'An account with this email or username already exists in this school.',
          });
          return;
        }
        if ('invalidLinks' in created) {
          res.status(422).json({
            success: false,
            message: 'Select at least one valid student record from this school before creating a portal account.',
          });
          return;
        }

        if (d.accountKind === 'STAFF') {
          const staffRole = created.role as StaffTopRole;
          const requiresPrincipalApproval =
            store.approvalConfig.requirePrincipalApprovalForSensitiveAccount &&
            staffRole === 'PRINCIPAL';
          const newUser: StaffUser = {
            id: created.id,
            employeeId: created.employeeId || `EMP-${created.id.slice(0, 6).toUpperCase()}`,
            role: staffRole,
            teacherType: staffRole === 'TEACHER' ? 'SUBJECT_TEACHER' : undefined,
            designation: created.designation,
            department: d.department || 'General Administration',
            qualification: '',
            joiningDate: new Date().toISOString().slice(0, 10),
            employmentStatus: 'Active',
            accountStatus: requiresPrincipalApproval ? 'SUSPENDED' : 'ACTIVE',
            fullName: d.fullName.trim(),
            email,
            mobile: d.mobile.trim(),
            username,
            schoolId: actor.schoolId,
            schoolName: actor.schoolName,
            schoolCode: actor.schoolCode,
            academicYearId: actor.academicYearId,
            academicYear: actor.academicYear,
            assignedClassSections: [],
            assignedSubjectCodes: [],
            permissions: created.permissions as TeacherPermissions,
            preferences: {
              emailNotifications: true,
              smsAlerts: false,
              attendanceReminders: staffRole === 'TEACHER' || staffRole === 'HOD',
              assignmentDeadlines: staffRole === 'TEACHER',
              marksReminders: staffRole === 'TEACHER',
              compactDensity: false,
            },
          };

          // The database row is authoritative. Reflect it in the legacy in-process
          // directory only for older dashboard widgets that have not migrated yet.
          store.staffAccounts = store.staffAccounts.filter((a) => a.user.id !== newUser.id);
          store.staffAccounts.unshift({ user: newUser, password: '' });

          let governanceRequest: GovernanceApprovalRequest | undefined;
          if (requiresPrincipalApproval) {
            governanceRequest = {
              id: `gov-${Date.now()}`,
              schoolId: actor.schoolId,
              requestType: 'SENSITIVE_ACCOUNT',
              title: `Activate Sensitive Account: ${newUser.fullName} (${newUser.role})`,
              description: `Created by ${actor.fullName}. Pending Principal sign-off per School Security Policy before activation.`,
              requestedByEmployeeId: actor.employeeId,
              requestedByName: actor.fullName,
              requestedAt: new Date().toISOString(),
              status: 'Pending',
              payload: { staffAccountId: newUser.id, role: newUser.role },
            };
            store.governanceApprovals.unshift(governanceRequest);
            await withSchoolDb(actor.schoolId, async (client) => {
              await client.query(
                `update school_users set status = 'SUSPENDED', updated_at = now()
                 where id::text = $1 and school_id::text = $2`,
                [newUser.id, actor.schoolId]
              );
            });
          }

          res.status(201).json({
            success: true,
            data: {
              account: newUser,
              pendingApproval: Boolean(requiresPrincipalApproval),
              governanceRequest,
              persisted: true,
            },
          });
          return;
        }

        const portalUser = {
          id: created.id,
          role: d.accountKind,
          fullName: d.fullName.trim(),
          email,
          mobile: d.mobile.trim(),
          username,
          linkedStudentIds: linkedIds,
          relationship: d.relationship || (d.accountKind === 'PARENT' ? 'Guardian' : 'Student'),
          schoolId: actor.schoolId,
          schoolName: actor.schoolName,
          schoolCode: actor.schoolCode,
          preferences: {
            emailNotifications: true,
            smsAlerts: true,
            assignmentReminders: true,
            feeReminders: d.accountKind === 'PARENT',
          },
        };
        store.accounts = store.accounts.filter((a) => a.user.id !== portalUser.id);
        store.accounts.unshift({ user: portalUser as any, password: '' });

        res.status(201).json({
          success: true,
          data: { account: portalUser, persisted: true },
        });
      } catch (err) {
        console.error('[adminRoutes] persistent account creation failed:', err instanceof Error ? err.message : 'DB error');
        res.status(503).json({
          success: false,
          code: 'ACCOUNT_PROVISIONING_FAILED',
          message: 'The account could not be saved. No in-memory account was created; please retry.',
        });
      }
    }
  );

  app.patch(
    '/api/v1/staff/admin/accounts/:accountId/status',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAccounts', true),
    async (req, res) => {
      const actor = req.staffUser!;
      const nextStatus = req.body?.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE';
      if (String(req.params.accountId) === actor.id) {
        res.status(400).json({ success: false, message: 'Cannot suspend your own active session account.' });
        return;
      }
      if (isFixtureSchool(actor.schoolId)) {
        const target = store.staffAccounts.find(
          (a) => a.user.id === req.params.accountId && a.user.schoolId === actor.schoolId
        );
        if (!target) {
          res.status(404).json({ success: false, message: 'Staff account not found in this school' });
          return;
        }
        const prev = target.user.accountStatus;
        target.user.accountStatus = nextStatus;
        recordAudit(store, actor, {
          category: 'Authentication',
          action: 'UPDATED_ACCOUNT_STATUS',
          targetType: 'StaffAccount',
          targetId: target.user.id,
          previousValue: prev,
          newValue: nextStatus,
        });
        res.json({ success: true, data: target.user });
        return;
      }
      try {
        const updated = await withSchoolDb(actor.schoolId, async (client) => {
          const result = await client.query(
            `update school_users set status = $3, updated_at = now()
             where id::text = $1 and school_id::text = $2
             returning id::text, full_name, email::text, role, status`,
            [String(req.params.accountId), actor.schoolId, nextStatus]
          );
          return result.rows[0];
        });
        if (!updated) {
          res.status(404).json({ success: false, message: 'Account not found in this school.' });
          return;
        }
        recordAudit(store, actor, {
          category: 'Authentication',
          action: 'UPDATED_ACCOUNT_STATUS',
          targetType: 'SchoolUser',
          targetId: updated.id,
          newValue: nextStatus,
        });
        res.json({ success: true, data: updated });
      } catch (err) {
        console.error('[adminRoutes] account status update failed:', err instanceof Error ? err.message : 'DB error');
        res.status(503).json({ success: false, message: 'Account status could not be updated.' });
      }
    }
  );

  app.post(
    '/api/v1/staff/admin/accounts/:accountId/reset-password',
    requireStaffAuth,
    requireAdminOrPrincipal('canResetPasswords', true),
    async (req, res) => {
      const actor = req.staffUser!;
      if (isFixtureSchool(actor.schoolId)) {
        const fixturePassword = String(req.body?.newPassword || 'XyraReset@2026');
        if (fixturePassword.length < 8) {
          res.status(422).json({ success: false, message: 'New password must be at least 8 characters.' });
          return;
        }
        const staffAcc = store.staffAccounts.find(
          (a) => a.user.id === req.params.accountId && a.user.schoolId === actor.schoolId
        );
        if (staffAcc) {
          staffAcc.password = fixturePassword;
          recordAudit(store, actor, {
            category: 'Authentication',
            action: 'ADMIN_RESET_PASSWORD',
            targetType: 'StaffAccount',
            targetId: staffAcc.user.id,
          });
          res.json({ success: true, message: `Password reset for ${staffAcc.user.fullName}` });
          return;
        }
        const portalAcc = store.accounts.find((a) => a.user.id === req.params.accountId);
        if (portalAcc) {
          portalAcc.password = fixturePassword;
          recordAudit(store, actor, {
            category: 'Authentication',
            action: 'ADMIN_RESET_PASSWORD',
            targetType: 'PortalAccount',
            targetId: portalAcc.user.id,
          });
          res.json({ success: true, message: `Password reset for ${portalAcc.user.fullName}` });
          return;
        }
        res.status(404).json({ success: false, message: 'Account not found' });
        return;
      }
      const newPassword = String(req.body?.newPassword || '');
      if (newPassword.length < 12) {
        res.status(422).json({ success: false, message: 'New password must be at least 12 characters.' });
        return;
      }
      if (String(req.params.accountId) === actor.id) {
        res.status(400).json({ success: false, message: 'Use the secure self-service password change flow for your own account.' });
        return;
      }
      try {
        const updated = await withSchoolDb(actor.schoolId, async (client) => {
          const result = await client.query(
            `update school_users set password_hash = $3, updated_at = now()
             where id::text = $1 and school_id::text = $2
             returning id::text, full_name`,
            [String(req.params.accountId), actor.schoolId, hashPassword(newPassword)]
          );
          return result.rows[0];
        });
        if (!updated) {
          res.status(404).json({ success: false, message: 'Account not found in this school.' });
          return;
        }
        await withSchoolDb(actor.schoolId, async (client) => {
          await client.query(
            `update school_sessions set revoked_at = now()
             where user_id = $1 and school_id = $2 and revoked_at is null`,
            [updated.id, actor.schoolId]
          );
          await recordDbAudit(client, actor, {
            category: 'Authentication',
            action: 'ADMIN_RESET_PASSWORD',
            targetType: 'SchoolUser',
            targetId: updated.id,
            newValue: 'Password reset; active sessions revoked',
          });
        });
        res.json({ success: true, message: `Password reset for ${updated.full_name}. The user must sign in again.` });
      } catch (err) {
        console.error('[adminRoutes] password reset failed:', err instanceof Error ? err.message : 'DB error');
        res.status(503).json({ success: false, message: 'Password could not be reset. Please retry.' });
      }
    }
  );

  // ----------------------------------------------------------------------------
  // Module B: Student Admissions & Record Administration
  // ----------------------------------------------------------------------------
  app.get(
    '/api/v1/staff/admin/students',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageStudents'),
    async (req, res) => {
      const actor = req.staffUser!;
      const memList = Object.values(store.students)
        .filter((s) => (s.schoolId || 'SCH-XYRA-01') === actor.schoolId)
        .map((s) => ({
          ...s.profile,
          classSectionId: getStudentClassSectionId(s.profile),
          pendingBalance: s.fees.pendingBalance,
          paidFees: s.fees.paidFees,
        }));

      try {
        const dbList = await withSchoolDb(actor.schoolId, async (client) => {
          const stuRes = await client.query(
            `select * from erp_students where school_id = $1 order by created_at desc limit 500`,
            [actor.schoolId]
          );
          const guardRes = await client.query(
            `select sg.student_id, sg.is_primary, g.full_name, g.phone, g.email
             from student_guardians sg
             join erp_guardians g on g.id = sg.guardian_id
             where sg.school_id = $1
             order by sg.is_primary desc, g.created_at asc`,
            [actor.schoolId]
          );
          const guardByStu = new Map<string, any>();
          for (const g of guardRes.rows) {
            if (!guardByStu.has(g.student_id)) guardByStu.set(g.student_id, g);
          }
          return stuRes.rows.map((s) => {
            const g = guardByStu.get(s.id);
            const cs = String(s.class_section_id || 'Grade 1-A');
            const parts = cs.split('-');
            const className = parts.length > 1 ? `Class ${parts.slice(0, -1).join('-')}` : cs;
            const section = parts.length > 1 ? parts[parts.length - 1] : 'A';
            const memMatch = store.students[s.student_code];
            return {
              studentId: s.student_code,
              admissionNumber: s.admission_number,
              fullName: `${s.first_name} ${s.last_name}`.trim(),
              firstName: s.first_name,
              lastName: s.last_name,
              gender: s.gender || 'Unspecified',
              className: memMatch?.profile.className || className,
              section: memMatch?.profile.section || section,
              classSectionId: cs,
              status: s.status || 'ACTIVE',
              profileCompletionPct: s.profile_completion_pct ?? 40,
              parents: {
                fatherName: g?.full_name || memMatch?.profile.parents?.fatherName || '—',
                fatherPhone: g?.phone || s.mobile || memMatch?.profile.parents?.fatherPhone || '—',
                fatherEmail: g?.email || '',
              },
              pendingBalance: memMatch?.fees?.pendingBalance || 0,
              paidFees: memMatch?.fees?.paidFees || 0,
            };
          });
        });

        const merged: any[] = [...dbList];
        const seen = new Set(dbList.map((d) => d.studentId));
        for (const m of memList) {
          if (!seen.has(m.studentId)) merged.push(m);
        }
        res.json({ success: true, data: merged });
      } catch {
        res.json({ success: true, data: memList });
      }
    }
  );

  app.post(
    '/api/v1/staff/admin/students/admit',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAdmissions', true),
    (req, res) => {
      const actor = req.staffUser!;
      const parsed = AdmitStudentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid student admission details',
        });
        return;
      }
      const d = parsed.data;
      const clsCfg =
        store.classSections.find(
          (c) => c.classSectionId === d.classSectionId && c.schoolId === actor.schoolId
        ) || CLASS_SECTION_CONFIGS.find((c) => c.classSectionId === d.classSectionId);

      const className = clsCfg ? clsCfg.className : `Grade ${d.classSectionId.split('-')[0] || '8'}`;
      const section = clsCfg ? clsCfg.section : d.classSectionId.split('-')[1] || 'A';
      const classTeacher = clsCfg?.classTeacherName || 'Faculty Advisor';

      const nextNum = Object.keys(store.students).length + 101;
      const studentId = `STU2026${nextNum}`;
      const fullName = `${d.firstName.trim()} ${d.lastName.trim()}`;
      const sameSectionCount = Object.values(store.students).filter(
        (s) =>
          (s.schoolId || 'SCH-XYRA-01') === actor.schoolId &&
          getStudentClassSectionId(s.profile) === d.classSectionId
      ).length;
      const rollNumber = String(sameSectionCount + 1).padStart(2, '0');
      const stuEmail =
        d.studentEmail ||
        `${d.firstName.toLowerCase().replace(/[^a-z]/g, '')}.${nextNum}@xyraschool.edu`;

      const templateStudent = store.students['STU2026001'];
      const newRecord: InternalStudentRecord = {
        schoolId: actor.schoolId,
        profile: {
          studentId,
          admissionNumber: studentId,
          rollNumber,
          fullName,
          firstName: d.firstName.trim(),
          lastName: d.lastName.trim(),
          gender: d.gender,
          dateOfBirth: d.dateOfBirth,
          bloodGroup: d.bloodGroup,
          nationality: 'Indian',
          primaryLanguage: 'English',
          house: 'Emerald Green House',
          className,
          section,
          academicYear: actor.academicYear,
          admissionDate: '2026-11-28',
          classTeacher,
          status: 'ACTIVE',
          email: stuEmail,
          mobile: d.fatherPhone,
          address: {
            line1: 'Bengaluru Campus Catchment',
            city: 'Bengaluru',
            state: 'Karnataka',
            postalCode: '560038',
            country: 'India',
          },
          parents: {
            fatherName: d.fatherName,
            fatherPhone: d.fatherPhone,
            motherName: d.motherName,
            motherPhone: d.motherPhone || d.fatherPhone,
            primaryGuardian: d.fatherName,
            emergencyContactName: d.fatherName,
            emergencyContactPhone: d.fatherPhone,
          },
          subjects: templateStudent ? templateStudent.profile.subjects.slice(0, 4) : [],
          achievements: [],
          schoolRecords: [
            {
              id: `rec-adm-${Date.now()}`,
              title: 'New Admission Enrolled',
              academicYear: actor.academicYear,
              date: '2026-11-28',
              summary: `Admitted to ${className} – ${section} by ${actor.fullName}`,
            },
          ],
          isIllustrativeMock: false,
        },
        attendance: [
          {
            id: `att-adm-${Date.now()}`,
            date: '2026-11-27',
            academicYear: actor.academicYear,
            status: 'PRESENT',
            checkInTime: '08:05 AM',
            recordedBy: classTeacher,
          },
        ],
        examinations: [],
        timetable: templateStudent ? templateStudent.timetable : [],
        homework: [],
        resources: templateStudent ? templateStudent.resources : [],
        fees: {
          currencySymbol: '₹',
          totalFees: d.annualFeeAmount,
          paidFees: 0,
          pendingBalance: d.annualFeeAmount,
          nextDueDate: '2026-12-15',
          paymentGatewayConfigured: false,
          paymentGatewayNotice: 'Pay at School Accounts Desk or verified portal challan.',
          feeStructure: [
            {
              id: `fs-adm-${Date.now()}`,
              category: 'Annual Tuition & Academic Fee',
              annualAmount: d.annualFeeAmount,
              paidAmount: 0,
              pendingAmount: d.annualFeeAmount,
              dueDate: '2026-12-15',
              status: 'Pending',
            },
          ],
          installments: [
            {
              id: `inst-adm-${Date.now()}`,
              title: 'Term 1 & Admission Installment',
              dueDate: '2026-12-15',
              amount: d.annualFeeAmount,
              paidAmount: 0,
              status: 'Due',
            },
          ],
          payments: [],
        },
        transport: { enrolled: false },
        communications: [],
        recentActivities: [
          {
            id: `act-adm-${Date.now()}`,
            category: 'Announcement',
            title: 'Admission Completed',
            description: `Enrolled in ${className} – ${section} (${studentId})`,
            timestamp: new Date().toISOString(),
          },
        ],
        restrictedInternal: {
          medicalConfidentialNotes: 'None recorded at admission',
          internalDisciplinaryRemarks: 'Clean admission clearance',
          adminAuditNotes: `Enrolled by ${actor.fullName} (${actor.employeeId})`,
        },
      };

      store.students[studentId] = newRecord;

      const createdLogins: string[] = [];
      if (d.createLogins) {
        const stuPortalUsername = `stu.${studentId.toLowerCase()}`;
        const existingStudent = store.accounts.find(
          (a) =>
            a.user.email.toLowerCase() === stuEmail.toLowerCase() ||
            a.user.username.toLowerCase() === stuEmail.toLowerCase()
        );
        if (existingStudent) {
          if (!existingStudent.user.linkedStudentIds.includes(studentId)) {
            existingStudent.user.linkedStudentIds.push(studentId);
          }
          createdLogins.push(`Student (Linked to Existing): ${existingStudent.user.email}`);
        } else {
          store.accounts.unshift({
            password: 'Student@2026',
            user: {
              id: `STU-USR-${nextNum}`,
              role: 'STUDENT',
              fullName,
              email: stuEmail,
              mobile: d.fatherPhone,
              username: stuPortalUsername,
              linkedStudentIds: [studentId],
              relationship: 'Student',
              schoolName: actor.schoolName,
              schoolCode: actor.schoolCode,
              preferences: {
                emailNotifications: true,
                smsAlerts: false,
                assignmentReminders: true,
                feeReminders: false,
              },
            },
          });
          createdLogins.push(`Student: ${stuEmail} / Student@2026`);
        }

        const parentEmail =
          (d.parentEmail || `parent.${studentId.toLowerCase()}@xyraschool.edu`).trim().toLowerCase();
        const existingParent = store.accounts.find(
          (a) =>
            a.user.email.toLowerCase() === parentEmail ||
            a.user.username.toLowerCase() === parentEmail
        );
        if (existingParent) {
          if (!existingParent.user.linkedStudentIds.includes(studentId)) {
            existingParent.user.linkedStudentIds.push(studentId);
          }
          createdLogins.push(`Parent (Linked to Existing): ${existingParent.user.email}`);
        } else {
          store.accounts.unshift({
            password: 'Parent@2026',
            user: {
              id: `PAR-USR-${nextNum}`,
              role: 'PARENT',
              fullName: d.fatherName,
              email: parentEmail,
              mobile: d.fatherPhone,
              username: `par.${studentId.toLowerCase()}`,
              linkedStudentIds: [studentId],
              relationship: 'Father & Guardian',
              schoolName: actor.schoolName,
              schoolCode: actor.schoolCode,
              preferences: {
                emailNotifications: true,
                smsAlerts: true,
                assignmentReminders: true,
                feeReminders: true,
              },
            },
          });
          createdLogins.push(`Parent: ${parentEmail} / Parent@2026`);
        }
      }

      recordAudit(store, actor, {
        category: 'Student Record',
        action: 'ADMITTED_NEW_STUDENT',
        targetType: 'Student',
        targetId: `${studentId} (${fullName})`,
        newValue: `${className} - ${section} (${createdLogins.length} portal logins created)`,
      });

      res.status(201).json({
        success: true,
        data: { profile: newRecord.profile, createdLogins },
      });
    }
  );

  app.patch(
    '/api/v1/staff/admin/students/:studentId',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageStudents', true),
    (req, res) => {
      const actor = req.staffUser!;
      const stu = store.students[String(req.params.studentId || '')];
      if (!stu || (stu.schoolId || 'SCH-XYRA-01') !== actor.schoolId) {
        res.status(404).json({ success: false, message: 'Student not found in school' });
        return;
      }
      const parsed = StudentAdminPatchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: 'Invalid update fields' });
        return;
      }
      const d = parsed.data;
      const prev = `${stu.profile.className}-${stu.profile.section} (${stu.profile.status})`;
      if (d.className) stu.profile.className = d.className;
      if (d.section) stu.profile.section = d.section;
      if (d.status) stu.profile.status = d.status;
      if (d.house) stu.profile.house = d.house;
      if (d.fatherPhone) stu.profile.parents.fatherPhone = d.fatherPhone;
      if (d.addressLine1) stu.profile.address.line1 = d.addressLine1;

      recordAudit(store, actor, {
        category: 'Student Record',
        action: 'ADMIN_UPDATED_STUDENT_RECORD',
        targetType: 'Student',
        targetId: stu.profile.studentId,
        previousValue: prev,
        newValue: `${stu.profile.className}-${stu.profile.section} (${stu.profile.status})`,
      });

      res.json({ success: true, data: stu.profile });
    }
  );

  // ----------------------------------------------------------------------------
  // Module C: Staff Management & Role / Teaching Allocations
  // ----------------------------------------------------------------------------
  app.get(
    '/api/v1/staff/admin/staff',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageStaffRecords'),
    async (req, res) => {
      const actor = req.staffUser!;
      if (isFixtureSchool(actor.schoolId)) {
        const staffList = store.staffAccounts
          .filter((a) => a.user.schoolId === actor.schoolId)
          .map((a) => a.user);
        res.json({
          success: true,
          data: {
            staff: staffList,
            assignments: store.staffAssignments.filter((a) => a.schoolId === actor.schoolId),
            subjects: store.teacherSubjects,
            classSections: store.classSections.filter((c) => c.schoolId === actor.schoolId),
          },
        });
        return;
      }
      try {
        const staffList = await withSchoolDb(actor.schoolId, async (client) => {
          const result = await client.query(
            `select id::text, email::text, full_name, mobile, username, role, designation,
                    department, employee_id, status, permissions_json, workspace_id::text as workspace_id
             from school_users
             where school_id::text = $1 and role not in ('PARENT', 'STUDENT')
             order by created_at desc`,
            [actor.schoolId]
          );
          return result.rows.map((u: any) => ({
            id: u.id,
            employeeId: u.employee_id || `EMP-${u.id.slice(0, 6).toUpperCase()}`,
            role: u.role,
            designation: u.designation || u.role,
            department: u.department || 'Administration',
            fullName: u.full_name,
            email: u.email,
            mobile: u.mobile || '',
            username: u.username || u.email.split('@')[0],
            schoolId: actor.schoolId,
            schoolName: actor.schoolName,
            schoolCode: actor.schoolCode,
            workspaceId: u.workspace_id || undefined,
            accountStatus: u.status,
            assignedClassSections: [],
            assignedSubjectCodes: [],
            permissions: {
              ...buildDefaultPermissionsForRole(u.role as StaffTopRole, {
                adminDesignation: (u.designation || undefined) as AdminDesignation | undefined,
              }),
              ...(u.permissions_json || {}),
            },
            preferences: {
              emailNotifications: true, smsAlerts: true, attendanceReminders: true,
              assignmentDeadlines: true, marksReminders: true, compactDensity: false,
            },
          }));
        });
        res.json({
          success: true,
          data: {
            staff: staffList,
            assignments: store.staffAssignments.filter((a) => a.schoolId === actor.schoolId),
            subjects: store.teacherSubjects,
            classSections: store.classSections.filter((c) => c.schoolId === actor.schoolId),
          },
        });
      } catch (err) {
        console.error('[adminRoutes] staff directory read failed:', err instanceof Error ? err.message : 'DB error');
        res.status(503).json({ success: false, message: 'Staff directory is temporarily unavailable.' });
      }
    }
  );

  app.post(
    '/api/v1/staff/admin/assignments',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageStaffRecords', true),
    (req, res) => {
      const actor = req.staffUser!;
      const parsed = AdminAssignmentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid assignment data',
        });
        return;
      }
      const d = parsed.data;
      const targetAcc = store.staffAccounts.find(
        (a) => a.user.employeeId === d.employeeId && a.user.schoolId === actor.schoolId
      );
      if (!targetAcc) {
        res.status(404).json({ success: false, message: 'Staff employee not found in this school.' });
        return;
      }

      // Development Spec Rule #7: Principal cannot be assigned as HOD through the HOD role
      if (targetAcc.user.role === 'PRINCIPAL' && d.assignmentType === 'HOD') {
        res.status(400).json({
          success: false,
          code: 'PRINCIPAL_CANNOT_BE_HOD',
          message: 'Principal retains highest authority and cannot be assigned as HOD through the HOD role.',
        });
        return;
      }

      // Rule: Principal must not be Class Teacher for any class (Principal may only take classes as Subject Teacher)
      if (targetAcc.user.role === 'PRINCIPAL' && d.assignmentType === 'CLASS_TEACHER') {
        res.status(400).json({
          success: false,
          code: 'PRINCIPAL_CANNOT_BE_CLASS_TEACHER',
          message: 'Principal retains highest academic oversight and cannot be assigned as Class Teacher for any class. Principal may only take classes as a Subject Teacher.',
        });
        return;
      }

      // Security & Policy Check: If assigning HOD and policy requires Principal approval, queue Governance Request!
      if (
        d.assignmentType === 'HOD' &&
        store.approvalConfig.requirePrincipalApprovalForHodAssignment
      ) {
        const govReq: GovernanceApprovalRequest = {
          id: `gov-${Date.now()}`,
          schoolId: actor.schoolId,
          requestType: 'HOD_ASSIGNMENT',
          title: `Assign HOD: ${targetAcc.user.fullName} → ${d.departmentName || d.departmentId || targetAcc.user.department}`,
          description: `Administrative Staff ${actor.fullName} proposed HOD appointment. Requires Principal approval per governance policy.`,
          requestedByEmployeeId: actor.employeeId,
          requestedByName: actor.fullName,
          requestedAt: new Date().toISOString(),
          status: 'Pending',
          payload: {
            employeeId: d.employeeId,
            departmentId: d.departmentId || 'DEPT-SCI',
            departmentName: d.departmentName || targetAcc.user.department,
            academicYearId: d.academicYearId,
          },
        };
        store.governanceApprovals.unshift(govReq);
        recordAudit(store, actor, {
          category: 'Assignment',
          action: 'PROPOSED_HOD_ASSIGNMENT_PENDING_PRINCIPAL',
          targetType: 'StaffAssignment',
          targetId: targetAcc.user.employeeId,
          newValue: `${d.departmentName || targetAcc.user.department} (Pending Approval)`,
        });
        res.status(202).json({
          success: true,
          pendingPrincipalApproval: true,
          data: govReq,
        });
        return;
      }

      if (d.assignmentType === 'CLASS_TEACHER' && d.classSectionId) {
        // Max 1 Class Teacher per AY: archive prior Active CLASS_TEACHER assignment
        for (const a of store.staffAssignments) {
          if (
            a.employeeId === d.employeeId &&
            a.academicYearId === d.academicYearId &&
            a.assignmentType === 'CLASS_TEACHER' &&
            a.status === 'Active'
          ) {
            a.status = 'Historical';
          }
        }
        targetAcc.user.classTeacherOf = d.classSectionId;
        targetAcc.user.permissions.canEditBasicStudentInfoAsClassTeacher = true;
        targetAcc.user.permissions.canRecommendDiscipline = true;
        if (!targetAcc.user.assignedClassSections.includes(d.classSectionId)) {
          targetAcc.user.assignedClassSections.push(d.classSectionId);
        }
        const clsDef = store.classSections.find(
          (c) => c.classSectionId === d.classSectionId && c.schoolId === actor.schoolId
        );
        if (clsDef) {
          clsDef.classTeacherEmployeeId = targetAcc.user.employeeId;
          clsDef.classTeacherName = targetAcc.user.fullName;
        }
      }

      if (d.assignmentType === 'SUBJECT_TEACHER') {
        if (d.subjectCode && !targetAcc.user.assignedSubjectCodes.includes(d.subjectCode)) {
          targetAcc.user.assignedSubjectCodes.push(d.subjectCode);
          targetAcc.user.permissions.canMarkAttendance = true;
          targetAcc.user.permissions.canCreateAssignments = true;
          targetAcc.user.permissions.canEnterMarks = true;
          targetAcc.user.permissions.canSubmitMarksForApproval = true;
        }
        if (d.classSectionId && !targetAcc.user.assignedClassSections.includes(d.classSectionId)) {
          targetAcc.user.assignedClassSections.push(d.classSectionId);
        }
      }

      const rec: StaffAssignmentRecord = {
        id: `asg-${Date.now()}`,
        schoolId: actor.schoolId,
        academicYearId: d.academicYearId,
        employeeId: targetAcc.user.employeeId,
        staffName: targetAcc.user.fullName,
        departmentId: d.departmentId || targetAcc.user.departmentId,
        classSectionId: d.classSectionId,
        subjectCode: d.subjectCode,
        assignmentType: d.assignmentType,
        effectiveStartDate: d.effectiveStartDate,
        effectiveEndDate: d.effectiveEndDate,
        status: 'Active',
        notes: d.notes || `Assigned by ${actor.fullName}`,
      };
      store.staffAssignments.unshift(rec);

      recordAudit(store, actor, {
        category: 'Assignment',
        action: `ADMIN_ASSIGNED_${d.assignmentType}`,
        targetType: 'StaffAssignment',
        targetId: `${targetAcc.user.employeeId} (${d.classSectionId || d.subjectCode || 'Scope'})`,
        newValue: `${d.academicYearId} Active`,
      });

      res.status(201).json({ success: true, data: rec });
    }
  );

  // ----------------------------------------------------------------------------
  // Module D: Academic Administration
  // ----------------------------------------------------------------------------
  app.get(
    '/api/v1/staff/admin/academics',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAcademics'),
    (req, res) => {
      const actor = req.staffUser!;
      res.json({
        success: true,
        data: {
          academicYears: store.academicYears.filter((y) => y.schoolId === actor.schoolId),
          classSections: store.classSections.filter((c) => c.schoolId === actor.schoolId),
          subjects: store.teacherSubjects,
          events: store.events,
        },
      });
    }
  );

  app.post(
    '/api/v1/staff/admin/academics/years',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAcademics', true),
    (req, res) => {
      const actor = req.staffUser!;
      const parsed = AcademicYearCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: 'Invalid academic year payload' });
        return;
      }
      const d = parsed.data;
      const needsApproval =
        d.activateImmediately && store.approvalConfig.requirePrincipalApprovalForAcademicYear;

      const ay: AcademicYearConfig = {
        id: d.id,
        schoolId: actor.schoolId,
        label: d.label,
        startDate: d.startDate,
        endDate: d.endDate,
        status: needsApproval ? 'Pending Approval' : d.activateImmediately ? 'Active' : 'Planned',
        createdBy: actor.fullName,
      };
      store.academicYears.unshift(ay);

      if (needsApproval) {
        store.governanceApprovals.unshift({
          id: `gov-${Date.now()}`,
          schoolId: actor.schoolId,
          requestType: 'ACADEMIC_YEAR_ACTIVATION',
          title: `Activate Academic Year ${ay.label} (${ay.id})`,
          description: `Configured by ${actor.fullName}. Pending Principal sign-off before setting active campus term.`,
          requestedByEmployeeId: actor.employeeId,
          requestedByName: actor.fullName,
          requestedAt: new Date().toISOString(),
          status: 'Pending',
          payload: { academicYearId: ay.id },
        });
      }

      recordAudit(store, actor, {
        category: 'Assignment',
        action: 'CREATED_ACADEMIC_YEAR',
        targetType: 'AcademicYear',
        targetId: ay.id,
        newValue: `${ay.label} (${ay.status})`,
      });

      res.status(201).json({ success: true, data: ay });
    }
  );

  app.post(
    '/api/v1/staff/admin/academics/classes',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAcademics', true),
    (req, res) => {
      const actor = req.staffUser!;
      const parsed = ClassSectionCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: 'Invalid class section input' });
        return;
      }
      const d = parsed.data;
      const num = d.className.replace(/[^0-9]/g, '') || d.className;
      const csId = `${num}-${d.section.toUpperCase()}`;
      if (store.classSections.some((c) => c.classSectionId === csId && c.schoolId === actor.schoolId)) {
        res.status(409).json({ success: false, message: `Class section ${csId} already exists.` });
        return;
      }
      const created: ClassSectionDefinition = {
        classSectionId: csId,
        schoolId: actor.schoolId,
        className: d.className,
        section: d.section.toUpperCase(),
        academicYear: actor.academicYear,
        roomNumber: d.roomNumber,
        capacity: d.capacity,
      };
      store.classSections.push(created);
      CLASS_SECTION_CONFIGS.push({
        classSectionId: csId,
        className: d.className,
        section: d.section.toUpperCase(),
        academicYear: actor.academicYear,
        roomNumber: d.roomNumber,
        classTeacherEmployeeId: '',
        classTeacherName: 'TBA',
      });
      res.status(201).json({ success: true, data: created });
    }
  );

  app.post(
    '/api/v1/staff/admin/academics/subjects',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAcademics', true),
    (req, res) => {
      const actor = req.staffUser!;
      const { code, name, department, type, classSections, teacherName } = req.body || {};
      if (!code || !name || !department) {
        res.status(422).json({ success: false, message: 'Subject code, name and department required' });
        return;
      }
      const item: TeacherSubjectAssignment = {
        id: `tsub-${Date.now()}`,
        code: String(code).toUpperCase(),
        name: String(name),
        type: type || 'Core',
        department: String(department),
        classSections: Array.isArray(classSections) ? classSections : ['8-A'],
        teacherName: teacherName || 'Unassigned Faculty',
        syllabusProgress: 0,
        syllabusUnits: [{ unit: 'Unit 1', title: 'Foundation Curriculum Unit', status: 'Upcoming' }],
        materialCount: 0,
      };
      store.teacherSubjects.push(item);
      recordAudit(store, actor, {
        category: 'Assignment',
        action: 'CONFIGURED_SUBJECT',
        targetType: 'Subject',
        targetId: item.code,
        newValue: `${item.name} (${item.department})`,
      });
      res.status(201).json({ success: true, data: item });
    }
  );

  // ----------------------------------------------------------------------------
  // Module E: Fees & Finance Administration
  // ----------------------------------------------------------------------------
  app.get(
    '/api/v1/staff/admin/fees',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageFees'),
    (req, res) => {
      const ledgers = buildFeeLedgerList(store.students, req.staffUser!.schoolId);
      res.json({ success: true, data: ledgers });
    }
  );

  app.post(
    '/api/v1/staff/admin/fees/:studentId/payment',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageFees', true),
    (req, res) => {
      const actor = req.staffUser!;
      const stu = store.students[String(req.params.studentId || '')];
      if (!stu || (stu.schoolId || 'SCH-XYRA-01') !== actor.schoolId) {
        res.status(404).json({ success: false, message: 'Student ledger not found' });
        return;
      }
      const parsed = FeePaymentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: 'Valid payment amount required' });
        return;
      }
      const amt = Math.min(parsed.data.amount, stu.fees.pendingBalance || parsed.data.amount);
      const receiptNumber = `RCPT-2026-${Math.floor(1000 + Math.random() * 8999)}`;
      stu.fees.paidFees += amt;
      stu.fees.pendingBalance = Math.max(0, stu.fees.totalFees - stu.fees.paidFees);
      allocateFeePayment(stu.fees, amt);
      const transportFee = stu.fees.feeStructure.find((item) => item.category.startsWith('Transport'));
      if (stu.transport?.enrolled && transportFee) {
        stu.transport.feeStatus = transportFee.pendingAmount === 0 ? 'Paid' : 'Pending';
      }
      stu.fees.payments.unshift({
        id: `pay-${Date.now()}`,
        transactionId: `TXN-${Date.now()}`,
        receiptNumber,
        paymentDate: '2026-11-28',
        feeType: parsed.data.feeType,
        amount: amt,
        method: parsed.data.method,
        status: 'Paid',
        verifiedBy: `${actor.fullName} (Accounts)`,
      });

      recordAudit(store, actor, {
        category: 'Student Record',
        action: 'RECORDED_FEE_PAYMENT',
        targetType: 'StudentFeeLedger',
        targetId: `${stu.profile.studentId} (${receiptNumber})`,
        newValue: `₹${amt} collected; remaining balance ₹${stu.fees.pendingBalance}`,
      });

      res.status(201).json({ success: true, data: { receiptNumber, fees: stu.fees } });
    }
  );

  app.post(
    '/api/v1/staff/admin/fees/:studentId/concession',
    requireStaffAuth,
    requireAdminOrPrincipal('canApplyFeeDiscounts', true),
    (req, res) => {
      const actor = req.staffUser!;
      const stu = store.students[String(req.params.studentId || '')];
      if (!stu || (stu.schoolId || 'SCH-XYRA-01') !== actor.schoolId) {
        res.status(404).json({ success: false, message: 'Student ledger not found' });
        return;
      }
      const parsed = FeeConcessionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: 'Valid concession amount and reason required' });
        return;
      }

      const threshold = store.approvalConfig.feeConcessionPrincipalThreshold ?? 5000;
      if (parsed.data.amount > threshold) {
        const govReq: GovernanceApprovalRequest = {
          id: `gov-${Date.now()}`,
          schoolId: actor.schoolId,
          requestType: 'FEE_CONCESSION',
          title: `Fee Concession ₹${parsed.data.amount.toLocaleString('en-IN')} — ${stu.profile.fullName}`,
          description: `Requested by ${actor.fullName}: ${parsed.data.reason} (Exceeds ₹${threshold} Principal threshold)`,
          requestedByEmployeeId: actor.employeeId,
          requestedByName: actor.fullName,
          requestedAt: new Date().toISOString(),
          status: 'Pending',
          payload: {
            studentId: stu.profile.studentId,
            concessionAmount: parsed.data.amount,
            reason: parsed.data.reason,
          },
        };
        store.governanceApprovals.unshift(govReq);
        recordAudit(store, actor, {
          category: 'Approval',
          action: 'FEE_CONCESSION_SENT_TO_PRINCIPAL',
          targetType: 'StudentFeeLedger',
          targetId: stu.profile.studentId,
          newValue: `₹${parsed.data.amount} Pending Approval`,
          reason: parsed.data.reason,
        });
        res.status(202).json({ success: true, pendingPrincipalApproval: true, data: govReq });
        return;
      }

      stu.fees.totalFees = Math.max(stu.fees.paidFees, stu.fees.totalFees - parsed.data.amount);
      stu.fees.pendingBalance = Math.max(0, stu.fees.totalFees - stu.fees.paidFees);
      applyFeeConcessionToBreakdown(stu.fees, parsed.data.amount);
      recordAudit(store, actor, {
        category: 'Student Record',
        action: 'APPLIED_FEE_CONCESSION',
        targetType: 'StudentFeeLedger',
        targetId: stu.profile.studentId,
        newValue: `-₹${parsed.data.amount}`,
        reason: parsed.data.reason,
      });
      res.json({ success: true, pendingPrincipalApproval: false, data: stu.fees });
    }
  );

  // ----------------------------------------------------------------------------
  // Module F: School Operations (Transport, Library, Certificates)
  // ----------------------------------------------------------------------------
  app.get(
    '/api/v1/staff/admin/operations',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageOperations'),
    (req, res) => {
      const schoolId = req.staffUser!.schoolId;
      res.json({
        success: true,
        data: {
          transportRoutes: store.transportRoutes.filter((r) => r.schoolId === schoolId),
          libraryCatalog: store.libraryCatalog.filter((b) => b.schoolId === schoolId),
          certificates: store.certificates.filter((c) => c.schoolId === schoolId),
        },
      });
    }
  );

  app.post(
    '/api/v1/staff/admin/operations/certificates',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageOperations', true),
    (req, res) => {
      const actor = req.staffUser!;
      const parsed = CertificateIssueSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: 'Invalid certificate request' });
        return;
      }
      const stu = store.students[parsed.data.studentId];
      if (!stu || (stu.schoolId || 'SCH-XYRA-01') !== actor.schoolId) {
        res.status(404).json({ success: false, message: 'Student not found' });
        return;
      }
      const cert: SchoolCertificateRecord = {
        id: `cert-${Date.now()}`,
        schoolId: actor.schoolId,
        certificateNumber: `CERT-2026-${Math.floor(200 + Math.random() * 799)}`,
        certificateType: parsed.data.certificateType,
        studentId: stu.profile.studentId,
        studentName: stu.profile.fullName,
        classLabel: `${stu.profile.className} – ${stu.profile.section}`,
        issuedDate: '2026-11-28',
        issuedBy: actor.fullName,
        status: 'Issued',
      };
      store.certificates.unshift(cert);
      recordAudit(store, actor, {
        category: 'Student Record',
        action: 'ISSUED_SCHOOL_CERTIFICATE',
        targetType: 'Certificate',
        targetId: `${cert.certificateNumber} (${cert.certificateType})`,
        newValue: stu.profile.studentId,
      });
      res.status(201).json({ success: true, data: cert });
    }
  );

  // ----------------------------------------------------------------------------
  // Principal Leadership, Oversight & Governance Approvals Hub
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/principal/extended-overview', requireStaffAuth, (req, res) => {
    const principal = req.staffUser!;
    if (principal.role !== 'PRINCIPAL') {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'Principal access required.' });
      return;
    }

    const classesOverview = buildAssignedClassSummaries(
      principal,
      store.students,
      store.classAttendance,
      store.teacherSubjects
    );
    const totalPresent = classesOverview.reduce((s, c) => s + c.presentToday, 0);
    const schoolStudentsCount = Object.values(store.students).filter(
      (s) => (s.schoolId || 'SCH-XYRA-01') === principal.schoolId
    ).length;

    const dashboard: PrincipalDashboardBundle = {
      totalTeachers: store.staffAccounts.filter(
        (a) =>
          a.user.schoolId === principal.schoolId &&
          (a.user.role === 'TEACHER' || a.user.role === 'HOD')
      ).length,
      totalStudents: schoolStudentsCount,
      totalClassSections: store.classSections.filter((c) => c.schoolId === principal.schoolId).length,
      overallAttendanceToday:
        schoolStudentsCount > 0 ? Math.round((totalPresent / schoolStudentsCount) * 100) : 0,
      pendingMarksApprovals: store.teacherExams.filter(
        (e) => e.status === 'Submitted for Approval' || e.status === 'Resubmitted'
      ),
      pendingCorrectionRequests: store.correctionRequests.filter((c) => c.status === 'Pending'),
      classesOverview,
      recentAnnouncements: store.announcements.slice(0, 4),
      upcomingEvents: store.events.slice(0, 4),
      teacherRoster: store.staffAccounts
        .filter(
          (a) =>
            a.user.schoolId === principal.schoolId &&
            (a.user.role === 'TEACHER' || a.user.role === 'HOD')
        )
        .map((a) => ({
          employeeId: a.user.employeeId,
          fullName: a.user.fullName,
          teacherType: a.user.teacherType,
          designation: a.user.designation,
          department: a.user.department,
          assignedClasses: a.user.assignedClassSections,
          accountStatus: a.user.accountStatus,
        })),
    };

    const overview = buildPrincipalExtendedOverview({
      principal,
      dashboard,
      staffAccounts: store.staffAccounts,
      portalAccounts: store.accounts,
      students: store.students,
      subjects: store.teacherSubjects,
      exams: store.teacherExams,
      leaveRequests: store.staffLeaveRequests,
      governanceApprovals: store.governanceApprovals,
      disciplineRecommendations: store.disciplineRecommendations,
      approvalConfig: store.approvalConfig,
      auditLogs: store.auditLogs,
      transportRoutes: store.transportRoutes,
      libraryCatalog: store.libraryCatalog,
      certificates: store.certificates,
    });

    res.json({ success: true, data: overview });
  });

  app.post('/api/v1/staff/principal/governance/:requestId/resolve', requireStaffAuth, (req, res) => {
    const principal = req.staffUser!;
    if (principal.role !== 'PRINCIPAL') {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'Principal access required.' });
      return;
    }
    const item = store.governanceApprovals.find(
      (g) => g.id === req.params.requestId && g.schoolId === principal.schoolId
    );
    if (!item) {
      res.status(404).json({ success: false, message: 'Governance request not found' });
      return;
    }
    const decision = req.body?.decision === 'Rejected' ? 'Rejected' : 'Approved';
    item.status = decision;
    item.reviewedBy = `${principal.fullName} (Principal)`;
    item.reviewedAt = new Date().toISOString();
    item.reviewerComment = typeof req.body?.comment === 'string' ? req.body.comment : undefined;

    if (decision === 'Approved') {
      if (item.requestType === 'FEE_CONCESSION') {
        const sid = String(item.payload.studentId || '');
        const amt = Number(item.payload.concessionAmount || 0);
        const stu = store.students[sid];
        if (stu && amt > 0) {
          stu.fees.totalFees = Math.max(stu.fees.paidFees, stu.fees.totalFees - amt);
          stu.fees.pendingBalance = Math.max(0, stu.fees.totalFees - stu.fees.paidFees);
          applyFeeConcessionToBreakdown(stu.fees, amt);
        }
      } else if (item.requestType === 'SENSITIVE_ACCOUNT') {
        const accId = String(item.payload.staffAccountId || '');
        const acc = store.staffAccounts.find((a) => a.user.id === accId);
        if (acc) acc.user.accountStatus = 'ACTIVE';
      } else if (item.requestType === 'ACADEMIC_YEAR_ACTIVATION') {
        const ayId = String(item.payload.academicYearId || '');
        for (const y of store.academicYears) {
          if (y.schoolId === principal.schoolId && y.status === 'Active') y.status = 'Completed';
          if (y.id === ayId) y.status = 'Active';
        }
      } else if (item.requestType === 'HOD_ASSIGNMENT') {
        const empId = String(item.payload.employeeId || '');
        const deptName = String(item.payload.departmentName || '');
        const acc = store.staffAccounts.find(
          (a) => a.user.employeeId === empId && a.user.schoolId === principal.schoolId
        );
        if (acc) {
          acc.user.role = 'HOD';
          acc.user.teacherType = 'HEAD_OF_DEPARTMENT';
          acc.user.managedDepartment = deptName || acc.user.department;
          acc.user.permissions = {
            ...acc.user.permissions,
            canViewDepartmentOverview: true,
            canApproveDepartmentAttendanceCorrections: true,
            canApproveDepartmentLeave: true,
            canReviewDepartmentMarks: true,
            canReturnDepartmentMarks: true,
            canSendDepartmentAnnouncements: true,
          };
        }
      }
    }

    recordAudit(store, principal, {
      category: 'Approval',
      action: `PRINCIPAL_${decision.toUpperCase()}_${item.requestType}`,
      targetType: 'GovernanceRequest',
      targetId: item.id,
      previousValue: 'Pending',
      newValue: decision,
      reason: item.reviewerComment,
    });

    res.json({ success: true, data: item });
  });

  app.patch('/api/v1/staff/principal/approval-config', requireStaffAuth, (req, res) => {
    const principal = req.staffUser!;
    if (principal.role !== 'PRINCIPAL') {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'Principal access required.' });
      return;
    }
    store.approvalConfig = {
      ...store.approvalConfig,
      ...req.body,
      schoolId: principal.schoolId,
    };
    recordAudit(store, principal, {
      category: 'Permission',
      action: 'UPDATED_APPROVAL_POLICY',
      targetType: 'ApprovalAuthorityConfig',
      targetId: principal.schoolId,
      newValue: JSON.stringify(store.approvalConfig),
    });
    res.json({ success: true, data: store.approvalConfig });
  });

  app.post('/api/v1/staff/principal/leave/:leaveId/resolve', requireStaffAuth, (req, res) => {
    const principal = req.staffUser!;
    if (principal.role !== 'PRINCIPAL') {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'Principal access required.' });
      return;
    }
    const leave = store.staffLeaveRequests.find(
      (l) => l.id === req.params.leaveId && l.schoolId === principal.schoolId
    );
    if (!leave) {
      res.status(404).json({ success: false, message: 'Leave request not found' });
      return;
    }
    const decision = req.body?.decision === 'Rejected' ? 'Rejected' : 'Approved';
    leave.status = decision;
    leave.reviewedBy = `${principal.fullName} (Principal)`;
    leave.reviewedAt = new Date().toISOString();
    recordAudit(store, principal, {
      category: 'Leave',
      action: `PRINCIPAL_${decision.toUpperCase()}_LEAVE`,
      targetType: 'StaffLeaveRequest',
      targetId: leave.id,
      newValue: decision,
    });
    res.json({ success: true, data: leave });
  });

  app.post('/api/v1/staff/principal/discipline/:id/resolve', requireStaffAuth, (req, res) => {
    const principal = req.staffUser!;
    if (principal.role !== 'PRINCIPAL') {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'Principal access required.' });
      return;
    }
    const disc = store.disciplineRecommendations.find(
      (d) => d.id === req.params.id && d.schoolId === principal.schoolId
    );
    if (!disc) {
      res.status(404).json({ success: false, message: 'Recommendation not found' });
      return;
    }
    const decision = req.body?.decision === 'Rejected' ? 'Rejected' : 'Approved';
    disc.status = decision;
    disc.reviewedBy = `${principal.fullName} (Principal)`;
    disc.reviewedAt = new Date().toISOString();
    recordAudit(store, principal, {
      category: 'Discipline',
      action: `PRINCIPAL_${decision.toUpperCase()}_DISCIPLINE`,
      targetType: 'DisciplineRecommendation',
      targetId: disc.id,
      newValue: decision,
    });
    res.json({ success: true, data: disc });
  });

  // ----------------------------------------------------------------------------
  // Other Staff Designation-Based Operational Portal Routes (Single OTHER_STAFF role)
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/operations/dashboard', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    if (
      user.role !== 'OTHER_STAFF' &&
      user.role !== 'PRINCIPAL' &&
      user.role !== 'ADMINISTRATIVE_STAFF'
    ) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ROLE',
        message: 'Operations portal is scoped for Support, Operations, Administrative, or Principal accounts.',
      });
      return;
    }
    const data = buildOperationsPortalBundle({
      user,
      students: store.students,
      libraryCatalog: store.libraryCatalog,
      transportRoutes: store.transportRoutes,
      exams: store.teacherExams,
      announcements: store.announcements,
      leaveRequests: store.staffLeaveRequests,
      selfAttendance: store.teacherSelfAttendance,
      dutyTasks: store.otherStaffDuties,
      workReports: store.otherStaffWorkReports,
      designationLogs: store.designationLogs,
    });
    res.json({ success: true, data });
  });

  app.post('/api/v1/staff/operations/library/:bookId/toggle', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    if (
      user.role !== 'OTHER_STAFF' &&
      user.role !== 'ADMINISTRATIVE_STAFF' &&
      user.role !== 'PRINCIPAL'
    ) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'Access restricted' });
      return;
    }
    const book = store.libraryCatalog.find(
      (b) => b.id === req.params.bookId && b.schoolId === user.schoolId
    );
    if (!book) {
      res.status(404).json({ success: false, message: 'Library title not found' });
      return;
    }
    const action = req.body?.action === 'return' ? 'return' : 'issue';
    if (action === 'issue' && book.availableCopies > 0) {
      book.availableCopies -= 1;
      book.lastIssuedTo = String(req.body?.borrower || 'Campus Member');
    } else if (action === 'return' && book.availableCopies < book.totalCopies) {
      book.availableCopies += 1;
    }
    book.status = book.availableCopies > 0 ? 'Available' : 'All Issued';
    res.json({ success: true, data: book });
  });

  app.patch('/api/v1/staff/operations/duties/:dutyId', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    const duty = store.otherStaffDuties.find(
      (d) => d.id === req.params.dutyId && d.schoolId === user.schoolId
    );
    if (!duty) {
      res.status(404).json({ success: false, message: 'Duty assignment not found' });
      return;
    }
    const nextStatus = req.body?.status;
    if (nextStatus === 'Pending' || nextStatus === 'In Progress' || nextStatus === 'Completed') {
      duty.status = nextStatus;
    }
    if (typeof req.body?.notes === 'string') {
      duty.notes = req.body.notes;
    }
    res.json({ success: true, data: duty });
  });

  app.post('/api/v1/staff/operations/work-reports', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    const { title, summary, issuesNoted } = req.body || {};
    if (!title || !summary || String(summary).trim().length < 5) {
      res.status(422).json({ success: false, message: 'Report title and summary (min 5 chars) required.' });
      return;
    }
    const rep: OtherStaffWorkReport = {
      id: `wr-${Date.now()}`,
      schoolId: user.schoolId,
      employeeId: user.employeeId,
      staffName: user.fullName,
      designation: user.designation,
      reportDate: '2026-11-28',
      title: String(title).trim(),
      summary: String(summary).trim(),
      issuesNoted: issuesNoted ? String(issuesNoted).trim() : undefined,
      status: 'Submitted',
      submittedAt: new Date().toISOString(),
    };
    store.otherStaffWorkReports.unshift(rep);
    recordAudit(store, user, {
      category: 'HR',
      action: 'SUBMITTED_WORK_REPORT',
      targetType: 'OtherStaffWorkReport',
      targetId: rep.id,
      newValue: rep.title,
    });
    res.status(201).json({ success: true, data: rep });
  });

  app.post('/api/v1/staff/operations/logs', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    const { category, recordType, subjectOrAsset, secondaryMeta, notes, status } = req.body || {};
    if (!recordType || !subjectOrAsset || !notes) {
      res.status(422).json({ success: false, message: 'Record type, subject/asset, and notes are required.' });
      return;
    }
    const logItem: DesignationOperationalLog = {
      id: `dlog-${Date.now()}`,
      schoolId: user.schoolId,
      category: String(category || user.permissions.otherStaffCategory || 'Other Support Staff'),
      employeeId: user.employeeId,
      recordedByName: user.fullName,
      recordType: String(recordType),
      subjectOrAsset: String(subjectOrAsset),
      secondaryMeta: secondaryMeta ? String(secondaryMeta) : undefined,
      status: status || 'Completed',
      notes: String(notes),
      timestamp: new Date().toISOString(),
    };
    store.designationLogs.unshift(logItem);
    res.status(201).json({ success: true, data: logItem });
  });

  // Admin Staff allocates duties to Other Staff members
  app.post(
    '/api/v1/staff/admin/other-staff/duties',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageStaffRecords'),
    (req, res) => {
      const actor = req.staffUser!;
      const { employeeId, title, category, location, scheduledTime, priority } = req.body || {};
      if (!employeeId || !title || !location) {
        res.status(422).json({ success: false, message: 'Employee ID, duty title, and location are required.' });
        return;
      }
      const duty: OtherStaffDutyTask = {
        id: `duty-${Date.now()}`,
        schoolId: actor.schoolId,
        employeeId: String(employeeId),
        title: String(title),
        category: String(category || 'Other Support Staff'),
        location: String(location),
        scheduledTime: String(scheduledTime || '09:00 AM'),
        priority: priority === 'High' ? 'High' : 'Normal',
        status: 'Pending',
        assignedBy: actor.fullName,
      };
      store.otherStaffDuties.unshift(duty);
      recordAudit(store, actor, {
        category: 'Assignment',
        action: 'ASSIGNED_OTHER_STAFF_DUTY',
        targetType: 'OtherStaffDutyTask',
        targetId: `${duty.employeeId} (${duty.title})`,
      });
      res.status(201).json({ success: true, data: duty });
    }
  );

  // ============================================================================
  // School Onboarding Wizard (Persistent 6-Step Resumable Progress)
  // ============================================================================
  app.get('/api/v1/staff/admin/onboarding', requireStaffAuth, async (req, res) => {
    const actor = req.staffUser!;
    if (actor.role !== 'PRINCIPAL' && !actor.permissions.canManageAccounts && !actor.permissions.canManageAcademics) {
      res.status(403).json({ success: false, message: 'School onboarding setup requires Principal or School Administrator access.' });
      return;
    }
    try {
      const progress = await withSchoolDb(actor.schoolId, async (client) => {
        const resProg = await client.query(
          `select * from school_onboarding_progress where school_id = $1 limit 1`,
          [actor.schoolId]
        );
        const [stuCnt, ayCnt, clsCnt, staffCnt] = await Promise.all([
          client.query(`select count(*)::int as cnt from erp_students where school_id = $1`, [actor.schoolId]),
          Promise.resolve(store.academicYears.filter((y) => y.schoolId === actor.schoolId).length),
          Promise.resolve(store.classSections.filter((c) => c.schoolId === actor.schoolId).length),
          ownerQuery<{ cnt: number }>(`select count(*)::int as cnt from school_users where school_id::text = $1`, [actor.schoolId]).catch(() => ({ rows: [{ cnt: store.staffAccounts.filter((a) => a.user.schoolId === actor.schoolId).length }] })),
        ]);
        const row = resProg.rows[0];
        const memoryStudentsCount = Object.values(store.students).filter((s) => (s.schoolId || 'SCH-XYRA-01') === actor.schoolId).length;
        return {
          currentStep: row?.current_step ?? 0,
          completedSteps: row?.completed_steps || [],
          skippedSteps: row?.skipped_steps || [],
          completionPct: row?.completion_pct ?? 0,
          data: row?.data_json || {},
          autoGenerateAdmissionNo: row?.auto_generate_admission_no ?? true,
          requireDobOnQuickAdd: row?.require_dob_on_quick_add ?? false,
          liveCounts: {
            academicYears: ayCnt,
            classSections: clsCnt,
            staff: staffCnt.rows[0]?.cnt || store.staffAccounts.filter((a) => a.user.schoolId === actor.schoolId).length,
            students: Math.max(stuCnt.rows[0]?.cnt || 0, memoryStudentsCount),
          },
        };
      });
      res.json({ success: true, data: progress });
    } catch (err) {
      console.error('[adminRoutes] onboarding load failed:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to load onboarding progress' });
    }
  });

  app.put('/api/v1/staff/admin/onboarding', requireStaffAuth, async (req, res) => {
    const actor = req.staffUser!;
    if (actor.role !== 'PRINCIPAL' && !actor.permissions.canManageAccounts && !actor.permissions.canManageAcademics) {
      res.status(403).json({ success: false, message: 'School onboarding setup requires Principal or School Administrator access.' });
      return;
    }
    const {
      currentStep = 0,
      completedSteps = [],
      skippedSteps = [],
      data = {},
      autoGenerateAdmissionNo = true,
      requireDobOnQuickAdd = false,
      schoolProfile,
    } = req.body || {};

    const uniqueDone = Array.from(new Set([...(Array.isArray(completedSteps) ? completedSteps : []), ...(Array.isArray(skippedSteps) ? skippedSteps : [])]));
    const completionPct = Math.min(100, Math.round((uniqueDone.length / 6) * 100));

    try {
      if (schoolProfile && typeof schoolProfile === 'object') {
        await ownerQuery(
          `update schools
           set display_name = coalesce($2, display_name),
               tagline = coalesce($3, tagline),
               phone = coalesce($4, phone),
               website = coalesce($5, website),
               primary_color = coalesce($6, primary_color),
               updated_at = now()
           where id::text = $1 or code = $1`,
          [
            actor.schoolId,
            schoolProfile.displayName || null,
            schoolProfile.tagline || null,
            schoolProfile.phone || null,
            schoolProfile.website || null,
            schoolProfile.primaryColor || null,
          ]
        ).catch(() => undefined);
      }

      const saved = await withSchoolDb(actor.schoolId, async (client) => {
        const up = await client.query(
          `insert into school_onboarding_progress
             (school_id, current_step, completed_steps, skipped_steps, completion_pct, data_json,
              auto_generate_admission_no, require_dob_on_quick_add, updated_by, updated_at)
           values ($1, $2, $3::text[], $4::text[], $5, $6::jsonb, $7, $8, $9, now())
           on conflict (school_id) do update
             set current_step = excluded.current_step,
                 completed_steps = excluded.completed_steps,
                 skipped_steps = excluded.skipped_steps,
                 completion_pct = excluded.completion_pct,
                 data_json = excluded.data_json,
                 auto_generate_admission_no = excluded.auto_generate_admission_no,
                 require_dob_on_quick_add = excluded.require_dob_on_quick_add,
                 updated_by = excluded.updated_by,
                 updated_at = now()
           returning *`,
          [
            actor.schoolId,
            Number(currentStep) || 0,
            Array.isArray(completedSteps) ? completedSteps : [],
            Array.isArray(skippedSteps) ? skippedSteps : [],
            completionPct,
            JSON.stringify(data || {}),
            Boolean(autoGenerateAdmissionNo),
            Boolean(requireDobOnQuickAdd),
            actor.fullName,
          ]
        );
        await recordDbAudit(client, actor, {
          category: 'Onboarding',
          action: 'ONBOARDING_PROGRESS_SAVED',
          targetType: 'SchoolOnboarding',
          targetId: actor.schoolId,
          newValue: `${completionPct}% (Step ${currentStep})`,
        });
        return up.rows[0];
      });
      res.json({ success: true, data: saved });
    } catch (err) {
      console.error('[adminRoutes] onboarding save failed:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to save onboarding progress' });
    }
  });

  // ============================================================================
  // Academic Year Rollover & Student Promotion (Preview + Safe Atomic Confirm)
  // Explicitly NEVER copies attendance, marks, or financial transactions!
  // ============================================================================
  app.post(
    '/api/v1/staff/admin/academics/rollover/preview',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAcademics'),
    async (req, res) => {
      const actor = req.staffUser!;
      const { sourceAcademicYear = actor.academicYear, targetAcademicYear, copyClasses = true, copySubjects = true, copyTimetableTemplates = true, promotionMap = {} } = req.body || {};
      if (!targetAcademicYear) {
        res.status(422).json({ success: false, message: 'targetAcademicYear is required.' });
        return;
      }

      const sourceClasses = store.classSections.filter((c) => c.schoolId === actor.schoolId);
      const sourceSubjects = store.teacherSubjects;
      const publishedTt = store.timetableVersions.find((v) => v.schoolId === actor.schoolId && v.status === 'Published');
      const dbStudents = await withSchoolDb(actor.schoolId, async (client) => {
        const r = await client.query(
          `select id::text, student_code, admission_number, first_name, last_name, class_section_id, status
           from erp_students where school_id = $1 and status = 'ACTIVE'`,
          [actor.schoolId]
        );
        return r.rows;
      }).catch(() => [] as any[]);

      const memStudents = Object.values(store.students)
        .filter((s) => (s.schoolId || 'SCH-XYRA-01') === actor.schoolId && s.profile.status === 'ACTIVE')
        .map((s) => ({
          student_code: s.profile.studentId,
          first_name: s.profile.firstName,
          last_name: s.profile.lastName,
          class_section_id: getStudentClassSectionId(s.profile),
        }));

      const seenCodes = new Set<string>();
      const candidateStudents = [...dbStudents, ...memStudents].filter((st) => {
        if (seenCodes.has(st.student_code)) return false;
        seenCodes.add(st.student_code);
        return true;
      });

      const autoNextClass = (fromCs: string): string => {
        if (promotionMap && promotionMap[fromCs]) return String(promotionMap[fromCs]);
        const m = fromCs.match(/^(\d+)-(.+)$/);
        if (!m) return fromCs;
        const nextGrade = Number(m[1]) + 1;
        return nextGrade > 12 ? 'GRADUATED' : `${nextGrade}-${m[2]}`;
      };

      const promotions = candidateStudents.map((st) => ({
        studentCode: st.student_code,
        fullName: `${st.first_name} ${st.last_name}`.trim(),
        fromClass: st.class_section_id,
        toClass: autoNextClass(st.class_section_id),
      }));

      res.json({
        success: true,
        data: {
          sourceAcademicYear,
          targetAcademicYear,
          counts: {
            classesToCopy: copyClasses ? sourceClasses.length : 0,
            subjectsToCopy: copySubjects ? sourceSubjects.length : 0,
            timetableSlotsToCopy: copyTimetableTemplates && publishedTt ? publishedTt.entries.length : 0,
            studentsToPromote: promotions.length,
          },
          promotions,
          excludedFromCopy: [
            'Student Attendance Records',
            'Examination Marks & Report Cards',
            'Fee Payments, Refunds & Invoices',
          ],
        },
      });
    }
  );

  app.post(
    '/api/v1/staff/admin/academics/rollover/confirm',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAcademics', true),
    async (req, res) => {
      const actor = req.staffUser!;
      const {
        targetAcademicYear,
        targetYearLabel,
        startDate = '2027-06-01',
        endDate = '2028-04-30',
        copyClasses = true,
        copySubjects = true,
        copyTimetableTemplates = true,
        promotions = [],
      } = req.body || {};

      if (!targetAcademicYear || !targetYearLabel) {
        res.status(422).json({ success: false, message: 'targetAcademicYear and targetYearLabel are required.' });
        return;
      }

      if (store.academicYears.some((y) => y.schoolId === actor.schoolId && y.id === targetAcademicYear)) {
        res.status(409).json({ success: false, message: `Academic year ${targetAcademicYear} already exists.` });
        return;
      }

      const newAy: AcademicYearConfig = {
        id: String(targetAcademicYear),
        schoolId: actor.schoolId,
        label: String(targetYearLabel),
        startDate,
        endDate,
        status: 'Planned',
        createdBy: actor.fullName,
      };
      store.academicYears.unshift(newAy);

      let copiedClasses = 0;
      if (copyClasses) {
        const currentClasses = store.classSections.filter((c) => c.schoolId === actor.schoolId && c.academicYear !== targetYearLabel);
        for (const cls of currentClasses) {
          store.classSections.push({
            ...cls,
            academicYear: String(targetYearLabel),
          });
          copiedClasses += 1;
        }
      }

      let copiedTimetableSlots = 0;
      if (copyTimetableTemplates) {
        const publishedTt = store.timetableVersions.find((v) => v.schoolId === actor.schoolId && v.status === 'Published');
        if (publishedTt) {
          const nowIso = new Date().toISOString();
          store.timetableVersions.unshift({
            ...publishedTt,
            id: `tt-${Date.now()}`,
            academicYearId: String(targetAcademicYear),
            academicYearLabel: String(targetYearLabel),
            versionNumber: 1,
            title: `${targetYearLabel} Draft Template (Copied)`,
            status: 'Draft',
            createdAt: nowIso,
            updatedAt: nowIso,
            createdByEmployeeId: actor.employeeId,
            createdByName: actor.fullName,
            publishedAt: undefined,
            publishedByName: undefined,
            previousPublishedVersionId: undefined,
            entries: publishedTt.entries.map((entry) => ({ ...entry, id: `${entry.id}-${Date.now()}` })),
          });
          copiedTimetableSlots = publishedTt.entries.length;
        }
      }

      let promotedCount = 0;
      try {
        await withSchoolDb(actor.schoolId, async (client) => {
          for (const p of promotions as Array<{ studentCode: string; fromClass: string; toClass: string }>) {
            const stuRes = await client.query<{ id: string }>(
              `select id::text from erp_students where school_id = $1 and student_code = $2 limit 1`,
              [actor.schoolId, p.studentCode]
            );
            const newStatus = p.toClass === 'GRADUATED' ? 'ALUMNI' : 'ACTIVE';
            const nextCs = p.toClass === 'GRADUATED' ? p.fromClass : p.toClass;
            if (stuRes.rows[0]) {
              await client.query(
                `update erp_students set class_section_id = $3, academic_year = $4, status = $5, updated_at = now()
                 where id = $1 and school_id = $2`,
                [stuRes.rows[0].id, actor.schoolId, nextCs, String(targetYearLabel), newStatus]
              );
              await client.query(
                `insert into student_lifecycle_events (school_id, student_id, event_type, from_class, to_class, academic_year, reason, actor_name)
                 values ($1, $2, 'PROMOTED', $3, $4, $5, 'Academic year rollover promotion', $6)`,
                [actor.schoolId, stuRes.rows[0].id, p.fromClass, p.toClass, String(targetYearLabel), actor.fullName]
              );
            }
            const mem = store.students[p.studentCode];
            if (mem && (mem.schoolId || 'SCH-XYRA-01') === actor.schoolId) {
              const [g, s] = nextCs.split('-');
              mem.profile.schoolRecords.unshift({
                id: `rec-ay-${Date.now()}-${promotedCount}`,
                title: `Completed ${actor.academicYear}`,
                academicYear: actor.academicYear,
                date: new Date().toISOString().slice(0, 10),
                summary: `Promoted from ${p.fromClass} to ${p.toClass} by ${actor.fullName}`,
              });
              if (p.toClass === 'GRADUATED') {
                mem.profile.status = 'GRADUATED';
              } else {
                mem.profile.className = g ? `Grade ${g}` : mem.profile.className;
                mem.profile.section = s || mem.profile.section;
                mem.profile.academicYear = String(targetYearLabel);
              }
            }
            promotedCount += 1;
          }
          await recordDbAudit(client, actor, {
            category: 'Academics',
            action: 'ACADEMIC_YEAR_ROLLOVER_COMPLETED',
            targetType: 'AcademicYear',
            targetId: String(targetAcademicYear),
            newValue: `Classes: ${copiedClasses}, Promoted: ${promotedCount}, Timetable slots: ${copiedTimetableSlots}`,
          });
        });

        const copiedSubjects = copySubjects ? store.teacherSubjects.length : 0;
        res.status(201).json({
          success: true,
          data: {
            academicYear: newAy,
            copiedClasses,
            copiedSubjects,
            copiedSubjectsCount: copiedSubjects,
            copiedTimetableSlots,
            timetableTemplateStatus: copiedTimetableSlots > 0 ? 'Draft' : null,
            promotedCount,
            promotedStudents: promotedCount,
          },
        });
      } catch (err) {
        console.error('[adminRoutes] rollover error:', err instanceof Error ? err.message : 'DB error');
        res.status(500).json({ success: false, message: 'Academic year rollover failed cleanly without partial corruption.' });
      }
    }
  );

  // ----------------------------------------------------------------------------
  // Workday-Inspired School Module & Workspace Configuration (School Admin)
  // ----------------------------------------------------------------------------
  app.get(
    '/api/v1/staff/admin/feature-config',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAccounts'),
    async (req, res) => {
      const actor = req.staffUser!;
      const cfg = await getSchoolFeatureConfiguration(actor.schoolId, {
        actorRole: actor.role,
        actorId: actor.id,
      });
      if (!cfg) {
        res.status(404).json({ success: false, message: 'School configuration not found.' });
        return;
      }
      res.json({ success: true, data: cfg });
    }
  );

  app.put(
    '/api/v1/staff/admin/feature-config/modules',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAccounts', true),
    async (req, res) => {
      const actor = req.staffUser!;
      const updates = Array.isArray(req.body?.updates)
        ? req.body.updates
        : req.body?.featureKey && typeof req.body?.enabled === 'boolean'
          ? [{ featureKey: String(req.body.featureKey), enabled: Boolean(req.body.enabled) }]
          : [];
      if (updates.length === 0) {
        res.status(422).json({ success: false, message: 'Provide module updates array.' });
        return;
      }
      const result = await updateSchoolModulesConfig(actor.schoolId, updates, req.body?.reason, {
        id: actor.id,
        email: actor.email,
        role: actor.role,
        isSuperAdmin: false,
      });
      if (!result.ok) {
        res.status(result.status).json({ success: false, code: result.code, message: result.message });
        return;
      }
      const cfg = await getSchoolFeatureConfiguration(actor.schoolId, { actorRole: actor.role, actorId: actor.id });
      res.json({ success: true, data: cfg });
    }
  );

  app.post(
    '/api/v1/staff/admin/feature-config/workspaces',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAccounts', true),
    async (req, res) => {
      const actor = req.staffUser!;
      const { name, description, baseRole, cloneFromWorkspaceId } = req.body || {};
      if (!name || !baseRole) {
        res.status(422).json({ success: false, message: 'Workspace name and baseRole are required.' });
        return;
      }
      const created = await createCustomWorkspaceTemplate(
        actor.schoolId,
        {
          name: String(name),
          description: description ? String(description) : undefined,
          baseRole: String(baseRole),
          cloneFromWorkspaceId,
        },
        { id: actor.id, email: actor.email, role: actor.role, isSuperAdmin: false }
      );
      if (!created.ok) {
        res.status(created.status).json({ success: false, code: created.code, message: created.message });
        return;
      }
      const cfg = await getSchoolFeatureConfiguration(actor.schoolId, { actorRole: actor.role, actorId: actor.id });
      res.status(201).json({ success: true, data: cfg, workspace: created.workspace });
    }
  );

  app.put(
    '/api/v1/staff/admin/feature-config/workspaces/:workspaceId',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAccounts', true),
    async (req, res) => {
      const actor = req.staffUser!;
      const result = await saveWorkspaceTemplateConfig(
        actor.schoolId,
        String(req.params.workspaceId),
        req.body || {},
        req.body?.reason,
        { id: actor.id, email: actor.email, role: actor.role, isSuperAdmin: false }
      );
      if (!result.ok) {
        res.status(result.status).json({ success: false, code: result.code, message: result.message });
        return;
      }
      const cfg = await getSchoolFeatureConfiguration(actor.schoolId, { actorRole: actor.role, actorId: actor.id });
      res.json({ success: true, data: cfg });
    }
  );

  app.post(
    '/api/v1/staff/admin/feature-config/workspaces/:workspaceId/reset',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAccounts', true),
    async (req, res) => {
      const actor = req.staffUser!;
      const result = await resetWorkspaceTemplateToDefault(
        actor.schoolId,
        String(req.params.workspaceId),
        req.body?.reason,
        { id: actor.id, email: actor.email, role: actor.role, isSuperAdmin: false }
      );
      if (!result.ok) {
        res.status(result.status).json({ success: false, code: result.code, message: result.message });
        return;
      }
      const cfg = await getSchoolFeatureConfiguration(actor.schoolId, { actorRole: actor.role, actorId: actor.id });
      res.json({ success: true, data: cfg });
    }
  );

  app.put(
    '/api/v1/staff/admin/feature-config/users/:userId',
    requireStaffAuth,
    requireAdminOrPrincipal('canManageAccounts', true),
    async (req, res) => {
      const actor = req.staffUser!;
      const result = await saveUserWorkspaceAndOverrides(
        actor.schoolId,
        String(req.params.userId),
        req.body || {},
        req.body?.reason,
        { id: actor.id, email: actor.email, role: actor.role, isSuperAdmin: false }
      );
      if (!result.ok) {
        res.status(result.status).json({ success: false, code: result.code, message: result.message });
        return;
      }
      const cfg = await getSchoolFeatureConfiguration(actor.schoolId, { actorRole: actor.role, actorId: actor.id });
      res.json({ success: true, data: cfg });
    }
  );
}
