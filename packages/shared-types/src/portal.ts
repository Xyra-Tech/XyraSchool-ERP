// ==============================================================================
// XyraTech School ERP — Parent & Student Portal Domain Types
// ==============================================================================

export type PortalRole = 'PARENT' | 'STUDENT';

export interface PortalUser {
  id: string;
  role: PortalRole;
  fullName: string;
  email: string;
  mobile: string;
  username: string;
  avatarUrl?: string;
  linkedStudentIds: string[]; // For PARENT: linked children; for STUDENT: [ownStudentId]
  address?: string;
  occupation?: string;
  relationship?: string;
  schoolId?: string;
  schoolName: string;
  schoolCode: string;
  preferredLanguage?: 'en' | 'ta';
  workspaceId?: string;
  preferences: {
    emailNotifications: boolean;
    smsAlerts: boolean;
    assignmentReminders: boolean;
    feeReminders: boolean;
  };
}

export interface AuthSession {
  token: string;
  expiresAt: string;
  user: PortalUser;
  rememberMe: boolean;
}

export type StudentEnrollmentStatus = 'ACTIVE' | 'INACTIVE' | 'TRANSFERRED' | 'GRADUATED';

export interface LinkedChildSummary {
  studentId: string;
  admissionNumber: string;
  fullName: string;
  className: string;
  section: string;
  rollNumber: string;
  academicYear: string;
  classTeacher: string;
  status: StudentEnrollmentStatus;
  house?: string;
  photoUrl?: string;
  attendancePercentage: number;
  academicAverage: number;
  pendingFees?: number; // Omitted for STUDENT role
}

export interface SubjectItem {
  id: string;
  code: string;
  name: string;
  teacherName: string;
  teacherEmail: string;
  type: 'Core' | 'Language' | 'Elective' | 'Co-Curricular';
  weeklyPeriods: number;
  syllabusProgress: number;
  description: string;
}

export interface AchievementItem {
  id: string;
  title: string;
  category: 'Academic' | 'Sports' | 'Co-Curricular' | 'Leadership';
  date: string;
  awardedBy: string;
  description: string;
}

export interface SchoolRecordNote {
  id: string;
  title: string;
  academicYear: string;
  date: string;
  summary: string;
}

export interface PermittedStudentProfile {
  studentId: string;
  admissionNumber: string;
  rollNumber: string;
  fullName: string;
  firstName: string;
  lastName: string;
  gender: 'Male' | 'Female' | 'Other';
  dateOfBirth: string;
  bloodGroup: string;
  nationality: string;
  primaryLanguage: string;
  house?: string;
  className: string;
  section: string;
  stream?: string;
  academicYear: string;
  admissionDate: string;
  classTeacher: string;
  previousSchool?: string;
  status: StudentEnrollmentStatus;
  email: string;
  mobile?: string;
  address: {
    line1: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  parents: {
    fatherName: string;
    fatherPhone: string;
    motherName: string;
    motherPhone: string;
    primaryGuardian: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
  };
  subjects: SubjectItem[];
  achievements: AchievementItem[];
  schoolRecords: SchoolRecordNote[];
  isIllustrativeMock: boolean;
}

export type AttendanceDayStatus = 'PRESENT' | 'ABSENT' | 'LEAVE' | 'LATE' | 'HALF_DAY' | 'HOLIDAY';

export interface AttendanceEntry {
  id: string;
  date: string; // YYYY-MM-DD
  academicYear: string;
  status: AttendanceDayStatus;
  checkInTime?: string;
  remarks?: string;
  recordedBy: string;
}

export interface SubjectExamMark {
  subjectCode: string;
  subjectName: string;
  theoryMax: number;
  theoryObtained: number;
  practicalMax: number;
  practicalObtained: number;
  totalMax: number;
  totalObtained: number;
  grade: string;
  remarks: string;
}

export interface ExamResultRecord {
  id: string;
  examName: string;
  term: string;
  academicYear: string;
  examDate: string;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  grade: string;
  resultStatus: 'Distinction' | 'Pass' | 'Needs Improvement' | 'Fail';
  classRank?: number;
  classTeacherRemarks: string;
  subjects: SubjectExamMark[];
}

export interface TimetablePeriod {
  periodNumber: number;
  startTime: string;
  endTime: string;
  subjectName: string;
  subjectCode: string;
  teacherName: string;
  room: string;
}

export interface DailyTimetable {
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  periods: TimetablePeriod[];
}

export type HomeworkStatus = 'Pending' | 'Submitted' | 'Graded' | 'Overdue';

export interface HomeworkAttachment {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: string;
}

export interface HomeworkAssignment {
  id: string;
  title: string;
  subjectName: string;
  subjectCode: string;
  teacherName: string;
  instructions: string;
  assignedDate: string;
  dueDate: string;
  status: HomeworkStatus;
  attachments: HomeworkAttachment[];
  submittedAt?: string;
  submissionNote?: string;
  submittedFileName?: string;
  gradeFeedback?: string;
}

export interface LearningResourceItem {
  id: string;
  title: string;
  subjectName: string;
  subjectCode: string;
  resourceType: 'PDF Notes' | 'Study Guide' | 'Worksheet' | 'Reference Slides';
  uploadedBy: string;
  uploadedAt: string;
  fileSize: string;
  description: string;
}

export interface FeeStructureItem {
  id: string;
  category: string;
  annualAmount: number;
  paidAmount: number;
  pendingAmount: number;
  dueDate?: string;
  status: 'Paid' | 'Partial' | 'Pending' | 'Upcoming';
}

export interface FeeInstallmentItem {
  id: string;
  title: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: 'Paid' | 'Due' | 'Upcoming' | 'Overdue';
}

export interface FeePaymentRecord {
  id: string;
  transactionId: string;
  receiptNumber: string;
  paymentDate: string;
  feeType: string;
  amount: number;
  method: string;
  status: 'Paid' | 'Pending' | 'Failed';
  verifiedBy: string;
}

export interface StudentFeeSummary {
  currencySymbol: string;
  totalFees: number;
  paidFees: number;
  pendingBalance: number;
  nextDueDate?: string;
  paymentGatewayConfigured: boolean;
  paymentGatewayNotice: string;
  feeStructure: FeeStructureItem[];
  installments: FeeInstallmentItem[];
  payments: FeePaymentRecord[];
}

export interface TransportDetails {
  enrolled: boolean;
  routeName?: string;
  routeNumber?: string;
  pickupPoint?: string;
  pickupTime?: string;
  dropPoint?: string;
  dropTime?: string;
  vehicleNumber?: string;
  driverName?: string;
  driverPhone?: string;
  attendantName?: string;
  feeStatus?: 'Paid' | 'Pending' | 'Exempt';
}

export interface SchoolEventItem {
  id: string;
  title: string;
  date: string;
  timeRange: string;
  category: 'Academic' | 'Examination' | 'Cultural' | 'Sports' | 'PTM' | 'Holiday';
  location: string;
  description: string;
  instructions: string;
}

export interface SchoolAnnouncementItem {
  id: string;
  title: string;
  category: 'School Notice' | 'Academic' | 'Examination' | 'Event';
  publishedAt: string;
  publishedBy: string;
  priority: 'Normal' | 'Important' | 'Urgent';
  isRead: boolean;
  content: string;
  targetAudience: 'ALL' | 'PARENT' | 'STUDENT';
}

export interface CommunicationMessage {
  id: string;
  studentId: string;
  date: string;
  senderName: string;
  senderRole: string;
  recipientName: string;
  channel: 'Portal Message' | 'Email' | 'SMS';
  subject: string;
  body: string;
  deliveryStatus: 'Delivered' | 'Read' | 'Sent';
}

export type NotificationCategory =
  | 'Attendance'
  | 'Examinations'
  | 'Results'
  | 'Homework'
  | 'Fees'
  | 'Announcements'
  | 'Events';

export interface PortalNotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  studentId?: string;
  targetRoute: string;
}

export interface PortalActivityItem {
  id: string;
  category: 'Attendance' | 'Fees' | 'Results' | 'Homework' | 'Announcement';
  title: string;
  description: string;
  timestamp: string;
}

export interface PortalDashboardBundle {
  student: PermittedStudentProfile;
  summary: LinkedChildSummary;
  attendance: AttendanceEntry[];
  examinations: ExamResultRecord[];
  timetable: DailyTimetable[];
  homework: HomeworkAssignment[];
  resources: LearningResourceItem[];
  transport: TransportDetails;
  events: SchoolEventItem[];
  announcements: SchoolAnnouncementItem[];
  recentActivities: PortalActivityItem[];
  fees?: StudentFeeSummary; // Only populated for PARENT role
  communications?: CommunicationMessage[]; // Only populated for PARENT role
}
