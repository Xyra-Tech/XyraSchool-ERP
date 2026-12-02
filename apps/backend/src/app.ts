// ==============================================================================
// XyraTech School ERP — Portal Express API & Server-Side RBAC Middleware
// ==============================================================================

import express, { Express, NextFunction, Request, Response } from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  findCachedSession,
  loadCachedSessions,
  removeCachedSession,
  saveCachedSession,
} from './services/sessionCache';
import { getSchoolBrandingAndEntitlements } from './services/entitlementService';
import {
  buildChildSummary,
  createInitialEvents,
  createInitialNotifications,
  createInitialPortalAccounts,
  InternalPortalAccount,
  InternalStudentRecord,
  projectDashboardBundle,
} from '@xyratech/shared-utils/portalDataset';
import {
  buildInitialTeacherExams,
  CLASS_SECTION_CONFIGS,
  createCentralStudentRegistry,
  createDefaultTeacherTimetables,
  createInitialClassAttendance,
  createInitialCorrectionRequests,
  createInitialStaffAccounts,
  createInitialStaffAnnouncements,
  createInitialTeacherActivities,
  createInitialTeacherAssignments,
  createInitialTeacherCommunications,
  createInitialTeacherNotifications,
  createInitialTeacherResources,
  createInitialTeacherSubjects,
  InternalStaffAccount,
} from '@xyratech/shared-utils/staffDataset';
import {
  CommunicationMessage,
  PortalNotificationItem,
  PortalRole,
  PortalUser,
  SchoolEventItem,
} from '@xyratech/shared-types/portal';
import {
  AcademicYearConfig,
  AttendanceCorrectionRequest,
  ApprovalAuthorityConfig,
  AuditLogEntry,
  ClassAttendanceRecord,
  ClassSectionDefinition,
  DesignationOperationalLog,
  DisciplineRecommendation,
  EmployeeCompensationStructure,
  EmployeePayslipRecord,
  GovernanceApprovalRequest,
  LessonPlanItem,
  LibraryBookRecord,
  MonthlyPayrollRun,
  OtherStaffDutyTask,
  OtherStaffWorkReport,
  PeriodSwapRequest,
  RecruitmentOpening,
  SchoolCertificateRecord,
  StaffAnnouncementItem,
  StaffAssignmentRecord,
  StaffLeaveRequest,
  StudentAcademicRemark,
  SubstituteAssignmentRecord,
  TeacherActivityItem,
  TeacherAssignmentItem,
  TeacherCommunicationThread,
  TeacherExamAssignment,
  TeacherLearningResource,
  TeacherNotificationItem,
  TeacherSelfAttendanceRecord,
  TeacherStudentSubmission,
  TeacherSubjectAssignment,
  TeacherTimetableSlot,
  TimetableVersion,
  TransportRouteRecord,
} from '@xyratech/shared-types/staff';
import {
  createInitialAuditLogs,
  createInitialDisciplineRecommendations,
  createInitialLessonPlans,
  createInitialStaffAssignments,
  createInitialStaffLeaveRequests,
  createInitialStudentRemarks,
  createInitialTeacherSelfAttendance,
  DEFAULT_APPROVAL_CONFIG,
} from '@xyratech/shared-utils/hodEngine';
import {
  createInitialAcademicYears,
  createInitialCertificates,
  createInitialClassSections,
  createInitialDesignationLogs,
  createInitialGovernanceApprovals,
  createInitialLibraryCatalog,
  createInitialOtherStaffDuties,
  createInitialOtherStaffWorkReports,
  createInitialTransportRoutes,
} from '@xyratech/shared-utils/adminEngine';
import {
  buildPayslipsFromApprovedRuns,
  createInitialPayrollRuns,
  createInitialRecruitments,
  createInitialSalaryStructures,
} from '@xyratech/shared-utils/payrollEngine';
import {
  createInitialTimetableData,
  syncPublishedTimetableToPortals,
} from '@xyratech/shared-utils/timetableEngine';
import { registerStaffRoutes, StaffSessionRecord } from './staffRoutes';

interface SessionRecord {
  token: string;
  userId: string;
  role: PortalRole;
  expiresAt: Date;
}

interface ResetChallenge {
  identifier: string;
  userId: string;
  otp: string;
  verified: boolean;
  expiresAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      portalUser?: PortalUser;
      portalToken?: string;
    }
  }
}

export interface PortalStateStore {
  accounts: InternalPortalAccount[];
  students: Record<string, InternalStudentRecord>;
  events: SchoolEventItem[];
  announcements: StaffAnnouncementItem[];
  notifications: PortalNotificationItem[];
  sessions: Map<string, SessionRecord>;
  resetChallenges: Map<string, ResetChallenge>;
  // Shared School Staff / Principal / Teacher state
  staffAccounts: InternalStaffAccount[];
  staffSessions: Map<string, StaffSessionRecord>;
  teacherSubjects: TeacherSubjectAssignment[];
  teacherTimetables: Record<string, TeacherTimetableSlot[]>;
  classAttendance: ClassAttendanceRecord[];
  correctionRequests: AttendanceCorrectionRequest[];
  teacherAssignments: TeacherAssignmentItem[];
  teacherSubmissions: TeacherStudentSubmission[];
  teacherExams: TeacherExamAssignment[];
  teacherResources: TeacherLearningResource[];
  teacherNotifications: TeacherNotificationItem[];
  teacherCommunications: TeacherCommunicationThread[];
  teacherActivities: TeacherActivityItem[];
  staffAssignments: StaffAssignmentRecord[];
  lessonPlans: LessonPlanItem[];
  staffLeaveRequests: StaffLeaveRequest[];
  teacherSelfAttendance: TeacherSelfAttendanceRecord[];
  studentRemarks: StudentAcademicRemark[];
  disciplineRecommendations: DisciplineRecommendation[];
  auditLogs: AuditLogEntry[];
  approvalConfig: ApprovalAuthorityConfig;
  academicYears: AcademicYearConfig[];
  classSections: ClassSectionDefinition[];
  governanceApprovals: GovernanceApprovalRequest[];
  transportRoutes: TransportRouteRecord[];
  libraryCatalog: LibraryBookRecord[];
  certificates: SchoolCertificateRecord[];
  salaryStructures: EmployeeCompensationStructure[];
  recruitments: RecruitmentOpening[];
  payrollRuns: MonthlyPayrollRun[];
  payslips: EmployeePayslipRecord[];
  otherStaffDuties: OtherStaffDutyTask[];
  otherStaffWorkReports: OtherStaffWorkReport[];
  designationLogs: DesignationOperationalLog[];
  timetableVersions: TimetableVersion[];
  periodSwapRequests: PeriodSwapRequest[];
  substituteAssignments: SubstituteAssignmentRecord[];
}

/**
 * The sample school records (students, attendance, exams, payroll, events, ...)
 * exist only for demos. They are opt-in via SEED_DEMO_DATA=true; by default the
 * backend starts with login accounts only and every record collection empty.
 */
export function isDemoDataEnabled(): boolean {
  if (process.env.NODE_ENV === 'test') return true;
  return process.env.SEED_DEMO_DATA === 'true';
}

export function createPortalStateStore(): PortalStateStore {
  const students = createCentralStudentRegistry();
  const initialAssignments = createInitialTeacherAssignments(students);
  const staffAccounts = createInitialStaffAccounts();
  const salaryStructures = createInitialSalaryStructures(staffAccounts);
  const payrollRuns = createInitialPayrollRuns(salaryStructures);
  const teacherTimetables = createDefaultTeacherTimetables();
  const initialTt = createInitialTimetableData(staffAccounts);
  const publishedV1 = initialTt.versions.find((v) => v.status === 'Published');
  if (publishedV1) {
    syncPublishedTimetableToPortals({
      version: publishedV1,
      staffAccounts,
      students,
      teacherTimetables,
      substitutes: initialTt.substitutes,
    });
  }

  const store: PortalStateStore = {
    accounts: createInitialPortalAccounts(),
    students,
    events: createInitialEvents(),
    announcements: createInitialStaffAnnouncements(),
    notifications: createInitialNotifications(),
    sessions: loadCachedSessions('portal'),
    resetChallenges: new Map(),
    staffAccounts,
    staffSessions: loadCachedSessions('staff'),
    teacherSubjects: createInitialTeacherSubjects(),
    teacherTimetables,
    classAttendance: createInitialClassAttendance(students),
    correctionRequests: createInitialCorrectionRequests(),
    teacherAssignments: initialAssignments.assignments,
    teacherSubmissions: initialAssignments.submissions,
    teacherExams: buildInitialTeacherExams(students),
    teacherResources: createInitialTeacherResources(),
    teacherNotifications: createInitialTeacherNotifications(),
    teacherCommunications: createInitialTeacherCommunications(),
    teacherActivities: createInitialTeacherActivities(),
    staffAssignments: createInitialStaffAssignments(),
    lessonPlans: createInitialLessonPlans(),
    staffLeaveRequests: createInitialStaffLeaveRequests(),
    teacherSelfAttendance: createInitialTeacherSelfAttendance(),
    studentRemarks: createInitialStudentRemarks(),
    disciplineRecommendations: createInitialDisciplineRecommendations(),
    auditLogs: createInitialAuditLogs(),
    approvalConfig: { ...DEFAULT_APPROVAL_CONFIG },
    academicYears: createInitialAcademicYears(),
    classSections: createInitialClassSections(),
    governanceApprovals: createInitialGovernanceApprovals(),
    transportRoutes: createInitialTransportRoutes(),
    libraryCatalog: createInitialLibraryCatalog(),
    certificates: createInitialCertificates(),
    salaryStructures,
    recruitments: createInitialRecruitments(),
    payrollRuns,
    payslips: buildPayslipsFromApprovedRuns(payrollRuns),
    otherStaffDuties: createInitialOtherStaffDuties(),
    otherStaffWorkReports: createInitialOtherStaffWorkReports(),
    designationLogs: createInitialDesignationLogs(),
    timetableVersions: initialTt.versions,
    periodSwapRequests: initialTt.swapRequests,
    substituteAssignments: initialTt.substitutes,
  };

  if (isDemoDataEnabled()) {
    return store;
  }

  // Default: login-only for testing. Keep sign-in accounts, drop every seeded dummy record.
  CLASS_SECTION_CONFIGS.length = 0;

  return {
    ...store,
    accounts: store.accounts.map((a) => ({
      ...a,
      user: {
        ...a.user,
        linkedStudentIds: [],
      },
    })),
    staffAccounts: store.staffAccounts.map((a) => ({
      ...a,
      user: {
        ...a.user,
        assignedClassSections: [],
        assignedSubjectCodes: [],
        classTeacherOf: undefined,
      },
    })),
    students: {},
    events: [],
    announcements: [],
    notifications: [],
    teacherSubjects: [],
    teacherTimetables: {},
    classAttendance: [],
    correctionRequests: [],
    teacherAssignments: [],
    teacherSubmissions: [],
    teacherExams: [],
    teacherResources: [],
    teacherNotifications: [],
    teacherCommunications: [],
    teacherActivities: [],
    staffAssignments: [],
    lessonPlans: [],
    staffLeaveRequests: [],
    teacherSelfAttendance: [],
    studentRemarks: [],
    disciplineRecommendations: [],
    auditLogs: [],
    academicYears: createInitialAcademicYears(),
    classSections: [],
    governanceApprovals: [],
    transportRoutes: [],
    libraryCatalog: [],
    certificates: [],
    salaryStructures: [],
    recruitments: [],
    payrollRuns: [],
    payslips: [],
    otherStaffDuties: [],
    otherStaffWorkReports: [],
    designationLogs: [],
    timetableVersions: [],
    periodSwapRequests: [],
    substituteAssignments: [],
  };
}

const LoginSchema = z.object({
  identifier: z.string().min(2, 'Email, mobile number, or username is required').trim(),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false),
});

const ForgotPasswordSchema = z.object({
  identifier: z.string().min(2, 'Registered email, mobile, or username is required').trim(),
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

const HomeworkSubmitSchema = z.object({
  submissionNote: z.string().min(3, 'Please include brief submission notes').trim(),
  fileName: z.string().min(1, 'Attachment filename is required').trim(),
});

const SendMessageSchema = z.object({
  studentId: z.string().min(1),
  recipientName: z.string().min(2),
  subject: z.string().min(3),
  body: z.string().min(5),
});

const UpdatePreferencesSchema = z.object({
  emailNotifications: z.boolean().optional(),
  smsAlerts: z.boolean().optional(),
  assignmentReminders: z.boolean().optional(),
  feeReminders: z.boolean().optional(),
  mobile: z.string().min(7).optional(),
  address: z.string().min(5).optional(),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

export function createPortalApp(store: PortalStateStore = createPortalStateStore()): Express {
  const app = express();
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '1mb' }));

  const findAccountByIdentifier = (identifier: string): InternalPortalAccount | undefined => {
    const q = identifier.trim().toLowerCase();
    return store.accounts.find(
      (a) =>
        a.user.email.toLowerCase() === q ||
        a.user.mobile.toLowerCase() === q ||
        a.user.username.toLowerCase() === q
    );
  };

  // Server-side Auth Middleware
  const requirePortalAuth = (req: Request, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ success: false, message: 'Authentication token required' });
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    let session = store.sessions.get(token);
    if (!session) {
      const cached = findCachedSession('portal', token);
      if (cached) {
        store.sessions.set(token, cached as any);
        session = store.sessions.get(token);
      }
    }
    if (!session || session.expiresAt < new Date()) {
      if (session) {
        store.sessions.delete(token);
        removeCachedSession('portal', token);
      }
      res.status(401).json({ success: false, message: 'Session expired or invalid' });
      return;
    }

    const account = store.accounts.find((a) => a.user.id === session.userId);
    if (!account) {
      res.status(401).json({ success: false, message: 'Account not found' });
      return;
    }

    req.portalUser = account.user;
    req.portalToken = token;
    next();
  };

  // Server-side Role Enforcement
  const requireRole = (role: PortalRole) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      if (!req.portalUser) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      if (req.portalUser.role !== role) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_ROLE',
          message: `Access denied. This resource is restricted to ${role} accounts.`,
        });
        return;
      }
      next();
    };
  };

  // Server-side Student Ownership Guard (prevents horizontal privilege escalation)
  const resolveAuthorizedStudent = (req: Request, res: Response): InternalStudentRecord | null => {
    const user = req.portalUser;
    if (!user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return null;
    }

    const requestedId = String(req.params.studentId || '');
    if (!user.linkedStudentIds.includes(requestedId)) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_STUDENT_ACCESS',
        message: 'Access denied. You can only access student records linked to your account.',
      });
      return null;
    }

    const record = store.students[requestedId];
    if (!record) {
      res.status(404).json({ success: false, message: 'Student record not found' });
      return null;
    }

    return record;
  };

  // Health (also answers the bare root so the API is readable in a browser)
  app.get(['/', '/health', '/api/v1/portal/health'], (_req, res) => {
    res.json({ success: true, status: 'ok', service: 'xyratech-portal-api', api: '/api/v1/portal' });
  });

  // Auth: Unified Login (no pre-login role selection)
  app.post('/api/v1/portal/auth/login', (req, res) => {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid login fields',
      });
      return;
    }

    const { identifier, password, rememberMe } = parsed.data;
    const account = findAccountByIdentifier(identifier);
    if (!account || account.password !== password) {
      res.status(401).json({
        success: false,
        message: 'Invalid credentials. Please verify your registered email/mobile/username and password.',
      });
      return;
    }

    const token = crypto.randomBytes(24).toString('hex');
    const ttlMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + ttlMs);

    store.sessions.set(token, {
      token,
      userId: account.user.id,
      role: account.user.role,
      expiresAt,
    });
    saveCachedSession('portal', token, { userId: account.user.id, role: account.user.role, expiresAt });

    res.json({
      success: true,
      data: {
        token,
        expiresAt: expiresAt.toISOString(),
        rememberMe,
        user: account.user,
      },
    });
  });

  // Auth: Current Session
  app.get('/api/v1/portal/auth/me', requirePortalAuth, (req, res) => {
    res.json({ success: true, data: req.portalUser });
  });

  // Dynamic School Branding & Subscription Entitlements for Parent/Student Portal
  app.get('/api/v1/portal/school-context', requirePortalAuth, async (req, res) => {
    const bundle = await getSchoolBrandingAndEntitlements(req.portalUser!.schoolCode);
    res.json({ success: true, data: bundle });
  });

  // Public safe branding preview for School Login / Parent Portal Login (?school=CODE)
  app.get('/api/v1/public/school-branding/:schoolCode', async (req, res) => {
    const bundle = await getSchoolBrandingAndEntitlements(String(req.params.schoolCode));
    if (!bundle) {
      res.status(404).json({ success: false, message: 'School branding not found' });
      return;
    }
    res.json({ success: true, data: bundle.branding });
  });

  // Auth: Logout
  app.post('/api/v1/portal/auth/logout', requirePortalAuth, (req, res) => {
    if (req.portalToken) {
      store.sessions.delete(req.portalToken);
      removeCachedSession('portal', req.portalToken);
    }
    res.json({ success: true, message: 'Signed out cleanly' });
  });

  // Auth: Forgot Password -> Issue Verification Code
  app.post('/api/v1/portal/auth/forgot-password', (req, res) => {
    const parsed = ForgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: 'Valid identifier required' });
      return;
    }

    const account = findAccountByIdentifier(parsed.data.identifier);
    if (!account) {
      res.status(404).json({
        success: false,
        message: 'No registered parent or student account matched that email, mobile, or username.',
      });
      return;
    }

    const devOtp = '482910';
    store.resetChallenges.set(parsed.data.identifier.toLowerCase(), {
      identifier: parsed.data.identifier.toLowerCase(),
      userId: account.user.id,
      otp: devOtp,
      verified: false,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    res.json({
      success: true,
      message: 'Verification code dispatched to your registered contact.',
      data: {
        maskedContact: account.user.email.replace(/(^.).*(@.*$)/, '$1***$2'),
        devVerificationCodeHint: devOtp,
      },
    });
  });

  // Auth: Verify Account OTP
  app.post('/api/v1/portal/auth/verify-otp', (req, res) => {
    const parsed = VerifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: 'Enter a valid 6-digit verification code' });
      return;
    }

    const challenge = store.resetChallenges.get(parsed.data.identifier.toLowerCase());
    if (!challenge || challenge.expiresAt < new Date() || challenge.otp !== parsed.data.otp) {
      res.status(400).json({ success: false, message: 'Invalid or expired verification code' });
      return;
    }

    challenge.verified = true;
    res.json({ success: true, message: 'Account verified successfully' });
  });

  // Auth: Reset Password
  app.post('/api/v1/portal/auth/reset-password', (req, res) => {
    const parsed = ResetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Password validation failed',
      });
      return;
    }

    const key = parsed.data.identifier.toLowerCase();
    const challenge = store.resetChallenges.get(key);
    if (!challenge || !challenge.verified || challenge.otp !== parsed.data.otp) {
      res.status(400).json({ success: false, message: 'Account verification required before password reset' });
      return;
    }

    const account = store.accounts.find((a) => a.user.id === challenge.userId);
    if (!account) {
      res.status(404).json({ success: false, message: 'Account not found' });
      return;
    }

    account.password = parsed.data.newPassword;
    store.resetChallenges.delete(key);
    res.json({ success: true, message: 'Password updated. You may now sign in with your new password.' });
  });

  // Parent: List Linked Children ONLY
  app.get('/api/v1/portal/parent/children', requirePortalAuth, requireRole('PARENT'), (req, res) => {
    const user = req.portalUser!;
    const children = user.linkedStudentIds
      .map((id) => store.students[id])
      .filter(Boolean)
      .map((rec) => buildChildSummary(rec, 'PARENT'));

    res.json({ success: true, data: children });
  });

  // Shared (Owner-scoped): Full Role-Projected Student Dashboard Bundle
  app.get('/api/v1/portal/students/:studentId/bundle', requirePortalAuth, (req, res) => {
    const record = resolveAuthorizedStudent(req, res);
    if (!record) return;

    const bundle = projectDashboardBundle(
      record,
      req.portalUser!.role,
      store.events,
      store.announcements
    );
    res.json({ success: true, data: bundle });
  });

  // Parent-ONLY: Fees & Payment History
  app.get(
    '/api/v1/portal/students/:studentId/fees',
    requirePortalAuth,
    requireRole('PARENT'),
    (req, res) => {
      const record = resolveAuthorizedStudent(req, res);
      if (!record) return;
      res.json({ success: true, data: record.fees });
    }
  );

  // Parent-ONLY: Communication History & Send Message
  app.get(
    '/api/v1/portal/students/:studentId/communications',
    requirePortalAuth,
    requireRole('PARENT'),
    (req, res) => {
      const record = resolveAuthorizedStudent(req, res);
      if (!record) return;
      res.json({ success: true, data: record.communications });
    }
  );

  app.post(
    '/api/v1/portal/communications',
    requirePortalAuth,
    requireRole('PARENT'),
    (req, res) => {
      const parsed = SendMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: 'Valid recipient, subject, and message required' });
        return;
      }

      const { studentId, recipientName, subject, body } = parsed.data;
      if (!req.portalUser!.linkedStudentIds.includes(studentId)) {
        res.status(403).json({ success: false, message: 'Forbidden student reference' });
        return;
      }

      const record = store.students[studentId];
      if (!record) {
        res.status(404).json({ success: false, message: 'Student not found' });
        return;
      }

      const msg: CommunicationMessage = {
        id: `comm-${Date.now()}`,
        studentId,
        date: new Date().toISOString(),
        senderName: req.portalUser!.fullName,
        senderRole: 'Parent',
        recipientName,
        channel: 'Portal Message',
        subject,
        body,
        deliveryStatus: 'Sent',
      };
      record.communications.unshift(msg);
      res.status(201).json({ success: true, data: msg });
    }
  );

  // Homework Submission (Authenticated owner — Student or Parent on linked student)
  app.post(
    '/api/v1/portal/students/:studentId/homework/:homeworkId/submit',
    requirePortalAuth,
    (req, res) => {
      const record = resolveAuthorizedStudent(req, res);
      if (!record) return;

      const parsed = HomeworkSubmitSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Submission details invalid',
        });
        return;
      }

      const hw = record.homework.find((h) => h.id === req.params.homeworkId);
      if (!hw) {
        res.status(404).json({ success: false, message: 'Homework assignment not found' });
        return;
      }

      hw.status = 'Submitted';
      hw.submittedAt = new Date().toISOString();
      hw.submissionNote = parsed.data.submissionNote;
      hw.submittedFileName = parsed.data.fileName;

      res.json({ success: true, data: hw });
    }
  );

  // Announcements Read Toggle
  app.patch('/api/v1/portal/announcements/:id/read', requirePortalAuth, (req, res) => {
    const ann = store.announcements.find((a) => a.id === req.params.id);
    if (!ann) {
      res.status(404).json({ success: false, message: 'Announcement not found' });
      return;
    }
    ann.isRead = Boolean(req.body?.isRead ?? true);
    res.json({ success: true, data: ann });
  });

  // Notifications (Role-filtered: Students do not receive Fee notifications)
  app.get('/api/v1/portal/notifications', requirePortalAuth, (req, res) => {
    const user = req.portalUser!;
    const filtered = store.notifications.filter((n) => {
      if (user.role === 'STUDENT' && n.category === 'Fees') return false;
      if (n.studentId && !user.linkedStudentIds.includes(n.studentId)) return false;
      return true;
    });
    res.json({ success: true, data: filtered });
  });

  app.patch('/api/v1/portal/notifications/:id/read', requirePortalAuth, (req, res) => {
    const notif = store.notifications.find((n) => n.id === req.params.id);
    if (!notif) {
      res.status(404).json({ success: false, message: 'Notification not found' });
      return;
    }
    notif.isRead = true;
    res.json({ success: true, data: notif });
  });

  app.post('/api/v1/portal/notifications/mark-all-read', requirePortalAuth, (req, res) => {
    const user = req.portalUser!;
    for (const n of store.notifications) {
      if (user.role === 'STUDENT' && n.category === 'Fees') continue;
      if (n.studentId && !user.linkedStudentIds.includes(n.studentId)) continue;
      n.isRead = true;
    }
    res.json({ success: true });
  });

  // Account Preferences & Password Change
  app.patch('/api/v1/portal/account', requirePortalAuth, (req, res) => {
    const parsed = UpdatePreferencesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: 'Invalid account settings' });
      return;
    }

    const account = store.accounts.find((a) => a.user.id === req.portalUser!.id)!;
    if (parsed.data.mobile) account.user.mobile = parsed.data.mobile;
    if (parsed.data.address) account.user.address = parsed.data.address;
    account.user.preferences = {
      ...account.user.preferences,
      ...(parsed.data.emailNotifications !== undefined
        ? { emailNotifications: parsed.data.emailNotifications }
        : {}),
      ...(parsed.data.smsAlerts !== undefined ? { smsAlerts: parsed.data.smsAlerts } : {}),
      ...(parsed.data.assignmentReminders !== undefined
        ? { assignmentReminders: parsed.data.assignmentReminders }
        : {}),
      ...(parsed.data.feeReminders !== undefined && account.user.role === 'PARENT'
        ? { feeReminders: parsed.data.feeReminders }
        : {}),
    };

    res.json({ success: true, data: account.user });
  });

  app.post('/api/v1/portal/account/change-password', requirePortalAuth, (req, res) => {
    const parsed = ChangePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Password validation failed',
      });
      return;
    }

    const account = store.accounts.find((a) => a.user.id === req.portalUser!.id)!;
    if (account.password !== parsed.data.currentPassword) {
      res.status(400).json({ success: false, message: 'Current password is incorrect' });
      return;
    }

    account.password = parsed.data.newPassword;
    res.json({ success: true, message: 'Password changed successfully' });
  });

  // Mount School Staff (Principal & Teacher) routes sharing this central store
  registerStaffRoutes(app, store);

  return app;
}
