// ==============================================================================
// XyraTech School ERP — Staff, Principal & Teacher Portal Domain Types
// ==============================================================================

import {
  AttendanceDayStatus,
  CommunicationMessage,
  DailyTimetable,
  ExamResultRecord,
  HomeworkAssignment,
  HomeworkAttachment,
  LearningResourceItem,
  PermittedStudentProfile,
  SchoolAnnouncementItem,
  SchoolEventItem,
  StudentEnrollmentStatus,
} from './portal';

export type StaffTopRole =
  | 'PRINCIPAL'
  | 'HOD'
  | 'TEACHER'
  | 'ADMINISTRATIVE_STAFF'
  | 'OTHER_STAFF'
  | 'MANAGEMENT';

export type WorkflowStatus =
  | 'Submitted'
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Returned for Correction'
  | 'Resubmitted';

export type TeacherType =
  | 'CLASS_TEACHER'
  | 'SUBJECT_TEACHER'
  | 'ASSISTANT_TEACHER'
  | 'SENIOR_TEACHER'
  | 'HEAD_OF_DEPARTMENT';

export type StaffAccountStatus = 'ACTIVE' | 'SUSPENDED';

export type AdminDesignation =
  | 'Office Administrator'
  | 'Admission Officer'
  | 'Accountant'
  | 'HR Administrator'
  | 'Payroll Administrator'
  | 'Academic Coordinator'
  | 'System Administrator';

export type OtherStaffCategory =
  | 'Librarian'
  | 'Lab Assistant'
  | 'Driver'
  | 'Transport Attendant'
  | 'School Nurse'
  | 'Security Staff'
  | 'Maintenance Staff'
  | 'Canteen Staff'
  | 'Exam Cell Coordinator'
  | 'Hostel Warden'
  | 'Housekeeping Staff'
  | 'Gardener'
  | 'Electrician'
  | 'Plumber'
  | 'Other Support Staff';

export interface TeacherPermissions {
  canMarkAttendance: boolean;
  canSubmitAttendanceCorrection: boolean;
  canCreateAssignments: boolean;
  canEvaluateAssignments: boolean;
  canEnterMarks: boolean;
  canSubmitMarksForApproval: boolean;
  canPublishAnnouncements: boolean;
  canCommunicateWithParents: boolean;
  canViewParentContact: boolean;
  canViewDepartmentOverview: boolean;
  canApproveDepartmentAttendanceCorrections?: boolean;
  canApproveDepartmentLeave?: boolean;
  canReviewDepartmentMarks?: boolean;
  canReturnDepartmentMarks?: boolean;
  canSendDepartmentAnnouncements?: boolean;
  canEditBasicStudentInfoAsClassTeacher?: boolean;
  canRecommendDiscipline?: boolean;
  canExportReports?: boolean;
  // Granular Administrative Staff Operational Permissions (#5 & #7 Security Rules)
  adminDesignation?: AdminDesignation;
  canManageAccounts?: boolean;
  canResetPasswords?: boolean;
  canManageAdmissions?: boolean;
  canManageStudents?: boolean;
  canManageStaffRecords?: boolean;
  canManageAcademics?: boolean;
  canManageFees?: boolean;
  canApplyFeeDiscounts?: boolean;
  canManageOperations?: boolean;
  canApproveGovernanceRequests?: boolean;
  canManageTimetable?: boolean;
  // HR, Payroll & Management Approval Separation of Duties
  canManageHr?: boolean;
  canPreparePayroll?: boolean;
  canProcessSalaryPayments?: boolean;
  canApproveFinalPayroll?: boolean;
  // Extensible Other Staff Designation-Based Operational Permissions
  otherStaffCategory?: OtherStaffCategory;
  canAccessDutyStudentRoster?: boolean;
  canManageLibraryOps?: boolean;
  canManageLabOps?: boolean;
  canManageTransportDriverOps?: boolean;
  canManageTransportAttendantOps?: boolean;
  canManageMaintenanceOps?: boolean;
  canManageMedicalRoomOps?: boolean;
  canManageSecurityGateOps?: boolean;
  canManageCanteenOps?: boolean;
}

export interface StaffPreferences {
  emailNotifications: boolean;
  smsAlerts: boolean;
  attendanceReminders: boolean;
  assignmentDeadlines: boolean;
  marksReminders: boolean;
  compactDensity: boolean;
}

export interface StaffUser {
  id: string;
  employeeId: string;
  role: StaffTopRole;
  teacherType?: TeacherType;
  designation: string;
  department: string;
  qualification: string;
  joiningDate: string;
  employmentStatus: 'Active' | 'On Leave';
  accountStatus: StaffAccountStatus;
  fullName: string;
  email: string;
  mobile: string;
  username: string;
  avatarUrl?: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  preferredLanguage?: 'en' | 'ta';
  workspaceId?: string;
  workspaceCode?: string;
  workspaceName?: string;
  academicYearId: string;
  academicYear: string;
  departmentId?: string;
  managedDepartment?: string;
  assignedClassSections: string[]; // e.g. ['8-A', '8-B']
  classTeacherOf?: string;
  assignedSubjectCodes: string[];
  departmentScope?: string;
  permissions: TeacherPermissions;
  preferences: StaffPreferences;
}

export interface StaffAuthSession {
  token: string;
  expiresAt: string;
  rememberMe: boolean;
  user: StaffUser;
}

export interface AssignedClassSummary {
  classSectionId: string; // e.g. '8-A'
  className: string;
  section: string;
  academicYear: string;
  roomNumber: string;
  isClassTeacher: boolean;
  subjectNames: string[];
  subjectCodes: string[];
  totalStudents: number;
  attendanceMarkedToday: boolean;
  presentToday: number;
  absentToday: number;
  leaveToday: number;
  halfDayToday: number;
  averagePercentage: number;
}

export interface TeacherSubjectAssignment {
  id: string;
  code: string;
  name: string;
  type: 'Core' | 'Language' | 'Elective' | 'Co-Curricular';
  department: string;
  classSections: string[];
  teacherName: string;
  syllabusProgress: number;
  syllabusUnits: Array<{
    unit: string;
    title: string;
    status: 'Completed' | 'In Progress' | 'Upcoming';
  }>;
  materialCount: number;
}

export interface TeacherTimetableSlot {
  id: string;
  day: DailyTimetable['day'];
  periodNumber: number;
  startTime: string;
  endTime: string;
  isFreePeriod: boolean;
  subjectName?: string;
  subjectCode?: string;
  classSectionId?: string;
  classLabel?: string;
  room?: string;
  status?: 'Completed' | 'Current' | 'Upcoming' | 'Free';
  isSubstitute?: boolean;
  substituteForTeacherName?: string;
  coveredBySubstituteName?: string;
  isDoublePeriod?: boolean;
  isTemporaryOverride?: boolean;
}

export interface TeacherStudentListItem {
  studentId: string;
  admissionNumber: string;
  rollNumber: string;
  fullName: string;
  firstName: string;
  lastName: string;
  classSectionId: string;
  className: string;
  section: string;
  status: StudentEnrollmentStatus;
  attendancePercentage: number;
  academicAverage: number;
  pendingHomeworkCount: number;
  house?: string;
}

export interface TeacherPermittedStudentProfile {
  profile: Omit<PermittedStudentProfile, 'parents'> & {
    parents: {
      fatherName: string;
      motherName: string;
      primaryGuardian: string;
      fatherPhone?: string;
      motherPhone?: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
    };
  };
  canViewParentContact: boolean;
  attendanceSummary: {
    workingDays: number;
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    percentage: number;
  };
  examinations: ExamResultRecord[];
  homework: HomeworkAssignment[];
}

export type TeacherAttendanceMarkStatus = 'PRESENT' | 'ABSENT' | 'LEAVE' | 'HALF_DAY';

export interface ClassAttendanceRow {
  studentId: string;
  admissionNumber: string;
  rollNumber: string;
  fullName: string;
  status: TeacherAttendanceMarkStatus;
  remarks?: string;
}

export interface ClassAttendanceRecord {
  id: string;
  classSectionId: string;
  classLabel: string;
  date: string; // YYYY-MM-DD
  submittedByEmployeeId: string;
  submittedByName: string;
  submittedAt: string;
  locked: boolean;
  entries: ClassAttendanceRow[];
}

export interface AttendanceCorrectionRequest {
  id: string;
  classSectionId: string;
  classLabel: string;
  date: string;
  studentId: string;
  studentName: string;
  previousStatus: TeacherAttendanceMarkStatus | AttendanceDayStatus;
  requestedStatus: TeacherAttendanceMarkStatus;
  reason: string;
  requestedBy: string;
  requestedByEmployeeId: string;
  requestedAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface TeacherAssignmentItem {
  id: string;
  title: string;
  classSectionId: string;
  classLabel: string;
  subjectCode: string;
  subjectName: string;
  instructions: string;
  assignedDate: string;
  dueDate: string;
  maxMarks: number;
  status: 'Draft' | 'Published' | 'Closed';
  createdByEmployeeId: string;
  createdByName: string;
  attachments: HomeworkAttachment[];
  totalStudents: number;
  submittedCount: number;
  pendingCount: number;
  evaluatedCount: number;
  overdueCount: number;
}

export interface TeacherStudentSubmission {
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  classSectionId: string;
  subjectName: string;
  dueDate: string;
  studentId: string;
  admissionNumber: string;
  rollNumber: string;
  studentName: string;
  submissionStatus: 'Pending' | 'Submitted' | 'Overdue';
  submittedAt?: string;
  submissionNote?: string;
  submittedFileName?: string;
  evaluationStatus: 'Not Submitted' | 'Awaiting Evaluation' | 'Evaluated' | 'Returned';
  obtainedMarks?: number;
  maxMarks: number;
  grade?: string;
  teacherFeedback?: string;
  evaluatedBy?: string;
  evaluatedAt?: string;
}

export type ExamMarksWorkflowStatus =
  | 'Upcoming'
  | 'Marks Draft'
  | 'Submitted for Approval'
  | 'Returned for Correction'
  | 'Resubmitted'
  | 'Approved'
  | 'Results Published';

export interface ExamMarkRow {
  studentId: string;
  admissionNumber: string;
  rollNumber: string;
  studentName: string;
  theoryMax: number;
  theoryObtained: number | null;
  practicalMax: number;
  practicalObtained: number | null;
  internalMax: number;
  internalObtained: number | null;
  totalMax: number;
  totalObtained: number;
  percentage: number;
  grade: string;
  remarks: string;
}

export interface MarksReturnHistoryItem {
  timestamp: string;
  actorEmployeeId: string;
  actorName: string;
  actorRole: string;
  action: 'Draft Saved' | 'Submitted' | 'Returned for Correction' | 'Resubmitted' | 'Approved & Published';
  reason?: string;
}

export interface TeacherExamAssignment {
  id: string;
  schoolId?: string;
  examName: string;
  term: string;
  academicYear: string;
  examDate: string;
  submissionDeadline: string;
  classSectionId: string;
  classLabel: string;
  subjectCode: string;
  subjectName: string;
  room: string;
  invigilationShift?: string;
  assignedEmployeeId: string;
  assignedTeacherName: string;
  status: ExamMarksWorkflowStatus;
  lastSavedAt?: string;
  submittedAt?: string;
  returnedBy?: string;
  returnedAt?: string;
  returnReason?: string;
  approvedBy?: string;
  approvedAt?: string;
  returnHistory?: MarksReturnHistoryItem[];
  rows: ExamMarkRow[];
}

export interface TeacherNotificationItem {
  id: string;
  category:
    | 'Announcements'
    | 'Timetable'
    | 'Attendance'
    | 'Assignments'
    | 'Examinations'
    | 'Administration';
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  targetRoute: string;
  recipientEmployeeId?: string;
}

export interface TeacherActivityItem {
  id: string;
  category: 'Attendance' | 'Assignments' | 'Submissions' | 'Marks' | 'Communication' | 'Announcements';
  title: string;
  description: string;
  timestamp: string;
}

export interface TeacherParentOption {
  parentName: string;
  relationship: string;
  parentEmail?: string;
  parentPhone?: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  classSectionId: string;
  classLabel: string;
}

export interface TeacherDashboardBundle {
  stats: {
    assignedClassesCount: number;
    assignedSubjectsCount: number;
    totalAssignedStudents: number;
    todayClassesCount: number;
    attendancePendingCount: number;
    homeworkPendingEvaluationCount: number;
    marksEntryPendingCount: number;
    upcomingExamsCount: number;
  };
  todayDate: string;
  todayTimetable: TeacherTimetableSlot[];
  subjects: TeacherSubjectAssignment[];
  upcomingExams: TeacherExamAssignment[];
  recentNotifications: TeacherNotificationItem[];
  recentAnnouncements: StaffAnnouncementItem[];
  attendanceOverview: {
    classesRequiringAttendance: number;
    attendanceCompleted: number;
    totalPresent: number;
    totalAbsent: number;
    totalLeave: number;
    averageAttendanceRate: number;
    weeklyTrend: Array<{ label: string; percentage: number }>;
  };
  classes: AssignedClassSummary[];
  homeworkOverview: {
    totalAssignments: number;
    pendingSubmissions: number;
    submittedCount: number;
    awaitingEvaluation: number;
    overdueCount: number;
  };
  examinationOverview: {
    upcomingCount: number;
    assignedCount: number;
    pendingMarksCount: number;
    completedCount: number;
    awaitingApprovalCount: number;
  };
  recentActivities: TeacherActivityItem[];
}

export interface StudentPerformanceAnalytics {
  classSummaries: Array<{
    classSectionId: string;
    classLabel: string;
    averageScore: number;
    attendanceRate: number;
    assignmentCompletionRate: number;
    topPerformer: string;
  }>;
  subjectComparisons: Array<{
    subjectCode: string;
    subjectName: string;
    classLabel: string;
    unitTestAvg: number;
    midTermAvg: number;
    passRate: number;
  }>;
  studentMetrics: Array<{
    studentId: string;
    admissionNumber: string;
    fullName: string;
    classSectionId: string;
    classLabel: string;
    attendancePercentage: number;
    assignmentCompletionPercentage: number;
    latestExamPercentage: number;
    previousExamPercentage: number;
    trendDelta: number;
  }>;
}

export interface PrincipalDashboardBundle {
  totalTeachers: number;
  totalStudents: number;
  totalClassSections: number;
  overallAttendanceToday: number;
  pendingMarksApprovals: TeacherExamAssignment[];
  pendingCorrectionRequests: AttendanceCorrectionRequest[];
  classesOverview: AssignedClassSummary[];
  recentAnnouncements: SchoolAnnouncementItem[];
  upcomingEvents: SchoolEventItem[];
  teacherRoster: Array<{
    employeeId: string;
    fullName: string;
    teacherType?: TeacherType;
    designation: string;
    department: string;
    assignedClasses: string[];
    accountStatus: StaffAccountStatus;
  }>;
}

export interface StaffAnnouncementItem extends SchoolAnnouncementItem {
  expiryDate?: string;
  attachmentName?: string;
}

export type TeacherCommunicationThread = CommunicationMessage & {
  classSectionId: string;
  studentName: string;
  category: 'Academic Progress' | 'Attendance' | 'PTM & Schedule' | 'Homework' | 'General';
};

export interface TeacherLearningResource extends LearningResourceItem {
  classSectionId: string;
  category: 'Lesson Plan' | 'Worksheet' | 'Reference Notes' | 'Lab Guide' | 'Question Bank';
}

// ==============================================================================
// Academic-Year Assignments, Class Teacher, Leave, Approvals & Audit Engine
// ==============================================================================

export interface StaffAssignmentRecord {
  id: string;
  schoolId: string;
  academicYearId: string;
  employeeId: string;
  staffName: string;
  departmentId?: string;
  classSectionId?: string;
  subjectCode?: string;
  assignmentType: 'CLASS_TEACHER' | 'SUBJECT_TEACHER' | 'HOD' | 'SUBSTITUTE';
  effectiveStartDate: string;
  effectiveEndDate: string;
  status: 'Active' | 'Historical' | 'Expired';
  notes?: string;
}

export interface LessonPlanItem {
  id: string;
  schoolId: string;
  subjectCode: string;
  subjectName: string;
  classSectionId: string;
  teacherEmployeeId: string;
  teacherName: string;
  unitTitle: string;
  topic: string;
  plannedDate: string;
  status: 'Completed' | 'In Progress' | 'Planned';
  teachingMethod: string;
  resourcesNote?: string;
}

export interface StaffLeaveRequest {
  id: string;
  schoolId: string;
  employeeId: string;
  staffName: string;
  department: string;
  role: StaffTopRole;
  leaveType: 'Casual Leave' | 'Medical Leave' | 'Academic Duty';
  startDate: string;
  endDate: string;
  daysCount: number;
  reason: string;
  status: WorkflowStatus;
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewerComment?: string;
}

export interface TeacherSelfAttendanceRecord {
  id: string;
  schoolId: string;
  employeeId: string;
  staffName: string;
  department: string;
  date: string;
  checkInTime?: string;
  checkOutTime?: string;
  status: 'PRESENT' | 'ABSENT' | 'LEAVE' | 'LATE';
  remarks?: string;
}

export interface StudentAcademicRemark {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  classSectionId: string;
  subjectCode: string;
  subjectName: string;
  authorEmployeeId: string;
  authorName: string;
  category: 'Academic Progress' | 'Learning Difficulty' | 'Strength' | 'Support Required';
  requiresAttention: boolean;
  note: string;
  createdAt: string;
}

export interface DisciplineRecommendation {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  classSectionId: string;
  recommendedByEmployeeId: string;
  recommendedByName: string;
  severity: 'Observation' | 'Warning' | 'Counseling Referral';
  summary: string;
  actionRequested: string;
  status: WorkflowStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  schoolId: string;
  category:
    | 'Authentication'
    | 'Attendance'
    | 'Marks'
    | 'Student Record'
    | 'Assignment'
    | 'Approval'
    | 'Leave'
    | 'Discipline'
    | 'Permission'
    | 'HR'
    | 'Payroll'
    | 'Timetable';
  actorEmployeeId: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
  timestamp: string;
}

export interface ApprovalAuthorityConfig {
  schoolId: string;
  leaveApprovalAuthority: 'PRINCIPAL_ONLY' | 'HOD_PRIMARY_PRINCIPAL_SECONDARY';
  attendanceCorrectionAuthority: 'PRINCIPAL_ONLY' | 'HOD_FOR_DEPARTMENT';
  requirePrincipalApprovalForHodAssignment?: boolean;
  requirePrincipalApprovalForAcademicYear?: boolean;
  requirePrincipalApprovalForSensitiveAccount?: boolean;
  feeConcessionPrincipalThreshold?: number;
}

export interface DepartmentTeacherSummary {
  employeeId: string;
  fullName: string;
  designation: string;
  loginRole: StaffTopRole;
  department: string;
  assignedClasses: string[];
  assignedSubjects: string[];
  weeklyPeriods: number;
  syllabusProgressAvg: number;
  pendingMarksCount: number;
  todayAttendanceStatus: 'PRESENT' | 'ABSENT' | 'LEAVE' | 'LATE';
  accountStatus: StaffAccountStatus;
}

export interface DepartmentStudentRecordView {
  studentId: string;
  admissionNumber: string;
  rollNumber: string;
  fullName: string;
  classSectionId: string;
  classLabel: string;
  subjectCode: string;
  subjectName: string;
  subjectTeacher: string;
  attendancePercentage: number;
  subjectScorePercentage: number;
  latestRemark?: string;
  requiresSupport: boolean;
}

export interface HodDashboardBundle {
  departmentId: string;
  departmentName: string;
  departmentStats: {
    totalDepartmentTeachers: number;
    totalDepartmentSubjects: number;
    totalDepartmentStudents: number;
    totalClassesCovered: number;
    departmentTeacherAttendanceRate: number;
    syllabusCompletionAvg: number;
    pendingMarksReviews: number;
    pendingDepartmentApprovals: number;
  };
  teachingDashboard: TeacherDashboardBundle;
  departmentTeachers: DepartmentTeacherSummary[];
  departmentSubjects: TeacherSubjectAssignment[];
  departmentStudentsCount: number;
  pendingExamReviews: TeacherExamAssignment[];
  pendingLeaveRequests: StaffLeaveRequest[];
  pendingCorrectionRequests: AttendanceCorrectionRequest[];
  departmentAnnouncements: StaffAnnouncementItem[];
  timetableConflicts: Array<{
    teacherName: string;
    day: string;
    periodNumber: number;
    issue: string;
  }>;
}

export interface ClassTeacherWorkspaceBundle {
  classSectionId: string;
  classLabel: string;
  roomNumber: string;
  students: TeacherStudentListItem[];
  attendanceRateAvg: number;
  classAcademicAvg: number;
  subjectTeacherRemarks: StudentAcademicRemark[];
  disciplineRecommendations: DisciplineRecommendation[];
  studentsRequiringSupport: Array<{
    studentId: string;
    fullName: string;
    admissionNumber: string;
    attendancePercentage: number;
    academicAverage: number;
    reasons: string[];
  }>;
  recentHomeworkSummary: TeacherAssignmentItem[];
}

// ==============================================================================
// Administrative Staff Central Operations & Principal Governance Types
// ==============================================================================

export interface AcademicYearConfig {
  id: string;
  schoolId: string;
  label: string;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Planned' | 'Pending Approval' | 'Completed';
  createdBy: string;
}

export interface ClassSectionDefinition {
  classSectionId: string;
  schoolId: string;
  className: string;
  section: string;
  academicYear: string;
  roomNumber: string;
  classTeacherEmployeeId?: string;
  classTeacherName?: string;
  capacity: number;
}

export interface GovernanceApprovalRequest {
  id: string;
  schoolId: string;
  requestType:
    | 'HOD_ASSIGNMENT'
    | 'SENSITIVE_ACCOUNT'
    | 'ACADEMIC_YEAR_ACTIVATION'
    | 'FEE_CONCESSION';
  title: string;
  description: string;
  requestedByEmployeeId: string;
  requestedByName: string;
  requestedAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  payload: Record<string, unknown>;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewerComment?: string;
}

export interface FeeLedgerRow {
  studentId: string;
  admissionNumber: string;
  fullName: string;
  classSectionId: string;
  classLabel: string;
  parentName: string;
  totalFees: number;
  paidFees: number;
  pendingBalance: number;
  nextDueDate?: string;
  status: 'Paid' | 'Partial' | 'Pending';
  recentReceipt?: string;
}

export interface LibraryBookRecord {
  id: string;
  schoolId: string;
  isbn: string;
  title: string;
  author: string;
  category: string;
  totalCopies: number;
  availableCopies: number;
  lastIssuedTo?: string;
  status: 'Available' | 'All Issued';
}

export interface TransportRouteRecord {
  id: string;
  schoolId: string;
  routeNumber: string;
  routeName: string;
  vehicleNumber: string;
  driverName: string;
  driverPhone: string;
  capacity: number;
  assignedStudents: number;
}

export interface SchoolCertificateRecord {
  id: string;
  schoolId: string;
  certificateNumber: string;
  certificateType: 'Bonafide Certificate' | 'Transfer Certificate' | 'Fee Clearance' | 'Study Certificate';
  studentId: string;
  studentName: string;
  classLabel: string;
  issuedDate: string;
  issuedBy: string;
  status: 'Issued' | 'Verified';
}

export interface AdminManagedAccountSummary {
  id: string;
  accountKind: 'STAFF' | 'STUDENT' | 'PARENT';
  identifier: string;
  fullName: string;
  email: string;
  mobile: string;
  username: string;
  roleLabel: string;
  departmentOrClass: string;
  employeeIdOrStudentId: string;
  status: 'ACTIVE' | 'SUSPENDED';
  adminDesignation?: AdminDesignation;
}

export interface AdminDashboardBundle {
  stats: {
    totalActiveAccounts: number;
    totalStudents: number;
    totalStaff: number;
    totalAcademicSections: number;
    totalFeesExpected: number;
    totalFeesCollected: number;
    totalFeesOutstanding: number;
    pendingGovernanceRequests: number;
  };
  recentStudents: TeacherStudentListItem[];
  recentAuditLogs: AuditLogEntry[];
  pendingGovernanceRequests: GovernanceApprovalRequest[];
  academicYears: AcademicYearConfig[];
  feeCollectionByClass: Array<{
    classSectionId: string;
    expected: number;
    collected: number;
    pending: number;
  }>;
  announcements: StaffAnnouncementItem[];
}

export interface PrincipalExtendedOverview {
  dashboard: PrincipalDashboardBundle;
  departments: Array<{
    departmentName: string;
    hodName: string;
    teacherCount: number;
    subjectCount: number;
    syllabusAvg: number;
    pendingMarksReviews: number;
  }>;
  allStaffRoster: AdminManagedAccountSummary[];
  pendingLeaves: StaffLeaveRequest[];
  pendingGovernanceRequests: GovernanceApprovalRequest[];
  disciplineRecommendations: DisciplineRecommendation[];
  feeSummary: {
    totalExpected: number;
    totalCollected: number;
    totalOutstanding: number;
    collectionRate: number;
  };
  operationsSummary: {
    activeTransportRoutes: number;
    libraryBooksTotal: number;
    certificatesIssued: number;
  };
  approvalConfig: ApprovalAuthorityConfig;
  recentAuditLogs: AuditLogEntry[];
}

export interface OtherStaffDutyTask {
  id: string;
  schoolId: string;
  employeeId: string;
  title: string;
  category: string;
  location: string;
  scheduledTime: string;
  priority: 'Normal' | 'High';
  status: 'Pending' | 'In Progress' | 'Completed';
  assignedBy: string;
  notes?: string;
}

export interface OtherStaffShiftSchedule {
  day: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  postLocation: string;
  dutySummary: string;
}

export interface OtherStaffWorkReport {
  id: string;
  schoolId: string;
  employeeId: string;
  staffName: string;
  designation: string;
  reportDate: string;
  title: string;
  summary: string;
  issuesNoted?: string;
  status: 'Submitted' | 'Acknowledged';
  submittedAt: string;
}

export interface DesignationOperationalLog {
  id: string;
  schoolId: string;
  category: OtherStaffCategory | string;
  employeeId: string;
  recordedByName: string;
  recordType: string;
  subjectOrAsset: string;
  secondaryMeta?: string;
  status: 'Open' | 'In Progress' | 'Completed' | 'Verified' | 'Reported';
  notes: string;
  timestamp: string;
}

export interface DutyStudentLookupRow {
  studentId: string;
  fullName: string;
  classLabel: string;
  emergencyContactPhone?: string;
  bloodGroup?: string;
  transportRoute?: string;
}

export interface OperationsPortalBundle {
  category: OtherStaffCategory | string;
  designationTitle: string;
  scopeTitle: string;
  scopeDescription: string;
  assignedRoute?: TransportRouteRecord;
  dutyTasks: OtherStaffDutyTask[];
  dutySchedule: OtherStaffShiftSchedule[];
  workReports: OtherStaffWorkReport[];
  myAttendance: TeacherSelfAttendanceRecord[];
  designationLogs: DesignationOperationalLog[];
  dutyStudents: DutyStudentLookupRow[];
  libraryCatalog: LibraryBookRecord[];
  transportRoutes: TransportRouteRecord[];
  upcomingExams: TeacherExamAssignment[];
  announcements: StaffAnnouncementItem[];
  myLeaves: StaffLeaveRequest[];
}

// ==============================================================================
// HR, Recruitment, Compensation & Monthly Payroll Approval Engine Types
// ==============================================================================

export type PayrollRunStatus =
  | 'Draft'
  | 'Submitted for Principal Review'
  | 'Reviewed by Principal'
  | 'Approved for Payment'
  | 'Rejected / Returned'
  | 'Paid';

export interface EmployeeCompensationStructure {
  employeeId: string;
  schoolId: string;
  fullName: string;
  department: string;
  designation: string;
  bankAccountMasked: string;
  basicSalary: number;
  hra: number;
  da: number;
  specialAllowance: number;
  pfDeduction: number;
  professionalTax: number;
  tdsDeduction: number;
  grossMonthly: number;
  netMonthly: number;
  updatedAt: string;
}

export interface RecruitmentOpening {
  id: string;
  schoolId: string;
  title: string;
  department: string;
  designation: string;
  openings: number;
  applicantsCount: number;
  candidateInProgress?: string;
  stage: 'Open' | 'Interviewing' | 'Offer Extended' | 'Onboarded';
  targetJoiningDate: string;
}

export interface PayrollRunItem {
  employeeId: string;
  fullName: string;
  department: string;
  designation: string;
  workingDays: number;
  presentDays: number;
  leaveDays: number;
  basicSalary: number;
  allowancesTotal: number;
  bonusAllowance: number;
  deductionsTotal: number;
  otherDeduction: number;
  grossSalary: number;
  netSalary: number;
  paymentStatus: 'Pending' | 'Paid';
  paymentRef?: string;
  paidAt?: string;
}

export interface PayrollApprovalTrailEntry {
  timestamp: string;
  actorEmployeeId: string;
  actorName: string;
  actorRole: string;
  action: string;
  reason?: string;
}

export interface MonthlyPayrollRun {
  id: string;
  schoolId: string;
  financialYear: string; // e.g. 'FY 2026-27', 'FY 2025-26'
  monthLabel: string; // e.g. 'November 2026'
  monthKey: string; // '2026-11'
  status: PayrollRunStatus;
  preparedBy: string;
  preparedAt: string;
  principalReviewedBy?: string;
  principalReviewedAt?: string;
  principalRemarks?: string;
  managementApprovedBy?: string;
  managementApprovedAt?: string;
  rejectionReason?: string;
  paidBy?: string;
  paidAt?: string;
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  items: PayrollRunItem[];
  history: PayrollApprovalTrailEntry[];
}

export interface EmployeePayslipRecord {
  id: string;
  runId: string;
  schoolId: string;
  financialYear: string;
  monthLabel: string;
  employeeId: string;
  fullName: string;
  department: string;
  designation: string;
  basicSalary: number;
  allowancesTotal: number;
  bonusAllowance: number;
  deductionsTotal: number;
  otherDeduction: number;
  grossSalary: number;
  netSalary: number;
  status: 'Approved for Payment' | 'Paid';
  paymentRef?: string;
  paidAt?: string;
  generatedAt: string;
}

export interface HrPayrollWorkspaceBundle {
  employees: StaffUser[];
  recruitments: RecruitmentOpening[];
  staffAttendance: TeacherSelfAttendanceRecord[];
  leaveRequests: StaffLeaveRequest[];
  salaryStructures: EmployeeCompensationStructure[];
  payrollRuns: MonthlyPayrollRun[];
  payslips: EmployeePayslipRecord[];
}

export interface ManagementPayrollWorkspaceBundle {
  schoolName: string;
  pendingApprovalRuns: MonthlyPayrollRun[];
  allRuns: MonthlyPayrollRun[];
  departmentCostSummary: Array<{
    department: string;
    headcount: number;
    grossTotal: number;
    deductionsTotal: number;
    netTotal: number;
  }>;
  auditLogs: AuditLogEntry[];
}

// ==============================================================================
// Centralized Timetable Management Module v1.0 Types
// ==============================================================================

export type TimetableDay = DailyTimetable['day'];

export type TimetableVersionStatus =
  | 'Draft'
  | 'Submitted for HOD Review'
  | 'HOD Reviewed'
  | 'Returned for Correction'
  | 'Approved'
  | 'Published'
  | 'Archived';

export type TimetableMode = 'Regular' | 'Examination / Temporary';

export interface TimetablePeriodDefinition {
  periodNumber: number;
  startTime: string;
  endTime: string;
  kind: 'Assembly' | 'Teaching' | 'Short Break' | 'Lunch Break' | 'Special Period';
  label: string;
}

export interface TimetableStructureConfig {
  academicYearId: string;
  academicYearLabel: string;
  workingDays: TimetableDay[];
  saturdayMode: 'Full Day' | 'Half Day' | 'Alternate Saturdays' | 'Off';
  schoolOpenTime: string;
  schoolCloseTime: string;
  periodDurationMinutes: number;
  periodsPerDay: number;
  saturdayPeriods: number;
  assemblyTime: string;
  shortBreakLabel: string;
  shortBreakAfterPeriod: number;
  shortBreakDurationMinutes: number;
  lunchBreakLabel: string;
  lunchBreakAfterPeriod: number;
  lunchBreakDurationMinutes: number;
  specialPeriodLabel?: string;
  rooms: string[];
  labs: string[];
  periodDefinitions: TimetablePeriodDefinition[];
}

export interface TimetableSubjectAllocation {
  id: string;
  schoolId: string;
  academicYearId: string;
  classSectionId: string;
  classLabel: string;
  department: string;
  subjectCode: string;
  subjectName: string;
  teacherEmployeeId: string;
  teacherName: string;
  periodsPerWeek: number;
  practicalPeriodsPerWeek: number;
  requiresDoublePeriod: boolean;
  requiresLab: boolean;
  preferredRoom: string;
  labRoom?: string;
  maxTeacherWeeklyPeriods: number;
  teacherUnavailableSlots?: Array<{ day: TimetableDay; periodNumber: number }>;
}

export interface CentralTimetableEntry {
  id: string;
  day: TimetableDay;
  periodNumber: number;
  startTime: string;
  endTime: string;
  classSectionId: string;
  classLabel: string;
  subjectCode: string;
  subjectName: string;
  department: string;
  teacherEmployeeId: string;
  teacherName: string;
  room: string;
  isPractical?: boolean;
  isDoublePeriod?: boolean;
  isDoublePeriodContinuation?: boolean;
  isLocked?: boolean;
  isTemporaryOverride?: boolean;
  overrideNote?: string;
}

export type TimetableConflictType =
  | 'TEACHER_DOUBLE_BOOKING'
  | 'CLASS_DOUBLE_BOOKING'
  | 'ROOM_DOUBLE_BOOKING'
  | 'LAB_CONTENTION'
  | 'UNAVAILABILITY_VIOLATION'
  | 'WORKLOAD_EXCEEDED'
  | 'WEEKLY_ALLOCATION_MISMATCH'
  | 'IMPOSSIBLE_CONSTRAINT';

export interface TimetableConflictItem {
  id: string;
  severity: 'Error' | 'Warning';
  conflictType: TimetableConflictType;
  day?: TimetableDay;
  periodNumber?: number;
  targetLabel: string;
  department?: string;
  description: string;
}

export interface HodTimetableReviewRecord {
  id: string;
  department: string;
  hodEmployeeId: string;
  hodName: string;
  decision: 'Pending' | 'Verified' | 'Changes Requested';
  comments?: string;
  reviewedAt?: string;
}

export interface TimetableHistoryEntry {
  timestamp: string;
  actorEmployeeId: string;
  actorName: string;
  actorRole: string;
  action: string;
  note?: string;
}

export interface TimetableVersion {
  id: string;
  schoolId: string;
  academicYearId: string;
  academicYearLabel: string;
  versionNumber: number;
  title: string;
  mode: TimetableMode;
  status: TimetableVersionStatus;
  createdByEmployeeId: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  publishedByName?: string;
  publishedAt?: string;
  previousPublishedVersionId?: string;
  emergencyNote?: string;
  structure: TimetableStructureConfig;
  allocations: TimetableSubjectAllocation[];
  entries: CentralTimetableEntry[];
  conflicts: TimetableConflictItem[];
  hodReviews: HodTimetableReviewRecord[];
  history: TimetableHistoryEntry[];
}

export interface PeriodSwapRequest {
  id: string;
  schoolId: string;
  academicYearId: string;
  requesterEmployeeId: string;
  requesterName: string;
  department: string;
  classSectionId: string;
  fromDay: TimetableDay;
  fromPeriod: number;
  fromSubjectCode: string;
  fromSubjectName: string;
  targetTeacherEmployeeId: string;
  targetTeacherName: string;
  targetDay: TimetableDay;
  targetPeriod: number;
  targetSubjectCode: string;
  targetSubjectName: string;
  reason: string;
  hasConflict: boolean;
  conflictSummary?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedByName?: string;
  reviewedAt?: string;
  reviewerComment?: string;
  createdAt: string;
}

export interface SubstituteAssignmentRecord {
  id: string;
  schoolId: string;
  academicYearId: string;
  date: string;
  day: TimetableDay;
  periodNumber: number;
  startTime: string;
  endTime: string;
  classSectionId: string;
  classLabel: string;
  subjectCode: string;
  subjectName: string;
  room: string;
  absentTeacherEmployeeId: string;
  absentTeacherName: string;
  substituteTeacherEmployeeId: string;
  substituteTeacherName: string;
  assignedByName: string;
  reason: string;
  status: 'Active' | 'Completed';
  createdAt: string;
}

export interface SubstituteCandidateOption {
  employeeId: string;
  fullName: string;
  department: string;
  designation: string;
  weeklyLoad: number;
  sameDepartment: boolean;
  isFreeAtSlot: boolean;
  isAbsentOnDate: boolean;
  recommendationNote: string;
}

export interface TimetableManagementBundle {
  versions: TimetableVersion[];
  activeVersionId: string;
  publishedVersionId?: string;
  swapRequests: PeriodSwapRequest[];
  substituteAssignments: SubstituteAssignmentRecord[];
  teachers: Array<{
    employeeId: string;
    fullName: string;
    department: string;
    designation: string;
    role: StaffTopRole;
    assignedSubjectCodes: string[];
    assignedClassSections: string[];
  }>;
  classSections: ClassSectionDefinition[];
  academicYears: AcademicYearConfig[];
  subjects: TeacherSubjectAssignment[];
  notifications: TeacherNotificationItem[];
}

export interface HodTimetableWorkspaceBundle {
  departmentName: string;
  activeVersion?: TimetableVersion;
  publishedVersion?: TimetableVersion;
  myReview?: HodTimetableReviewRecord;
  departmentAllocations: TimetableSubjectAllocation[];
  departmentTeacherSchedules: Array<{
    employeeId: string;
    fullName: string;
    designation: string;
    weeklyPeriods: number;
    maxWeeklyPeriods: number;
    freePeriodsCount: number;
    slots: TeacherTimetableSlot[];
  }>;
  departmentConflicts: TimetableConflictItem[];
  departmentSwaps: PeriodSwapRequest[];
  departmentSubstitutes: SubstituteAssignmentRecord[];
}

export interface TeacherTimetableWorkspaceBundle {
  slots: TeacherTimetableSlot[];
  publishedVersionTitle?: string;
  publishedVersionNumber?: number;
  publishedAt?: string;
  academicYearLabel?: string;
  substituteDuties: SubstituteAssignmentRecord[];
  swapRequests: PeriodSwapRequest[];
  eligibleSwapTargets: Array<{
    teacherEmployeeId: string;
    teacherName: string;
    department: string;
    day: TimetableDay;
    periodNumber: number;
    startTime: string;
    endTime: string;
    classSectionId: string;
    subjectCode: string;
    subjectName: string;
    room: string;
  }>;
  timetableNotifications: TeacherNotificationItem[];
}

// ==============================================================================
// Workday-Inspired Feature Management & Configurable Workspaces
// ==============================================================================
export type WorkspaceActionKey = 'view' | 'create' | 'edit' | 'approve' | 'publish' | 'export';

export type WorkspaceActionSet = Record<WorkspaceActionKey, boolean>;

export const WORKSPACE_ACTIONS: WorkspaceActionKey[] = [
  'view',
  'create',
  'edit',
  'approve',
  'publish',
  'export',
];

export const WORKDAY_MODULE_CATEGORIES = [
  'Academic Management',
  'Student Management',
  'Staff Management',
  'Attendance Management',
  'Examinations & Results',
  'Timetable Management',
  'Admissions',
  'Fee & Finance Management',
  'Human Resources',
  'Payroll',
  'Library',
  'Transport',
  'Hostel',
  'Inventory',
  'Communication',
  'Certificates & Records',
  'Reports & Analytics',
] as const;

export interface WorkdayModuleState {
  key: string;
  name: string;
  description: string;
  moduleCategory: string;
  dependsOn: string[];
  activeWorkflowCount: number;
  platformAvailable: boolean;
  planAllowed: boolean;
  planAddon: boolean;
  groupAllowed: boolean;
  schoolEnabled: boolean;
  platformLocked?: boolean;
  dependencyBlockedBy: string[];
  workspaceEnabled: boolean;
  effectiveEnabled: boolean;
  actions: WorkspaceActionSet;
  lockReason: string | null;
}

export interface WorkspaceTemplateConfig {
  id: string;
  code: string;
  name: string;
  description: string;
  baseRole: string;
  isSystem: boolean;
  isActive: boolean;
  userCount: number;
  modules: Record<
    string,
    {
      enabled: boolean;
      actions: WorkspaceActionSet;
    }
  >;
}

export interface FeatureConfigHistoryEntry {
  id: number | string;
  scope: string;
  targetId: string;
  targetName?: string | null;
  featureKey?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  reason?: string | null;
  createdAt: string;
}

export interface SchoolFeatureConfigBundle {
  schoolId: string;
  schoolName: string;
  planCode: string;
  planName: string;
  group: { id: string; name: string; code: string; status: string } | null;
  subscriptionStatus: string;
  readOnlyMode: boolean;
  hardLocked?: boolean;
  subscriptionWarning?: string | null;
  categories: string[];
  modules: WorkdayModuleState[];
  workspaces: WorkspaceTemplateConfig[];
  users: Array<{
    id: string;
    fullName: string;
    email: string;
    role: string;
    designation: string;
    workspaceId: string | null;
    status: string;
  }>;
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


