// ==============================================================================
// XyraTech School ERP — Staff, Principal & Teacher API Client (with Offline Dev Fallback)
// ==============================================================================

import axios from 'axios';
import {
  buildAssignedClassSummaries,
  buildInitialTeacherExams,
  buildPerformanceAnalytics,
  buildTeacherDashboardData,
  buildTeacherParentOptions,
  buildTeacherStudentList,
  CLASS_SECTION_CONFIGS,
  computeSchoolGrade,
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
  getStudentClassSectionId,
  InternalStaffAccount,
  isClassAllowedForStaff,
  projectStudentProfileForTeacher,
} from '@xyratech/shared-utils/staffDataset';
import {
  buildClassTeacherWorkspace,
  buildDepartmentStudentMonitoring,
  buildHodDashboardData,
  createInitialAuditLogs,
  createInitialDisciplineRecommendations,
  createInitialLessonPlans,
  createInitialStaffAssignments,
  createInitialStaffLeaveRequests,
  createInitialStudentRemarks,
  createInitialTeacherSelfAttendance,
  DEFAULT_APPROVAL_CONFIG,
  resolveActiveStaffAssignments,
} from '@xyratech/shared-utils/hodEngine';
import {
  buildAdminDashboardBundle,
  buildFeeLedgerList,
  buildManagedAccountsList,
  buildOperationsPortalBundle,
  buildPrincipalExtendedOverview,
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
  buildDepartmentCostSummary,
  buildPayslipsFromApprovedRuns,
  createInitialPayrollRuns,
  createInitialRecruitments,
  createInitialSalaryStructures,
} from '@xyratech/shared-utils/payrollEngine';
import {
  createInitialTimetableData,
  findSubstituteCandidates,
  syncPublishedTimetableToPortals,
} from '@xyratech/shared-utils/timetableEngine';
import {
  createInitialEvents,
  createInitialPortalAccounts,
} from '@xyratech/shared-utils/portalDataset';
import { SchoolEventItem } from '@xyratech/shared-types/portal';
import {
  AcademicYearConfig,
  AdminDashboardBundle,
  AdminManagedAccountSummary,
  ApprovalAuthorityConfig,
  AssignedClassSummary,
  AttendanceCorrectionRequest,
  AuditLogEntry,
  ClassAttendanceRecord,
  ClassSectionDefinition,
  ClassTeacherWorkspaceBundle,
  DepartmentStudentRecordView,
  DesignationOperationalLog,
  DisciplineRecommendation,
  EmployeeCompensationStructure,
  EmployeePayslipRecord,
  ExamMarkRow,
  FeeLedgerRow,
  GovernanceApprovalRequest,
  HodDashboardBundle,
  HodTimetableWorkspaceBundle,
  HrPayrollWorkspaceBundle,
  LessonPlanItem,
  LibraryBookRecord,
  ManagementPayrollWorkspaceBundle,
  MonthlyPayrollRun,
  OperationsPortalBundle,
  OtherStaffDutyTask,
  OtherStaffWorkReport,
  PeriodSwapRequest,
  PrincipalDashboardBundle,
  PrincipalExtendedOverview,
  RecruitmentOpening,
  SchoolCertificateRecord,
  StaffAnnouncementItem,
  StaffAssignmentRecord,
  StaffAuthSession,
  StaffLeaveRequest,
  StaffPreferences,
  StaffTopRole,
  StaffUser,
  StudentAcademicRemark,
  StudentPerformanceAnalytics,
  SubstituteAssignmentRecord,
  SubstituteCandidateOption,
  TeacherAssignmentItem,
  TeacherAttendanceMarkStatus,
  TeacherCommunicationThread,
  TeacherDashboardBundle,
  TeacherExamAssignment,
  TeacherLearningResource,
  TeacherNotificationItem,
  TeacherParentOption,
  TeacherPermittedStudentProfile,
  TeacherSelfAttendanceRecord,
  TeacherStudentListItem,
  TeacherStudentSubmission,
  TeacherSubjectAssignment,
  TeacherTimetableSlot,
  TeacherTimetableWorkspaceBundle,
  TimetableDay,
  TimetableManagementBundle,
  TimetableSubjectAllocation,
  TimetableVersion,
  TransportRouteRecord,
} from '@xyratech/shared-types/staff';

const STAFF_SESSION_KEY = 'xyratech_staff_session';

const http = axios.create({
  baseURL: '/api/v1/staff',
  timeout: 2500,
});

function buildOfflineStaffStore() {
  const initialAssign = createInitialTeacherAssignments(createCentralStudentRegistry());
  const initialAccountsList = createInitialStaffAccounts();
  const initialSalaryStructs = createInitialSalaryStructures(initialAccountsList);
  const initialPayRuns = createInitialPayrollRuns(initialSalaryStructs);
  const initialTimetablesMap = createDefaultTeacherTimetables();
  const initialCentralTt = createInitialTimetableData(initialAccountsList);
  const initialStudentsReg = createCentralStudentRegistry();
  const initialPubTt = initialCentralTt.versions.find((v) => v.status === 'Published');
  if (initialPubTt) {
    syncPublishedTimetableToPortals({
      version: initialPubTt,
      staffAccounts: initialAccountsList,
      students: initialStudentsReg,
      teacherTimetables: initialTimetablesMap,
      substitutes: initialCentralTt.substitutes,
    });
  }

  return {
    accounts: initialAccountsList,
    students: initialStudentsReg,
    events: createInitialEvents(),
    announcements: createInitialStaffAnnouncements(),
    subjects: createInitialTeacherSubjects(),
    timetables: initialTimetablesMap,
    classAttendance: createInitialClassAttendance(createCentralStudentRegistry()),
    correctionRequests: createInitialCorrectionRequests(),
    assignments: initialAssign.assignments,
    submissions: initialAssign.submissions,
    exams: buildInitialTeacherExams(createCentralStudentRegistry()),
    resources: createInitialTeacherResources(),
    notifications: createInitialTeacherNotifications(),
    communications: createInitialTeacherCommunications(),
    activities: createInitialTeacherActivities(),
    staffAssignments: createInitialStaffAssignments(),
    lessonPlans: createInitialLessonPlans(),
    staffLeaveRequests: createInitialStaffLeaveRequests(),
    teacherSelfAttendance: createInitialTeacherSelfAttendance(),
    studentRemarks: createInitialStudentRemarks(),
    disciplineRecommendations: createInitialDisciplineRecommendations(),
    auditLogs: createInitialAuditLogs(),
    approvalConfig: { ...DEFAULT_APPROVAL_CONFIG },
    portalAccounts: createInitialPortalAccounts(),
    academicYears: createInitialAcademicYears(),
    classSections: createInitialClassSections(),
    governanceApprovals: createInitialGovernanceApprovals(),
    transportRoutes: createInitialTransportRoutes(),
    libraryCatalog: createInitialLibraryCatalog(),
    certificates: createInitialCertificates(),
    salaryStructures: initialSalaryStructs,
    recruitments: createInitialRecruitments(),
    payrollRuns: initialPayRuns,
    payslips: buildPayslipsFromApprovedRuns(initialPayRuns),
    otherStaffDuties: createInitialOtherStaffDuties(),
    otherStaffWorkReports: createInitialOtherStaffWorkReports(),
    designationLogs: createInitialDesignationLogs(),
    timetableVersions: initialCentralTt.versions,
    periodSwapRequests: initialCentralTt.swapRequests,
    substituteAssignments: initialCentralTt.substitutes,
    resetChallenges: new Map<string, { userId: string; otp: string; verified: boolean }>(),
  };
}

const offlineStaffStore = (import.meta.env.DEV ? buildOfflineStaffStore() : null) as ReturnType<
  typeof buildOfflineStaffStore
>;

function getStoredSession(): StaffAuthSession | null {
  try {
    const raw =
      localStorage.getItem(STAFF_SESSION_KEY) || sessionStorage.getItem(STAFF_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StaffAuthSession;
    if (new Date(parsed.expiresAt) < new Date()) {
      localStorage.removeItem(STAFF_SESSION_KEY);
      sessionStorage.removeItem(STAFF_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStaffSession(session: StaffAuthSession): void {
  const payload = JSON.stringify(session);
  if (session.rememberMe) {
    localStorage.setItem(STAFF_SESSION_KEY, payload);
    sessionStorage.removeItem(STAFF_SESSION_KEY);
  } else {
    sessionStorage.setItem(STAFF_SESSION_KEY, payload);
    localStorage.removeItem(STAFF_SESSION_KEY);
  }
}

export function clearStaffSession(): void {
  localStorage.removeItem(STAFF_SESSION_KEY);
  sessionStorage.removeItem(STAFF_SESSION_KEY);
}

export function restoreStaffSession(): StaffAuthSession | null {
  return getStoredSession();
}

http.interceptors.request.use((config) => {
  const session = getStoredSession();
  if (session?.token) {
    config.headers.Authorization = `Bearer ${session.token}`;
  }
  return config;
});

// A 401 outside the auth endpoints means the stored token is no longer valid
// (server restarted, session revoked, or expired server-side). Drop the stale
// session and let the app return to the sign-in screen instead of rendering
// every workspace as a failed request.
http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = String(error.config?.url || '');
      const isAuthEndpoint =
        url.includes('/auth/') || url.includes('/login') || url.includes('login') || url.includes('password');
      if (!isAuthEndpoint) {
        clearStaffSession();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('xyratech:staff-session-expired'));
        }
      }
    }
    return Promise.reject(error);
  }
);

const ALLOW_OFFLINE_DEV_FALLBACK = import.meta.env.DEV;

function isNetworkUnavailable(err: unknown): boolean {
  if (!ALLOW_OFFLINE_DEV_FALLBACK) return false;
  if (!axios.isAxiosError(err)) return false;
  if (err.response?.status === 503) return false;
  return (
    !err.response ||
    err.code === 'ECONNABORTED' ||
    err.response.status === 502 ||
    err.response.status === 504 ||
    (err.response.status === 500 && !err.response.data?.message)
  );
}

function throwApiError(err: unknown, fallbackMessage: string): never {
  if (axios.isAxiosError(err) && err.response?.data?.message) {
    throw new Error(String(err.response.data.message));
  }
  throw new Error(fallbackMessage);
}

function findOfflineStaff(identifier: string): InternalStaffAccount | undefined {
  const q = identifier.trim().toLowerCase();
  return offlineStaffStore.accounts.find(
    (a) =>
      a.user.email.toLowerCase() === q ||
      a.user.mobile.toLowerCase() === q ||
      a.user.username.toLowerCase() === q ||
      a.user.employeeId.toLowerCase() === q
  );
}

function requireOfflineStaff(): StaffUser {
  const session = getStoredSession();
  if (!session) throw new Error('Staff session expired. Please sign in again.');
  const user =
    offlineStaffStore.accounts.find((a) => a.user.id === session.user.id)?.user || session.user;
  if (user.accountStatus !== 'ACTIVE') {
    throw new Error('Account suspended or inactive.');
  }
  return user;
}

export const staffApi = {
  async login(
    identifier: string,
    password: string,
    rememberMe: boolean,
    selectedRole?: StaffTopRole
  ): Promise<StaffAuthSession> {
    try {
      const res = await http.post('/auth/login', {
        identifier,
        password,
        rememberMe,
        ...(selectedRole ? { selectedRole } : {}),
      });
      return res.data.data as StaffAuthSession;
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        throwApiError(err, 'Invalid staff credentials');
      }
      const q = identifier.trim().toLowerCase();
      const matched = offlineStaffStore.accounts.filter(
        (a) =>
          a.user.email.toLowerCase() === q ||
          a.user.mobile.toLowerCase() === q ||
          a.user.username.toLowerCase() === q ||
          a.user.employeeId.toLowerCase() === q
      );
      const pwOk = matched.filter((a) => a.password === password);
      if (matched.length === 0 || pwOk.length === 0) {
        throw new Error('Invalid staff credentials. Verify username/email/mobile and password.');
      }
      const acc = selectedRole ? pwOk.find((a) => a.user.role === selectedRole) : pwOk[0];
      if (!acc && selectedRole) {
        throw new Error(`The selected login role (${selectedRole}) is not assigned to this account.`);
      }
      const target = acc!;
      if (target.user.accountStatus !== 'ACTIVE') {
        throw new Error('Account suspended or inactive. Please contact School Administration.');
      }
      const ttlMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 10 * 60 * 60 * 1000;
      return {
        token: `offline-staff-${target.user.id}-${Date.now()}`,
        expiresAt: new Date(Date.now() + ttlMs).toISOString(),
        rememberMe,
        user: target.user,
      };
    }
  },

  async logout(): Promise<void> {
    try {
      await http.post('/auth/logout');
    } catch {
      // Ignore offline logout failure
    } finally {
      clearStaffSession();
    }
  },

  async requestPasswordReset(identifier: string) {
    try {
      const res = await http.post('/auth/forgot-password', { identifier });
      return res.data.data as { maskedContact: string; devVerificationCodeHint?: string };
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Unable to initiate password reset');
      const acc = findOfflineStaff(identifier);
      if (!acc) throw new Error('No School Staff account matched that identifier.');
      offlineStaffStore.resetChallenges.set(identifier.toLowerCase(), {
        userId: acc.user.id,
        otp: '482910',
        verified: false,
      });
      return {
        maskedContact: acc.user.email.replace(/(^.).*(@.*$)/, '$1***$2'),
        devVerificationCodeHint: '482910',
      };
    }
  },

  async verifyResetOtp(identifier: string, otp: string) {
    try {
      await http.post('/auth/verify-otp', { identifier, otp });
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Invalid OTP');
      const ch = offlineStaffStore.resetChallenges.get(identifier.toLowerCase());
      if (!ch || ch.otp !== otp) throw new Error('Invalid verification code');
      ch.verified = true;
    }
  },

  async resetPassword(identifier: string, otp: string, newPassword: string) {
    try {
      await http.post('/auth/reset-password', { identifier, otp, newPassword });
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Unable to reset password');
      const ch = offlineStaffStore.resetChallenges.get(identifier.toLowerCase());
      if (!ch || !ch.verified || ch.otp !== otp) throw new Error('Account verification required');
      const acc = offlineStaffStore.accounts.find((a) => a.user.id === ch.userId);
      if (acc) acc.password = newPassword;
      offlineStaffStore.resetChallenges.delete(identifier.toLowerCase());
    }
  },

  // Principal
  async getPrincipalDashboard(): Promise<PrincipalDashboardBundle> {
    try {
      const res = await http.get('/principal/dashboard');
      return res.data.data as PrincipalDashboardBundle;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load Principal dashboard');
      const staff = requireOfflineStaff();
      if (staff.role !== 'PRINCIPAL') throw new Error('Restricted to Principal accounts.');
      const classesOverview = buildAssignedClassSummaries(
        staff,
        offlineStaffStore.students,
        offlineStaffStore.classAttendance,
        offlineStaffStore.subjects
      );
      const totalPresent = classesOverview.reduce((s, c) => s + c.presentToday, 0);
      const totalStudents = Object.keys(offlineStaffStore.students).length;
      return {
        totalTeachers: offlineStaffStore.accounts.filter((a) => a.user.role === 'TEACHER').length,
        totalStudents,
        totalClassSections: CLASS_SECTION_CONFIGS.length,
        overallAttendanceToday:
          totalStudents > 0 ? Math.round((totalPresent / totalStudents) * 100) : 0,
        pendingMarksApprovals: offlineStaffStore.exams.filter(
          (e) => e.status === 'Submitted for Approval'
        ),
        pendingCorrectionRequests: offlineStaffStore.correctionRequests.filter(
          (c) => c.status === 'Pending'
        ),
        classesOverview,
        recentAnnouncements: offlineStaffStore.announcements.slice(0, 4),
        upcomingEvents: offlineStaffStore.events.slice(0, 4),
        teacherRoster: offlineStaffStore.accounts
          .filter((a) => a.user.role === 'TEACHER')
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
    }
  },

  async approveExamMarks(examId: string): Promise<TeacherExamAssignment> {
    try {
      const res = await http.post(`/principal/examinations/${examId}/approve`);
      return res.data.data as TeacherExamAssignment;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Approval failed');
      const staff = requireOfflineStaff();
      if (staff.role !== 'PRINCIPAL') throw new Error('Principal approval required.');
      const exam = offlineStaffStore.exams.find((e) => e.id === examId);
      if (!exam || exam.status !== 'Submitted for Approval') {
        throw new Error('Examination marks are not awaiting approval.');
      }
      exam.status = 'Results Published';
      exam.approvedBy = `${staff.fullName} (Principal)`;
      exam.approvedAt = new Date().toISOString();
      return exam;
    }
  },

  async resolveCorrectionRequest(
    requestId: string,
    decision: 'Approved' | 'Rejected'
  ): Promise<AttendanceCorrectionRequest> {
    try {
      const res = await http.post(`/principal/correction-requests/${requestId}/resolve`, {
        decision,
      });
      return res.data.data as AttendanceCorrectionRequest;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to resolve request');
      const staff = requireOfflineStaff();
      if (staff.role !== 'PRINCIPAL') throw new Error('Principal approval required.');
      const corr = offlineStaffStore.correctionRequests.find((c) => c.id === requestId);
      if (!corr) throw new Error('Correction request not found');
      corr.status = decision;
      corr.reviewedBy = staff.fullName;
      corr.reviewedAt = new Date().toISOString();
      if (decision === 'Approved') {
        const rec = offlineStaffStore.classAttendance.find(
          (a) => a.classSectionId === corr.classSectionId && a.date === corr.date
        );
        const row = rec?.entries.find((e) => e.studentId === corr.studentId);
        if (row) row.status = corr.requestedStatus;
      }
      return corr;
    }
  },

  // Teacher
  async getTeacherDashboard(): Promise<TeacherDashboardBundle> {
    try {
      const res = await http.get('/teacher/dashboard');
      return res.data.data as TeacherDashboardBundle;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load Teacher dashboard');
      const staff = requireOfflineStaff();
      const tt = offlineStaffStore.timetables[staff.employeeId] || [];
      return buildTeacherDashboardData(
        staff,
        offlineStaffStore.students,
        offlineStaffStore.classAttendance,
        offlineStaffStore.subjects,
        tt,
        offlineStaffStore.assignments,
        offlineStaffStore.submissions,
        offlineStaffStore.exams,
        offlineStaffStore.activities
      );
    }
  },

  async getClasses(): Promise<AssignedClassSummary[]> {
    try {
      const res = await http.get('/teacher/classes');
      return res.data.data as AssignedClassSummary[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load classes');
      const staff = requireOfflineStaff();
      return buildAssignedClassSummaries(
        staff,
        offlineStaffStore.students,
        offlineStaffStore.classAttendance,
        offlineStaffStore.subjects
      );
    }
  },

  async getSubjects(): Promise<TeacherSubjectAssignment[]> {
    try {
      const res = await http.get('/teacher/subjects');
      return res.data.data as TeacherSubjectAssignment[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load subjects');
      const staff = requireOfflineStaff();
      return offlineStaffStore.subjects.filter(
        (s) =>
          staff.role === 'PRINCIPAL' ||
          staff.permissions.canViewDepartmentOverview ||
          staff.assignedSubjectCodes.includes(s.code)
      );
    }
  },

  async getTimetable(): Promise<TeacherTimetableSlot[]> {
    try {
      const res = await http.get('/teacher/timetable');
      return res.data.data as TeacherTimetableSlot[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load timetable');
      const staff = requireOfflineStaff();
      return offlineStaffStore.timetables[staff.employeeId] || [];
    }
  },

  async getStudents(): Promise<TeacherStudentListItem[]> {
    try {
      const res = await http.get('/teacher/students');
      return res.data.data as TeacherStudentListItem[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load student directory');
      return buildTeacherStudentList(requireOfflineStaff(), offlineStaffStore.students);
    }
  },

  async getStudentProfile(studentId: string): Promise<TeacherPermittedStudentProfile> {
    try {
      const res = await http.get(`/teacher/students/${studentId}`);
      return res.data.data as TeacherPermittedStudentProfile;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Access denied to student profile');
      const staff = requireOfflineStaff();
      const rec = offlineStaffStore.students[studentId];
      if (!rec) throw new Error('Student not found');
      if (!isClassAllowedForStaff(staff, getStudentClassSectionId(rec.profile))) {
        throw new Error('Access denied: student is outside your assigned classes.');
      }
      return projectStudentProfileForTeacher(rec, staff);
    }
  },

  async getAttendanceWorkspace(): Promise<{
    records: ClassAttendanceRecord[];
    correctionRequests: AttendanceCorrectionRequest[];
    students: TeacherStudentListItem[];
  }> {
    try {
      const res = await http.get('/teacher/attendance');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load attendance');
      const staff = requireOfflineStaff();
      return {
        records: offlineStaffStore.classAttendance.filter((r) =>
          isClassAllowedForStaff(staff, r.classSectionId)
        ),
        correctionRequests: offlineStaffStore.correctionRequests.filter((c) =>
          isClassAllowedForStaff(staff, c.classSectionId)
        ),
        students: buildTeacherStudentList(staff, offlineStaffStore.students),
      };
    }
  },

  async submitAttendance(payload: {
    classSectionId: string;
    date: string;
    entries: Array<{ studentId: string; status: TeacherAttendanceMarkStatus; remarks?: string }>;
  }): Promise<ClassAttendanceRecord> {
    try {
      const res = await http.post('/teacher/attendance', payload);
      return res.data.data as ClassAttendanceRecord;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Attendance submission failed');
      const staff = requireOfflineStaff();
      if (!staff.permissions.canMarkAttendance && staff.role !== 'PRINCIPAL') {
        throw new Error('You do not have permission to mark attendance.');
      }
      if (!isClassAllowedForStaff(staff, payload.classSectionId)) {
        throw new Error('Class not assigned to you.');
      }
      if (
        offlineStaffStore.classAttendance.some(
          (r) => r.classSectionId === payload.classSectionId && r.date === payload.date
        )
      ) {
        throw new Error('Attendance already submitted for this class and date.');
      }
      const cfg = CLASS_SECTION_CONFIGS.find((c) => c.classSectionId === payload.classSectionId);
      const created: ClassAttendanceRecord = {
        id: `att-${payload.classSectionId}-${payload.date}-${Date.now()}`,
        classSectionId: payload.classSectionId,
        classLabel: cfg ? `${cfg.className} – Section ${cfg.section}` : payload.classSectionId,
        date: payload.date,
        submittedByEmployeeId: staff.employeeId,
        submittedByName: staff.fullName,
        submittedAt: new Date().toISOString(),
        locked: true,
        entries: payload.entries.map((e) => {
          const s = offlineStaffStore.students[e.studentId];
          return {
            studentId: e.studentId,
            admissionNumber: s.profile.admissionNumber,
            rollNumber: s.profile.rollNumber,
            fullName: s.profile.fullName,
            status: e.status,
            remarks: e.remarks,
          };
        }),
      };
      offlineStaffStore.classAttendance.unshift(created);
      return created;
    }
  },

  async requestAttendanceCorrection(payload: {
    classSectionId: string;
    date: string;
    studentId: string;
    requestedStatus: TeacherAttendanceMarkStatus;
    reason: string;
  }): Promise<AttendanceCorrectionRequest> {
    try {
      const res = await http.post('/teacher/attendance/correction-requests', payload);
      return res.data.data as AttendanceCorrectionRequest;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Correction request failed');
      const staff = requireOfflineStaff();
      if (!staff.permissions.canSubmitAttendanceCorrection && staff.role !== 'PRINCIPAL') {
        throw new Error('Permission required for correction requests.');
      }
      const stu = offlineStaffStore.students[payload.studentId];
      const corr: AttendanceCorrectionRequest = {
        id: `corr-${Date.now()}`,
        classSectionId: payload.classSectionId,
        classLabel: payload.classSectionId,
        date: payload.date,
        studentId: payload.studentId,
        studentName: stu?.profile.fullName || payload.studentId,
        previousStatus: 'ABSENT',
        requestedStatus: payload.requestedStatus,
        reason: payload.reason,
        requestedBy: staff.fullName,
        requestedByEmployeeId: staff.employeeId,
        requestedAt: new Date().toISOString(),
        status: 'Pending',
      };
      offlineStaffStore.correctionRequests.unshift(corr);
      return corr;
    }
  },

  async getAssignmentsWorkspace(): Promise<{
    assignments: TeacherAssignmentItem[];
    submissions: TeacherStudentSubmission[];
  }> {
    try {
      const res = await http.get('/teacher/assignments');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load assignments');
      const staff = requireOfflineStaff();
      const assignments = offlineStaffStore.assignments.filter((a) =>
        isClassAllowedForStaff(staff, a.classSectionId)
      );
      const ids = new Set(assignments.map((a) => a.id));
      return {
        assignments,
        submissions: offlineStaffStore.submissions.filter((s) => ids.has(s.assignmentId)),
      };
    }
  },

  async createAssignment(payload: {
    classSectionId: string;
    subjectCode: string;
    title: string;
    instructions: string;
    assignedDate: string;
    dueDate: string;
    maxMarks: number;
    attachmentName?: string;
    status: 'Draft' | 'Published';
  }) {
    try {
      const res = await http.post('/teacher/assignments', payload);
      return res.data.data as {
        assignment: TeacherAssignmentItem;
        submissions: TeacherStudentSubmission[];
      };
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to create assignment');
      const staff = requireOfflineStaff();
      if (!staff.permissions.canCreateAssignments && staff.role !== 'PRINCIPAL') {
        throw new Error('You do not have permission to create assignments.');
      }
      const roster = Object.values(offlineStaffStore.students).filter(
        (s) => getStudentClassSectionId(s.profile) === payload.classSectionId
      );
      const id = `ta-${Date.now()}`;
      const subj = offlineStaffStore.subjects.find((s) => s.code === payload.subjectCode);
      const item: TeacherAssignmentItem = {
        id,
        title: payload.title,
        classSectionId: payload.classSectionId,
        classLabel: payload.classSectionId,
        subjectCode: payload.subjectCode,
        subjectName: subj?.name || payload.subjectCode,
        instructions: payload.instructions,
        assignedDate: payload.assignedDate,
        dueDate: payload.dueDate,
        maxMarks: payload.maxMarks,
        status: payload.status,
        createdByEmployeeId: staff.employeeId,
        createdByName: staff.fullName,
        attachments: payload.attachmentName
          ? [{ id: `att-${id}`, fileName: payload.attachmentName, fileType: 'PDF', fileSize: '250 KB' }]
          : [],
        totalStudents: roster.length,
        submittedCount: 0,
        pendingCount: roster.length,
        evaluatedCount: 0,
        overdueCount: 0,
      };
      offlineStaffStore.assignments.unshift(item);
      const subs: TeacherStudentSubmission[] = roster.map((s) => ({
        id: `sub-${id}-${s.profile.studentId}`,
        assignmentId: id,
        assignmentTitle: item.title,
        classSectionId: item.classSectionId,
        subjectName: item.subjectName,
        dueDate: item.dueDate,
        studentId: s.profile.studentId,
        admissionNumber: s.profile.admissionNumber,
        rollNumber: s.profile.rollNumber,
        studentName: s.profile.fullName,
        submissionStatus: 'Pending',
        evaluationStatus: 'Not Submitted',
        maxMarks: item.maxMarks,
      }));
      offlineStaffStore.submissions.unshift(...subs);
      return { assignment: item, submissions: subs };
    }
  },

  async updateAssignment(
    assignmentId: string,
    payload: Partial<Pick<TeacherAssignmentItem, 'title' | 'instructions' | 'dueDate' | 'status'>>
  ): Promise<TeacherAssignmentItem> {
    try {
      const res = await http.patch(`/teacher/assignments/${assignmentId}`, payload);
      return res.data.data as TeacherAssignmentItem;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to update assignment');
      const item = offlineStaffStore.assignments.find((a) => a.id === assignmentId);
      if (!item) throw new Error('Assignment not found');
      Object.assign(item, payload);
      return item;
    }
  },

  async evaluateSubmission(
    assignmentId: string,
    submissionId: string,
    payload: {
      obtainedMarks: number;
      grade?: string;
      teacherFeedback: string;
      action: 'Evaluated' | 'Returned';
    }
  ): Promise<TeacherStudentSubmission> {
    try {
      const res = await http.post(
        `/teacher/assignments/${assignmentId}/submissions/${submissionId}/evaluate`,
        payload
      );
      return res.data.data as TeacherStudentSubmission;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to evaluate submission');
      const staff = requireOfflineStaff();
      if (!staff.permissions.canEvaluateAssignments && staff.role !== 'PRINCIPAL') {
        throw new Error('Permission required to evaluate submissions.');
      }
      const sub = offlineStaffStore.submissions.find((s) => s.id === submissionId);
      if (!sub) throw new Error('Submission not found');
      if (payload.obtainedMarks < 0 || payload.obtainedMarks > sub.maxMarks) {
        throw new Error(`Marks must be between 0 and ${sub.maxMarks}`);
      }
      sub.evaluationStatus = payload.action;
      sub.obtainedMarks = payload.obtainedMarks;
      sub.grade =
        payload.grade ||
        computeSchoolGrade(Math.round((payload.obtainedMarks / sub.maxMarks) * 100)).grade;
      sub.teacherFeedback = payload.teacherFeedback;
      sub.evaluatedBy = staff.fullName;
      sub.evaluatedAt = new Date().toISOString();
      return sub;
    }
  },

  async getExaminations(): Promise<TeacherExamAssignment[]> {
    try {
      const res = await http.get('/teacher/examinations');
      return res.data.data as TeacherExamAssignment[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load examinations');
      const staff = requireOfflineStaff();
      return offlineStaffStore.exams.filter(
        (ex) =>
          isClassAllowedForStaff(staff, ex.classSectionId) &&
          (staff.role === 'PRINCIPAL' ||
            staff.permissions.canViewDepartmentOverview ||
            staff.assignedSubjectCodes.includes(ex.subjectCode))
      );
    }
  },

  async saveExamMarks(
    examId: string,
    payload: {
      action: 'draft' | 'submit';
      rows: Array<{
        studentId: string;
        theoryObtained: number | null;
        practicalObtained: number | null;
        internalObtained: number | null;
        remarks: string;
      }>;
    }
  ): Promise<TeacherExamAssignment> {
    try {
      const res = await http.post(`/teacher/examinations/${examId}/marks`, payload);
      return res.data.data as TeacherExamAssignment;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Marks save failed');
      const staff = requireOfflineStaff();
      if (!staff.permissions.canEnterMarks && staff.role !== 'PRINCIPAL') {
        throw new Error('You do not have permission to enter marks.');
      }
      const exam = offlineStaffStore.exams.find((e) => e.id === examId);
      if (!exam) throw new Error('Exam not found');
      if (exam.status === 'Submitted for Approval' || exam.status === 'Results Published') {
        throw new Error('Marks entry is locked after submission.');
      }
      const updatedRows: ExamMarkRow[] = exam.rows.map((r) => {
        const inc = payload.rows.find((x) => x.studentId === r.studentId)!;
        const t = inc.theoryObtained;
        const p = inc.practicalObtained;
        const i = inc.internalObtained;
        if (
          (t !== null && (t < 0 || t > r.theoryMax)) ||
          (p !== null && (p < 0 || p > r.practicalMax)) ||
          (i !== null && (i < 0 || i > r.internalMax))
        ) {
          throw new Error(`Invalid mark bounds for ${r.studentName}.`);
        }
        if (payload.action === 'submit' && (t === null || p === null || i === null)) {
          throw new Error(`Incomplete marks for ${r.studentName}.`);
        }
        const total = (t ?? 0) + (p ?? 0) + (i ?? 0);
        const pct = Number(((total / r.totalMax) * 100).toFixed(1));
        return {
          ...r,
          theoryObtained: t,
          practicalObtained: p,
          internalObtained: i,
          totalObtained: total,
          percentage: pct,
          grade: t !== null && p !== null && i !== null ? computeSchoolGrade(pct).grade : 'Pending',
          remarks: inc.remarks,
        };
      });
      exam.rows = updatedRows;
      exam.status = payload.action === 'submit' ? 'Submitted for Approval' : 'Marks Draft';
      return exam;
    }
  },

  async getPerformance(): Promise<StudentPerformanceAnalytics> {
    try {
      const res = await http.get('/teacher/performance');
      return res.data.data as StudentPerformanceAnalytics;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load performance data');
      return buildPerformanceAnalytics(
        requireOfflineStaff(),
        offlineStaffStore.students,
        offlineStaffStore.classAttendance,
        offlineStaffStore.subjects,
        offlineStaffStore.submissions
      );
    }
  },

  async getAnnouncements(): Promise<StaffAnnouncementItem[]> {
    try {
      const res = await http.get('/teacher/announcements');
      return res.data.data as StaffAnnouncementItem[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load announcements');
      requireOfflineStaff();
      return offlineStaffStore.announcements;
    }
  },

  async createAnnouncement(payload: {
    title: string;
    category: StaffAnnouncementItem['category'];
    priority: StaffAnnouncementItem['priority'];
    targetAudience: 'ALL' | 'PARENT' | 'STUDENT';
    expiryDate?: string;
    content: string;
    attachmentName?: string;
  }): Promise<StaffAnnouncementItem> {
    try {
      const res = await http.post('/teacher/announcements', payload);
      return res.data.data as StaffAnnouncementItem;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to publish announcement');
      const staff = requireOfflineStaff();
      if (!staff.permissions.canPublishAnnouncements && staff.role !== 'PRINCIPAL') {
        throw new Error('Your role does not permit publishing school announcements.');
      }
      const item: StaffAnnouncementItem = {
        id: `ann-${Date.now()}`,
        title: payload.title,
        category: payload.category,
        priority: payload.priority,
        targetAudience: payload.targetAudience,
        expiryDate: payload.expiryDate,
        attachmentName: payload.attachmentName,
        publishedAt: new Date().toISOString(),
        publishedBy: `${staff.fullName} (${staff.designation})`,
        isRead: true,
        content: payload.content,
      };
      offlineStaffStore.announcements.unshift(item);
      return item;
    }
  },

  async toggleAnnouncementRead(id: string, isRead: boolean): Promise<StaffAnnouncementItem> {
    try {
      const res = await http.patch(`/teacher/announcements/${id}/read`, { isRead });
      return res.data.data as StaffAnnouncementItem;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to update notice');
      const a = offlineStaffStore.announcements.find((x) => x.id === id);
      if (!a) throw new Error('Announcement not found');
      a.isRead = isRead;
      return a;
    }
  },

  async getCommunications(): Promise<{
    threads: TeacherCommunicationThread[];
    parents: TeacherParentOption[];
  }> {
    try {
      const res = await http.get('/teacher/communication');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Access restricted');
      const staff = requireOfflineStaff();
      if (!staff.permissions.canCommunicateWithParents && staff.role !== 'PRINCIPAL') {
        throw new Error('You do not have permission for Parent Communication.');
      }
      return {
        threads: offlineStaffStore.communications.filter((c) =>
          isClassAllowedForStaff(staff, c.classSectionId)
        ),
        parents: buildTeacherParentOptions(staff, offlineStaffStore.students),
      };
    }
  },

  async sendParentCommunication(payload: {
    studentId: string;
    category: TeacherCommunicationThread['category'];
    subject: string;
    body: string;
  }): Promise<TeacherCommunicationThread> {
    try {
      const res = await http.post('/teacher/communication', payload);
      return res.data.data as TeacherCommunicationThread;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to send message');
      const staff = requireOfflineStaff();
      if (!staff.permissions.canCommunicateWithParents && staff.role !== 'PRINCIPAL') {
        throw new Error('Permission denied.');
      }
      const stu = offlineStaffStore.students[payload.studentId];
      if (!stu) throw new Error('Student not found');
      const item: TeacherCommunicationThread = {
        id: `tcomm-${Date.now()}`,
        studentId: payload.studentId,
        studentName: stu.profile.fullName,
        classSectionId: getStudentClassSectionId(stu.profile),
        category: payload.category,
        date: new Date().toISOString(),
        senderName: staff.fullName,
        senderRole: staff.designation,
        recipientName: `${stu.profile.parents.fatherName} (Parent)`,
        channel: 'Portal Message',
        subject: payload.subject,
        body: payload.body,
        deliveryStatus: 'Sent',
      };
      offlineStaffStore.communications.unshift(item);
      return item;
    }
  },

  async getNotifications(): Promise<TeacherNotificationItem[]> {
    try {
      const res = await http.get('/teacher/notifications');
      return res.data.data as TeacherNotificationItem[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load notifications');
      const staff = requireOfflineStaff();
      return offlineStaffStore.notifications.filter(
        (n) => !n.recipientEmployeeId || n.recipientEmployeeId === staff.employeeId
      );
    }
  },

  async markNotificationRead(id: string): Promise<void> {
    try {
      await http.patch(`/teacher/notifications/${id}/read`);
    } catch {
      const n = offlineStaffStore.notifications.find((x) => x.id === id);
      if (n) n.isRead = true;
    }
  },

  async markAllNotificationsRead(): Promise<void> {
    try {
      await http.post('/teacher/notifications/mark-all-read');
    } catch {
      const staff = requireOfflineStaff();
      for (const n of offlineStaffStore.notifications) {
        if (!n.recipientEmployeeId || n.recipientEmployeeId === staff.employeeId) {
          n.isRead = true;
        }
      }
    }
  },

  async getEvents(): Promise<SchoolEventItem[]> {
    try {
      const res = await http.get('/teacher/events');
      return res.data.data as SchoolEventItem[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load events');
      requireOfflineStaff();
      return offlineStaffStore.events;
    }
  },

  async getResources(): Promise<TeacherLearningResource[]> {
    try {
      const res = await http.get('/teacher/resources');
      return res.data.data as TeacherLearningResource[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load learning resources');
      const staff = requireOfflineStaff();
      return offlineStaffStore.resources.filter(
        (r) =>
          isClassAllowedForStaff(staff, r.classSectionId) &&
          (staff.role === 'PRINCIPAL' ||
            staff.permissions.canViewDepartmentOverview ||
            staff.assignedSubjectCodes.includes(r.subjectCode))
      );
    }
  },

  async updateProfile(payload: { mobile?: string; qualification?: string }): Promise<StaffUser> {
    try {
      const res = await http.patch('/teacher/profile', payload);
      return res.data.data as StaffUser;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to update profile');
      const staff = requireOfflineStaff();
      if (payload.mobile) staff.mobile = payload.mobile;
      if (payload.qualification) staff.qualification = payload.qualification;
      return { ...staff };
    }
  },

  async updateSettings(payload: Partial<StaffPreferences>): Promise<StaffUser> {
    try {
      const res = await http.patch('/teacher/settings', payload);
      return res.data.data as StaffUser;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to save preferences');
      const staff = requireOfflineStaff();
      staff.preferences = { ...staff.preferences, ...payload };
      return { ...staff };
    }
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    try {
      await http.post('/teacher/change-password', { currentPassword, newPassword });
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to update password');
      const staff = requireOfflineStaff();
      const acc = offlineStaffStore.accounts.find((a) => a.user.id === staff.id);
      if (!acc || acc.password !== currentPassword) {
        throw new Error('Current password is incorrect');
      }
      acc.password = newPassword;
    }
  },

  // --------------------------------------------------------------------------
  // Extended Teacher, Class Teacher, Leave, Lesson Plan & Remarks APIs
  // --------------------------------------------------------------------------
  async getAssignmentsHistory(): Promise<{
    all: StaffAssignmentRecord[];
    active: StaffAssignmentRecord[];
  }> {
    try {
      const res = await http.get('/teacher/assignments-history');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load assignments history');
      const staff = requireOfflineStaff();
      return {
        all: offlineStaffStore.staffAssignments.filter(
          (a) => a.schoolId === staff.schoolId && a.employeeId === staff.employeeId
        ),
        active: resolveActiveStaffAssignments(
          staff.employeeId,
          staff.schoolId,
          offlineStaffStore.staffAssignments
        ),
      };
    }
  },

  async getLessonPlans(): Promise<LessonPlanItem[]> {
    try {
      const res = await http.get('/teacher/lesson-plans');
      return res.data.data as LessonPlanItem[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load lesson plans');
      const staff = requireOfflineStaff();
      return offlineStaffStore.lessonPlans.filter(
        (lp) =>
          lp.schoolId === staff.schoolId &&
          (staff.role === 'PRINCIPAL' ||
            staff.role === 'HOD' ||
            lp.teacherEmployeeId === staff.employeeId ||
            staff.assignedSubjectCodes.includes(lp.subjectCode))
      );
    }
  },

  async createLessonPlan(
    payload: Omit<LessonPlanItem, 'id' | 'schoolId' | 'teacherEmployeeId' | 'teacherName'>
  ): Promise<LessonPlanItem> {
    try {
      const res = await http.post('/teacher/lesson-plans', payload);
      return res.data.data as LessonPlanItem;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to save lesson plan');
      const staff = requireOfflineStaff();
      const created: LessonPlanItem = {
        id: `lp-${Date.now()}`,
        schoolId: staff.schoolId,
        teacherEmployeeId: staff.employeeId,
        teacherName: staff.fullName,
        ...payload,
      };
      offlineStaffStore.lessonPlans.unshift(created);
      return created;
    }
  },

  async getStudentRemarks(): Promise<StudentAcademicRemark[]> {
    try {
      const res = await http.get('/teacher/remarks');
      return res.data.data as StudentAcademicRemark[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load academic remarks');
      const staff = requireOfflineStaff();
      return offlineStaffStore.studentRemarks.filter(
        (r) =>
          r.schoolId === staff.schoolId &&
          (staff.role === 'PRINCIPAL' ||
            staff.classTeacherOf === r.classSectionId ||
            staff.assignedClassSections.includes(r.classSectionId))
      );
    }
  },

  async createStudentRemark(payload: {
    studentId: string;
    subjectCode: string;
    subjectName: string;
    category: StudentAcademicRemark['category'];
    requiresAttention: boolean;
    note: string;
  }): Promise<StudentAcademicRemark> {
    try {
      const res = await http.post('/teacher/remarks', payload);
      return res.data.data as StudentAcademicRemark;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to save remark');
      const staff = requireOfflineStaff();
      const stu = offlineStaffStore.students[payload.studentId];
      if (!stu) throw new Error('Student not found');
      const item: StudentAcademicRemark = {
        id: `rem-${Date.now()}`,
        schoolId: staff.schoolId,
        studentName: stu.profile.fullName,
        admissionNumber: stu.profile.admissionNumber,
        classSectionId: getStudentClassSectionId(stu.profile),
        authorEmployeeId: staff.employeeId,
        authorName: staff.fullName,
        createdAt: new Date().toISOString(),
        ...payload,
      };
      offlineStaffStore.studentRemarks.unshift(item);
      return item;
    }
  },

  async getTeacherLeaveWorkspace(): Promise<{
    leaves: StaffLeaveRequest[];
    attendance: TeacherSelfAttendanceRecord[];
  }> {
    try {
      const res = await http.get('/teacher/leave');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load leave & attendance');
      const staff = requireOfflineStaff();
      return {
        leaves: offlineStaffStore.staffLeaveRequests.filter(
          (l) => l.employeeId === staff.employeeId
        ),
        attendance: offlineStaffStore.teacherSelfAttendance.filter(
          (a) => a.employeeId === staff.employeeId
        ),
      };
    }
  },

  async submitLeaveRequest(payload: {
    leaveType: StaffLeaveRequest['leaveType'];
    startDate: string;
    endDate: string;
    reason: string;
  }): Promise<StaffLeaveRequest> {
    try {
      const res = await http.post('/teacher/leave', payload);
      return res.data.data as StaffLeaveRequest;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Leave request failed');
      const staff = requireOfflineStaff();
      const ms = new Date(payload.endDate).getTime() - new Date(payload.startDate).getTime();
      const created: StaffLeaveRequest = {
        id: `leave-${Date.now()}`,
        schoolId: staff.schoolId,
        employeeId: staff.employeeId,
        staffName: staff.fullName,
        department: staff.department,
        role: staff.role,
        ...payload,
        daysCount: Math.max(1, Math.round(ms / 86400000) + 1),
        status: 'Pending',
        submittedAt: new Date().toISOString(),
      };
      offlineStaffStore.staffLeaveRequests.unshift(created);
      return created;
    }
  },

  async checkInSelfAttendance(): Promise<TeacherSelfAttendanceRecord> {
    try {
      const res = await http.post('/teacher/self-attendance/check-in');
      return res.data.data as TeacherSelfAttendanceRecord;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Check-in failed');
      const staff = requireOfflineStaff();
      const rec: TeacherSelfAttendanceRecord = {
        id: `tatt-${Date.now()}`,
        schoolId: staff.schoolId,
        employeeId: staff.employeeId,
        staffName: staff.fullName,
        department: staff.department,
        date: '2026-11-27',
        checkInTime: '07:50 AM',
        status: 'PRESENT',
      };
      offlineStaffStore.teacherSelfAttendance.unshift(rec);
      return rec;
    }
  },

  async getClassTeacherWorkspace(): Promise<ClassTeacherWorkspaceBundle> {
    try {
      const res = await http.get('/teacher/class-teacher/workspace');
      return res.data.data as ClassTeacherWorkspaceBundle;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Class Teacher access restricted');
      const staff = requireOfflineStaff();
      const ws = buildClassTeacherWorkspace(
        staff,
        offlineStaffStore.students,
        offlineStaffStore.classAttendance,
        offlineStaffStore.assignments,
        offlineStaffStore.studentRemarks,
        offlineStaffStore.disciplineRecommendations
      );
      if (!ws) throw new Error('Class Teacher Workspace is restricted to assigned Class Teachers.');
      return ws;
    }
  },

  async updateBasicStudentInfoAsClassTeacher(
    studentId: string,
    payload: {
      primaryLanguage?: string;
      house?: string;
      previousSchool?: string;
      addressLine1?: string;
    }
  ) {
    try {
      const res = await http.patch(`/teacher/class-teacher/students/${studentId}`, payload);
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Student update failed');
      const stu = offlineStaffStore.students[studentId];
      if (!stu) throw new Error('Student not found');
      if (payload.primaryLanguage) stu.profile.primaryLanguage = payload.primaryLanguage;
      if (payload.house) stu.profile.house = payload.house;
      if (payload.previousSchool !== undefined) stu.profile.previousSchool = payload.previousSchool;
      if (payload.addressLine1) stu.profile.address.line1 = payload.addressLine1;
      return stu.profile;
    }
  },

  async submitDisciplineRecommendation(payload: {
    studentId: string;
    severity: DisciplineRecommendation['severity'];
    summary: string;
    actionRequested: string;
  }): Promise<DisciplineRecommendation> {
    try {
      const res = await http.post('/teacher/class-teacher/discipline', payload);
      return res.data.data as DisciplineRecommendation;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to submit recommendation');
      const staff = requireOfflineStaff();
      const stu = offlineStaffStore.students[payload.studentId];
      const item: DisciplineRecommendation = {
        id: `disc-${Date.now()}`,
        schoolId: staff.schoolId,
        studentName: stu?.profile.fullName || payload.studentId,
        admissionNumber: stu?.profile.admissionNumber || payload.studentId,
        classSectionId: stu ? getStudentClassSectionId(stu.profile) : staff.classTeacherOf || '8-A',
        recommendedByEmployeeId: staff.employeeId,
        recommendedByName: staff.fullName,
        ...payload,
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };
      offlineStaffStore.disciplineRecommendations.unshift(item);
      return item;
    }
  },

  // --------------------------------------------------------------------------
  // HOD Portal APIs
  // --------------------------------------------------------------------------
  async getHodDashboard(): Promise<HodDashboardBundle> {
    try {
      const res = await http.get('/hod/dashboard');
      return res.data.data as HodDashboardBundle;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'HOD access denied');
      const hod = requireOfflineStaff();
      if (hod.role !== 'HOD' && hod.role !== 'PRINCIPAL') {
        throw new Error('Access denied. HOD role required.');
      }
      return buildHodDashboardData({
        hod,
        accounts: offlineStaffStore.accounts,
        students: offlineStaffStore.students,
        attendanceRecords: offlineStaffStore.classAttendance,
        subjects: offlineStaffStore.subjects,
        timetables: offlineStaffStore.timetables,
        assignments: offlineStaffStore.assignments,
        submissions: offlineStaffStore.submissions,
        exams: offlineStaffStore.exams,
        leaveRequests: offlineStaffStore.staffLeaveRequests,
        correctionRequests: offlineStaffStore.correctionRequests,
        selfAttendance: offlineStaffStore.teacherSelfAttendance,
        remarks: offlineStaffStore.studentRemarks,
        announcements: offlineStaffStore.announcements,
        activities: offlineStaffStore.activities,
      });
    }
  },

  async getHodDepartmentStudents(): Promise<DepartmentStudentRecordView[]> {
    try {
      const res = await http.get('/hod/department/students');
      return res.data.data as DepartmentStudentRecordView[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load department students');
      const hod = requireOfflineStaff();
      return buildDepartmentStudentMonitoring(
        hod.managedDepartment || hod.department,
        hod.schoolId,
        offlineStaffStore.students,
        offlineStaffStore.subjects,
        offlineStaffStore.studentRemarks
      );
    }
  },

  async getHodDepartmentTimetable(): Promise<
    Array<{
      employeeId: string;
      fullName: string;
      designation: string;
      slots: TeacherTimetableSlot[];
    }>
  > {
    try {
      const res = await http.get('/hod/department/timetable');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load department timetable');
      const hod = requireOfflineStaff();
      const dept = hod.managedDepartment || hod.department;
      return offlineStaffStore.accounts
        .filter((a) => hod.role === 'PRINCIPAL' || a.user.department.toLowerCase() === dept.toLowerCase())
        .map((a) => ({
          employeeId: a.user.employeeId,
          fullName: a.user.fullName,
          designation: a.user.designation,
          slots: offlineStaffStore.timetables[a.user.employeeId] || [],
        }));
    }
  },

  async returnMarksForCorrection(examId: string, reason: string): Promise<TeacherExamAssignment> {
    try {
      const res = await http.post(`/hod/examinations/${examId}/return`, { reason });
      return res.data.data as TeacherExamAssignment;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Unable to return marks');
      const hod = requireOfflineStaff();
      const exam = offlineStaffStore.exams.find((e) => e.id === examId);
      if (!exam) throw new Error('Exam not found');
      exam.status = 'Returned for Correction';
      exam.returnedBy = hod.fullName;
      exam.returnedAt = new Date().toISOString();
      exam.returnReason = reason;
      return exam;
    }
  },

  async sendDepartmentAnnouncement(payload: {
    title: string;
    content: string;
    priority: StaffAnnouncementItem['priority'];
  }): Promise<StaffAnnouncementItem> {
    try {
      const res = await http.post('/hod/department/communication', payload);
      return res.data.data as StaffAnnouncementItem;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to send dept announcement');
      const hod = requireOfflineStaff();
      const dept = hod.managedDepartment || hod.department;
      const item: StaffAnnouncementItem = {
        id: `dann-${Date.now()}`,
        title: `[${dept} Dept] ${payload.title}`,
        category: 'Academic',
        priority: payload.priority,
        targetAudience: 'ALL',
        publishedAt: new Date().toISOString(),
        publishedBy: `${hod.fullName} (HOD — ${dept})`,
        isRead: true,
        content: payload.content,
      };
      offlineStaffStore.announcements.unshift(item);
      return item;
    }
  },

  async resolveDepartmentLeave(
    leaveId: string,
    decision: 'Approved' | 'Rejected',
    comment?: string
  ): Promise<StaffLeaveRequest> {
    try {
      const res = await http.post(`/hod/leave/${leaveId}/resolve`, { decision, comment });
      return res.data.data as StaffLeaveRequest;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to update leave request');
      const hod = requireOfflineStaff();
      const leave = offlineStaffStore.staffLeaveRequests.find((l) => l.id === leaveId);
      if (!leave) throw new Error('Leave request not found');
      leave.status = decision;
      leave.reviewedBy = `${hod.fullName} (${hod.role})`;
      leave.reviewedAt = new Date().toISOString();
      leave.reviewerComment = comment;
      return leave;
    }
  },

  async resolveDepartmentCorrection(
    requestId: string,
    decision: 'Approved' | 'Rejected'
  ): Promise<AttendanceCorrectionRequest> {
    try {
      const res = await http.post(`/hod/correction-requests/${requestId}/resolve`, { decision });
      return res.data.data as AttendanceCorrectionRequest;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to update correction request');
      const hod = requireOfflineStaff();
      const corr = offlineStaffStore.correctionRequests.find((c) => c.id === requestId);
      if (!corr) throw new Error('Correction request not found');
      corr.status = decision;
      corr.reviewedBy = `${hod.fullName} (${hod.role})`;
      corr.reviewedAt = new Date().toISOString();
      return corr;
    }
  },

  async getAuditLogs(): Promise<AuditLogEntry[]> {
    try {
      const res = await http.get('/hod/audit-logs');
      return res.data.data as AuditLogEntry[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to load audit logs');
      const staff = requireOfflineStaff();
      return offlineStaffStore.auditLogs.filter((l) => l.schoolId === staff.schoolId);
    }
  },

  async getPrincipalAssignments(): Promise<{
    assignments: StaffAssignmentRecord[];
    approvalConfig: ApprovalAuthorityConfig;
    auditLogs: AuditLogEntry[];
  }> {
    try {
      const res = await http.get('/principal/assignments');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Principal access required');
      const staff = requireOfflineStaff();
      return {
        assignments: offlineStaffStore.staffAssignments.filter((a) => a.schoolId === staff.schoolId),
        approvalConfig: offlineStaffStore.approvalConfig,
        auditLogs: offlineStaffStore.auditLogs.filter((l) => l.schoolId === staff.schoolId),
      };
    }
  },

  // --------------------------------------------------------------------------
  // Administrative Staff Central Operations APIs
  // --------------------------------------------------------------------------
  async getAdminDashboard(): Promise<AdminDashboardBundle> {
    try {
      const res = await http.get('/admin/dashboard');
      return res.data.data as AdminDashboardBundle;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Administrative access required');
      const adminUser = requireOfflineStaff();
      return buildAdminDashboardBundle({
        adminUser,
        staffAccounts: offlineStaffStore.accounts,
        portalAccounts: offlineStaffStore.portalAccounts,
        students: offlineStaffStore.students,
        classSections: offlineStaffStore.classSections,
        academicYears: offlineStaffStore.academicYears,
        governanceApprovals: offlineStaffStore.governanceApprovals,
        auditLogs: offlineStaffStore.auditLogs,
        announcements: offlineStaffStore.announcements,
      });
    }
  },

  async getAdminAccounts(): Promise<AdminManagedAccountSummary[]> {
    try {
      const res = await http.get('/admin/accounts');
      return res.data.data as AdminManagedAccountSummary[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Permission required to view accounts');
      const user = requireOfflineStaff();
      return buildManagedAccountsList(
        offlineStaffStore.accounts,
        offlineStaffStore.portalAccounts,
        offlineStaffStore.students,
        user.schoolId
      );
    }
  },

  async createAdminAccount(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/admin/accounts', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to create account (requires live backend or account management permission)');
    }
  },

  async toggleAccountStatus(accountId: string, status: 'ACTIVE' | 'SUSPENDED') {
    try {
      const res = await http.patch(`/admin/accounts/${accountId}/status`, { status });
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to update account status');
    }
  },

  async resetManagedPassword(accountId: string, newPassword: string) {
    try {
      const res = await http.post(`/admin/accounts/${accountId}/reset-password`, { newPassword });
      return res.data;
    } catch (err) {
      throwApiError(err, 'Failed to reset password');
    }
  },

  async getAdminStudents(): Promise<
    Array<{
      studentId: string;
      admissionNumber: string;
      fullName: string;
      className: string;
      section: string;
      classSectionId: string;
      status: string;
      pendingBalance: number;
      paidFees: number;
      parents: { fatherName: string; fatherPhone: string; motherName: string };
    }>
  > {
    try {
      const res = await http.get('/admin/students');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Permission required to view school students');
      const user = requireOfflineStaff();
      return Object.values(offlineStaffStore.students)
        .filter((s) => (s.schoolId || 'SCH-XYRA-01') === user.schoolId)
        .map((s) => ({
          ...s.profile,
          classSectionId: getStudentClassSectionId(s.profile),
          pendingBalance: s.fees.pendingBalance,
          paidFees: s.fees.paidFees,
        }));
    }
  },

  async admitStudent(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/admin/students/admit', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to admit student');
    }
  },

  async updateAdminStudent(studentId: string, payload: Record<string, unknown>) {
    try {
      const res = await http.patch(`/admin/students/${studentId}`, payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to update student record');
    }
  },

  async getAdminStaffData(): Promise<{
    staff: StaffUser[];
    assignments: StaffAssignmentRecord[];
    subjects: TeacherSubjectAssignment[];
    classSections: ClassSectionDefinition[];
  }> {
    try {
      const res = await http.get('/admin/staff');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Permission required to view staff directory');
      const user = requireOfflineStaff();
      return {
        staff: offlineStaffStore.accounts
          .filter((a) => a.user.schoolId === user.schoolId)
          .map((a) => a.user),
        assignments: offlineStaffStore.staffAssignments.filter((a) => a.schoolId === user.schoolId),
        subjects: offlineStaffStore.subjects,
        classSections: offlineStaffStore.classSections,
      };
    }
  },

  async createAdminAssignment(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/admin/assignments', payload);
      return res.data;
    } catch (err) {
      throwApiError(err, 'Failed to save staff allocation');
    }
  },

  async getAdminAcademics(): Promise<{
    academicYears: AcademicYearConfig[];
    classSections: ClassSectionDefinition[];
    subjects: TeacherSubjectAssignment[];
    events: SchoolEventItem[];
  }> {
    try {
      const res = await http.get('/admin/academics');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Permission required to view academic setup');
      return {
        academicYears: offlineStaffStore.academicYears,
        classSections: offlineStaffStore.classSections,
        subjects: offlineStaffStore.subjects,
        events: offlineStaffStore.events,
      };
    }
  },

  async createAcademicYear(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/admin/academics/years', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to create academic year');
    }
  },

  async createClassSection(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/admin/academics/classes', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to create class section');
    }
  },

  async createAcademicSubject(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/admin/academics/subjects', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to configure subject');
    }
  },

  async getAdminFees(): Promise<FeeLedgerRow[]> {
    try {
      const res = await http.get('/admin/fees');
      return res.data.data as FeeLedgerRow[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Permission required to access finance ledgers');
      const user = requireOfflineStaff();
      return buildFeeLedgerList(offlineStaffStore.students, user.schoolId);
    }
  },

  async recordFeePayment(
    studentId: string,
    payload: { amount: number; method: string; feeType: string }
  ) {
    try {
      const res = await http.post(`/admin/fees/${studentId}/payment`, payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to record payment');
    }
  },

  async applyFeeConcession(studentId: string, payload: { amount: number; reason: string }) {
    try {
      const res = await http.post(`/admin/fees/${studentId}/concession`, payload);
      return res.data;
    } catch (err) {
      throwApiError(err, 'Failed to process fee concession');
    }
  },

  async getAdminOperations(): Promise<{
    transportRoutes: TransportRouteRecord[];
    libraryCatalog: LibraryBookRecord[];
    certificates: SchoolCertificateRecord[];
  }> {
    try {
      const res = await http.get('/admin/operations');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Permission required to view school operations');
      return {
        transportRoutes: offlineStaffStore.transportRoutes,
        libraryCatalog: offlineStaffStore.libraryCatalog,
        certificates: offlineStaffStore.certificates,
      };
    }
  },

  async issueCertificate(payload: {
    studentId: string;
    certificateType: SchoolCertificateRecord['certificateType'];
  }) {
    try {
      const res = await http.post('/admin/operations/certificates', payload);
      return res.data.data as SchoolCertificateRecord;
    } catch (err) {
      throwApiError(err, 'Failed to issue certificate');
    }
  },

  // --------------------------------------------------------------------------
  // Principal Leadership, Governance Approvals & Operations Portal APIs
  // --------------------------------------------------------------------------
  async getPrincipalExtendedOverview(): Promise<PrincipalExtendedOverview> {
    try {
      const res = await http.get('/principal/extended-overview');
      return res.data.data as PrincipalExtendedOverview;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Principal access required');
      const principal = requireOfflineStaff();
      const dash = await this.getPrincipalDashboard();
      return buildPrincipalExtendedOverview({
        principal,
        dashboard: dash,
        staffAccounts: offlineStaffStore.accounts,
        portalAccounts: offlineStaffStore.portalAccounts,
        students: offlineStaffStore.students,
        subjects: offlineStaffStore.subjects,
        exams: offlineStaffStore.exams,
        leaveRequests: offlineStaffStore.staffLeaveRequests,
        governanceApprovals: offlineStaffStore.governanceApprovals,
        disciplineRecommendations: offlineStaffStore.disciplineRecommendations,
        approvalConfig: offlineStaffStore.approvalConfig,
        auditLogs: offlineStaffStore.auditLogs,
        transportRoutes: offlineStaffStore.transportRoutes,
        libraryCatalog: offlineStaffStore.libraryCatalog,
        certificates: offlineStaffStore.certificates,
      });
    }
  },

  async resolveGovernanceRequest(
    requestId: string,
    decision: 'Approved' | 'Rejected',
    comment?: string
  ): Promise<GovernanceApprovalRequest> {
    try {
      const res = await http.post(`/principal/governance/${requestId}/resolve`, {
        decision,
        comment,
      });
      return res.data.data as GovernanceApprovalRequest;
    } catch (err) {
      throwApiError(err, 'Failed to resolve governance request');
    }
  },

  async updateApprovalConfig(payload: Partial<ApprovalAuthorityConfig>) {
    try {
      const res = await http.patch('/principal/approval-config', payload);
      return res.data.data as ApprovalAuthorityConfig;
    } catch (err) {
      throwApiError(err, 'Failed to update governance policy');
    }
  },

  async resolvePrincipalLeave(leaveId: string, decision: 'Approved' | 'Rejected') {
    try {
      const res = await http.post(`/principal/leave/${leaveId}/resolve`, { decision });
      return res.data.data as StaffLeaveRequest;
    } catch (err) {
      throwApiError(err, 'Failed to resolve leave request');
    }
  },

  async resolveDisciplineRecommendation(id: string, decision: 'Approved' | 'Rejected') {
    try {
      const res = await http.post(`/principal/discipline/${id}/resolve`, { decision });
      return res.data.data as DisciplineRecommendation;
    } catch (err) {
      throwApiError(err, 'Failed to review discipline recommendation');
    }
  },

  async getOperationsDashboard(): Promise<OperationsPortalBundle> {
    try {
      const res = await http.get('/operations/dashboard');
      return res.data.data as OperationsPortalBundle;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Operations access restricted');
      const user = requireOfflineStaff();
      return buildOperationsPortalBundle({
        user,
        students: offlineStaffStore.students,
        libraryCatalog: offlineStaffStore.libraryCatalog,
        transportRoutes: offlineStaffStore.transportRoutes,
        exams: offlineStaffStore.exams,
        announcements: offlineStaffStore.announcements,
        leaveRequests: offlineStaffStore.staffLeaveRequests,
        selfAttendance: offlineStaffStore.teacherSelfAttendance,
        dutyTasks: offlineStaffStore.otherStaffDuties,
        workReports: offlineStaffStore.otherStaffWorkReports,
        designationLogs: offlineStaffStore.designationLogs,
      });
    }
  },

  async updateOtherStaffDuty(
    dutyId: string,
    payload: { status: OtherStaffDutyTask['status']; notes?: string }
  ): Promise<OtherStaffDutyTask> {
    try {
      const res = await http.patch(`/operations/duties/${dutyId}`, payload);
      return res.data.data as OtherStaffDutyTask;
    } catch (err) {
      throwApiError(err, 'Failed to update duty status');
    }
  },

  async submitOtherStaffWorkReport(payload: {
    title: string;
    summary: string;
    issuesNoted?: string;
  }): Promise<OtherStaffWorkReport> {
    try {
      const res = await http.post('/operations/work-reports', payload);
      return res.data.data as OtherStaffWorkReport;
    } catch (err) {
      throwApiError(err, 'Failed to submit work report');
    }
  },

  async createDesignationOperationalLog(payload: {
    category?: string;
    recordType: string;
    subjectOrAsset: string;
    secondaryMeta?: string;
    notes: string;
    status?: DesignationOperationalLog['status'];
  }): Promise<DesignationOperationalLog> {
    try {
      const res = await http.post('/operations/logs', payload);
      return res.data.data as DesignationOperationalLog;
    } catch (err) {
      throwApiError(err, 'Failed to create operational log entry');
    }
  },

  async assignOtherStaffDuty(payload: Record<string, unknown>): Promise<OtherStaffDutyTask> {
    try {
      const res = await http.post('/admin/other-staff/duties', payload);
      return res.data.data as OtherStaffDutyTask;
    } catch (err) {
      throwApiError(err, 'Failed to assign operational duty');
    }
  },

  async toggleLibraryCirculation(
    bookId: string,
    action: 'issue' | 'return',
    borrower?: string
  ): Promise<LibraryBookRecord> {
    try {
      const res = await http.post(`/operations/library/${bookId}/toggle`, { action, borrower });
      return res.data.data as LibraryBookRecord;
    } catch (err) {
      throwApiError(err, 'Failed to update circulation record');
    }
  },

  // --------------------------------------------------------------------------
  // HR, Payroll Processing, Management Final Approval & Self-Service Payslips
  // --------------------------------------------------------------------------
  async getHrPayrollWorkspace(): Promise<HrPayrollWorkspaceBundle> {
    try {
      const res = await http.get('/admin/hr-payroll/workspace');
      return res.data.data as HrPayrollWorkspaceBundle;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'HR & Payroll access restricted');
      const user = requireOfflineStaff();
      return {
        employees: offlineStaffStore.accounts
          .filter((a) => a.user.schoolId === user.schoolId && a.user.role !== 'MANAGEMENT')
          .map((a) => a.user),
        recruitments: offlineStaffStore.recruitments,
        staffAttendance: offlineStaffStore.teacherSelfAttendance,
        leaveRequests: offlineStaffStore.staffLeaveRequests,
        salaryStructures: offlineStaffStore.salaryStructures,
        payrollRuns: offlineStaffStore.payrollRuns,
        payslips: offlineStaffStore.payslips,
      };
    }
  },

  async createRecruitmentOpening(payload: Record<string, unknown>): Promise<RecruitmentOpening> {
    try {
      const res = await http.post('/admin/hr/recruitments', payload);
      return res.data.data as RecruitmentOpening;
    } catch (err) {
      throwApiError(err, 'Failed to save recruitment requisition');
    }
  },

  async updateHrEmployeeRecord(employeeId: string, payload: Record<string, unknown>): Promise<StaffUser> {
    try {
      const res = await http.patch(`/admin/hr/employees/${employeeId}`, payload);
      return res.data.data as StaffUser;
    } catch (err) {
      throwApiError(err, 'Failed to update employee record');
    }
  },

  async updateSalaryStructure(
    employeeId: string,
    payload: Record<string, number>
  ): Promise<EmployeeCompensationStructure> {
    try {
      const res = await http.patch(`/admin/hr/salary-structure/${employeeId}`, payload);
      return res.data.data as EmployeeCompensationStructure;
    } catch (err) {
      throwApiError(err, 'Failed to update salary structure');
    }
  },

  async createPayrollRun(payload: {
    financialYear: string;
    monthLabel: string;
    monthKey: string;
  }): Promise<MonthlyPayrollRun> {
    try {
      const res = await http.post('/admin/hr/payroll/runs', payload);
      return res.data.data as MonthlyPayrollRun;
    } catch (err) {
      throwApiError(err, 'Failed to create monthly payroll batch');
    }
  },

  async adjustPayrollLineItem(
    runId: string,
    payload: { employeeId: string; bonusAllowance: number; otherDeduction: number }
  ): Promise<MonthlyPayrollRun> {
    try {
      const res = await http.patch(`/admin/hr/payroll/${runId}/adjustments`, payload);
      return res.data.data as MonthlyPayrollRun;
    } catch (err) {
      throwApiError(err, 'Failed to update payroll adjustments');
    }
  },

  async submitPayrollForPrincipalReview(runId: string): Promise<MonthlyPayrollRun> {
    try {
      const res = await http.post(`/admin/hr/payroll/${runId}/submit-principal`);
      return res.data.data as MonthlyPayrollRun;
    } catch (err) {
      throwApiError(err, 'Failed to submit payroll for Principal review');
    }
  },

  async reviewPayrollAsPrincipal(
    runId: string,
    decision: 'Forward' | 'Return',
    remarks?: string
  ): Promise<MonthlyPayrollRun> {
    try {
      const res = await http.post(`/principal/payroll/${runId}/review`, { decision, remarks });
      return res.data.data as MonthlyPayrollRun;
    } catch (err) {
      throwApiError(err, 'Principal payroll verification failed');
    }
  },

  async getManagementPayrollWorkspace(): Promise<ManagementPayrollWorkspaceBundle> {
    try {
      const res = await http.get('/management/payroll/workspace');
      return res.data.data as ManagementPayrollWorkspaceBundle;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Management authorization required');
      const user = requireOfflineStaff();
      const runs = offlineStaffStore.payrollRuns.filter((r) => r.schoolId === user.schoolId);
      const pending = runs.filter((r) => r.status === 'Reviewed by Principal');
      return {
        schoolName: user.schoolName,
        pendingApprovalRuns: pending,
        allRuns: runs,
        departmentCostSummary: (pending[0] || runs[0]) ? buildDepartmentCostSummary(pending[0] || runs[0]) : [],
        auditLogs: offlineStaffStore.auditLogs.filter((l) => l.category === 'Payroll' || l.category === 'HR'),
      };
    }
  },

  async decideManagementPayroll(
    runId: string,
    decision: 'Approve' | 'Reject',
    reason?: string
  ): Promise<MonthlyPayrollRun> {
    try {
      const res = await http.post(`/management/payroll/${runId}/decide`, { decision, reason });
      return res.data.data as MonthlyPayrollRun;
    } catch (err) {
      throwApiError(err, 'Management payroll decision failed');
    }
  },

  async disbursePayrollSalaries(runId: string): Promise<MonthlyPayrollRun> {
    try {
      const res = await http.post(`/admin/hr/payroll/${runId}/pay`);
      return res.data.data as MonthlyPayrollRun;
    } catch (err) {
      throwApiError(err, 'Salary payment disbursement failed');
    }
  },

  async generateApprovedPayslips(runId: string): Promise<EmployeePayslipRecord[]> {
    try {
      const res = await http.post(`/admin/hr/payroll/${runId}/generate-payslips`);
      return res.data.data as EmployeePayslipRecord[];
    } catch (err) {
      throwApiError(err, 'Payslip generation failed');
    }
  },

  async getMyPayslips(): Promise<{
    salaryStructure: EmployeeCompensationStructure | null;
    payslips: EmployeePayslipRecord[];
  }> {
    try {
      const res = await http.get('/payroll/my-payslips');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Unable to load confidential payslips');
      const user = requireOfflineStaff();
      return {
        salaryStructure: offlineStaffStore.salaryStructures.find((s) => s.employeeId === user.employeeId) || null,
        payslips: offlineStaffStore.payslips.filter((p) => p.employeeId === user.employeeId),
      };
    }
  },

  // --------------------------------------------------------------------------
  // Centralized Timetable Management, HOD Review, Swaps & Substitutes
  // --------------------------------------------------------------------------
  async getCentralTimetableWorkspace(): Promise<TimetableManagementBundle> {
    try {
      const res = await http.get('/timetable/central/workspace');
      return res.data.data as TimetableManagementBundle;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Unable to load timetable workspace');
      const user = requireOfflineStaff();
      const versions = offlineStaffStore.timetableVersions.filter((v) => v.schoolId === user.schoolId);
      const published = versions.find((v) => v.status === 'Published');
      const draft = versions.find((v) => v.status !== 'Published' && v.status !== 'Archived');
      return {
        versions,
        activeVersionId: (draft || published || versions[0])?.id || '',
        publishedVersionId: published?.id,
        swapRequests: offlineStaffStore.periodSwapRequests,
        substituteAssignments: offlineStaffStore.substituteAssignments,
        teachers: offlineStaffStore.accounts
          .filter((a) => a.user.role === 'TEACHER' || a.user.role === 'HOD' || (a.user.role === 'PRINCIPAL' && a.user.assignedSubjectCodes.length > 0))
          .map((a) => ({
            employeeId: a.user.employeeId,
            fullName: a.user.fullName,
            department: a.user.department,
            designation: a.user.designation,
            role: a.user.role,
            assignedSubjectCodes: a.user.assignedSubjectCodes,
            assignedClassSections: a.user.assignedClassSections,
          })),
        classSections: offlineStaffStore.classSections,
        academicYears: offlineStaffStore.academicYears,
        subjects: offlineStaffStore.subjects,
        notifications: offlineStaffStore.notifications.filter((n) => n.category === 'Timetable'),
      };
    }
  },

  async createTimetableVersion(payload: {
    title: string;
    academicYearId: string;
    mode: 'Regular' | 'Examination / Temporary';
    cloneFromVersionId?: string;
  }): Promise<TimetableVersion> {
    try {
      const res = await http.post('/timetable/central/versions', payload);
      return res.data.data as TimetableVersion;
    } catch (err) {
      throwApiError(err, 'Failed to create timetable version');
    }
  },

  async updateTimetableStructure(versionId: string, structure: Record<string, unknown>): Promise<TimetableVersion> {
    try {
      const res = await http.patch(`/timetable/central/versions/${versionId}/structure`, structure);
      return res.data.data as TimetableVersion;
    } catch (err) {
      throwApiError(err, 'Failed to update timetable structure');
    }
  },

  async updateTimetableAllocations(
    versionId: string,
    allocations: TimetableSubjectAllocation[]
  ): Promise<TimetableVersion> {
    try {
      const res = await http.put(`/timetable/central/versions/${versionId}/allocations`, { allocations });
      return res.data.data as TimetableVersion;
    } catch (err) {
      throwApiError(err, 'Failed to save subject allocations');
    }
  },

  async autoGenerateTimetable(
    versionId: string,
    preserveLocked = false
  ): Promise<{ version: TimetableVersion; impossibleReasons?: string[] }> {
    try {
      const res = await http.post(`/timetable/central/versions/${versionId}/auto-generate`, { preserveLocked });
      return { version: res.data.data as TimetableVersion };
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data?.code === 'IMPOSSIBLE_TIMETABLE_CONSTRAINTS') {
        const d = err.response.data.data;
        if (d?.version) {
          return {
            version: d.version as TimetableVersion,
            impossibleReasons: (d.impossibleReasons || [err.response.data.message]) as string[],
          };
        }
      }
      throwApiError(err, 'Auto-generation failed');
    }
  },

  async mutateTimetableSlot(
    versionId: string,
    payload: {
      action: 'SET' | 'MOVE' | 'TOGGLE_LOCK' | 'CLEAR';
      entryId?: string;
      day?: TimetableDay;
      periodNumber?: number;
      targetDay?: TimetableDay;
      targetPeriodNumber?: number;
      classSectionId?: string;
      classLabel?: string;
      subjectCode?: string;
      subjectName?: string;
      department?: string;
      teacherEmployeeId?: string;
      teacherName?: string;
      room?: string;
      isPractical?: boolean;
      isDoublePeriod?: boolean;
      isLocked?: boolean;
    }
  ): Promise<TimetableVersion> {
    try {
      const res = await http.patch(`/timetable/central/versions/${versionId}/slot`, payload);
      return res.data.data as TimetableVersion;
    } catch (err) {
      throwApiError(err, 'Failed to update timetable slot');
    }
  },

  async submitTimetableForHodReview(versionId: string, allowWithWarnings = false): Promise<TimetableVersion> {
    try {
      const res = await http.post(`/timetable/central/versions/${versionId}/submit-hod`, { allowWithWarnings });
      return res.data.data as TimetableVersion;
    } catch (err) {
      throwApiError(err, 'Failed to submit timetable for HOD review');
    }
  },

  async submitHodTimetableReview(
    versionId: string,
    payload: { department: string; decision: 'Verified' | 'Changes Requested'; comments?: string }
  ): Promise<TimetableVersion> {
    try {
      const res = await http.post(`/timetable/central/versions/${versionId}/hod-review`, payload);
      return res.data.data as TimetableVersion;
    } catch (err) {
      throwApiError(err, 'HOD timetable review failed');
    }
  },

  async publishTimetableVersion(
    versionId: string,
    opts?: { emergencyOverride?: boolean; emergencyNote?: string }
  ): Promise<TimetableVersion> {
    try {
      const res = await http.post(`/timetable/central/versions/${versionId}/publish`, opts || {});
      return res.data.data as TimetableVersion;
    } catch (err) {
      throwApiError(err, 'Failed to publish timetable');
    }
  },

  async emergencyOverrideTimetable(
    versionId: string,
    payload: {
      day: TimetableDay;
      periodNumber: number;
      classSectionId: string;
      subjectCode: string;
      subjectName: string;
      teacherEmployeeId: string;
      teacherName: string;
      room: string;
      reason: string;
    }
  ): Promise<TimetableVersion> {
    try {
      const res = await http.post(`/timetable/central/versions/${versionId}/emergency-override`, payload);
      return res.data.data as TimetableVersion;
    } catch (err) {
      throwApiError(err, 'Emergency timetable override failed');
    }
  },

  async getHodTimetableWorkspace(department?: string): Promise<HodTimetableWorkspaceBundle> {
    try {
      const res = await http.get('/hod/timetable/workspace', { params: department ? { department } : undefined });
      return res.data.data as HodTimetableWorkspaceBundle;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Unable to load HOD timetable workspace');
      const user = requireOfflineStaff();
      const dept = department || user.managedDepartment || user.department;
      const pub = offlineStaffStore.timetableVersions.find((v) => v.status === 'Published');
      const draft = offlineStaffStore.timetableVersions.find((v) => v.status !== 'Published' && v.status !== 'Archived');
      const active = draft || pub;
      return {
        departmentName: dept,
        activeVersion: active,
        publishedVersion: pub,
        myReview: active?.hodReviews.find((r) => r.department.toLowerCase() === dept.toLowerCase()),
        departmentAllocations: (active?.allocations || []).filter((a) => a.department.toLowerCase() === dept.toLowerCase()),
        departmentTeacherSchedules: [],
        departmentConflicts: [],
        departmentSwaps: offlineStaffStore.periodSwapRequests,
        departmentSubstitutes: offlineStaffStore.substituteAssignments,
      };
    }
  },

  async getTeacherTimetableWorkspace(): Promise<TeacherTimetableWorkspaceBundle> {
    try {
      const res = await http.get('/teacher/timetable/workspace');
      return res.data.data as TeacherTimetableWorkspaceBundle;
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Unable to load personal timetable workspace');
      const user = requireOfflineStaff();
      const pub = offlineStaffStore.timetableVersions.find((v) => v.status === 'Published');
      return {
        slots: offlineStaffStore.timetables[user.employeeId] || [],
        publishedVersionTitle: pub?.title,
        publishedVersionNumber: pub?.versionNumber,
        publishedAt: pub?.publishedAt,
        academicYearLabel: user.academicYear,
        substituteDuties: offlineStaffStore.substituteAssignments,
        swapRequests: offlineStaffStore.periodSwapRequests,
        eligibleSwapTargets: (pub?.entries || [])
          .filter((e) => e.teacherEmployeeId !== user.employeeId)
          .map((e) => ({
            teacherEmployeeId: e.teacherEmployeeId,
            teacherName: e.teacherName,
            department: e.department,
            day: e.day,
            periodNumber: e.periodNumber,
            startTime: e.startTime,
            endTime: e.endTime,
            classSectionId: e.classSectionId,
            subjectCode: e.subjectCode,
            subjectName: e.subjectName,
            room: e.room,
          })),
        timetableNotifications: offlineStaffStore.notifications.filter((n) => n.category === 'Timetable'),
      };
    }
  },

  async submitPeriodSwapRequest(payload: {
    classSectionId: string;
    fromDay: TimetableDay;
    fromPeriod: number;
    targetTeacherEmployeeId: string;
    targetDay: TimetableDay;
    targetPeriod: number;
    reason: string;
  }): Promise<PeriodSwapRequest> {
    try {
      const res = await http.post('/teacher/timetable/swaps', payload);
      return res.data.data as PeriodSwapRequest;
    } catch (err) {
      throwApiError(err, 'Failed to submit period swap request');
    }
  },

  async reviewPeriodSwapRequest(
    swapId: string,
    decision: 'Approved' | 'Rejected',
    comment?: string
  ): Promise<PeriodSwapRequest> {
    try {
      const res = await http.post(`/timetable/swaps/${swapId}/review`, { decision, comment });
      return res.data.data as PeriodSwapRequest;
    } catch (err) {
      throwApiError(err, 'Failed to review period swap');
    }
  },

  async findSubstituteCandidates(params: {
    absentTeacherEmployeeId: string;
    day: TimetableDay;
    periodNumber: number;
    date: string;
    department: string;
  }): Promise<SubstituteCandidateOption[]> {
    try {
      const res = await http.get('/timetable/substitutes/candidates', { params });
      return res.data.data as SubstituteCandidateOption[];
    } catch (err) {
      if (!isNetworkUnavailable(err)) throwApiError(err, 'Failed to check candidate availability');
      const pub = offlineStaffStore.timetableVersions.find((v) => v.status === 'Published');
      if (!pub) return [];
      return findSubstituteCandidates({
        version: pub,
        staffAccounts: offlineStaffStore.accounts,
        selfAttendance: offlineStaffStore.teacherSelfAttendance,
        absentTeacherEmployeeId: params.absentTeacherEmployeeId,
        day: params.day,
        periodNumber: params.periodNumber,
        date: params.date,
        subjectDepartment: params.department,
      });
    }
  },

  async assignSubstituteTeacher(payload: {
    date: string;
    day: TimetableDay;
    periodNumber: number;
    classSectionId: string;
    absentTeacherEmployeeId: string;
    substituteTeacherEmployeeId: string;
    reason: string;
  }): Promise<SubstituteAssignmentRecord> {
    try {
      const res = await http.post('/timetable/substitutes', payload);
      return res.data.data as SubstituteAssignmentRecord;
    } catch (err) {
      throwApiError(err, 'Failed to assign substitute teacher');
    }
  },

  // --------------------------------------------------------------------------
  // Central Workflow Engine & Unified My Work
  // --------------------------------------------------------------------------
  async getMyWork(): Promise<{
    pendingApprovals: any[];
    delegatedTasks: any[];
    completedByMe: any[];
    submittedByMe: any[];
    returnedToMe: any[];
    rejectedRequests: any[];
    allSchoolInstances: any[];
    definitions: any[];
    notifications: any[];
  }> {
    try {
      const res = await http.get('/workflow/my-work');
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to load My Work');
    }
  },

  async submitWorkflow(payload: {
    workflowCode: string;
    entityType: string;
    entityId: string;
    title: string;
    summary?: string;
    priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
    department?: string;
    payload?: Record<string, unknown>;
  }) {
    try {
      const res = await http.post('/workflow/instances', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to submit workflow request');
    }
  },

  async getWorkflowDetail(instanceId: string) {
    try {
      const res = await http.get(`/workflow/instances/${encodeURIComponent(instanceId)}`);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to load workflow history');
    }
  },

  async actOnWorkflowTask(
    taskId: string,
    payload: {
      action: 'APPROVE' | 'REJECT' | 'RETURN' | 'DELEGATE';
      reason?: string;
      comment?: string;
      delegateToUserId?: string;
    }
  ) {
    try {
      const res = await http.post(`/workflow/tasks/${encodeURIComponent(taskId)}/act`, payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to process workflow task');
    }
  },

  async withdrawWorkflow(instanceId: string, reason?: string) {
    try {
      const res = await http.post(`/workflow/instances/${encodeURIComponent(instanceId)}/withdraw`, { reason });
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to withdraw workflow request');
    }
  },

  async resubmitWorkflow(instanceId: string, comment?: string) {
    try {
      const res = await http.post(`/workflow/instances/${encodeURIComponent(instanceId)}/resubmit`, { comment });
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to resubmit workflow request');
    }
  },

  // --------------------------------------------------------------------------
  // Admissions CRM & Student 360 Lifecycle
  // --------------------------------------------------------------------------
  async getAdmissionsEnquiries() {
    try {
      const res = await http.get('/admissions/enquiries');
      return res.data.data as { enquiries: any[]; analytics: any };
    } catch (err) {
      throwApiError(err, 'Failed to load admissions enquiries');
    }
  },

  async createAdmissionsEnquiry(payload: {
    studentName: string;
    parentName: string;
    parentPhone: string;
    parentEmail?: string;
    targetClass: string;
    source: 'ONLINE' | 'WALK_IN' | 'PHONE' | 'WEBSITE' | 'REFERRAL';
    priority?: 'LOW' | 'MEDIUM' | 'HIGH';
    counsellorName?: string;
    nextFollowUpDate?: string;
    notes?: string;
    allowDuplicate?: boolean;
  }) {
    try {
      const res = await http.post('/admissions/enquiries', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to create enquiry');
    }
  },

  async updateAdmissionsEnquiry(id: string, payload: Record<string, unknown>) {
    try {
      const res = await http.patch(`/admissions/enquiries/${encodeURIComponent(id)}`, payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to update enquiry');
    }
  },

  async addAdmissionsFollowUp(
    id: string,
    payload: { channel: 'CALL' | 'WALK_IN' | 'EMAIL' | 'WHATSAPP' | 'NOTE'; summary: string; outcome?: string; nextDate?: string }
  ) {
    try {
      const res = await http.post(`/admissions/enquiries/${encodeURIComponent(id)}/followups`, payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to log follow-up');
    }
  },

  async convertAdmissionsEnquiry(
    id: string,
    payload: { classSectionId: string; gender: 'Male' | 'Female' | 'Other'; dateOfBirth: string; bloodGroup: string; annualFeeAmount: number }
  ) {
    try {
      const res = await http.post(`/admissions/enquiries/${encodeURIComponent(id)}/convert`, payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to convert applicant');
    }
  },

  // --------------------------------------------------------------------------
  // Dynamic School Branding & Subscription Entitlements
  // --------------------------------------------------------------------------
  async getSchoolContext() {
    try {
      const res = await http.get('/school-context');
      return res.data.data;
    } catch (err) {
      if (isNetworkUnavailable(err)) return null;
      throwApiError(err, 'Failed to load school context');
    }
  },

  async updateSchoolProfile(payload: Record<string, unknown>) {
    try {
      const res = await http.patch('/school-profile', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to update school branding');
    }
  },

  async updateLanguage(language: 'en' | 'ta'): Promise<{ preferredLanguage: 'en' | 'ta' }> {
    try {
      const res = await http.patch('/account/language', { language });
      return res.data.data;
    } catch {
      return { preferredLanguage: language };
    }
  },

  // --------------------------------------------------------------------------
  // School Onboarding Wizard & Academic Year Rollover
  // --------------------------------------------------------------------------
  async getOnboarding() {
    try {
      const res = await http.get('/admin/onboarding');
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to load school onboarding progress');
    }
  },

  async saveOnboarding(payload: Record<string, unknown>) {
    try {
      const res = await http.put('/admin/onboarding', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to save onboarding progress');
    }
  },

  async previewAcademicRollover(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/admin/academics/rollover/preview', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to preview academic year rollover');
    }
  },

  async confirmAcademicRollover(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/admin/academics/rollover/confirm', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to confirm academic year rollover');
    }
  },

  // --------------------------------------------------------------------------
  // Smart Data Entry: Quick Add, Sections, Guardians, Missing Tracker, Bulk Import, OCR, Parent Reg
  // --------------------------------------------------------------------------
  async quickAddStudent(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/students/quick-add', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Quick Add student failed');
    }
  },

  async searchGuardians(q: string) {
    try {
      const res = await http.get(`/students/guardians/search?q=${encodeURIComponent(q)}`);
      return res.data.data as any[];
    } catch (err) {
      throwApiError(err, 'Failed to search guardians');
    }
  },

  async linkStudentGuardian(studentCode: string, payload: Record<string, unknown>) {
    try {
      const res = await http.post(`/students/${encodeURIComponent(studentCode)}/guardians`, payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to link guardian');
    }
  },

  async getStudentDirectoryStatus(filter = 'ALL') {
    try {
      const res = await http.get(`/students/directory-status?filter=${encodeURIComponent(filter)}`);
      return res.data.data as { students: any[]; summary: any };
    } catch (err) {
      throwApiError(err, 'Failed to load profile completeness tracker');
    }
  },

  async getStudent360(studentCode: string) {
    try {
      const res = await http.get(`/students/360/${encodeURIComponent(studentCode)}`);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to load student 360 profile');
    }
  },

  async updateStudentSection(studentCode: string, sectionKey: string, payload: Record<string, unknown>) {
    try {
      const res = await http.patch(`/students/360/${encodeURIComponent(studentCode)}/sections/${encodeURIComponent(sectionKey)}`, payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to update student profile section');
    }
  },

  async addStudentDocument(studentCode: string, payload: Record<string, unknown>) {
    try {
      const res = await http.post(`/students/360/${encodeURIComponent(studentCode)}/documents`, payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to upload student document');
    }
  },

  async sendMissingProfileReminders(studentCodes: string[], message?: string) {
    try {
      const res = await http.post('/students/missing-reminders', { studentCodes, message });
      return res.data.data as { remindedCount: number };
    } catch (err) {
      throwApiError(err, 'Failed to dispatch reminders');
    }
  },

  async downloadBulkImportTemplate(format: 'csv' | 'xlsx'): Promise<Blob> {
    const res = await http.get(`/admissions/bulk-import/template?format=${format}`, {
      responseType: 'blob',
    });
    return res.data as Blob;
  },

  async previewBulkImport(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/admissions/bulk-import/preview', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to preview bulk import file');
    }
  },

  async commitBulkImport(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/admissions/bulk-import/commit', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to commit bulk import');
    }
  },

  async extractOcrDocument(payload: { fileName: string; mimeType: string; extractedText?: string }) {
    try {
      const res = await http.post('/admissions/ocr-extract', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'OCR extraction request failed');
    }
  },

  async createRegistrationLink(payload: Record<string, unknown>) {
    try {
      const res = await http.post('/admissions/registration-links', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to create parent registration link');
    }
  },

  async getRegistrationLinksAndSubmissions() {
    try {
      const res = await http.get('/admissions/registration-links');
      return res.data.data as { links: any[]; submissions: any[] };
    } catch (err) {
      throwApiError(err, 'Failed to load parent registration submissions');
    }
  },

  async reviewRegistrationSubmission(id: string, payload: { decision: 'APPROVE' | 'REJECT'; reason?: string; classSectionId?: string }) {
    try {
      const res = await http.post(`/admissions/registration-submissions/${encodeURIComponent(id)}/review`, payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to review parent registration');
    }
  },

  // --------------------------------------------------------------------------
  // Workday-Inspired School Module & Workspace Configuration
  // --------------------------------------------------------------------------
  async getFeatureConfig() {
    try {
      const res = await http.get('/admin/feature-config');
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to load modules & workspace configuration');
    }
  },

  async updateSchoolModules(
    updates: Array<{ featureKey: string; enabled: boolean }>,
    reason?: string
  ) {
    try {
      const res = await http.put('/admin/feature-config/modules', { updates, reason });
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to update school modules');
    }
  },

  async createWorkspace(payload: {
    name: string;
    description?: string;
    baseRole: string;
    cloneFromWorkspaceId?: string;
  }) {
    try {
      const res = await http.post('/admin/feature-config/workspaces', payload);
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to create custom workspace');
    }
  },

  async updateWorkspace(
    workspaceId: string,
    payload: Record<string, unknown>,
    reason?: string
  ) {
    try {
      const res = await http.put(`/admin/feature-config/workspaces/${encodeURIComponent(workspaceId)}`, {
        ...payload,
        reason,
      });
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to update workspace configuration');
    }
  },

  async resetWorkspace(workspaceId: string, reason?: string) {
    try {
      const res = await http.post(`/admin/feature-config/workspaces/${encodeURIComponent(workspaceId)}/reset`, {
        reason,
      });
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to restore default workspace');
    }
  },

  async updateUserWorkspacePermissions(
    userId: string,
    payload: Record<string, unknown>,
    reason?: string
  ) {
    try {
      const res = await http.put(`/admin/feature-config/users/${encodeURIComponent(userId)}`, {
        ...payload,
        reason,
      });
      return res.data.data;
    } catch (err) {
      throwApiError(err, 'Failed to update user workspace permissions');
    }
  },
};
