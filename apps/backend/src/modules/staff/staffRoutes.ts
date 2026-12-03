// ==============================================================================
// XyraTech School ERP — Staff, Principal & Teacher Express Router & RBAC Guards
// ==============================================================================

import crypto from 'node:crypto';
import {
  findCachedSession,
  removeCachedSession,
  saveCachedSession,
} from '../../services/sessionCache';
import {
  authenticateDbSchoolUser,
  resolveDbSchoolSession,
  revokeDbSchoolSession,
  saveDbSchoolSession,
  updateDbUserPreferredLanguage,
} from '../../services/schoolAuthService';
import { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  buildAssignedClassSummaries,
  buildPerformanceAnalytics,
  buildTeacherDashboardData,
  buildTeacherParentOptions,
  buildTeacherStudentList,
  CLASS_SECTION_CONFIGS,
  computeSchoolGrade,
  getStudentClassSectionId,
  InternalStaffAccount,
  isClassAllowedForStaff,
  projectStudentProfileForTeacher,
} from '@xyratech/shared-utils/staffDataset';
import {
  AttendanceCorrectionRequest,
  ClassAttendanceRecord,
  ExamMarkRow,
  PrincipalDashboardBundle,
  StaffAnnouncementItem,
  StaffTopRole,
  StaffUser,
  TeacherAssignmentItem,
  TeacherCommunicationThread,
  TeacherPermissions,
  TeacherStudentSubmission,
} from '@xyratech/shared-types/staff';
import type { PortalStateStore } from '../../app';
import { registerHodAndWorkspaceRoutes, recordAudit } from '../hod/hodRoutes';
import { registerAdminAndPrincipalOpsRoutes } from '../admin/adminRoutes';
import { registerHrAndPayrollRoutes } from '../payroll/payrollRoutes';
import { registerCentralTimetableRoutes } from '../timetable/timetableRoutes';
import { registerCentralWorkflowRoutes } from '../workflow/workflowRoutes';
import { registerAdmissionsAndStudent360Routes } from '../admissions/admissionsRoutes';
import { registerFinanceAndCurriculumRoutes } from '../finance/financeRoutes';
import { registerErpOperationsRoutes } from '../operations/erpOperationsRoutes';
import {
  getSchoolBrandingAndEntitlements,
  invalidateSchoolEntitlementCache,
  requireFeatureEntitlement,
  resolveSchoolEntitlements,
} from '../../services/entitlementService';
import { ownerQuery } from '../platform/db';
import { hashPassword, verifyPassword } from '../platform/security';

export interface StaffSessionRecord {
  token: string;
  userId: string;
  role: StaffTopRole;
  expiresAt: Date;
  dbUser?: StaffUser;
}

declare global {
  namespace Express {
    interface Request {
      staffUser?: StaffUser;
      staffToken?: string;
    }
  }
}

const LoginSchema = z.object({
  identifier: z.string().min(2, 'Username, email, or mobile number is required').trim(),
  password: z.string().min(1, 'Password is required'),
  selectedRole: z
    .enum(['PRINCIPAL', 'HOD', 'TEACHER', 'ADMINISTRATIVE_STAFF', 'OTHER_STAFF', 'MANAGEMENT'])
    .optional(),
  rememberMe: z.boolean().optional().default(false),
});

const ForgotSchema = z.object({
  identifier: z.string().min(2, 'Registered identifier is required').trim(),
});

const VerifyOtpSchema = z.object({
  identifier: z.string().min(2).trim(),
  otp: z.string().length(6, 'Verification code must be 6 digits'),
});

const ResetPasswordSchema = z.object({
  identifier: z.string().min(2).trim(),
  otp: z.string().length(6),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

const AttendanceSubmitSchema = z.object({
  classSectionId: z.string().min(2),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid YYYY-MM-DD date required'),
  entries: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'HALF_DAY']),
        remarks: z.string().max(200).optional(),
      })
    )
    .min(1),
});

const AttendanceCorrectionSchema = z.object({
  classSectionId: z.string().min(2),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  studentId: z.string().min(1),
  requestedStatus: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'HALF_DAY']),
  reason: z.string().min(5, 'Please provide a clear reason for correction').max(300),
});

const AssignmentCreateSchema = z.object({
  classSectionId: z.string().min(2),
  subjectCode: z.string().min(2),
  title: z.string().min(3, 'Title must be at least 3 characters').max(140),
  instructions: z.string().min(5, 'Instructions are required').max(1500),
  assignedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  maxMarks: z.number().int().min(1).max(200),
  attachmentName: z.string().max(160).optional(),
  status: z.enum(['Draft', 'Published']).default('Published'),
});

const AssignmentUpdateSchema = z.object({
  title: z.string().min(3).max(140).optional(),
  instructions: z.string().min(5).max(1500).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(['Draft', 'Published', 'Closed']).optional(),
});

const EvaluateSubmissionSchema = z.object({
  obtainedMarks: z.number().min(0),
  grade: z.string().max(8).optional(),
  teacherFeedback: z.string().min(2, 'Please provide constructive feedback').max(800),
  action: z.enum(['Evaluated', 'Returned']).default('Evaluated'),
});

const MarksSaveSchema = z.object({
  action: z.enum(['draft', 'submit']).default('draft'),
  rows: z
    .array(
      z.object({
        studentId: z.string().min(1),
        theoryObtained: z.number().nullable(),
        practicalObtained: z.number().nullable(),
        internalObtained: z.number().nullable(),
        remarks: z.string().max(250).optional().default(''),
      })
    )
    .min(1),
});

const AnnouncementCreateSchema = z.object({
  title: z.string().min(4).max(160),
  category: z.enum(['School Notice', 'Academic', 'Examination', 'Event']),
  priority: z.enum(['Normal', 'Important', 'Urgent']),
  targetAudience: z.enum(['ALL', 'PARENT', 'STUDENT']).default('ALL'),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  content: z.string().min(10).max(2000),
  attachmentName: z.string().max(160).optional(),
});

const TeacherCommSchema = z.object({
  studentId: z.string().min(1),
  category: z.enum(['Academic Progress', 'Attendance', 'PTM & Schedule', 'Homework', 'General']),
  subject: z.string().min(3).max(150),
  body: z.string().min(5).max(1500),
});

const TeacherProfilePatchSchema = z.object({
  mobile: z.string().min(7).max(20).optional(),
  qualification: z.string().min(2).max(140).optional(),
});

const StaffSettingsPatchSchema = z.object({
  emailNotifications: z.boolean().optional(),
  smsAlerts: z.boolean().optional(),
  attendanceReminders: z.boolean().optional(),
  assignmentDeadlines: z.boolean().optional(),
  marksReminders: z.boolean().optional(),
  compactDensity: z.boolean().optional(),
});

const StaffPasswordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

export function registerStaffRoutes(app: Express, store: PortalStateStore): void {
  const findStaffByIdentifier = (identifier: string): InternalStaffAccount | undefined => {
    const q = identifier.trim().toLowerCase();
    return store.staffAccounts.find(
      (a) =>
        a.user.email.toLowerCase() === q ||
        a.user.mobile.toLowerCase() === q ||
        a.user.username.toLowerCase() === q ||
        a.user.employeeId.toLowerCase() === q
    );
  };

  const isProd = () => process.env.NODE_ENV === 'production';

  const requireStaffAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ success: false, message: 'Staff authentication required' });
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    let session = store.staffSessions.get(token);
    if (!session && !isProd()) {
      const cached = findCachedSession('staff', token);
      if (cached) {
        store.staffSessions.set(token, cached as any);
        session = store.staffSessions.get(token);
      }
    }

    // Always verify persistent PostgreSQL school_sessions (checks revocation, suspension & school status)
    const dbResolved = await resolveDbSchoolSession(token, 'STAFF');
    if (dbResolved.status === 'REVOKED_OR_EXPIRED') {
      store.staffSessions.delete(token);
      removeCachedSession('staff', token);
      res.status(401).json({ success: false, message: 'Staff session expired or revoked' });
      return;
    }

    if (dbResolved.status === 'INACTIVE') {
      store.staffSessions.delete(token);
      removeCachedSession('staff', token);
      res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        message: dbResolved.reason,
      });
      return;
    }

    if (dbResolved.status === 'DB_ERROR' && isProd()) {
      res.status(503).json({
        success: false,
        code: 'AUTH_SERVICE_UNAVAILABLE',
        message: 'Authentication service is temporarily unavailable.',
      });
      return;
    }

    if (dbResolved.status === 'ACTIVE' && dbResolved.staffUser) {
      session = {
        token,
        userId: dbResolved.staffUser.id,
        role: dbResolved.staffUser.role,
        expiresAt: session?.expiresAt || new Date(Date.now() + 60 * 60 * 1000),
        dbUser: dbResolved.staffUser,
      };
      store.staffSessions.set(token, session);
    }

    if (!session || session.expiresAt < new Date()) {
      if (session) {
        store.staffSessions.delete(token);
        removeCachedSession('staff', token);
      }
      res.status(401).json({ success: false, message: 'Staff session expired or invalid' });
      return;
    }

    const account = !isProd() ? store.staffAccounts.find((a) => a.user.id === session!.userId) : undefined;
    const activeUser =
      (dbResolved.status === 'ACTIVE' ? dbResolved.staffUser : undefined) ||
      session.dbUser ||
      account?.user;
    if (!activeUser) {
      res.status(401).json({ success: false, message: 'Staff account not found' });
      return;
    }

    if (activeUser.accountStatus !== 'ACTIVE') {
      res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        message: 'Staff account is suspended or inactive.',
      });
      return;
    }

    req.staffUser = activeUser;
    req.staffToken = token;
    next();
  };

  const requireStaffRole = (...roles: StaffTopRole[]) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      if (!req.staffUser) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      if (!roles.includes(req.staffUser.role)) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_ROLE',
          message: `Access denied. Restricted to ${roles.join(', ')} accounts.`,
        });
        return;
      }
      next();
    };
  };

  const requirePermission = (perm: keyof TeacherPermissions, label: string) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      const user = req.staffUser;
      if (!user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      if (user.role === 'PRINCIPAL' || user.permissions[perm]) {
        next();
        return;
      }
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_PERMISSION',
        message: `Your assigned teacher role does not permit: ${label}.`,
      });
    };
  };

  // Auth: Shared School Staff Login with DB-first identity & no production mock fallback
  app.post('/api/v1/staff/auth/login', async (req, res) => {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid login input',
      });
      return;
    }

    const { identifier, password, selectedRole, rememberMe } = parsed.data;
    let targetUser: StaffUser | null = null;
    let isDbUser = false;

    // 1. Always check persistent PostgreSQL school_users first
    const dbAuth = await authenticateDbSchoolUser(identifier, password, selectedRole);
    if (dbAuth.ok) {
      targetUser = dbAuth.user;
      isDbUser = true;
    } else if (dbAuth.status !== 404) {
      // Fail closed on invalid password, inactive school/account, role mismatch, or DB unavailable (503)
      res.status(dbAuth.status).json({
        success: false,
        code: 'code' in dbAuth ? dbAuth.code : undefined,
        message: dbAuth.message,
      });
      return;
    } else if (!isProd()) {
      // Non-production dev/test fixture lookup only when DB has no matching user row (404)
      const q = identifier.trim().toLowerCase();
      const matchedAccounts = store.staffAccounts.filter(
        (a) =>
          a.user.email.toLowerCase() === q ||
          a.user.mobile.toLowerCase() === q ||
          a.user.username.toLowerCase() === q ||
          a.user.employeeId.toLowerCase() === q
      );

      const passwordMatches = matchedAccounts.filter((a) => a.password === password);
      if (matchedAccounts.length > 0 && passwordMatches.length > 0) {
        const account = selectedRole
          ? passwordMatches.find((a) => a.user.role === selectedRole)
          : passwordMatches[0];

        if (!account && selectedRole) {
          res.status(403).json({
            success: false,
            code: 'ROLE_MISMATCH',
            message: `The selected login role (${selectedRole}) is not assigned to this account.`,
          });
          return;
        }

        if (account!.user.accountStatus !== 'ACTIVE') {
          res.status(403).json({
            success: false,
            code: 'ACCOUNT_SUSPENDED',
            message: 'Account suspended or inactive. Please contact School Administration.',
          });
          return;
        }
        targetUser = account!.user;
      }
    }

    if (!targetUser) {
      res.status(401).json({
        success: false,
        message: 'Invalid staff credentials. Verify your username/email/mobile and password.',
      });
      return;
    }

    const token = crypto.randomBytes(24).toString('hex');
    const ttlMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 10 * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + ttlMs);

    store.staffSessions.set(token, {
      token,
      userId: targetUser.id,
      role: targetUser.role,
      expiresAt,
      dbUser: isDbUser ? targetUser : undefined,
    });
    if (!isProd()) {
      saveCachedSession('staff', token, { userId: targetUser.id, role: targetUser.role, expiresAt });
    }
    try {
      await saveDbSchoolSession(
        token,
        targetUser,
        'STAFF',
        expiresAt,
        req.ip || req.socket.remoteAddress,
        String(req.headers['user-agent'] || '')
      );
    } catch {
      res.status(503).json({
        success: false,
        code: 'SESSION_PERSIST_FAILED',
        message: 'Unable to establish persistent session. Please retry.',
      });
      return;
    }

    recordAudit(store, targetUser, {
      category: 'Authentication',
      action: 'STAFF_LOGIN_SUCCESS',
      targetType: 'StaffSession',
      targetId: targetUser.id,
      newValue: `${targetUser.role}`,
    });

    res.json({
      success: true,
      data: {
        token,
        expiresAt: expiresAt.toISOString(),
        rememberMe,
        user: targetUser,
      },
    });
  });

  app.get('/api/v1/staff/auth/me', requireStaffAuth, (req, res) => {
    res.json({ success: true, data: req.staffUser });
  });

  app.patch('/api/v1/staff/account/language', requireStaffAuth, async (req, res) => {
    const language = req.body?.language === 'ta' ? 'ta' : req.body?.language === 'en' ? 'en' : null;
    if (!language) {
      res.status(422).json({ success: false, message: 'language must be en or ta' });
      return;
    }
    const actor = req.staffUser!;
    actor.preferredLanguage = language;
    const acc = store.staffAccounts.find((a) => a.user.id === actor.id);
    if (acc) acc.user.preferredLanguage = language;
    await updateDbUserPreferredLanguage(actor.id, actor.schoolId, language);
    res.json({ success: true, data: { preferredLanguage: language } });
  });

  // Dynamic School Branding & Role-Scoped Subscription Entitlements
  app.get('/api/v1/staff/school-context', requireStaffAuth, async (req, res) => {
    const actor = req.staffUser!;
    const result = await resolveSchoolEntitlements(actor.schoolId, actor.role, {
      userId: actor.id,
      workspaceId: actor.workspaceId,
      designation: actor.designation,
    });
    if (!result.ok) {
      res.status(result.code === 'DB_UNAVAILABLE' ? 503 : 403).json({
        success: false,
        code: result.code,
        message: result.message,
      });
      return;
    }
    res.json({ success: true, data: result.bundle });
  });

  app.patch('/api/v1/staff/school-profile', requireStaffAuth, async (req, res) => {
    const actor = req.staffUser!;
    if (actor.role !== 'PRINCIPAL' && !actor.permissions.canManageAccounts) {
      res.status(403).json({ success: false, message: 'Only Principal or School Administrator can update school branding.' });
      return;
    }
    const { displayName, logoUrl, primaryColor, secondaryColor, tagline, description, website, phone } = req.body || {};
    try {
      await ownerQuery(
        `update schools
         set display_name = coalesce($2, display_name),
             logo_url = coalesce($3, logo_url),
             primary_color = coalesce($4, primary_color),
             secondary_color = coalesce($5, secondary_color),
             tagline = coalesce($6, tagline),
             description = coalesce($7, description),
             website = coalesce($8, website),
             phone = coalesce($9, phone),
             updated_at = now()
         where id::text = $1 or code = $1`,
        [actor.schoolId, displayName || null, logoUrl || null, primaryColor || null, secondaryColor || null, tagline || null, description || null, website || null, phone || null]
      );
      await invalidateSchoolEntitlementCache(actor.schoolId);
      const updated = await getSchoolBrandingAndEntitlements(actor.schoolId, actor.role, {
        userId: actor.id,
        workspaceId: actor.workspaceId,
        designation: actor.designation,
      });
      if (!updated) {
        res.status(404).json({ success: false, message: 'School profile not found.' });
        return;
      }
      res.json({ success: true, data: updated });
    } catch (err) {
      console.error('[staffRoutes] school-profile update failed:', err instanceof Error ? err.message : 'DB error');
      res.status(500).json({ success: false, message: 'Failed to update school profile' });
    }
  });

  app.post('/api/v1/staff/auth/logout', requireStaffAuth, async (req, res) => {
    if (req.staffToken) {
      store.staffSessions.delete(req.staffToken);
      removeCachedSession('staff', req.staffToken);
      await revokeDbSchoolSession(req.staffToken);
    }
    res.json({ success: true, message: 'Signed out cleanly' });
  });

  app.post('/api/v1/staff/auth/forgot-password', async (req, res) => {
    const parsed = ForgotSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: 'Enter username, email, or mobile' });
      return;
    }
    const q = parsed.data.identifier.trim().toLowerCase();
    let userId: string | null = null;
    let maskedContact = '';

    try {
      const dbRes = await ownerQuery<{ id: string; email: string }>(
        `select id::text, email::text from school_users
         where lower(email::text) = $1 or lower(coalesce(username, '')) = $1 or lower(coalesce(employee_id, '')) = $1
         limit 1`,
        [q]
      );
      if (dbRes.rows[0]) {
        userId = dbRes.rows[0].id;
        maskedContact = dbRes.rows[0].email.replace(/(^.).*(@.*$)/, '$1***$2');
      }
    } catch {
      res.status(503).json({ success: false, message: 'Password reset service unavailable.' });
      return;
    }

    if (!userId && !isProd()) {
      const account = findStaffByIdentifier(parsed.data.identifier);
      if (account) {
        userId = account.user.id;
        maskedContact = account.user.email.replace(/(^.).*(@.*$)/, '$1***$2');
      }
    }

    if (!userId) {
      res.status(404).json({
        success: false,
        message: 'No School Staff account matched that email, mobile, or username.',
      });
      return;
    }

    const isTest = process.env.NODE_ENV === 'test';
    const otp = isTest ? '482910' : String(crypto.randomInt(100000, 999999));
    store.resetChallenges.set(`staff:${q}`, {
      identifier: q,
      userId,
      otp,
      verified: false,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });
    res.json({
      success: true,
      data: {
        maskedContact,
        ...(isTest ? { devVerificationCodeHint: otp } : {}),
      },
    });
  });

  app.post('/api/v1/staff/auth/verify-otp', (req, res) => {
    const parsed = VerifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: 'Enter valid 6-digit OTP' });
      return;
    }
    const ch = store.resetChallenges.get(`staff:${parsed.data.identifier.trim().toLowerCase()}`);
    if (!ch || ch.expiresAt < new Date() || ch.otp !== parsed.data.otp) {
      res.status(400).json({ success: false, message: 'Invalid or expired verification code' });
      return;
    }
    ch.verified = true;
    res.json({ success: true });
  });

  app.post('/api/v1/staff/auth/reset-password', async (req, res) => {
    const parsed = ResetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid password input',
      });
      return;
    }
    const key = `staff:${parsed.data.identifier.trim().toLowerCase()}`;
    const ch = store.resetChallenges.get(key);
    if (!ch || !ch.verified || ch.otp !== parsed.data.otp) {
      res.status(400).json({ success: false, message: 'Account verification required before reset' });
      return;
    }
    const acc = !isProd() ? store.staffAccounts.find((a) => a.user.id === ch.userId) : undefined;
    if (acc) {
      acc.password = parsed.data.newPassword;
    } else {
      await ownerQuery(
        `update school_users set password_hash = $2, updated_at = now() where id::text = $1`,
        [ch.userId, hashPassword(parsed.data.newPassword)]
      );
    }
    store.resetChallenges.delete(key);
    res.json({ success: true, message: 'Password reset successfully' });
  });

  // Centralized 6-layer entitlement & workspace/action enforcement (must precede all module handlers)
  app.use('/api/v1/staff/admin/fees', requireStaffAuth, requireFeatureEntitlement('finance.fees', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/admin/hr/payroll', requireStaffAuth, requireFeatureEntitlement('hr.payroll', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/management/payroll', requireStaffAuth, requireFeatureEntitlement('hr.payroll', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/admin/hr-payroll', requireStaffAuth, requireFeatureEntitlement('hr.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/admin/hr', (req, res, next) => {
    if (req.path.startsWith('/payroll')) {
      next();
      return;
    }
    requireStaffAuth(req, res, () => requireFeatureEntitlement('hr.manage', { allowReadInOverdue: true })(req, res, next));
  });
  app.use('/api/v1/staff/teacher/leave', requireStaffAuth, requireFeatureEntitlement('hr.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/hod/leave', requireStaffAuth, requireFeatureEntitlement('hr.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/timetable', requireStaffAuth, requireFeatureEntitlement('timetable.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/hod/timetable', requireStaffAuth, requireFeatureEntitlement('timetable.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/hod/department/timetable', requireStaffAuth, requireFeatureEntitlement('timetable.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/timetable', requireStaffAuth, requireFeatureEntitlement('timetable.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/admin/academics', requireStaffAuth, requireFeatureEntitlement('academics.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/classes', requireStaffAuth, requireFeatureEntitlement('academics.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/subjects', requireStaffAuth, requireFeatureEntitlement('academics.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/lesson-plans', requireStaffAuth, requireFeatureEntitlement('academics.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/resources', requireStaffAuth, requireFeatureEntitlement('academics.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/admin/students', requireStaffAuth, requireFeatureEntitlement('students.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/students', requireStaffAuth, requireFeatureEntitlement('students.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/students', requireStaffAuth, requireFeatureEntitlement('students.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/hod/department/students', requireStaffAuth, requireFeatureEntitlement('students.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/attendance', requireStaffAuth, requireFeatureEntitlement('attendance.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/hod/department/attendance', requireStaffAuth, requireFeatureEntitlement('attendance.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/hod/attendance-corrections', requireStaffAuth, requireFeatureEntitlement('attendance.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/assignments', requireStaffAuth, requireFeatureEntitlement('homework.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/assignments-history', requireStaffAuth, requireFeatureEntitlement('homework.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/examinations', requireStaffAuth, requireFeatureEntitlement('exams.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/hod/department/examinations', requireStaffAuth, requireFeatureEntitlement('exams.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/hod/marks', requireStaffAuth, requireFeatureEntitlement('exams.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/performance', requireStaffAuth, requireFeatureEntitlement('analytics.view', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/hod/department/reports', requireStaffAuth, requireFeatureEntitlement('analytics.view', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/announcements', requireStaffAuth, requireFeatureEntitlement('communication.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/teacher/communication', requireStaffAuth, requireFeatureEntitlement('communication.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/hod/department/communication', requireStaffAuth, requireFeatureEntitlement('communication.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/admin/staff', requireStaffAuth, requireFeatureEntitlement('staff.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/admin/assignments', requireStaffAuth, requireFeatureEntitlement('staff.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/admin/operations/certificates', requireStaffAuth, requireFeatureEntitlement('certificates.manage', { allowReadInOverdue: true }));
  app.use('/api/v1/staff/operations/library', requireStaffAuth, requireFeatureEntitlement('library.manage', { allowReadInOverdue: true }));

  // ----------------------------------------------------------------------------
  // Principal Workspace Routes
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/principal/dashboard', requireStaffAuth, requireStaffRole('PRINCIPAL'), (req, res) => {
    const staff = req.staffUser!;
    const classesOverview = buildAssignedClassSummaries(
      staff,
      store.students,
      store.classAttendance,
      store.teacherSubjects
    );
    const schoolStudents = Object.values(store.students).filter(
      (s) => (s.schoolId || 'SCH-XYRA-01') === staff.schoolId
    );
    const totalPresent = classesOverview.reduce((s, c) => s + c.presentToday, 0);
    const totalStudents = schoolStudents.length;
    const schoolClassSections = store.classSections.filter((c) => c.schoolId === staff.schoolId);

    const payload: PrincipalDashboardBundle = {
      totalTeachers: store.staffAccounts.filter(
        (a) => a.user.schoolId === staff.schoolId && a.user.role === 'TEACHER'
      ).length,
      totalStudents,
      totalClassSections: schoolClassSections.length || (staff.schoolId === 'SCH-XYRA-01' ? CLASS_SECTION_CONFIGS.length : 0),
      overallAttendanceToday:
        totalStudents > 0 ? Math.round((totalPresent / totalStudents) * 100) : 0,
      pendingMarksApprovals: store.teacherExams.filter((e) => e.status === 'Submitted for Approval'),
      pendingCorrectionRequests: store.correctionRequests.filter((c) => c.status === 'Pending'),
      classesOverview,
      recentAnnouncements: store.announcements.slice(0, 4),
      upcomingEvents: store.events.slice(0, 4),
      teacherRoster: store.staffAccounts
        .filter((a) => a.user.schoolId === staff.schoolId && a.user.role === 'TEACHER')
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

    res.json({ success: true, data: payload });
  });

  app.post(
    '/api/v1/staff/principal/examinations/:examId/approve',
    requireStaffAuth,
    requireStaffRole('PRINCIPAL'),
    (req, res) => {
      const exam = store.teacherExams.find((e) => e.id === req.params.examId);
      if (!exam) {
        res.status(404).json({ success: false, message: 'Examination submission not found' });
        return;
      }
      if (exam.status !== 'Submitted for Approval' && exam.status !== 'Resubmitted') {
        res.status(409).json({
          success: false,
          message: 'Only marks submitted or resubmitted for approval can be approved for publication.',
        });
        return;
      }
      const prevStatus = exam.status;
      exam.status = 'Results Published';
      exam.approvedBy = `${req.staffUser!.fullName} (Principal)`;
      exam.approvedAt = new Date().toISOString();
      exam.returnHistory = [
        ...(exam.returnHistory || []),
        {
          timestamp: exam.approvedAt,
          actorEmployeeId: req.staffUser!.employeeId,
          actorName: req.staffUser!.fullName,
          actorRole: 'PRINCIPAL',
          action: 'Approved & Published',
        },
      ];
      recordAudit(store, req.staffUser!, {
        category: 'Approval',
        action: 'APPROVED_AND_PUBLISHED_MARKS',
        targetType: 'TeacherExamAssignment',
        targetId: exam.id,
        previousValue: prevStatus,
        newValue: 'Results Published',
      });
      res.json({ success: true, data: exam });
    }
  );

  app.post(
    '/api/v1/staff/principal/correction-requests/:requestId/resolve',
    requireStaffAuth,
    requireStaffRole('PRINCIPAL'),
    (req, res) => {
      const decision = req.body?.decision === 'Rejected' ? 'Rejected' : 'Approved';
      const corr = store.correctionRequests.find((c) => c.id === req.params.requestId);
      if (!corr) {
        res.status(404).json({ success: false, message: 'Correction request not found' });
        return;
      }
      corr.status = decision;
      corr.reviewedBy = req.staffUser!.fullName;
      corr.reviewedAt = new Date().toISOString();

      if (decision === 'Approved') {
        const rec = store.classAttendance.find(
          (a) => a.classSectionId === corr.classSectionId && a.date === corr.date
        );
        const row = rec?.entries.find((e) => e.studentId === corr.studentId);
        if (row) {
          row.status = corr.requestedStatus;
          row.remarks = `Correction approved: ${corr.reason}`;
        }
        const stu = store.students[corr.studentId];
        const dayEntry = stu?.attendance.find((a) => a.date === corr.date);
        if (dayEntry) {
          dayEntry.status = corr.requestedStatus;
          dayEntry.remarks = corr.reason;
        }
      }

      res.json({ success: true, data: corr });
    }
  );

  // ----------------------------------------------------------------------------
  // Teacher Portal Routes
  // ----------------------------------------------------------------------------
  const requireAcademicStaff = requireStaffRole('PRINCIPAL', 'HOD', 'TEACHER');

  app.get('/api/v1/staff/teacher/dashboard', requireStaffAuth, requireAcademicStaff, (req, res) => {
    const staff = req.staffUser!;
    const tt =
      store.teacherTimetables[staff.employeeId] ||
      (staff.schoolId === 'SCH-XYRA-01' ? store.teacherTimetables['EMP-TCH-104'] : undefined) ||
      [];
    const data = buildTeacherDashboardData(
      staff,
      store.students,
      store.classAttendance,
      store.teacherSubjects,
      tt,
      store.teacherAssignments,
      store.teacherSubmissions,
      store.teacherExams,
      store.teacherActivities
    );
    data.recentNotifications = store.teacherNotifications
      .filter((n) => !n.recipientEmployeeId || n.recipientEmployeeId === staff.employeeId)
      .slice(0, 5);
    data.recentAnnouncements = store.announcements.slice(0, 4);
    res.json({ success: true, data });
  });

  app.get('/api/v1/staff/teacher/classes', requireStaffAuth, requireAcademicStaff, (req, res) => {
    const classes = buildAssignedClassSummaries(
      req.staffUser!,
      store.students,
      store.classAttendance,
      store.teacherSubjects
    );
    res.json({ success: true, data: classes });
  });

  app.get('/api/v1/staff/teacher/subjects', requireStaffAuth, requireAcademicStaff, (req, res) => {
    const staff = req.staffUser!;
    const filtered = store.teacherSubjects.filter(
      (s) =>
        staff.role === 'PRINCIPAL' ||
        staff.permissions.canViewDepartmentOverview ||
        staff.assignedSubjectCodes.includes(s.code)
    );
    res.json({ success: true, data: filtered });
  });

  app.get('/api/v1/staff/teacher/timetable', requireStaffAuth, requireAcademicStaff, (req, res) => {
    const staff = req.staffUser!;
    const tt = store.teacherTimetables[staff.employeeId] || [];
    res.json({ success: true, data: tt });
  });

  // Student Directory (Only permitted students in assigned classes)
  app.get('/api/v1/staff/teacher/students', requireStaffAuth, requireAcademicStaff, (req, res) => {
    const students = buildTeacherStudentList(req.staffUser!, store.students);
    res.json({ success: true, data: students });
  });

  // Central Student Profile View (Role-, School- & Assignment-Restricted)
  app.get('/api/v1/staff/teacher/students/:studentId', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const rec = store.students[String(req.params.studentId || '')];
    if (!rec) {
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    const stuSchool = rec.schoolId || 'SCH-XYRA-01';
    if (stuSchool !== staff.schoolId) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_SCHOOL_SCOPE',
        message: 'Access denied. Cross-school student records are strictly isolated.',
      });
      return;
    }

    const classSectionId = getStudentClassSectionId(rec.profile);
    if (!isClassAllowedForStaff(staff, classSectionId, stuSchool)) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_STUDENT_ACCESS',
        message: `Access denied. ${rec.profile.fullName} (${classSectionId}) is outside your assigned classes.`,
      });
      return;
    }

    res.json({
      success: true,
      data: projectStudentProfileForTeacher(rec, staff),
    });
  });

  // Attendance Management
  app.get('/api/v1/staff/teacher/attendance', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const records = store.classAttendance.filter((r) =>
      isClassAllowedForStaff(staff, r.classSectionId)
    );
    const correctionRequests = store.correctionRequests.filter((c) =>
      isClassAllowedForStaff(staff, c.classSectionId)
    );
    const students = buildTeacherStudentList(staff, store.students);
    res.json({ success: true, data: { records, correctionRequests, students } });
  });

  app.post(
    '/api/v1/staff/teacher/attendance',
    requireStaffAuth,
    requirePermission('canMarkAttendance', 'Mark Class Attendance'),
    (req, res) => {
      const staff = req.staffUser!;
      const parsed = AttendanceSubmitSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid attendance payload',
        });
        return;
      }

      const { classSectionId, date, entries } = parsed.data;
      if (!isClassAllowedForStaff(staff, classSectionId)) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_CLASS_ACCESS',
          message: 'Access denied. Class is not assigned to you.',
        });
        return;
      }

      const existing = store.classAttendance.find(
        (r) => r.classSectionId === classSectionId && r.date === date
      );
      if (existing) {
        res.status(409).json({
          success: false,
          code: 'DUPLICATE_ATTENDANCE',
          message: `Attendance for ${classSectionId} on ${date} is already submitted. Use Attendance Correction Request instead.`,
        });
        return;
      }

      const cfg = CLASS_SECTION_CONFIGS.find((c) => c.classSectionId === classSectionId);
      const classLabel = cfg ? `${cfg.className} – Section ${cfg.section}` : classSectionId;
      const mappedEntries = entries.map((e) => {
        const stu = store.students[e.studentId];
        if (!stu || getStudentClassSectionId(stu.profile) !== classSectionId) {
          throw new Error(`Student ${e.studentId} does not belong to class ${classSectionId}`);
        }
        return {
          studentId: e.studentId,
          admissionNumber: stu.profile.admissionNumber,
          rollNumber: stu.profile.rollNumber,
          fullName: stu.profile.fullName,
          status: e.status,
          remarks: e.remarks,
        };
      });

      const created: ClassAttendanceRecord = {
        id: `att-${classSectionId}-${date}-${Date.now()}`,
        classSectionId,
        classLabel,
        date,
        submittedByEmployeeId: staff.employeeId,
        submittedByName: staff.fullName,
        submittedAt: new Date().toISOString(),
        locked: true,
        entries: mappedEntries,
      };
      store.classAttendance.unshift(created);

      // Sync central student attendance log
      for (const e of mappedEntries) {
        const stu = store.students[e.studentId];
        if (stu) {
          const idx = stu.attendance.findIndex((a) => a.date === date);
          const item = {
            id: `att-sync-${e.studentId}-${date}`,
            date,
            academicYear: stu.profile.academicYear,
            status: e.status,
            checkInTime: e.status === 'PRESENT' ? '07:58 AM' : undefined,
            remarks: e.remarks,
            recordedBy: staff.fullName,
          };
          if (idx >= 0) stu.attendance[idx] = item;
          else stu.attendance.unshift(item);
        }
      }

      store.teacherActivities.unshift({
        id: `tact-${Date.now()}`,
        category: 'Attendance',
        title: `Attendance Submitted for ${classLabel}`,
        description: `${mappedEntries.filter((x) => x.status === 'PRESENT').length} present out of ${mappedEntries.length} (${date}).`,
        timestamp: new Date().toISOString(),
      });

      res.status(201).json({ success: true, data: created });
    }
  );

  app.post(
    '/api/v1/staff/teacher/attendance/correction-requests',
    requireStaffAuth,
    requirePermission('canSubmitAttendanceCorrection', 'Submit Attendance Correction Request'),
    (req, res) => {
      const staff = req.staffUser!;
      const parsed = AttendanceCorrectionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid correction request',
        });
        return;
      }

      const { classSectionId, date, studentId, requestedStatus, reason } = parsed.data;
      if (!isClassAllowedForStaff(staff, classSectionId)) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_CLASS_ACCESS',
          message: 'Access denied for this class section.',
        });
        return;
      }

      const stu = store.students[studentId];
      if (!stu || getStudentClassSectionId(stu.profile) !== classSectionId) {
        res.status(404).json({ success: false, message: 'Student not found in class' });
        return;
      }

      const existingDay = store.classAttendance.find(
        (r) => r.classSectionId === classSectionId && r.date === date
      );
      const prevRow = existingDay?.entries.find((e) => e.studentId === studentId);
      const cfg = CLASS_SECTION_CONFIGS.find((c) => c.classSectionId === classSectionId);

      const corr: AttendanceCorrectionRequest = {
        id: `corr-${Date.now()}`,
        classSectionId,
        classLabel: cfg ? `${cfg.className} – Section ${cfg.section}` : classSectionId,
        date,
        studentId,
        studentName: stu.profile.fullName,
        previousStatus: prevRow?.status || 'ABSENT',
        requestedStatus,
        reason,
        requestedBy: staff.fullName,
        requestedByEmployeeId: staff.employeeId,
        requestedAt: new Date().toISOString(),
        status: 'Pending',
      };
      store.correctionRequests.unshift(corr);
      res.status(201).json({ success: true, data: corr });
    }
  );

  // Homework & Assignments
  app.get('/api/v1/staff/teacher/assignments', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const assignments = store.teacherAssignments.filter((a) =>
      isClassAllowedForStaff(staff, a.classSectionId)
    );
    const allowedIds = new Set(assignments.map((a) => a.id));
    const submissions = store.teacherSubmissions.filter((s) => allowedIds.has(s.assignmentId));
    res.json({ success: true, data: { assignments, submissions } });
  });

  app.post(
    '/api/v1/staff/teacher/assignments',
    requireStaffAuth,
    requirePermission('canCreateAssignments', 'Create Homework Assignments'),
    (req, res) => {
      const staff = req.staffUser!;
      const parsed = AssignmentCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid assignment data',
        });
        return;
      }

      const d = parsed.data;
      if (!isClassAllowedForStaff(staff, d.classSectionId)) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_CLASS_ACCESS',
          message: 'You cannot assign homework to a class you do not teach.',
        });
        return;
      }

      if (d.dueDate < d.assignedDate) {
        res.status(422).json({
          success: false,
          message: 'Due date cannot be earlier than the assigned date.',
        });
        return;
      }

      const cfg = CLASS_SECTION_CONFIGS.find((c) => c.classSectionId === d.classSectionId);
      const subj = store.teacherSubjects.find((s) => s.code === d.subjectCode);
      const roster = Object.values(store.students).filter(
        (s) => getStudentClassSectionId(s.profile) === d.classSectionId
      );

      const id = `ta-${Date.now()}`;
      const item: TeacherAssignmentItem = {
        id,
        title: d.title,
        classSectionId: d.classSectionId,
        classLabel: cfg ? `${cfg.className} – Section ${cfg.section}` : d.classSectionId,
        subjectCode: d.subjectCode,
        subjectName: subj?.name || d.subjectCode,
        instructions: d.instructions,
        assignedDate: d.assignedDate,
        dueDate: d.dueDate,
        maxMarks: d.maxMarks,
        status: d.status,
        createdByEmployeeId: staff.employeeId,
        createdByName: staff.fullName,
        attachments: d.attachmentName
          ? [
              {
                id: `att-${id}`,
                fileName: d.attachmentName,
                fileType: d.attachmentName.split('.').pop()?.toUpperCase() || 'PDF',
                fileSize: '250 KB',
              },
            ]
          : [],
        totalStudents: roster.length,
        submittedCount: 0,
        pendingCount: roster.length,
        evaluatedCount: 0,
        overdueCount: 0,
      };
      store.teacherAssignments.unshift(item);

      const newSubs: TeacherStudentSubmission[] = roster.map((stu) => {
        if (d.status === 'Published') {
          stu.homework.unshift({
            id: `hw-${id}-${stu.profile.studentId}`,
            title: d.title,
            subjectName: item.subjectName,
            subjectCode: d.subjectCode,
            teacherName: staff.fullName,
            instructions: d.instructions,
            assignedDate: d.assignedDate,
            dueDate: d.dueDate,
            status: 'Pending',
            attachments: item.attachments,
          });
        }
        return {
          id: `sub-${id}-${stu.profile.studentId}`,
          assignmentId: id,
          assignmentTitle: d.title,
          classSectionId: d.classSectionId,
          subjectName: item.subjectName,
          dueDate: d.dueDate,
          studentId: stu.profile.studentId,
          admissionNumber: stu.profile.admissionNumber,
          rollNumber: stu.profile.rollNumber,
          studentName: stu.profile.fullName,
          submissionStatus: 'Pending',
          evaluationStatus: 'Not Submitted',
          maxMarks: d.maxMarks,
        };
      });
      store.teacherSubmissions.unshift(...newSubs);

      store.teacherActivities.unshift({
        id: `tact-${Date.now()}`,
        category: 'Assignments',
        title: `${d.status === 'Draft' ? 'Drafted' : 'Published'} Assignment: ${d.title}`,
        description: `${item.classLabel} • ${item.subjectName} • Due ${d.dueDate}`,
        timestamp: new Date().toISOString(),
      });

      res.status(201).json({ success: true, data: { assignment: item, submissions: newSubs } });
    }
  );

  app.patch(
    '/api/v1/staff/teacher/assignments/:assignmentId',
    requireStaffAuth,
    requirePermission('canCreateAssignments', 'Edit Homework Assignments'),
    (req, res) => {
      const staff = req.staffUser!;
      const item = store.teacherAssignments.find((a) => a.id === req.params.assignmentId);
      if (!item) {
        res.status(404).json({ success: false, message: 'Assignment not found' });
        return;
      }
      if (!isClassAllowedForStaff(staff, item.classSectionId)) {
        res.status(403).json({ success: false, code: 'FORBIDDEN_CLASS_ACCESS', message: 'Forbidden class' });
        return;
      }
      const parsed = AssignmentUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: 'Invalid assignment update' });
        return;
      }
      Object.assign(item, parsed.data);
      res.json({ success: true, data: item });
    }
  );

  app.post(
    '/api/v1/staff/teacher/assignments/:assignmentId/submissions/:submissionId/evaluate',
    requireStaffAuth,
    requirePermission('canEvaluateAssignments', 'Evaluate Student Submissions'),
    (req, res) => {
      const staff = req.staffUser!;
      const sub = store.teacherSubmissions.find(
        (s) => s.id === req.params.submissionId && s.assignmentId === req.params.assignmentId
      );
      if (!sub) {
        res.status(404).json({ success: false, message: 'Student submission not found' });
        return;
      }
      if (!isClassAllowedForStaff(staff, sub.classSectionId)) {
        res.status(403).json({ success: false, code: 'FORBIDDEN_CLASS_ACCESS', message: 'Forbidden' });
        return;
      }

      const parsed = EvaluateSubmissionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid evaluation input',
        });
        return;
      }

      if (parsed.data.obtainedMarks > sub.maxMarks) {
        res.status(422).json({
          success: false,
          message: `Marks cannot exceed maximum score of ${sub.maxMarks}.`,
        });
        return;
      }

      const pct = Math.round((parsed.data.obtainedMarks / sub.maxMarks) * 100);
      sub.evaluationStatus = parsed.data.action;
      sub.obtainedMarks = parsed.data.obtainedMarks;
      sub.grade = parsed.data.grade || computeSchoolGrade(pct).grade;
      sub.teacherFeedback = parsed.data.teacherFeedback;
      sub.evaluatedBy = staff.fullName;
      sub.evaluatedAt = new Date().toISOString();

      const parentHw = store.teacherAssignments.find((a) => a.id === sub.assignmentId);
      if (parentHw) {
        const allForHw = store.teacherSubmissions.filter((s) => s.assignmentId === parentHw.id);
        parentHw.evaluatedCount = allForHw.filter((s) => s.evaluationStatus === 'Evaluated').length;
      }

      // Reflect on student record
      const stu = store.students[sub.studentId];
      const hwEntry = stu?.homework.find((h) => h.title === sub.assignmentTitle);
      if (hwEntry) {
        hwEntry.status = parsed.data.action === 'Evaluated' ? 'Graded' : 'Pending';
        hwEntry.gradeFeedback = `${sub.obtainedMarks}/${sub.maxMarks} (${sub.grade}) — ${sub.teacherFeedback}`;
      }

      res.json({ success: true, data: sub });
    }
  );

  // Examinations & Marks Entry
  app.get('/api/v1/staff/teacher/examinations', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const exams = store.teacherExams.filter(
      (ex) =>
        isClassAllowedForStaff(staff, ex.classSectionId) &&
        (staff.role === 'PRINCIPAL' ||
          staff.permissions.canViewDepartmentOverview ||
          staff.assignedSubjectCodes.includes(ex.subjectCode))
    );
    res.json({ success: true, data: exams });
  });

  app.post(
    '/api/v1/staff/teacher/examinations/:examId/marks',
    requireStaffAuth,
    requirePermission('canEnterMarks', 'Enter Examination Marks'),
    (req, res) => {
      const staff = req.staffUser!;
      const exam = store.teacherExams.find((e) => e.id === req.params.examId);
      if (!exam) {
        res.status(404).json({ success: false, message: 'Examination not found' });
        return;
      }
      if (!isClassAllowedForStaff(staff, exam.classSectionId)) {
        res.status(403).json({ success: false, code: 'FORBIDDEN_CLASS_ACCESS', message: 'Forbidden class' });
        return;
      }
      if (exam.status === 'Submitted for Approval' || exam.status === 'Approved' || exam.status === 'Results Published') {
        res.status(409).json({
          success: false,
          code: 'MARKS_LOCKED',
          message: `Marks entry is locked because examination status is "${exam.status}".`,
        });
        return;
      }

      const parsed = MarksSaveSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid marks payload',
        });
        return;
      }

      if (parsed.data.action === 'submit' && !staff.permissions.canSubmitMarksForApproval && staff.role !== 'PRINCIPAL') {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_PERMISSION',
          message: 'Your role does not permit submitting marks for approval.',
        });
        return;
      }

      const updatedRows: ExamMarkRow[] = [];
      for (const existingRow of exam.rows) {
        const incoming = parsed.data.rows.find((r) => r.studentId === existingRow.studentId);
        if (!incoming) {
          res.status(422).json({
            success: false,
            message: `Missing mark entry for student ${existingRow.studentName}.`,
          });
          return;
        }

        const t = incoming.theoryObtained;
        const p = incoming.practicalObtained;
        const i = incoming.internalObtained;

        if (
          (t !== null && (t < 0 || t > existingRow.theoryMax)) ||
          (p !== null && (p < 0 || p > existingRow.practicalMax)) ||
          (i !== null && (i < 0 || i > existingRow.internalMax))
        ) {
          res.status(422).json({
            success: false,
            message: `Marks out of valid bounds (0..Max) for ${existingRow.studentName}.`,
          });
          return;
        }

        if (parsed.data.action === 'submit' && (t === null || p === null || i === null)) {
          res.status(422).json({
            success: false,
            message: `Incomplete marks for ${existingRow.studentName}. All components are required before submitting for approval.`,
          });
          return;
        }

        const totalObtained = (t ?? 0) + (p ?? 0) + (i ?? 0);
        const pct =
          existingRow.totalMax > 0
            ? Number(((totalObtained / existingRow.totalMax) * 100).toFixed(1))
            : 0;
        const complete = t !== null && p !== null && i !== null;

        updatedRows.push({
          ...existingRow,
          theoryObtained: t,
          practicalObtained: p,
          internalObtained: i,
          totalObtained,
          percentage: pct,
          grade: complete ? computeSchoolGrade(pct).grade : 'Pending',
          remarks: incoming.remarks,
        });
      }

      const wasReturned = exam.status === 'Returned for Correction';
      exam.rows = updatedRows;
      if (parsed.data.action === 'submit') {
        // Requires Principal approval — transitions Returned to Resubmitted cleanly
        exam.status = wasReturned ? 'Resubmitted' : 'Submitted for Approval';
        exam.submittedAt = new Date().toISOString();
        exam.returnHistory = [
          ...(exam.returnHistory || []),
          {
            timestamp: exam.submittedAt,
            actorEmployeeId: staff.employeeId,
            actorName: staff.fullName,
            actorRole: staff.role,
            action: wasReturned ? 'Resubmitted' : 'Submitted',
          },
        ];
        recordAudit(store, staff, {
          category: 'Marks',
          action: wasReturned ? 'RESUBMITTED_CORRECTED_MARKS' : 'SUBMITTED_MARKS_FOR_APPROVAL',
          targetType: 'TeacherExamAssignment',
          targetId: exam.id,
          newValue: exam.status,
        });
      } else {
        exam.status = 'Marks Draft';
        exam.lastSavedAt = new Date().toISOString();
        recordAudit(store, staff, {
          category: 'Marks',
          action: 'SAVED_MARKS_DRAFT',
          targetType: 'TeacherExamAssignment',
          targetId: exam.id,
          newValue: 'Marks Draft',
        });
      }

      store.teacherActivities.unshift({
        id: `tact-${Date.now()}`,
        category: 'Marks',
        title:
          parsed.data.action === 'submit'
            ? `Marks Submitted for Principal Approval — ${exam.classLabel}`
            : `Marks Draft Saved — ${exam.classLabel}`,
        description: `${exam.examName} (${exam.subjectName})`,
        timestamp: new Date().toISOString(),
      });

      res.json({ success: true, data: exam });
    }
  );

  // Student Performance Analytics
  app.get('/api/v1/staff/teacher/performance', requireStaffAuth, (req, res) => {
    const analytics = buildPerformanceAnalytics(
      req.staffUser!,
      store.students,
      store.classAttendance,
      store.teacherSubjects,
      store.teacherSubmissions
    );
    res.json({ success: true, data: analytics });
  });

  // Announcements
  app.get('/api/v1/staff/teacher/announcements', requireStaffAuth, (_req, res) => {
    res.json({ success: true, data: store.announcements });
  });

  app.post(
    '/api/v1/staff/teacher/announcements',
    requireStaffAuth,
    requirePermission('canPublishAnnouncements', 'Publish School Announcements'),
    (req, res) => {
      const staff = req.staffUser!;
      const parsed = AnnouncementCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid announcement',
        });
        return;
      }

      const d = parsed.data;
      const item: StaffAnnouncementItem = {
        id: `ann-${Date.now()}`,
        title: d.title,
        category: d.category,
        priority: d.priority,
        targetAudience: d.targetAudience,
        expiryDate: d.expiryDate,
        attachmentName: d.attachmentName,
        publishedAt: new Date().toISOString(),
        publishedBy: `${staff.fullName} (${staff.designation})`,
        isRead: true,
        content: d.content,
      };
      store.announcements.unshift(item);

      store.teacherActivities.unshift({
        id: `tact-${Date.now()}`,
        category: 'Announcements',
        title: `Announcement Published: ${d.title}`,
        description: `${d.category} • Priority: ${d.priority}`,
        timestamp: new Date().toISOString(),
      });

      res.status(201).json({ success: true, data: item });
    }
  );

  app.patch('/api/v1/staff/teacher/announcements/:id/read', requireStaffAuth, (req, res) => {
    const ann = store.announcements.find((a) => a.id === req.params.id);
    if (!ann) {
      res.status(404).json({ success: false, message: 'Announcement not found' });
      return;
    }
    ann.isRead = Boolean(req.body?.isRead ?? true);
    res.json({ success: true, data: ann });
  });

  // Parent Communication
  app.get(
    '/api/v1/staff/teacher/communication',
    requireStaffAuth,
    requirePermission('canCommunicateWithParents', 'Access Parent Communication'),
    (req, res) => {
      const staff = req.staffUser!;
      const threads = store.teacherCommunications.filter((c) =>
        isClassAllowedForStaff(staff, c.classSectionId)
      );
      const parents = buildTeacherParentOptions(staff, store.students);
      res.json({ success: true, data: { threads, parents } });
    }
  );

  app.post(
    '/api/v1/staff/teacher/communication',
    requireStaffAuth,
    requirePermission('canCommunicateWithParents', 'Send Parent Messages'),
    (req, res) => {
      const staff = req.staffUser!;
      const parsed = TeacherCommSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid message payload',
        });
        return;
      }

      const { studentId, category, subject, body } = parsed.data;
      const stu = store.students[studentId];
      if (!stu) {
        res.status(404).json({ success: false, message: 'Student not found' });
        return;
      }

      const classSectionId = getStudentClassSectionId(stu.profile);
      if (!isClassAllowedForStaff(staff, classSectionId)) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_STUDENT_ACCESS',
          message: 'Cannot message parents of students outside your assigned classes.',
        });
        return;
      }

      const thread: TeacherCommunicationThread = {
        id: `tcomm-${Date.now()}`,
        studentId,
        studentName: stu.profile.fullName,
        classSectionId,
        category,
        date: new Date().toISOString(),
        senderName: staff.fullName,
        senderRole: staff.designation,
        recipientName: `${stu.profile.parents.fatherName} (Parent)`,
        channel: 'Portal Message',
        subject,
        body,
        deliveryStatus: 'Sent',
      };
      store.teacherCommunications.unshift(thread);

      // Mirror into central student's parent portal messages
      stu.communications.unshift({
        id: thread.id,
        studentId,
        date: thread.date,
        senderName: staff.fullName,
        senderRole: staff.designation,
        recipientName: stu.profile.parents.fatherName,
        channel: 'Portal Message',
        subject,
        body,
        deliveryStatus: 'Delivered',
      });

      res.status(201).json({ success: true, data: thread });
    }
  );

  // Notifications
  app.get('/api/v1/staff/teacher/notifications', requireStaffAuth, (req, res) => {
    const empId = req.staffUser!.employeeId;
    const filtered = store.teacherNotifications.filter(
      (n) => !n.recipientEmployeeId || n.recipientEmployeeId === empId
    );
    res.json({ success: true, data: filtered });
  });

  app.patch('/api/v1/staff/teacher/notifications/:id/read', requireStaffAuth, (req, res) => {
    const n = store.teacherNotifications.find((x) => x.id === req.params.id);
    if (!n) {
      res.status(404).json({ success: false, message: 'Notification not found' });
      return;
    }
    n.isRead = true;
    res.json({ success: true, data: n });
  });

  app.post('/api/v1/staff/teacher/notifications/mark-all-read', requireStaffAuth, (req, res) => {
    const empId = req.staffUser!.employeeId;
    for (const n of store.teacherNotifications) {
      if (!n.recipientEmployeeId || n.recipientEmployeeId === empId) {
        n.isRead = true;
      }
    }
    res.json({ success: true });
  });

  // School Events & Learning Resources
  app.get('/api/v1/staff/teacher/events', requireStaffAuth, (_req, res) => {
    res.json({ success: true, data: store.events });
  });

  app.get('/api/v1/staff/teacher/resources', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const resources = store.teacherResources.filter(
      (r) =>
        isClassAllowedForStaff(staff, r.classSectionId) &&
        (staff.role === 'PRINCIPAL' ||
          staff.permissions.canViewDepartmentOverview ||
          staff.assignedSubjectCodes.includes(r.subjectCode))
    );
    res.json({ success: true, data: resources });
  });

  // Profile & Settings
  app.patch('/api/v1/staff/teacher/profile', requireStaffAuth, async (req, res) => {
    const parsed = TeacherProfilePatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: 'Invalid profile fields' });
      return;
    }
    const staff = req.staffUser!;
    if (parsed.data.mobile) staff.mobile = parsed.data.mobile;
    if (parsed.data.qualification) staff.qualification = parsed.data.qualification;
    const acc = store.staffAccounts.find((a) => a.user.id === staff.id);
    if (acc) {
      if (parsed.data.mobile) acc.user.mobile = parsed.data.mobile;
      if (parsed.data.qualification) acc.user.qualification = parsed.data.qualification;
    }
    await ownerQuery(
      `update school_users set mobile = coalesce($2, mobile), updated_at = now() where id::text = $1`,
      [staff.id, parsed.data.mobile || null]
    ).catch(() => undefined);
    res.json({ success: true, data: acc?.user || staff });
  });

  app.patch('/api/v1/staff/teacher/settings', requireStaffAuth, (req, res) => {
    const parsed = StaffSettingsPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: 'Invalid settings fields' });
      return;
    }
    const staff = req.staffUser!;
    staff.preferences = { ...staff.preferences, ...parsed.data };
    const acc = store.staffAccounts.find((a) => a.user.id === staff.id);
    if (acc) acc.user.preferences = staff.preferences;
    res.json({ success: true, data: acc?.user || staff });
  });

  app.post('/api/v1/staff/teacher/change-password', requireStaffAuth, async (req, res) => {
    const parsed = StaffPasswordChangeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid password format',
      });
      return;
    }
    const staff = req.staffUser!;
    const acc = !isProd() ? store.staffAccounts.find((a) => a.user.id === staff.id) : undefined;
    if (acc) {
      if (acc.password !== parsed.data.currentPassword) {
        res.status(400).json({ success: false, message: 'Current password is incorrect' });
        return;
      }
      acc.password = parsed.data.newPassword;
      res.json({ success: true, message: 'Staff password updated successfully' });
      return;
    }

    const dbRow = await ownerQuery<{ password_hash: string }>(
      `select password_hash from school_users where id::text = $1 limit 1`,
      [staff.id]
    ).catch(() => ({ rows: [] as Array<{ password_hash: string }> }));

    if (!dbRow.rows[0] || !verifyPassword(parsed.data.currentPassword, dbRow.rows[0].password_hash)) {
      res.status(400).json({ success: false, message: 'Current password is incorrect' });
      return;
    }
    await ownerQuery(
      `update school_users set password_hash = $2, updated_at = now() where id::text = $1`,
      [staff.id, hashPassword(parsed.data.newPassword)]
    );
    res.json({ success: true, message: 'Staff password updated successfully' });
  });

  // Mount HOD, Class Teacher, Leave, Assignments & Audit routes
  registerHodAndWorkspaceRoutes(app, store, requireStaffAuth);

  // Mount Administrative Operations, Principal Governance & Other Staff Operations routes
  registerAdminAndPrincipalOpsRoutes(app, store, requireStaffAuth);

  // Mount HR, Recruitment, Payroll Workflow, Management Approval & Self-Service Payslips
  registerHrAndPayrollRoutes(app, store, requireStaffAuth);

  // Mount Centralized Timetable Management, HOD Review, Period Swaps & Substitute Teachers
  registerCentralTimetableRoutes(app, store, requireStaffAuth);

  // Mount Central Workflow Engine, My Work Inbox, Notifications & Persistent Audit Logs
  registerCentralWorkflowRoutes(app, requireStaffAuth);

  // Mount Admissions CRM & Student 360 Lifecycle routes
  registerAdmissionsAndStudent360Routes(app, store, requireStaffAuth);

  // Mount Finance, Fee Structures, Verified Idempotent Webhooks & Curriculum Outcomes
  registerFinanceAndCurriculumRoutes(app, requireStaffAuth);

  // Mount Library, Inventory/Procurement, Facilities, Meals & Integration Adapters
  registerErpOperationsRoutes(app, requireStaffAuth);
}
