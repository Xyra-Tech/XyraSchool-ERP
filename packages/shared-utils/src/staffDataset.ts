// ==============================================================================
// XyraTech School ERP — Central Staff, Principal & Teacher Development Dataset
// ==============================================================================
// Connects directly to the central student records in portalDataset.ts so the
// Teacher Portal, Principal Dashboard, and Parent & Student Portal operate on
// a single source of truth for students, classes, attendance, assignments, and exams.
// ==============================================================================

import {
  AttendanceEntry,
  DailyTimetable,
  ExamResultRecord,
  HomeworkAssignment,
  PermittedStudentProfile,
  SchoolAnnouncementItem,
  SchoolEventItem,
} from '@xyratech/shared-types/portal';
import {
  AssignedClassSummary,
  AttendanceCorrectionRequest,
  ClassAttendanceRecord,
  ExamMarkRow,
  StaffAnnouncementItem,
  StaffUser,
  StudentPerformanceAnalytics,
  TeacherActivityItem,
  TeacherAssignmentItem,
  TeacherAttendanceMarkStatus,
  TeacherCommunicationThread,
  TeacherDashboardBundle,
  TeacherExamAssignment,
  TeacherLearningResource,
  TeacherNotificationItem,
  TeacherParentOption,
  TeacherPermittedStudentProfile,
  TeacherStudentListItem,
  TeacherStudentSubmission,
  TeacherSubjectAssignment,
  TeacherTimetableSlot,
} from '@xyratech/shared-types/staff';
import {
  computeAttendanceStats,
  createInitialAnnouncements,
  createInitialEvents,
  createInitialStudentRecords,
  InternalStudentRecord,
} from './portalDataset';

export interface InternalStaffAccount {
  user: StaffUser;
  password: string;
}

export interface ClassSectionConfig {
  classSectionId: string;
  className: string;
  section: string;
  academicYear: string;
  roomNumber: string;
  classTeacherEmployeeId: string;
  classTeacherName: string;
}

export function computeSchoolGrade(percentage: number): {
  grade: string;
  resultStatus: 'Distinction' | 'Pass' | 'Needs Improvement' | 'Fail';
} {
  if (percentage >= 90) return { grade: 'A+', resultStatus: 'Distinction' };
  if (percentage >= 80) return { grade: 'A', resultStatus: 'Distinction' };
  if (percentage >= 70) return { grade: 'B+', resultStatus: 'Pass' };
  if (percentage >= 60) return { grade: 'B', resultStatus: 'Pass' };
  if (percentage >= 50) return { grade: 'C', resultStatus: 'Pass' };
  if (percentage >= 40) return { grade: 'D', resultStatus: 'Needs Improvement' };
  return { grade: 'F', resultStatus: 'Fail' };
}

export const CLASS_SECTION_CONFIGS: ClassSectionConfig[] = [
  {
    classSectionId: '8-A',
    className: 'Grade 8',
    section: 'A',
    academicYear: '2026–2027',
    roomNumber: 'Rm 204',
    classTeacherEmployeeId: 'EMP-TCH-104',
    classTeacherName: 'Mrs. Priya Sharma',
  },
  {
    classSectionId: '8-B',
    className: 'Grade 8',
    section: 'B',
    academicYear: '2026–2027',
    roomNumber: 'Rm 206',
    classTeacherEmployeeId: 'EMP-TCH-112',
    classTeacherName: 'Dr. Vikram Joshi',
  },
  {
    classSectionId: '5-B',
    className: 'Grade 5',
    section: 'B',
    academicYear: '2026–2027',
    roomNumber: 'Rm 108',
    classTeacherEmployeeId: 'EMP-TCH-141',
    classTeacherName: 'Mrs. Sunita Verma',
  },
  {
    classSectionId: '7-C',
    className: 'Grade 7',
    section: 'C',
    academicYear: '2026–2027',
    roomNumber: 'Rm 112',
    classTeacherEmployeeId: 'EMP-PRN-001',
    classTeacherName: 'Dr. Rajeshwar Rao',
  },
];

export function getStudentClassSectionId(profile: Pick<PermittedStudentProfile, 'className' | 'section'>): string {
  const num = profile.className.replace(/[^0-9]/g, '') || profile.className;
  return `${num}-${profile.section}`;
}

export function createInitialStaffAccounts(): InternalStaffAccount[] {
  return [
    {
      password: 'Principal@2026',
      user: {
        id: 'STF-PRN-001',
        employeeId: 'EMP-PRN-001',
        role: 'PRINCIPAL',
        designation: 'Principal',
        department: 'School Administration',
        qualification: 'Ph.D. in Education Leadership, M.Sc.',
        joiningDate: '2018-04-02',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Dr. Rajeshwar Rao',
        email: 'principal@xyraschool.edu',
        mobile: '9845000001',
        username: 'principal.rao',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-ADMIN',
        assignedClassSections: ['8-A', '8-B', '5-B', '7-C'],
        classTeacherOf: '7-C',
        assignedSubjectCodes: ['LDR-801'],
        permissions: {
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
          canManageStaffRecords: true,
          canManageAcademics: true,
          canManageStudents: true,
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: true,
          attendanceReminders: true,
          assignmentDeadlines: false,
          marksReminders: true,
          compactDensity: false,
        },
      },
    },
    {
      password: 'Teacher@2026',
      user: {
        id: 'STF-TCH-104',
        employeeId: 'EMP-TCH-104',
        role: 'TEACHER',
        teacherType: 'CLASS_TEACHER',
        designation: 'Senior Mathematics Teacher & Class Teacher (8A)',
        department: 'Mathematics',
        qualification: 'M.Sc. Mathematics, B.Ed.',
        joiningDate: '2020-06-15',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mrs. Priya Sharma',
        email: 'priya.sharma@xyraschool.edu',
        mobile: '9845010104',
        username: 'priya.sharma',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-MATH',
        assignedClassSections: ['8-A', '8-B'],
        classTeacherOf: '8-A',
        assignedSubjectCodes: ['MAT-802'],
        permissions: {
          canMarkAttendance: true,
          canSubmitAttendanceCorrection: true,
          canCreateAssignments: true,
          canEvaluateAssignments: true,
          canEnterMarks: true,
          canSubmitMarksForApproval: true,
          canPublishAnnouncements: false,
          canCommunicateWithParents: true,
          canViewParentContact: true,
          canViewDepartmentOverview: false,
          canEditBasicStudentInfoAsClassTeacher: true,
          canRecommendDiscipline: true,
          canExportReports: true,
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: true,
          attendanceReminders: true,
          assignmentDeadlines: true,
          marksReminders: true,
          compactDensity: false,
        },
      },
    },
    {
      password: 'Teacher@2026',
      user: {
        id: 'STF-HOD-112',
        employeeId: 'EMP-TCH-112',
        role: 'HOD',
        teacherType: 'HEAD_OF_DEPARTMENT',
        designation: 'Head of Department — Science',
        department: 'Science',
        qualification: 'Ph.D. Physics, B.Ed.',
        joiningDate: '2019-04-01',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Dr. Vikram Joshi',
        email: 'vikram.joshi@xyraschool.edu',
        mobile: '9845010112',
        username: 'vikram.joshi',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-SCI',
        managedDepartment: 'Science',
        assignedClassSections: ['8-A', '8-B', '5-B'],
        classTeacherOf: '8-B',
        assignedSubjectCodes: ['SCI-803', 'EVS-503'],
        departmentScope: 'Science & Environmental Studies',
        permissions: {
          canMarkAttendance: true,
          canSubmitAttendanceCorrection: true,
          canCreateAssignments: true,
          canEvaluateAssignments: true,
          canEnterMarks: true,
          canSubmitMarksForApproval: true,
          canPublishAnnouncements: false, // HOD uses department announcements unless explicitly authorized for school-wide
          canCommunicateWithParents: true,
          canViewParentContact: false,
          canViewDepartmentOverview: true,
          canApproveDepartmentAttendanceCorrections: true,
          canApproveDepartmentLeave: true,
          canReviewDepartmentMarks: true,
          canReturnDepartmentMarks: true,
          canSendDepartmentAnnouncements: true,
          canEditBasicStudentInfoAsClassTeacher: true,
          canRecommendDiscipline: true,
          canExportReports: true,
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: false,
          attendanceReminders: true,
          assignmentDeadlines: true,
          marksReminders: true,
          compactDensity: false,
        },
      },
    },
    {
      password: 'Teacher@2026',
      user: {
        id: 'STF-TCH-119',
        employeeId: 'EMP-TCH-119',
        role: 'TEACHER',
        teacherType: 'ASSISTANT_TEACHER',
        designation: 'Assistant English Teacher',
        department: 'English & Humanities',
        qualification: 'M.A. English Literature, B.Ed.',
        joiningDate: '2024-07-08',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Ms. Ananya Sen',
        email: 'ananya.sen@xyraschool.edu',
        mobile: '9845010119',
        username: 'ananya.sen',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-ENG',
        assignedClassSections: ['8-A'],
        assignedSubjectCodes: ['ENG-801'],
        permissions: {
          canMarkAttendance: false,
          canSubmitAttendanceCorrection: false,
          canCreateAssignments: false,
          canEvaluateAssignments: true,
          canEnterMarks: false,
          canSubmitMarksForApproval: false,
          canPublishAnnouncements: false,
          canCommunicateWithParents: false,
          canViewParentContact: false,
          canViewDepartmentOverview: false,
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: false,
          attendanceReminders: false,
          assignmentDeadlines: true,
          marksReminders: false,
          compactDensity: false,
        },
      },
    },
    {
      password: 'Teacher@2026',
      user: {
        id: 'STF-TCH-199',
        employeeId: 'EMP-TCH-199',
        role: 'TEACHER',
        teacherType: 'SUBJECT_TEACHER',
        designation: 'Hindi Teacher (Inactive)',
        department: 'Languages',
        qualification: 'M.A. Hindi',
        joiningDate: '2021-06-01',
        employmentStatus: 'On Leave',
        accountStatus: 'SUSPENDED',
        fullName: 'Mr. Suresh Menon',
        email: 'suresh.menon@xyraschool.edu',
        mobile: '9845010199',
        username: 'suresh.menon',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-LANG',
        assignedClassSections: ['8-B'],
        assignedSubjectCodes: ['HIN-805'],
        permissions: {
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
        },
        preferences: {
          emailNotifications: false,
          smsAlerts: false,
          attendanceReminders: false,
          assignmentDeadlines: false,
          marksReminders: false,
          compactDensity: false,
        },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-ADM-201',
        employeeId: 'EMP-ADM-201',
        role: 'ADMINISTRATIVE_STAFF',
        designation: 'Senior Administrative Officer',
        department: 'Office & Administration',
        qualification: 'MBA Education Management',
        joiningDate: '2019-08-01',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mrs. Kavitha Nair',
        email: 'admin.office@xyraschool.edu',
        mobile: '9845020201',
        username: 'kavitha.nair',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-ADMIN',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
          canMarkAttendance: false,
          canSubmitAttendanceCorrection: false,
          canCreateAssignments: false,
          canEvaluateAssignments: false,
          canEnterMarks: false,
          canSubmitMarksForApproval: false,
          canPublishAnnouncements: true,
          canCommunicateWithParents: false,
          canViewParentContact: true,
          canViewDepartmentOverview: false,
          canExportReports: true,
          adminDesignation: 'System Administrator',
          canManageAccounts: true,
          canResetPasswords: true,
          canManageAdmissions: true,
          canManageStudents: true,
          canManageStaffRecords: true,
          canManageAcademics: true,
          canManageFees: true,
          canApplyFeeDiscounts: true,
          canManageOperations: true,
          canApproveGovernanceRequests: false, // Rule #7: Only Principal authorizes sensitive governance approvals
          canManageHr: true,
          canPreparePayroll: true,
          canProcessSalaryPayments: true,
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: true,
          attendanceReminders: false,
          assignmentDeadlines: false,
          marksReminders: false,
          compactDensity: false,
        },
      },
    },
    // Role-Scoped Administrative Staff Accounts (#5: Divided Admin Permissions under same login role)
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-ADM-208',
        employeeId: 'EMP-ADM-208',
        role: 'ADMINISTRATIVE_STAFF',
        designation: 'Accountant (Fees & Finance)',
        department: 'Accounts & Finance',
        qualification: 'M.Com., CA Inter',
        joiningDate: '2021-05-12',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mr. Arvind Kulkarni',
        email: 'accountant@xyraschool.edu',
        mobile: '9845020208',
        username: 'arvind.kulkarni',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-FIN',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
          canMarkAttendance: false,
          canSubmitAttendanceCorrection: false,
          canCreateAssignments: false,
          canEvaluateAssignments: false,
          canEnterMarks: false,
          canSubmitMarksForApproval: false,
          canPublishAnnouncements: false,
          canCommunicateWithParents: false,
          canViewParentContact: true,
          canViewDepartmentOverview: false,
          canExportReports: true,
          adminDesignation: 'Accountant',
          canManageAccounts: false,
          canResetPasswords: false,
          canManageAdmissions: false,
          canManageStudents: false,
          canManageStaffRecords: false,
          canManageAcademics: false,
          canManageFees: true,
          canApplyFeeDiscounts: true,
          canManageOperations: false,
          canApproveGovernanceRequests: false,
          canManageHr: false,
          canPreparePayroll: false,
          canProcessSalaryPayments: true,
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: true,
          attendanceReminders: false,
          assignmentDeadlines: false,
          marksReminders: false,
          compactDensity: false,
        },
      },
    },
    // HR & Payroll Administrator (Prepares Payroll & Manages HR; CANNOT disburse salary payments or grant final approval)
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-ADM-212',
        employeeId: 'EMP-ADM-212',
        role: 'ADMINISTRATIVE_STAFF',
        designation: 'HR & Payroll Administrator',
        department: 'Human Resources & Payroll',
        qualification: 'MBA HR & Compensation',
        joiningDate: '2021-02-05',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Ms. Deepa Venkataraman',
        email: 'payroll@xyraschool.edu',
        mobile: '9845020212',
        username: 'deepa.hrpayroll',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-HR',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
          canMarkAttendance: false,
          canSubmitAttendanceCorrection: false,
          canCreateAssignments: false,
          canEvaluateAssignments: false,
          canEnterMarks: false,
          canSubmitMarksForApproval: false,
          canPublishAnnouncements: false,
          canCommunicateWithParents: false,
          canViewParentContact: true,
          canViewDepartmentOverview: false,
          canExportReports: true,
          adminDesignation: 'Payroll Administrator',
          canManageAccounts: false,
          canResetPasswords: false,
          canManageAdmissions: false,
          canManageStudents: false,
          canManageStaffRecords: true,
          canManageAcademics: false,
          canManageFees: false,
          canApplyFeeDiscounts: false,
          canManageOperations: false,
          canApproveGovernanceRequests: false,
          canManageHr: true,
          canPreparePayroll: true,
          canProcessSalaryPayments: false,
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: false,
          attendanceReminders: false,
          assignmentDeadlines: false,
          marksReminders: false,
          compactDensity: false,
        },
      },
    },
    // Management / Correspondent (Restricted Payroll Approval Workspace — separate login role without Admin access)
    {
      password: 'Management@2026',
      user: {
        id: 'STF-MGT-001',
        employeeId: 'EMP-MGT-001',
        role: 'MANAGEMENT',
        designation: 'Correspondent & Managing Trustee',
        department: 'School Trust & Management',
        qualification: 'M.B.A., Trust Leadership',
        joiningDate: '2016-01-01',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mr. Suryaprakash Shetty',
        email: 'management@xyraschool.edu',
        mobile: '9845090001',
        username: 'correspondent.shetty',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-MGT',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          canExportReports: true,
          canApproveFinalPayroll: true,
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: true,
          attendanceReminders: false,
          assignmentDeadlines: false,
          marksReminders: false,
          compactDensity: false,
        },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-ADM-209',
        employeeId: 'EMP-ADM-209',
        role: 'ADMINISTRATIVE_STAFF',
        designation: 'Admission Officer (Admissions & Student Records)',
        department: 'Admissions & Registration',
        qualification: 'MBA HR & Operations',
        joiningDate: '2022-07-18',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Ms. Meera Krishnan',
        email: 'admissions@xyraschool.edu',
        mobile: '9845020209',
        username: 'meera.krishnan',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-ADM',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
          canMarkAttendance: false,
          canSubmitAttendanceCorrection: false,
          canCreateAssignments: false,
          canEvaluateAssignments: false,
          canEnterMarks: false,
          canSubmitMarksForApproval: false,
          canPublishAnnouncements: false,
          canCommunicateWithParents: false,
          canViewParentContact: true,
          canViewDepartmentOverview: false,
          adminDesignation: 'Admission Officer',
          canManageAccounts: false,
          canResetPasswords: false,
          canManageAdmissions: true,
          canManageStudents: true,
          canManageStaffRecords: false,
          canManageAcademics: false,
          canManageFees: false,
          canApplyFeeDiscounts: false,
          canManageOperations: false,
          canApproveGovernanceRequests: false,
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: true,
          attendanceReminders: false,
          assignmentDeadlines: false,
          marksReminders: false,
          compactDensity: false,
        },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-305',
        employeeId: 'EMP-STF-305',
        role: 'OTHER_STAFF',
        designation: 'Librarian & Campus Operations Staff',
        department: 'Library & Non-Teaching Operations',
        qualification: 'M.Lib.Sc.',
        joiningDate: '2022-03-14',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mr. Deepak Hegde',
        email: 'library.staff@xyraschool.edu',
        mobile: '9845030305',
        username: 'deepak.hegde',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-OPS',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Librarian',
          canAccessDutyStudentRoster: true,
          canManageLibraryOps: true,
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: false,
          attendanceReminders: false,
          assignmentDeadlines: false,
          marksReminders: false,
          compactDensity: false,
        },
      },
    },
    // Representative Other Staff Accounts sharing the SINGLE OTHER_STAFF Login Role
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-310',
        employeeId: 'EMP-STF-310',
        role: 'OTHER_STAFF',
        designation: 'Senior School Bus Driver',
        department: 'Transport & Fleet Operations',
        qualification: 'Heavy Vehicle Commercial License (PSV)',
        joiningDate: '2020-01-15',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mr. Ramesh Gowda',
        email: 'driver@xyraschool.edu',
        mobile: '9845077881',
        username: 'ramesh.driver',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-OPS',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Driver',
          canManageTransportDriverOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: true, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-315',
        employeeId: 'EMP-STF-315',
        role: 'OTHER_STAFF',
        designation: 'School Nurse & Infirmary Coordinator',
        department: 'Medical Room & Student Wellness',
        qualification: 'B.Sc. Nursing (Registered Nurse)',
        joiningDate: '2021-04-05',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Ms. Asha Fernandez',
        email: 'nurse@xyraschool.edu',
        mobile: '9845030315',
        username: 'asha.nurse',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-OPS',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'School Nurse',
          canAccessDutyStudentRoster: true,
          canManageMedicalRoomOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: true, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-320',
        employeeId: 'EMP-STF-320',
        role: 'OTHER_STAFF',
        designation: 'Chief Campus Security Officer',
        department: 'Campus Security & Gate Control',
        qualification: 'Security & Emergency Safety Certified',
        joiningDate: '2019-11-01',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mr. Manjunath Reddy',
        email: 'security@xyraschool.edu',
        mobile: '9845030320',
        username: 'manjunath.security',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-OPS',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Security Staff',
          canAccessDutyStudentRoster: true,
          canManageSecurityGateOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: true, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-325',
        employeeId: 'EMP-STF-325',
        role: 'OTHER_STAFF',
        designation: 'Facility & Maintenance Technician',
        department: 'Campus Maintenance & Engineering',
        qualification: 'ITI Electrical & Plumbing',
        joiningDate: '2020-08-12',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mr. Suresh Babu',
        email: 'maintenance@xyraschool.edu',
        mobile: '9845030325',
        username: 'suresh.maintenance',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-OPS',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Maintenance Staff',
          canManageMaintenanceOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: false, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-330',
        employeeId: 'EMP-STF-330',
        role: 'OTHER_STAFF',
        designation: 'Science Lab Assistant',
        department: 'Science Laboratories',
        qualification: 'B.Sc. Chemistry & Lab Safety',
        joiningDate: '2022-06-01',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Ms. Anitha Rao',
        email: 'lab.assistant@xyraschool.edu',
        mobile: '9845030330',
        username: 'anitha.lab',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-SCI',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Lab Assistant',
          canManageLabOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: false, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-335',
        employeeId: 'EMP-STF-335',
        role: 'OTHER_STAFF',
        designation: 'Canteen & Nutrition Supervisor',
        department: 'Campus Canteen & Hygiene',
        qualification: 'FSSAI Food Hygiene Certified',
        joiningDate: '2021-09-10',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mrs. Lakshmi Devi',
        email: 'canteen@xyraschool.edu',
        mobile: '9845030335',
        username: 'lakshmi.canteen',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-OPS',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Canteen Staff',
          canManageCanteenOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: false, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    // Science Department Teacher under Dr. Vikram Joshi (HOD)
    {
      password: 'Teacher@2026',
      user: {
        id: 'STF-TCH-125',
        employeeId: 'EMP-TCH-125',
        role: 'TEACHER',
        teacherType: 'SUBJECT_TEACHER',
        designation: 'Science Teacher (Middle School)',
        department: 'Science',
        qualification: 'M.Sc. Biotechnology, B.Ed.',
        joiningDate: '2021-06-10',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Ms. Kavitha Rao',
        email: 'kavitha.rao@xyraschool.edu',
        mobile: '9845010125',
        username: 'kavitha.rao',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-SCI',
        assignedClassSections: ['5-B', '7-C'],
        assignedSubjectCodes: ['EVS-503', 'SCI-703'],
        permissions: {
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
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: false,
          attendanceReminders: true,
          assignmentDeadlines: true,
          marksReminders: true,
          compactDensity: false,
        },
      },
    },
    // Second Login Account linked to EMP-TCH-104 (Demonstrates Multi-Account Employee Rule #19)
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-OPS-104',
        employeeId: 'EMP-TCH-104',
        role: 'OTHER_STAFF',
        designation: 'Exam Cell Coordinator (Linked Account)',
        department: 'Examination Cell',
        qualification: 'M.Sc. Mathematics, B.Ed.',
        joiningDate: '2020-06-15',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mrs. Priya Sharma',
        email: 'priya.examcell@xyraschool.edu',
        mobile: '9845010104',
        username: 'priya.examcell',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-EXAM',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Librarian',
          canAccessDutyStudentRoster: true,
          canManageLibraryOps: true,
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: false,
          attendanceReminders: false,
          assignmentDeadlines: false,
          marksReminders: false,
          compactDensity: false,
        },
      },
    },
    // Representative Other Staff Accounts sharing the SINGLE OTHER_STAFF Login Role
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-310',
        employeeId: 'EMP-STF-310',
        role: 'OTHER_STAFF',
        designation: 'Senior School Bus Driver',
        department: 'Transport & Fleet Operations',
        qualification: 'Heavy Vehicle Commercial License (PSV)',
        joiningDate: '2020-01-15',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mr. Ramesh Gowda',
        email: 'driver@xyraschool.edu',
        mobile: '9845077881',
        username: 'ramesh.driver',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-OPS',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Driver',
          canManageTransportDriverOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: true, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-315',
        employeeId: 'EMP-STF-315',
        role: 'OTHER_STAFF',
        designation: 'School Nurse & Infirmary Coordinator',
        department: 'Medical Room & Student Wellness',
        qualification: 'B.Sc. Nursing (Registered Nurse)',
        joiningDate: '2021-04-05',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Ms. Asha Fernandez',
        email: 'nurse@xyraschool.edu',
        mobile: '9845030315',
        username: 'asha.nurse',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-OPS',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'School Nurse',
          canAccessDutyStudentRoster: true,
          canManageMedicalRoomOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: true, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-320',
        employeeId: 'EMP-STF-320',
        role: 'OTHER_STAFF',
        designation: 'Chief Campus Security Officer',
        department: 'Campus Security & Gate Control',
        qualification: 'Security & Emergency Safety Certified',
        joiningDate: '2019-11-01',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mr. Manjunath Reddy',
        email: 'security@xyraschool.edu',
        mobile: '9845030320',
        username: 'manjunath.security',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-OPS',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Security Staff',
          canAccessDutyStudentRoster: true,
          canManageSecurityGateOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: true, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-325',
        employeeId: 'EMP-STF-325',
        role: 'OTHER_STAFF',
        designation: 'Facility & Maintenance Technician',
        department: 'Campus Maintenance & Engineering',
        qualification: 'ITI Electrical & Plumbing',
        joiningDate: '2020-08-12',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mr. Suresh Babu',
        email: 'maintenance@xyraschool.edu',
        mobile: '9845030325',
        username: 'suresh.maintenance',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-OPS',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Maintenance Staff',
          canManageMaintenanceOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: false, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-330',
        employeeId: 'EMP-STF-330',
        role: 'OTHER_STAFF',
        designation: 'Science Lab Assistant',
        department: 'Science Laboratories',
        qualification: 'B.Sc. Chemistry & Lab Safety',
        joiningDate: '2022-06-01',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Ms. Anitha Rao',
        email: 'lab.assistant@xyraschool.edu',
        mobile: '9845030330',
        username: 'anitha.lab',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-SCI',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Lab Assistant',
          canManageLabOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: false, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    {
      password: 'Staff@2026',
      user: {
        id: 'STF-STF-335',
        employeeId: 'EMP-STF-335',
        role: 'OTHER_STAFF',
        designation: 'Canteen & Nutrition Supervisor',
        department: 'Campus Canteen & Hygiene',
        qualification: 'FSSAI Food Hygiene Certified',
        joiningDate: '2021-09-10',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mrs. Lakshmi Devi',
        email: 'canteen@xyraschool.edu',
        mobile: '9845030335',
        username: 'lakshmi.canteen',
        schoolId: 'SCH-XYRA-01',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-OPS',
        assignedClassSections: [],
        assignedSubjectCodes: [],
        permissions: {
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
          otherStaffCategory: 'Canteen Staff',
          canManageCanteenOps: true,
        },
        preferences: { emailNotifications: true, smsAlerts: false, attendanceReminders: true, assignmentDeadlines: false, marksReminders: false, compactDensity: false },
      },
    },
    // School 2 Principal (Tests Multi-School Data Isolation)
    {
      password: 'Principal@2026',
      user: {
        id: 'STF-SCH2-PRN',
        employeeId: 'EMP-S2-001',
        role: 'PRINCIPAL',
        designation: 'Principal (North Campus)',
        department: 'School Administration',
        qualification: 'M.Ed.',
        joiningDate: '2020-01-10',
        employmentStatus: 'Active',
        accountStatus: 'ACTIVE',
        fullName: 'Mrs. Shalini Verma',
        email: 'principal.north@northbranch.edu',
        mobile: '9845099001',
        username: 'principal.north',
        schoolId: 'SCH-NORTH-02',
        schoolName: 'XyraTech North Campus',
        schoolCode: 'XYRA-NORTH-02',
        academicYearId: 'AY-2026-27',
        academicYear: '2026–2027',
        departmentId: 'DEPT-ADMIN',
        assignedClassSections: ['8-A'],
        assignedSubjectCodes: [],
        permissions: {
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
        },
        preferences: {
          emailNotifications: true,
          smsAlerts: false,
          attendanceReminders: false,
          assignmentDeadlines: false,
          marksReminders: false,
          compactDensity: false,
        },
      },
    },
  ];
}

function buildQuickRosterStudent(opts: {
  studentId: string;
  rollNumber: string;
  firstName: string;
  lastName: string;
  gender: 'Male' | 'Female';
  dob: string;
  bloodGroup: string;
  className: string;
  section: string;
  classTeacher: string;
  fatherName: string;
  fatherPhone: string;
  motherName: string;
  motherPhone: string;
  house: string;
  absentDates: string[];
  midTermPercentage: number;
  unitTestPercentage: number;
  template: InternalStudentRecord;
}): InternalStudentRecord {
  const fullName = `${opts.firstName} ${opts.lastName}`;
  const attendance: AttendanceEntry[] = opts.template.attendance.map((entry, idx) => {
    if (opts.absentDates.includes(entry.date)) {
      return {
        ...entry,
        id: `${opts.studentId}-att-${idx}`,
        status: 'ABSENT',
        checkInTime: undefined,
        remarks: 'Parent notified absence',
        recordedBy: opts.classTeacher,
      };
    }
    return {
      ...entry,
      id: `${opts.studentId}-att-${idx}`,
      recordedBy: opts.classTeacher,
    };
  });

  const examinations: ExamResultRecord[] = opts.template.examinations.slice(0, 2).map((ex, i) => {
    const pct = i === 0 ? opts.midTermPercentage : opts.unitTestPercentage;
    const g = computeSchoolGrade(pct);
    return {
      ...ex,
      id: `${opts.studentId}-ex-${i + 1}`,
      percentage: pct,
      obtainedMarks: Math.round((ex.totalMarks * pct) / 100),
      grade: g.grade,
      resultStatus: g.resultStatus,
      classRank: undefined,
      subjects: ex.subjects.map((sub) => {
        const subObtained = Math.min(
          sub.totalMax,
          Math.max(10, Math.round((sub.totalMax * pct) / 100))
        );
        const theoryObtained = Math.min(sub.theoryMax, Math.round(subObtained * 0.8));
        const practicalObtained = Math.min(sub.practicalMax, subObtained - theoryObtained);
        const subGrade = computeSchoolGrade((subObtained / sub.totalMax) * 100).grade;
        return {
          ...sub,
          theoryObtained,
          practicalObtained,
          totalObtained: theoryObtained + practicalObtained,
          grade: subGrade,
        };
      }),
    };
  });

  return {
    ...opts.template,
    profile: {
      ...opts.template.profile,
      studentId: opts.studentId,
      admissionNumber: opts.studentId,
      rollNumber: opts.rollNumber,
      firstName: opts.firstName,
      lastName: opts.lastName,
      fullName,
      gender: opts.gender,
      dateOfBirth: opts.dob,
      bloodGroup: opts.bloodGroup,
      className: opts.className,
      section: opts.section,
      classTeacher: opts.classTeacher,
      house: opts.house,
      email: `${opts.firstName.toLowerCase()}.${opts.lastName.toLowerCase()}@student.xyraschool.edu`,
      parents: {
        fatherName: opts.fatherName,
        fatherPhone: opts.fatherPhone,
        motherName: opts.motherName,
        motherPhone: opts.motherPhone,
        primaryGuardian: `${opts.fatherName} (Father)`,
        emergencyContactName: opts.motherName,
        emergencyContactPhone: opts.motherPhone,
      },
      achievements: [],
      schoolRecords: [
        {
          id: `${opts.studentId}-rec`,
          title: `AY 2026–27 Enrollment Verified (${opts.className} ${opts.section})`,
          academicYear: '2026–2027',
          date: '2026-04-01',
          summary: 'Academic promotion and subject registration completed.',
        },
      ],
    },
    attendance,
    examinations,
    homework: opts.template.homework.map((hw) => ({
      ...hw,
      id: `${opts.studentId}-${hw.id}`,
    })),
    communications: [],
    recentActivities: [],
  };
}

/**
 * Expands the core portal dataset with the full Grade 8A, Grade 8B, and Grade 5B rosters
 * so teachers and parents share a unified central student database.
 */
export function createCentralStudentRegistry(): Record<string, InternalStudentRecord> {
  const base = createInitialStudentRecords();
  const grade8Template = base.STU2026001;
  const grade5Template = base.STU2026014;

  const extraStudents: InternalStudentRecord[] = [
    // Grade 8 - Section A (complementing STU2026001 Aarav Kumar)
    buildQuickRosterStudent({
      studentId: 'STU2026002',
      rollNumber: '09',
      firstName: 'Ishaan',
      lastName: 'Verma',
      gender: 'Male',
      dob: '2013-02-11',
      bloodGroup: 'A+',
      className: 'Grade 8',
      section: 'A',
      classTeacher: 'Mrs. Priya Sharma',
      fatherName: 'Manoj Verma',
      fatherPhone: '+91 98451 22001',
      motherName: 'Kavita Verma',
      motherPhone: '+91 98451 22002',
      house: 'Blue Sapphire House',
      absentDates: ['2026-08-19', '2026-09-09', '2026-10-14'],
      midTermPercentage: 81,
      unitTestPercentage: 78,
      template: grade8Template,
    }),
    buildQuickRosterStudent({
      studentId: 'STU2026003',
      rollNumber: '12',
      firstName: 'Meera',
      lastName: 'Nair',
      gender: 'Female',
      dob: '2013-05-24',
      bloodGroup: 'O+',
      className: 'Grade 8',
      section: 'A',
      classTeacher: 'Mrs. Priya Sharma',
      fatherName: 'Suresh Nair',
      fatherPhone: '+91 98451 22003',
      motherName: 'Latha Nair',
      motherPhone: '+91 98451 22004',
      house: 'Emerald Green House',
      absentDates: ['2026-06-17'],
      midTermPercentage: 92,
      unitTestPercentage: 90,
      template: grade8Template,
    }),
    buildQuickRosterStudent({
      studentId: 'STU2026004',
      rollNumber: '15',
      firstName: 'Rohan',
      lastName: 'Kulkarni',
      gender: 'Male',
      dob: '2013-08-03',
      bloodGroup: 'B+',
      className: 'Grade 8',
      section: 'A',
      classTeacher: 'Mrs. Priya Sharma',
      fatherName: 'Prakash Kulkarni',
      fatherPhone: '+91 98451 22005',
      motherName: 'Sneha Kulkarni',
      motherPhone: '+91 98451 22006',
      house: 'Crimson Ruby House',
      absentDates: ['2026-07-08', '2026-08-05', '2026-09-16', '2026-11-11'],
      midTermPercentage: 73,
      unitTestPercentage: 70,
      template: grade8Template,
    }),
    buildQuickRosterStudent({
      studentId: 'STU2026005',
      rollNumber: '18',
      firstName: 'Sanya',
      lastName: 'Deshmukh',
      gender: 'Female',
      dob: '2013-11-19',
      bloodGroup: 'AB+',
      className: 'Grade 8',
      section: 'A',
      classTeacher: 'Mrs. Priya Sharma',
      fatherName: 'Nitin Deshmukh',
      fatherPhone: '+91 98451 22007',
      motherName: 'Pooja Deshmukh',
      motherPhone: '+91 98451 22008',
      house: 'Emerald Green House',
      absentDates: [],
      midTermPercentage: 89,
      unitTestPercentage: 87,
      template: grade8Template,
    }),
    buildQuickRosterStudent({
      studentId: 'STU2026006',
      rollNumber: '24',
      firstName: 'Vivaan',
      lastName: 'Iyer',
      gender: 'Male',
      dob: '2013-04-28',
      bloodGroup: 'O-',
      className: 'Grade 8',
      section: 'A',
      classTeacher: 'Mrs. Priya Sharma',
      fatherName: 'Karthik Iyer',
      fatherPhone: '+91 98451 22009',
      motherName: 'Shruti Iyer',
      motherPhone: '+91 98451 22010',
      house: 'Amber Gold House',
      absentDates: ['2026-10-07', '2026-11-04'],
      midTermPercentage: 76,
      unitTestPercentage: 79,
      template: grade8Template,
    }),

    // Grade 8 - Section B
    buildQuickRosterStudent({
      studentId: 'STU2026007',
      rollNumber: '02',
      firstName: 'Advait',
      lastName: 'Pillai',
      gender: 'Male',
      dob: '2013-01-30',
      bloodGroup: 'A+',
      className: 'Grade 8',
      section: 'B',
      classTeacher: 'Dr. Vikram Joshi',
      fatherName: 'Gopal Pillai',
      fatherPhone: '+91 98451 33001',
      motherName: 'Bindu Pillai',
      motherPhone: '+91 98451 33002',
      house: 'Blue Sapphire House',
      absentDates: ['2026-09-02'],
      midTermPercentage: 84,
      unitTestPercentage: 82,
      template: grade8Template,
    }),
    buildQuickRosterStudent({
      studentId: 'STU2026008',
      rollNumber: '07',
      firstName: 'Devika',
      lastName: 'Menon',
      gender: 'Female',
      dob: '2013-06-14',
      bloodGroup: 'B+',
      className: 'Grade 8',
      section: 'B',
      classTeacher: 'Dr. Vikram Joshi',
      fatherName: 'Harish Menon',
      fatherPhone: '+91 98451 33003',
      motherName: 'Anitha Menon',
      motherPhone: '+91 98451 33004',
      house: 'Amber Gold House',
      absentDates: ['2026-07-22', '2026-10-21'],
      midTermPercentage: 79,
      unitTestPercentage: 77,
      template: grade8Template,
    }),
    buildQuickRosterStudent({
      studentId: 'STU2026009',
      rollNumber: '14',
      firstName: 'Kabir',
      lastName: 'Sinha',
      gender: 'Male',
      dob: '2013-09-09',
      bloodGroup: 'O+',
      className: 'Grade 8',
      section: 'B',
      classTeacher: 'Dr. Vikram Joshi',
      fatherName: 'Alok Sinha',
      fatherPhone: '+91 98451 33005',
      motherName: 'Ritu Sinha',
      motherPhone: '+91 98451 33006',
      house: 'Crimson Ruby House',
      absentDates: ['2026-08-11', '2026-09-23', '2026-11-12'],
      midTermPercentage: 69,
      unitTestPercentage: 72,
      template: grade8Template,
    }),
    buildQuickRosterStudent({
      studentId: 'STU2026010',
      rollNumber: '19',
      firstName: 'Tara',
      lastName: 'Krishnan',
      gender: 'Female',
      dob: '2013-03-17',
      bloodGroup: 'AB-',
      className: 'Grade 8',
      section: 'B',
      classTeacher: 'Dr. Vikram Joshi',
      fatherName: 'Venu Krishnan',
      fatherPhone: '+91 98451 33007',
      motherName: 'Divya Krishnan',
      motherPhone: '+91 98451 33008',
      house: 'Emerald Green House',
      absentDates: [],
      midTermPercentage: 90,
      unitTestPercentage: 88,
      template: grade8Template,
    }),

    // Grade 5 - Section B (complementing STU2026014 Diya Kumar)
    buildQuickRosterStudent({
      studentId: 'STU2026015',
      rollNumber: '03',
      firstName: 'Anvi',
      lastName: 'Bhatia',
      gender: 'Female',
      dob: '2016-05-05',
      bloodGroup: 'A+',
      className: 'Grade 5',
      section: 'B',
      classTeacher: 'Mrs. Sunita Verma',
      fatherName: 'Rajesh Bhatia',
      fatherPhone: '+91 98451 44001',
      motherName: 'Neha Bhatia',
      motherPhone: '+91 98451 44002',
      house: 'Emerald Green House',
      absentDates: ['2026-09-14'],
      midTermPercentage: 88,
      unitTestPercentage: 86,
      template: grade5Template,
    }),
    buildQuickRosterStudent({
      studentId: 'STU2026016',
      rollNumber: '08',
      firstName: 'Reyansh',
      lastName: 'Kapoor',
      gender: 'Male',
      dob: '2016-10-12',
      bloodGroup: 'B+',
      className: 'Grade 5',
      section: 'B',
      classTeacher: 'Mrs. Sunita Verma',
      fatherName: 'Varun Kapoor',
      fatherPhone: '+91 98451 44003',
      motherName: 'Nandini Kapoor',
      motherPhone: '+91 98451 44004',
      house: 'Blue Sapphire House',
      absentDates: ['2026-08-19', '2026-10-28'],
      midTermPercentage: 83,
      unitTestPercentage: 85,
      template: grade5Template,
    }),
  ];

  const registry: Record<string, InternalStudentRecord> = { ...base };
  for (const stu of extraStudents) {
    registry[stu.profile.studentId] = { ...stu, schoolId: 'SCH-XYRA-01' };
  }
  for (const id of Object.keys(registry)) {
    if (!registry[id].schoolId) registry[id].schoolId = 'SCH-XYRA-01';
  }

  // Second School Campus Student (strictly isolated from SCH-XYRA-01 staff)
  const sch2Stu = buildQuickRosterStudent({
    studentId: 'STU-SCH2-001',
    rollNumber: '01',
    firstName: 'Aryan',
    lastName: 'Choudhary',
    gender: 'Male',
    dob: '2013-03-10',
    bloodGroup: 'A+',
    className: 'Grade 8',
    section: 'A',
    classTeacher: 'Ms. Rekha',
    fatherName: 'Vinay Choudhary',
    fatherPhone: '+91 98111 55001',
    motherName: 'Pallavi Choudhary',
    motherPhone: '+91 98111 55002',
    house: 'North Star House',
    absentDates: [],
    midTermPercentage: 85,
    unitTestPercentage: 83,
    template: grade8Template,
  });
  registry['STU-SCH2-001'] = { ...sch2Stu, schoolId: 'SCH-NORTH-02' };

  return registry;
}

export function createInitialTeacherSubjects(): TeacherSubjectAssignment[] {
  return [
    {
      id: 'tsub-1',
      code: 'MAT-802',
      name: 'Mathematics',
      type: 'Core',
      department: 'Mathematics',
      classSections: ['8-A', '8-B'],
      teacherName: 'Mrs. Priya Sharma',
      syllabusProgress: 78,
      syllabusUnits: [
        { unit: 'Unit 1', title: 'Rational Numbers & Exponents', status: 'Completed' },
        { unit: 'Unit 2', title: 'Linear Equations in One Variable', status: 'Completed' },
        { unit: 'Unit 3', title: 'Understanding Quadrilaterals & Mensuration', status: 'In Progress' },
        { unit: 'Unit 4', title: 'Direct & Inverse Proportions', status: 'Upcoming' },
      ],
      materialCount: 6,
    },
    {
      id: 'tsub-2',
      code: 'SCI-803',
      name: 'Integrated Science',
      type: 'Core',
      department: 'Science',
      classSections: ['8-A', '8-B'],
      teacherName: 'Dr. Vikram Joshi',
      syllabusProgress: 74,
      syllabusUnits: [
        { unit: 'Unit 1', title: 'Force, Pressure & Friction', status: 'Completed' },
        { unit: 'Unit 2', title: 'Synthetic Fibres, Metals & Non-Metals', status: 'Completed' },
        { unit: 'Unit 3', title: 'Cell Structure & Microorganisms', status: 'In Progress' },
        { unit: 'Unit 4', title: 'Light, Sound & Chemical Effects', status: 'Upcoming' },
      ],
      materialCount: 5,
    },
    {
      id: 'tsub-3',
      code: 'EVS-503',
      name: 'Environmental Science',
      type: 'Core',
      department: 'Science',
      classSections: ['5-B'],
      teacherName: 'Dr. Vikram Joshi',
      syllabusProgress: 79,
      syllabusUnits: [
        { unit: 'Unit 1', title: 'Ecosystems & Food Chains', status: 'Completed' },
        { unit: 'Unit 2', title: 'Water Conservation & Watersheds', status: 'Completed' },
        { unit: 'Unit 3', title: 'Earth Science & Natural Resources', status: 'In Progress' },
      ],
      materialCount: 4,
    },
    {
      id: 'tsub-4',
      code: 'ENG-801',
      name: 'English Language & Literature',
      type: 'Core',
      department: 'English & Humanities',
      classSections: ['8-A'],
      teacherName: 'Ms. Ananya Sen',
      syllabusProgress: 74,
      syllabusUnits: [
        { unit: 'Unit 1', title: 'Prose Comprehension & Literary Devices', status: 'Completed' },
        { unit: 'Unit 2', title: 'Active/Passive Voice & Formal Composition', status: 'Completed' },
        { unit: 'Unit 3', title: 'Poetry Appreciation & Debate Skills', status: 'In Progress' },
      ],
      materialCount: 4,
    },
    {
      id: 'tsub-5',
      code: 'SCI-703',
      name: 'Middle School Science',
      type: 'Core',
      department: 'Science',
      classSections: ['7-C'],
      teacherName: 'Ms. Kavitha Rao',
      syllabusProgress: 71,
      syllabusUnits: [
        { unit: 'Unit 1', title: 'Nutrition in Plants & Animals', status: 'Completed' },
        { unit: 'Unit 2', title: 'Acids, Bases & Salts', status: 'Completed' },
        { unit: 'Unit 3', title: 'Heat Transfer & Convection', status: 'In Progress' },
      ],
      materialCount: 3,
    },
    {
      id: 'tsub-6',
      code: 'LDR-801',
      name: 'Leadership & Ethics Seminar',
      type: 'Co-Curricular',
      department: 'School Administration',
      classSections: ['8-A', '8-B'],
      teacherName: 'Dr. Rajeshwar Rao',
      syllabusProgress: 80,
      syllabusUnits: [
        { unit: 'Unit 1', title: 'Civic Ethics & Peer Mentorship', status: 'Completed' },
        { unit: 'Unit 2', title: 'Decision Making & Collaborative Projects', status: 'In Progress' },
      ],
      materialCount: 2,
    },
  ];
}

export function createTeacherTimetableForEmployee(employeeId: string): TeacherTimetableSlot[] {
  if (employeeId === 'EMP-PRN-001') {
    const days: DailyTimetable['day'][] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const basePattern: Array<Omit<TeacherTimetableSlot, 'id' | 'day'>> = [
      { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', isFreePeriod: false, subjectName: 'Homeroom Advisory (Class 7C)', subjectCode: 'LDR-801', classSectionId: '7-C', classLabel: 'Grade 7 – C', room: 'Rm 112', status: 'Completed' },
      { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', isFreePeriod: true, status: 'Free' },
      { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', isFreePeriod: false, subjectName: 'Leadership & Ethics Seminar', subjectCode: 'LDR-801', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204', status: 'Current' },
      { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', isFreePeriod: false, subjectName: 'Leadership & Ethics Seminar', subjectCode: 'LDR-801', classSectionId: '8-B', classLabel: 'Grade 8 – B', room: 'Rm 206', status: 'Upcoming' },
      { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', isFreePeriod: true, status: 'Free' },
      { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', isFreePeriod: true, status: 'Free' },
    ];
    return days.flatMap((day) =>
      basePattern.map((slot) => ({
        ...slot,
        id: `tt-prn-${day}-${slot.periodNumber}`,
        day,
        status: day === 'Friday' ? slot.status : 'Upcoming',
      }))
    );
  }

  if (employeeId === 'EMP-TCH-112') {
    const days: DailyTimetable['day'][] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const basePattern: Array<Omit<TeacherTimetableSlot, 'id' | 'day'>> = [
      { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', isFreePeriod: false, subjectName: 'Integrated Science', subjectCode: 'SCI-803', classSectionId: '8-B', classLabel: 'Grade 8 – B', room: 'Sci Lab 2', status: 'Completed' },
      { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', isFreePeriod: true, status: 'Free' },
      { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', isFreePeriod: false, subjectName: 'Integrated Science', subjectCode: 'SCI-803', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Sci Lab 2', status: 'Completed' },
      { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', isFreePeriod: false, subjectName: 'Environmental Science', subjectCode: 'EVS-503', classSectionId: '5-B', classLabel: 'Grade 5 – B', room: 'Rm 108', status: 'Current' },
      { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', isFreePeriod: true, status: 'Free' },
      { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', isFreePeriod: false, subjectName: 'Dept. Lab Review (HoD)', subjectCode: 'SCI-803', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Sci Lab 1', status: 'Upcoming' },
    ];
    return days.flatMap((day) =>
      basePattern.map((slot) => ({
        ...slot,
        id: `tt-112-${day}-${slot.periodNumber}`,
        day,
        status: day === 'Friday' ? slot.status : 'Upcoming',
      }))
    );
  }

  if (employeeId === 'EMP-TCH-119') {
    const days: DailyTimetable['day'][] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const basePattern: Array<Omit<TeacherTimetableSlot, 'id' | 'day'>> = [
      { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', isFreePeriod: true, status: 'Free' },
      { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', isFreePeriod: false, subjectName: 'English Literature', subjectCode: 'ENG-801', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204', status: 'Completed' },
      { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', isFreePeriod: true, status: 'Free' },
      { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', isFreePeriod: false, subjectName: 'English Grammar Clinic', subjectCode: 'ENG-801', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204', status: 'Current' },
      { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', isFreePeriod: true, status: 'Free' },
      { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', isFreePeriod: true, status: 'Free' },
    ];
    return days.flatMap((day) =>
      basePattern.map((slot) => ({
        ...slot,
        id: `tt-119-${day}-${slot.periodNumber}`,
        day,
        status: day === 'Friday' ? slot.status : 'Upcoming',
      }))
    );
  }

  // Default: Mrs. Priya Sharma (EMP-TCH-104)
  const scheduleByDay: Record<DailyTimetable['day'], Array<Omit<TeacherTimetableSlot, 'id' | 'day'>>> = {
    Monday: [
      { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', isFreePeriod: false, subjectName: 'Mathematics', subjectCode: 'MAT-802', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204' },
      { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', isFreePeriod: false, subjectName: 'Mathematics', subjectCode: 'MAT-802', classSectionId: '8-B', classLabel: 'Grade 8 – B', room: 'Rm 206' },
      { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', isFreePeriod: true },
      { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', isFreePeriod: false, subjectName: 'Mathematics Remediation', subjectCode: 'MAT-802', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204' },
      { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', isFreePeriod: true },
      { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', isFreePeriod: false, subjectName: 'Math Olympiad Club', subjectCode: 'MAT-802', classSectionId: '8-B', classLabel: 'Grade 8 – B', room: 'Rm 206' },
    ],
    Tuesday: [
      { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', isFreePeriod: true },
      { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', isFreePeriod: false, subjectName: 'Mathematics', subjectCode: 'MAT-802', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204' },
      { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', isFreePeriod: false, subjectName: 'Mathematics', subjectCode: 'MAT-802', classSectionId: '8-B', classLabel: 'Grade 8 – B', room: 'Rm 206' },
      { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', isFreePeriod: true },
      { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', isFreePeriod: false, subjectName: 'Class Teacher Advisory', subjectCode: 'MAT-802', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204' },
      { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', isFreePeriod: true },
    ],
    Wednesday: [
      { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', isFreePeriod: false, subjectName: 'Mathematics', subjectCode: 'MAT-802', classSectionId: '8-B', classLabel: 'Grade 8 – B', room: 'Rm 206' },
      { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', isFreePeriod: true },
      { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', isFreePeriod: false, subjectName: 'Mathematics', subjectCode: 'MAT-802', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204' },
      { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', isFreePeriod: false, subjectName: 'Geometry Lab', subjectCode: 'MAT-802', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Math Lab' },
      { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', isFreePeriod: true },
      { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', isFreePeriod: true },
    ],
    Thursday: [
      { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', isFreePeriod: false, subjectName: 'Mathematics', subjectCode: 'MAT-802', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204' },
      { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', isFreePeriod: false, subjectName: 'Mathematics', subjectCode: 'MAT-802', classSectionId: '8-B', classLabel: 'Grade 8 – B', room: 'Rm 206' },
      { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', isFreePeriod: true },
      { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', isFreePeriod: false, subjectName: 'Mathematics Lab', subjectCode: 'MAT-802', classSectionId: '8-B', classLabel: 'Grade 8 – B', room: 'Math Lab' },
      { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', isFreePeriod: true },
      { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', isFreePeriod: false, subjectName: 'Class Teacher Mentoring', subjectCode: 'MAT-802', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204' },
    ],
    Friday: [
      { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', isFreePeriod: false, subjectName: 'Morning Homeroom & Math', subjectCode: 'MAT-802', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204', status: 'Completed' },
      { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', isFreePeriod: false, subjectName: 'Mathematics', subjectCode: 'MAT-802', classSectionId: '8-B', classLabel: 'Grade 8 – B', room: 'Rm 206', status: 'Completed' },
      { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', isFreePeriod: true, status: 'Free' },
      { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', isFreePeriod: false, subjectName: 'Linear Equations Workshop', subjectCode: 'MAT-802', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204', status: 'Current' },
      { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', isFreePeriod: false, subjectName: 'Mensuration Practice', subjectCode: 'MAT-802', classSectionId: '8-B', classLabel: 'Grade 8 – B', room: 'Rm 206', status: 'Upcoming' },
      { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', isFreePeriod: true, status: 'Free' },
    ],
    Saturday: [
      { periodNumber: 1, startTime: '08:30 AM', endTime: '09:15 AM', isFreePeriod: false, subjectName: 'Math Weekly Quiz Review', subjectCode: 'MAT-802', classSectionId: '8-A', classLabel: 'Grade 8 – A', room: 'Rm 204' },
      { periodNumber: 2, startTime: '09:15 AM', endTime: '10:00 AM', isFreePeriod: false, subjectName: 'Mathematics Remedial', subjectCode: 'MAT-802', classSectionId: '8-B', classLabel: 'Grade 8 – B', room: 'Rm 206' },
      { periodNumber: 3, startTime: '10:15 AM', endTime: '11:00 AM', isFreePeriod: true },
      { periodNumber: 4, startTime: '11:00 AM', endTime: '11:45 AM', isFreePeriod: true },
    ],
  };

  return (Object.keys(scheduleByDay) as DailyTimetable['day'][]).flatMap((day) =>
    scheduleByDay[day].map((slot) => ({
      ...slot,
      id: `tt-104-${day}-${slot.periodNumber}`,
      day,
      status: slot.status || (slot.isFreePeriod ? 'Free' : 'Upcoming'),
    }))
  );
}

export function createInitialClassAttendance(
  students: Record<string, InternalStudentRecord>
): ClassAttendanceRecord[] {
  const grade8A = Object.values(students)
    .filter((s) => getStudentClassSectionId(s.profile) === '8-A')
    .sort((a, b) => Number(a.profile.rollNumber) - Number(b.profile.rollNumber));

  const grade5B = Object.values(students)
    .filter((s) => getStudentClassSectionId(s.profile) === '5-B')
    .sort((a, b) => Number(a.profile.rollNumber) - Number(b.profile.rollNumber));

  // Grade 8A is already marked for today (2026-11-27), Grade 8B is PENDING today
  const makeEntries = (
    list: InternalStudentRecord[],
    absentIds: string[] = []
  ): Array<{
    studentId: string;
    admissionNumber: string;
    rollNumber: string;
    fullName: string;
    status: TeacherAttendanceMarkStatus;
    remarks?: string;
  }> =>
    list.map((rec) => {
      const isAbsent = absentIds.includes(rec.profile.studentId);
      return {
        studentId: rec.profile.studentId,
        admissionNumber: rec.profile.admissionNumber,
        rollNumber: rec.profile.rollNumber,
        fullName: rec.profile.fullName,
        status: isAbsent ? 'ABSENT' : 'PRESENT',
        remarks: isAbsent ? 'Medical leave intimated' : undefined,
      };
    });

  return [
    {
      id: 'att-rec-8A-2026-11-27',
      classSectionId: '8-A',
      classLabel: 'Grade 8 – Section A',
      date: '2026-11-27',
      submittedByEmployeeId: 'EMP-TCH-104',
      submittedByName: 'Mrs. Priya Sharma',
      submittedAt: '2026-11-27T08:05:00Z',
      locked: true,
      entries: makeEntries(grade8A, ['STU2026004']),
    },
    {
      id: 'att-rec-8A-2026-11-26',
      classSectionId: '8-A',
      classLabel: 'Grade 8 – Section A',
      date: '2026-11-26',
      submittedByEmployeeId: 'EMP-TCH-104',
      submittedByName: 'Mrs. Priya Sharma',
      submittedAt: '2026-11-26T08:04:00Z',
      locked: true,
      entries: makeEntries(grade8A, []),
    },
    {
      id: 'att-rec-5B-2026-11-27',
      classSectionId: '5-B',
      classLabel: 'Grade 5 – Section B',
      date: '2026-11-27',
      submittedByEmployeeId: 'EMP-TCH-141',
      submittedByName: 'Mrs. Sunita Verma',
      submittedAt: '2026-11-27T08:08:00Z',
      locked: true,
      entries: makeEntries(grade5B, []),
    },
  ];
}

export function createInitialCorrectionRequests(): AttendanceCorrectionRequest[] {
  return [
    {
      id: 'corr-1',
      classSectionId: '8-A',
      classLabel: 'Grade 8 – Section A',
      date: '2026-11-26',
      studentId: 'STU2026006',
      studentName: 'Vivaan Iyer',
      previousStatus: 'ABSENT',
      requestedStatus: 'HALF_DAY',
      reason: 'Student attended morning sessions after dental check-up with parent slip.',
      requestedBy: 'Mrs. Priya Sharma',
      requestedByEmployeeId: 'EMP-TCH-104',
      requestedAt: '2026-11-26T13:20:00Z',
      status: 'Pending',
    },
  ];
}

export function createInitialTeacherAssignments(
  students: Record<string, InternalStudentRecord>
): {
  assignments: TeacherAssignmentItem[];
  submissions: TeacherStudentSubmission[];
} {
  const grade8A = Object.values(students).filter((s) => getStudentClassSectionId(s.profile) === '8-A');
  const grade8B = Object.values(students).filter((s) => getStudentClassSectionId(s.profile) === '8-B');
  const grade5B = Object.values(students).filter((s) => getStudentClassSectionId(s.profile) === '5-B');

  const submissions: TeacherStudentSubmission[] = [
    // Homework 1: Math 8-A
    ...grade8A.map((s, idx) => {
      const submitted = idx > 0;
      const evaluated = idx > 2;
      return {
        id: `sub-hw1-${s.profile.studentId}`,
        assignmentId: 'ta-1',
        assignmentTitle: 'Linear Equations – Word Problems Set 4.2',
        classSectionId: '8-A',
        subjectName: 'Mathematics',
        dueDate: '2026-11-30',
        studentId: s.profile.studentId,
        admissionNumber: s.profile.admissionNumber,
        rollNumber: s.profile.rollNumber,
        studentName: s.profile.fullName,
        submissionStatus: submitted ? ('Submitted' as const) : ('Pending' as const),
        submittedAt: submitted ? '2026-11-27T11:30:00Z' : undefined,
        submissionNote: submitted ? 'Completed all 15 questions with verification checks.' : undefined,
        submittedFileName: submitted ? `${s.profile.firstName}_LinearEquations_4_2.pdf` : undefined,
        evaluationStatus: evaluated
          ? ('Evaluated' as const)
          : submitted
            ? ('Awaiting Evaluation' as const)
            : ('Not Submitted' as const),
        obtainedMarks: evaluated ? 18 : undefined,
        maxMarks: 20,
        grade: evaluated ? 'A+' : undefined,
        teacherFeedback: evaluated ? 'Very clear algebraic steps.' : undefined,
        evaluatedBy: evaluated ? 'Mrs. Priya Sharma' : undefined,
        evaluatedAt: evaluated ? '2026-11-27T13:15:00Z' : undefined,
      };
    }),
    // Homework 2: Math 8-B
    ...grade8B.map((s, idx) => ({
      id: `sub-hw2-${s.profile.studentId}`,
      assignmentId: 'ta-2',
      assignmentTitle: 'Quadrilateral Angles & Polygons Worksheet',
      classSectionId: '8-B',
      subjectName: 'Mathematics',
      dueDate: '2026-11-25',
      studentId: s.profile.studentId,
      admissionNumber: s.profile.admissionNumber,
      rollNumber: s.profile.rollNumber,
      studentName: s.profile.fullName,
      submissionStatus: idx === 2 ? ('Overdue' as const) : ('Submitted' as const),
      submittedAt: idx === 2 ? undefined : '2026-11-24T17:10:00Z',
      submissionNote: idx === 2 ? undefined : 'Diagram constructions attached.',
      submittedFileName: idx === 2 ? undefined : `${s.profile.firstName}_Quadrilaterals.pdf`,
      evaluationStatus:
        idx === 0
          ? ('Evaluated' as const)
          : idx === 2
            ? ('Not Submitted' as const)
            : ('Awaiting Evaluation' as const),
      obtainedMarks: idx === 0 ? 19 : undefined,
      maxMarks: 20,
      grade: idx === 0 ? 'A+' : undefined,
      teacherFeedback: idx === 0 ? 'Accurate protractor measurements.' : undefined,
      evaluatedBy: idx === 0 ? 'Mrs. Priya Sharma' : undefined,
      evaluatedAt: idx === 0 ? '2026-11-25T15:00:00Z' : undefined,
    })),
    // Homework 3: Science 8-A
    ...grade8A.slice(0, 4).map((s, idx) => ({
      id: `sub-hw3-${s.profile.studentId}`,
      assignmentId: 'ta-3',
      assignmentTitle: 'Microorganisms & Cell Structure Lab Journal',
      classSectionId: '8-A',
      subjectName: 'Integrated Science',
      dueDate: '2026-12-03',
      studentId: s.profile.studentId,
      admissionNumber: s.profile.admissionNumber,
      rollNumber: s.profile.rollNumber,
      studentName: s.profile.fullName,
      submissionStatus: idx < 2 ? ('Submitted' as const) : ('Pending' as const),
      submittedAt: idx < 2 ? '2026-11-27T10:15:00Z' : undefined,
      submissionNote: idx < 2 ? 'Attached stained slide sketches and observation log.' : undefined,
      submittedFileName: idx < 2 ? `${s.profile.firstName}_Cell_Lab_Log.pdf` : undefined,
      evaluationStatus: idx < 2 ? ('Awaiting Evaluation' as const) : ('Not Submitted' as const),
      maxMarks: 25,
    })),
    // Homework 4: EVS 5-B
    ...grade5B.map((s) => ({
      id: `sub-hw4-${s.profile.studentId}`,
      assignmentId: 'ta-4',
      assignmentTitle: 'Water Conservation Field Chart',
      classSectionId: '5-B',
      subjectName: 'Environmental Science',
      dueDate: '2026-11-22',
      studentId: s.profile.studentId,
      admissionNumber: s.profile.admissionNumber,
      rollNumber: s.profile.rollNumber,
      studentName: s.profile.fullName,
      submissionStatus: 'Submitted' as const,
      submittedAt: '2026-11-21T16:40:00Z',
      submissionNote: 'Poster & rainwater harvesting diagram submitted.',
      submittedFileName: `${s.profile.firstName}_Water_Poster.pdf`,
      evaluationStatus: 'Evaluated' as const,
      obtainedMarks: 10,
      maxMarks: 10,
      grade: 'A+',
      teacherFeedback: 'Creative & concise presentation.',
      evaluatedBy: 'Dr. Vikram Joshi',
      evaluatedAt: '2026-11-22T17:15:00Z',
    })),
  ];

  const assignments: TeacherAssignmentItem[] = [
    {
      id: 'ta-1',
      title: 'Linear Equations – Word Problems Set 4.2',
      classSectionId: '8-A',
      classLabel: 'Grade 8 – Section A',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics',
      instructions: 'Solve Exercise 4.2 Questions 1–15 in neat steps and upload clear PDF scans.',
      assignedDate: '2026-11-26',
      dueDate: '2026-11-30',
      maxMarks: 20,
      status: 'Published',
      createdByEmployeeId: 'EMP-TCH-104',
      createdByName: 'Mrs. Priya Sharma',
      attachments: [
        { id: 'att-ta-1', fileName: 'Chapter4_Linear_Equations_Worksheet.pdf', fileType: 'PDF', fileSize: '340 KB' },
      ],
      totalStudents: grade8A.length,
      submittedCount: grade8A.length - 1,
      pendingCount: 1,
      evaluatedCount: Math.max(0, grade8A.length - 3),
      overdueCount: 0,
    },
    {
      id: 'ta-2',
      title: 'Quadrilateral Angles & Polygons Worksheet',
      classSectionId: '8-B',
      classLabel: 'Grade 8 – Section B',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics',
      instructions: 'Construct and measure interior angles of irregular pentagons and hexagons.',
      assignedDate: '2026-11-18',
      dueDate: '2026-11-25',
      maxMarks: 20,
      status: 'Published',
      createdByEmployeeId: 'EMP-TCH-104',
      createdByName: 'Mrs. Priya Sharma',
      attachments: [
        { id: 'att-ta-2', fileName: 'Quadrilaterals_Practice_Set.pdf', fileType: 'PDF', fileSize: '280 KB' },
      ],
      totalStudents: grade8B.length,
      submittedCount: grade8B.length - 1,
      pendingCount: 0,
      evaluatedCount: 1,
      overdueCount: 1,
    },
    {
      id: 'ta-3',
      title: 'Microorganisms & Cell Structure Lab Journal',
      classSectionId: '8-A',
      classLabel: 'Grade 8 – Section A',
      subjectCode: 'SCI-803',
      subjectName: 'Integrated Science',
      instructions: 'Label onion peel and cheek cell slides observed during lab period.',
      assignedDate: '2026-11-25',
      dueDate: '2026-12-03',
      maxMarks: 25,
      status: 'Published',
      createdByEmployeeId: 'EMP-TCH-112',
      createdByName: 'Dr. Vikram Joshi',
      attachments: [
        { id: 'att-ta-3', fileName: 'Cell_Microscopy_Template.pdf', fileType: 'PDF', fileSize: '410 KB' },
      ],
      totalStudents: 4,
      submittedCount: 2,
      pendingCount: 2,
      evaluatedCount: 0,
      overdueCount: 0,
    },
    {
      id: 'ta-4',
      title: 'Water Conservation Field Chart',
      classSectionId: '5-B',
      classLabel: 'Grade 5 – Section B',
      subjectCode: 'EVS-503',
      subjectName: 'Environmental Science',
      instructions: 'Design a community rainwater harvesting awareness poster.',
      assignedDate: '2026-11-14',
      dueDate: '2026-11-22',
      maxMarks: 10,
      status: 'Closed',
      createdByEmployeeId: 'EMP-TCH-112',
      createdByName: 'Dr. Vikram Joshi',
      attachments: [],
      totalStudents: grade5B.length,
      submittedCount: grade5B.length,
      pendingCount: 0,
      evaluatedCount: grade5B.length,
      overdueCount: 0,
    },
  ];

  return { assignments, submissions };
}

export function buildInitialTeacherExams(
  students: Record<string, InternalStudentRecord>
): TeacherExamAssignment[] {
  const getRows = (
    classSectionId: string,
    theoryMax: number,
    practicalMax: number,
    internalMax: number,
    prefillMode: 'submitted' | 'draft' | 'upcoming'
  ): ExamMarkRow[] => {
    const roster = Object.values(students)
      .filter((s) => getStudentClassSectionId(s.profile) === classSectionId)
      .sort((a, b) => Number(a.profile.rollNumber) - Number(b.profile.rollNumber));

    return roster.map((stu, i) => {
      if (prefillMode === 'upcoming') {
        return {
          studentId: stu.profile.studentId,
          admissionNumber: stu.profile.admissionNumber,
          rollNumber: stu.profile.rollNumber,
          studentName: stu.profile.fullName,
          theoryMax,
          theoryObtained: null,
          practicalMax,
          practicalObtained: null,
          internalMax,
          internalObtained: null,
          totalMax: theoryMax + practicalMax + internalMax,
          totalObtained: 0,
          percentage: 0,
          grade: '—',
          remarks: '',
        };
      }

      const ratio = stu.examinations[0]?.percentage ? stu.examinations[0].percentage / 100 : 0.82;
      const t = prefillMode === 'draft' && i === roster.length - 1 ? null : Math.round(theoryMax * ratio);
      const p = prefillMode === 'draft' && i === roster.length - 1 ? null : Math.round(practicalMax * ratio);
      const int = prefillMode === 'draft' && i === roster.length - 1 ? null : Math.round(internalMax * ratio);
      const totalMax = theoryMax + practicalMax + internalMax;
      const totalObtained = (t ?? 0) + (p ?? 0) + (int ?? 0);
      const pct = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(1)) : 0;
      const grade = t === null ? 'Pending' : computeSchoolGrade(pct).grade;

      return {
        studentId: stu.profile.studentId,
        admissionNumber: stu.profile.admissionNumber,
        rollNumber: stu.profile.rollNumber,
        studentName: stu.profile.fullName,
        theoryMax,
        theoryObtained: t,
        practicalMax,
        practicalObtained: p,
        internalMax,
        internalObtained: int,
        totalMax,
        totalObtained,
        percentage: pct,
        grade,
        remarks: grade === 'A+' ? 'Excellent problem solving' : grade === 'Pending' ? '' : 'Consistent progress',
      };
    });
  };

  return [
    {
      id: 'texam-1',
      examName: 'Periodic Assessment – II',
      term: 'Term 2',
      academicYear: '2026–2027',
      examDate: '2026-12-18',
      submissionDeadline: '2026-12-23',
      classSectionId: '8-A',
      classLabel: 'Grade 8 – Section A',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics',
      room: 'Examination Hall B',
      invigilationShift: '09:00 AM – 11:00 AM',
      assignedEmployeeId: 'EMP-TCH-104',
      assignedTeacherName: 'Mrs. Priya Sharma',
      status: 'Marks Draft',
      lastSavedAt: '2026-11-27T11:00:00Z',
      rows: getRows('8-A', 60, 20, 20, 'draft'),
    },
    {
      id: 'texam-2',
      examName: 'Periodic Assessment – II',
      term: 'Term 2',
      academicYear: '2026–2027',
      examDate: '2026-12-20',
      submissionDeadline: '2026-12-24',
      classSectionId: '8-B',
      classLabel: 'Grade 8 – Section B',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics',
      room: 'Examination Hall A',
      invigilationShift: '09:00 AM – 11:00 AM',
      assignedEmployeeId: 'EMP-TCH-104',
      assignedTeacherName: 'Mrs. Priya Sharma',
      status: 'Upcoming',
      rows: getRows('8-B', 60, 20, 20, 'upcoming'),
    },
    {
      id: 'texam-3',
      examName: 'Mid-Term Examination (Term 1)',
      term: 'Term 1',
      academicYear: '2026–2027',
      examDate: '2026-09-25',
      submissionDeadline: '2026-09-29',
      classSectionId: '8-A',
      classLabel: 'Grade 8 – Section A',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics',
      room: 'Rm 204',
      assignedEmployeeId: 'EMP-TCH-104',
      assignedTeacherName: 'Mrs. Priya Sharma',
      status: 'Results Published',
      submittedAt: '2026-09-28T16:15:00Z',
      approvedBy: 'Dr. Rajeshwar Rao (Principal)',
      approvedAt: '2026-09-30T10:00:00Z',
      rows: getRows('8-A', 80, 10, 10, 'submitted'),
    },
    {
      id: 'texam-4',
      examName: 'Mid-Term Science Practicals & Theory',
      term: 'Term 1',
      academicYear: '2026–2027',
      examDate: '2026-11-21',
      submissionDeadline: '2026-11-28',
      classSectionId: '8-A',
      classLabel: 'Grade 8 – Section A',
      subjectCode: 'SCI-803',
      subjectName: 'Integrated Science',
      room: 'Sci Lab 2',
      invigilationShift: '10:30 AM – 12:30 PM',
      assignedEmployeeId: 'EMP-TCH-112',
      assignedTeacherName: 'Dr. Vikram Joshi',
      status: 'Submitted for Approval',
      submittedAt: '2026-11-26T16:40:00Z',
      rows: getRows('8-A', 60, 30, 10, 'submitted'),
    },
    {
      id: 'texam-5',
      examName: 'Periodic Assessment – II (English)',
      term: 'Term 2',
      academicYear: '2026–2027',
      examDate: '2026-12-19',
      submissionDeadline: '2026-12-23',
      classSectionId: '8-A',
      classLabel: 'Grade 8 – Section A',
      subjectCode: 'ENG-801',
      subjectName: 'English Language & Literature',
      room: 'Rm 204',
      assignedEmployeeId: 'EMP-TCH-119',
      assignedTeacherName: 'Ms. Ananya Sen',
      status: 'Upcoming',
      rows: getRows('8-A', 80, 0, 20, 'upcoming'),
    },
    {
      id: 'texam-6',
      examName: 'Mid-Term Science Theory & Viva',
      term: 'Term 1',
      academicYear: '2026–2027',
      examDate: '2026-11-22',
      submissionDeadline: '2026-11-29',
      classSectionId: '7-C',
      classLabel: 'Grade 7 – Section C',
      subjectCode: 'SCI-703',
      subjectName: 'Middle School Science',
      room: 'Rm 112',
      invigilationShift: '09:00 AM – 11:00 AM',
      assignedEmployeeId: 'EMP-TCH-125',
      assignedTeacherName: 'Ms. Kavitha Rao',
      status: 'Submitted for Approval',
      submittedAt: '2026-11-27T09:10:00Z',
      rows: getRows('7-C', 60, 20, 20, 'submitted'),
    },
  ];
}

export function createInitialTeacherResources(): TeacherLearningResource[] {
  return [
    {
      id: 'tres-1',
      title: 'Linear Equations & Word Problem Bank (8A / 8B)',
      subjectName: 'Mathematics',
      subjectCode: 'MAT-802',
      classSectionId: '8-A',
      category: 'Question Bank',
      resourceType: 'Worksheet',
      uploadedBy: 'Mrs. Priya Sharma',
      uploadedAt: '2026-11-18',
      fileSize: '490 KB',
      description: 'Graded practice exercises covering two-step linear equations and age word problems.',
    },
    {
      id: 'tres-2',
      title: 'Quadrilateral Theorems Visual Slides',
      subjectName: 'Mathematics',
      subjectCode: 'MAT-802',
      classSectionId: '8-B',
      category: 'Reference Notes',
      resourceType: 'Reference Slides',
      uploadedBy: 'Mrs. Priya Sharma',
      uploadedAt: '2026-11-22',
      fileSize: '1.3 MB',
      description: 'Annotated proofs for parallelograms, rhombuses, and trapeziums.',
    },
    {
      id: 'tres-3',
      title: 'Cell Microscopy & Staining Lab Safety Guide',
      subjectName: 'Integrated Science',
      subjectCode: 'SCI-803',
      classSectionId: '8-A',
      category: 'Lab Guide',
      resourceType: 'PDF Notes',
      uploadedBy: 'Dr. Vikram Joshi',
      uploadedAt: '2026-11-20',
      fileSize: '860 KB',
      description: 'Slide preparation protocol, methylene blue staining checklist, and observation rubric.',
    },
    {
      id: 'tres-4',
      title: 'Water Conservation Teaching Plan (Grade 5)',
      subjectName: 'Environmental Science',
      subjectCode: 'EVS-503',
      classSectionId: '5-B',
      category: 'Lesson Plan',
      resourceType: 'Study Guide',
      uploadedBy: 'Dr. Vikram Joshi',
      uploadedAt: '2026-11-15',
      fileSize: '610 KB',
      description: 'Activity guide for rooftop rainwater harvesting model demonstrations.',
    },
    {
      id: 'tres-5',
      title: 'Formal Letter & Debate Rubric',
      subjectName: 'English Language & Literature',
      subjectCode: 'ENG-801',
      classSectionId: '8-A',
      category: 'Lesson Plan',
      resourceType: 'Study Guide',
      uploadedBy: 'Ms. Ananya Sen',
      uploadedAt: '2026-11-21',
      fileSize: '320 KB',
      description: 'Assessment rubric for Grade 8 formal essay writing and parliamentary debate.',
    },
  ];
}

export function createInitialStaffAnnouncements(): StaffAnnouncementItem[] {
  return createInitialAnnouncements().map((a, idx) => ({
    ...a,
    expiryDate: idx === 0 ? '2026-12-06' : idx === 1 ? '2026-12-23' : '2026-12-31',
    attachmentName: idx === 0 ? 'PTM_Schedule_Slot_Matrix.pdf' : idx === 1 ? 'Term2_Exam_Guidelines.pdf' : undefined,
  }));
}

export function createInitialTeacherNotifications(): TeacherNotificationItem[] {
  return [
    {
      id: 'tnotif-1',
      category: 'Attendance',
      title: 'Grade 8 – Section B Attendance Pending',
      message: 'Morning attendance for Grade 8B has not been logged for 27 Nov 2026.',
      createdAt: '2026-11-27T09:15:00Z',
      isRead: false,
      targetRoute: '/staff/teacher/attendance',
      recipientEmployeeId: 'EMP-TCH-104',
    },
    {
      id: 'tnotif-2',
      category: 'Assignments',
      title: '5 New Submissions Awaiting Evaluation',
      message: 'Linear Equations Set 4.2 received new PDF submissions from Grade 8A.',
      createdAt: '2026-11-27T11:35:00Z',
      isRead: false,
      targetRoute: '/staff/teacher/assignment-evaluation',
      recipientEmployeeId: 'EMP-TCH-104',
    },
    {
      id: 'tnotif-3',
      category: 'Examinations',
      title: 'Periodic Assessment – II Draft Incomplete',
      message: '1 student mark row remains pending in Grade 8A Mathematics draft.',
      createdAt: '2026-11-27T12:00:00Z',
      isRead: false,
      targetRoute: '/staff/teacher/examinations',
      recipientEmployeeId: 'EMP-TCH-104',
    },
    {
      id: 'tnotif-4',
      category: 'Announcements',
      title: 'Term 2 PTM Coordination Briefing',
      message: 'All class teachers are requested to keep slots confirmed by 02 Dec.',
      createdAt: '2026-11-25T10:00:00Z',
      isRead: true,
      targetRoute: '/staff/teacher/announcements',
    },
    {
      id: 'tnotif-5',
      category: 'Timetable',
      title: 'Science Lab Period Slot Confirmed',
      message: 'Grade 8A Integrated Science moved to Sci Lab 2 for microscopy practicals.',
      createdAt: '2026-11-26T08:45:00Z',
      isRead: false,
      targetRoute: '/staff/teacher/timetable',
      recipientEmployeeId: 'EMP-TCH-112',
    },
    {
      id: 'tnotif-6',
      category: 'Administration',
      title: 'Academic Council Submission Window',
      message: 'HoDs should review Term 2 question papers before 05 Dec 2026.',
      createdAt: '2026-11-24T16:00:00Z',
      isRead: true,
      targetRoute: '/staff/teacher/examinations',
    },
  ];
}

export function createInitialTeacherCommunications(): TeacherCommunicationThread[] {
  return [
    {
      id: 'tcomm-1',
      studentId: 'STU2026001',
      studentName: 'Aarav Kumar',
      classSectionId: '8-A',
      category: 'PTM & Schedule',
      date: '2026-11-25T11:20:00Z',
      senderName: 'Mrs. Priya Sharma',
      senderRole: 'Class Teacher (8A)',
      recipientName: 'Lakshmi Kumar (Parent)',
      channel: 'Portal Message',
      subject: 'Term 2 Parent-Teacher Meeting Slot (10:15 AM)',
      body: 'Dear Mrs. Kumar, your PTM slot for Aarav is confirmed for 05 Dec 2026 at 10:15 AM in Room 204.',
      deliveryStatus: 'Read',
    },
    {
      id: 'tcomm-2',
      studentId: 'STU2026004',
      studentName: 'Rohan Kulkarni',
      classSectionId: '8-A',
      category: 'Attendance',
      date: '2026-11-27T08:30:00Z',
      senderName: 'Mrs. Priya Sharma',
      senderRole: 'Class Teacher (8A)',
      recipientName: 'Prakash Kulkarni (Parent)',
      channel: 'Portal Message',
      subject: 'Attendance Absence Confirmation — 27 Nov 2026',
      body: 'Dear Mr. Kulkarni, we noted Rohan is absent today under the medical leave intimation received.',
      deliveryStatus: 'Delivered',
    },
    {
      id: 'tcomm-3',
      studentId: 'STU2026007',
      studentName: 'Advait Pillai',
      classSectionId: '8-B',
      category: 'Academic Progress',
      date: '2026-11-22T15:10:00Z',
      senderName: 'Dr. Vikram Joshi',
      senderRole: 'HoD — Science',
      recipientName: 'Gopal Pillai (Parent)',
      channel: 'Portal Message',
      subject: 'Science Exhibition Selection Shortlist',
      body: 'Advait’s renewable energy working model has been shortlisted for the Inter-School STEM Expo.',
      deliveryStatus: 'Delivered',
    },
  ];
}

export function createInitialTeacherActivities(): TeacherActivityItem[] {
  return [
    {
      id: 'tact-1',
      category: 'Attendance',
      title: 'Attendance Submitted for Grade 8 – A',
      description: '5 present, 1 absent logged at 08:05 AM for 27 Nov 2026.',
      timestamp: '2026-11-27T08:05:00Z',
    },
    {
      id: 'tact-2',
      category: 'Submissions',
      title: 'New Homework Submissions Received',
      description: '5 students submitted Linear Equations – Word Problems Set 4.2.',
      timestamp: '2026-11-27T11:30:00Z',
    },
    {
      id: 'tact-3',
      category: 'Marks',
      title: 'Marks Draft Saved — Periodic Assessment – II (8A Math)',
      description: '5 of 6 student marks saved; 1 pending verification before submission.',
      timestamp: '2026-11-27T11:00:00Z',
    },
    {
      id: 'tact-4',
      category: 'Assignments',
      title: 'Assignment Published to Grade 8 – A',
      description: 'Linear Equations – Word Problems Set 4.2 assigned with PDF worksheet.',
      timestamp: '2026-11-26T15:10:00Z',
    },
    {
      id: 'tact-5',
      category: 'Communication',
      title: 'Attendance Follow-up Sent to Parent',
      description: 'Portal message delivered to parent of Rohan Kulkarni (STU2026004).',
      timestamp: '2026-11-27T08:30:00Z',
    },
    {
      id: 'tact-6',
      category: 'Announcements',
      title: 'Term 2 PTM Notice Active',
      description: 'Scheduled for Saturday, 05 Dec 2026 from 09:00 AM to 01:30 PM.',
      timestamp: '2026-11-24T09:30:00Z',
    },
  ];
}

// ------------------------------------------------------------------------------
// Server-side Projections & RBAC Filters (Mirrored by Offline Fallback)
// ------------------------------------------------------------------------------
export function isClassAllowedForStaff(
  staff: StaffUser,
  classSectionId: string,
  studentSchoolId = 'SCH-XYRA-01'
): boolean {
  if (staff.schoolId !== studentSchoolId) return false;
  if (staff.role === 'PRINCIPAL') return true;
  return staff.assignedClassSections.includes(classSectionId);
}

export function buildAssignedClassSummaries(
  staff: StaffUser,
  students: Record<string, InternalStudentRecord>,
  attendanceRecords: ClassAttendanceRecord[],
  subjects: TeacherSubjectAssignment[],
  todayIso = '2026-11-27'
): AssignedClassSummary[] {
  const configs =
    staff.role === 'PRINCIPAL'
      ? CLASS_SECTION_CONFIGS
      : CLASS_SECTION_CONFIGS.filter((c) => staff.assignedClassSections.includes(c.classSectionId));

  return configs.map((cfg) => {
    const roster = Object.values(students).filter(
      (s) =>
        (s.schoolId || 'SCH-XYRA-01') === staff.schoolId &&
        getStudentClassSectionId(s.profile) === cfg.classSectionId
    );
    const todayRec = attendanceRecords.find(
      (r) => r.classSectionId === cfg.classSectionId && r.date === todayIso
    );
    const presentToday = todayRec
      ? todayRec.entries.filter((e) => e.status === 'PRESENT').length
      : 0;
    const absentToday = todayRec
      ? todayRec.entries.filter((e) => e.status === 'ABSENT').length
      : 0;
    const leaveToday = todayRec
      ? todayRec.entries.filter((e) => e.status === 'LEAVE').length
      : 0;
    const halfDayToday = todayRec
      ? todayRec.entries.filter((e) => e.status === 'HALF_DAY').length
      : 0;

    const assignedSubs = subjects.filter(
      (sub) =>
        sub.classSections.includes(cfg.classSectionId) &&
        (staff.role === 'PRINCIPAL' || staff.assignedSubjectCodes.includes(sub.code))
    );

    const avgSum = roster.reduce(
      (acc, r) => acc + (r.examinations[0]?.percentage ?? 0),
      0
    );

    return {
      classSectionId: cfg.classSectionId,
      className: cfg.className,
      section: cfg.section,
      academicYear: cfg.academicYear,
      roomNumber: cfg.roomNumber,
      isClassTeacher: staff.classTeacherOf === cfg.classSectionId,
      subjectNames: assignedSubs.map((s) => s.name),
      subjectCodes: assignedSubs.map((s) => s.code),
      totalStudents: roster.length,
      attendanceMarkedToday: Boolean(todayRec),
      presentToday,
      absentToday,
      leaveToday,
      halfDayToday,
      averagePercentage: roster.length > 0 ? Math.round(avgSum / roster.length) : 0,
    };
  });
}

export function buildTeacherStudentList(
  staff: StaffUser,
  students: Record<string, InternalStudentRecord>
): TeacherStudentListItem[] {
  return Object.values(students)
    .filter((rec) =>
      isClassAllowedForStaff(
        staff,
        getStudentClassSectionId(rec.profile),
        rec.schoolId || 'SCH-XYRA-01'
      )
    )
    .map((rec) => {
      const att = computeAttendanceStats(rec.attendance, rec.profile.academicYear);
      const classSectionId = getStudentClassSectionId(rec.profile);
      return {
        studentId: rec.profile.studentId,
        admissionNumber: rec.profile.admissionNumber,
        rollNumber: rec.profile.rollNumber,
        fullName: rec.profile.fullName,
        firstName: rec.profile.firstName,
        lastName: rec.profile.lastName,
        classSectionId,
        className: rec.profile.className,
        section: rec.profile.section,
        status: rec.profile.status,
        attendancePercentage: att.percentage,
        academicAverage: rec.examinations[0]?.percentage ?? 0,
        pendingHomeworkCount: rec.homework.filter((h) => h.status === 'Pending' || h.status === 'Overdue').length,
        house: rec.profile.house,
      };
    })
    .sort((a, b) => a.classSectionId.localeCompare(b.classSectionId) || Number(a.rollNumber) - Number(b.rollNumber));
}

/**
 * Projects a central InternalStudentRecord into the strict Teacher-permitted view:
 * - Zero fee records, zero confidential medical notes, zero disciplinary remarks, zero admin notes
 * - Parent phone numbers stripped unless teacher has canViewParentContact (e.g. Class Teacher / Principal)
 */
export function projectStudentProfileForTeacher(
  rec: InternalStudentRecord,
  staff: StaffUser
): TeacherPermittedStudentProfile {
  const cs = getStudentClassSectionId(rec.profile);
  const canViewContact =
    staff.role === 'PRINCIPAL' ||
    staff.permissions.canViewParentContact ||
    staff.classTeacherOf === cs;
  const att = computeAttendanceStats(rec.attendance, rec.profile.academicYear);

  return {
    profile: {
      ...rec.profile,
      mobile: canViewContact ? rec.profile.mobile : undefined,
      parents: {
        fatherName: rec.profile.parents.fatherName,
        motherName: rec.profile.parents.motherName,
        primaryGuardian: rec.profile.parents.primaryGuardian,
        ...(canViewContact
          ? {
              fatherPhone: rec.profile.parents.fatherPhone,
              motherPhone: rec.profile.parents.motherPhone,
              emergencyContactName: rec.profile.parents.emergencyContactName,
              emergencyContactPhone: rec.profile.parents.emergencyContactPhone,
            }
          : {}),
      },
    },
    canViewParentContact: canViewContact,
    attendanceSummary: {
      workingDays: att.workingDays,
      presentDays: att.presentDays,
      absentDays: att.absentDays,
      leaveDays: att.leaveDays,
      percentage: att.percentage,
    },
    examinations: rec.examinations,
    homework: rec.homework,
  };
}

export function buildTeacherParentOptions(
  staff: StaffUser,
  students: Record<string, InternalStudentRecord>
): TeacherParentOption[] {
  const canSeePhone = staff.role === 'PRINCIPAL' || staff.permissions.canViewParentContact;
  return Object.values(students)
    .filter((s) => isClassAllowedForStaff(staff, getStudentClassSectionId(s.profile)))
    .map((s) => ({
      parentName: s.profile.parents.fatherName,
      relationship: 'Father / Guardian',
      ...(canSeePhone ? { parentPhone: s.profile.parents.fatherPhone } : {}),
      studentId: s.profile.studentId,
      studentName: s.profile.fullName,
      admissionNumber: s.profile.admissionNumber,
      classSectionId: getStudentClassSectionId(s.profile),
      classLabel: `${s.profile.className} – Section ${s.profile.section}`,
    }));
}

export function buildTeacherDashboardData(
  staff: StaffUser,
  students: Record<string, InternalStudentRecord>,
  attendanceRecords: ClassAttendanceRecord[],
  subjects: TeacherSubjectAssignment[],
  timetable: TeacherTimetableSlot[],
  assignments: TeacherAssignmentItem[],
  submissions: TeacherStudentSubmission[],
  exams: TeacherExamAssignment[],
  activities: TeacherActivityItem[]
): TeacherDashboardBundle {
  const classes = buildAssignedClassSummaries(staff, students, attendanceRecords, subjects);
  const totalAssignedStudents = classes.reduce((s, c) => s + c.totalStudents, 0);
  const todayTimetable = timetable.filter((t) => t.day === 'Friday' && !t.isFreePeriod);

  const classesRequiringAttendance = classes.length;
  const attendanceCompleted = classes.filter((c) => c.attendanceMarkedToday).length;
  const attendancePendingCount = Math.max(0, classesRequiringAttendance - attendanceCompleted);
  const totalPresent = classes.reduce((s, c) => s + c.presentToday, 0);
  const totalAbsent = classes.reduce((s, c) => s + c.absentToday, 0);
  const totalLeave = classes.reduce((s, c) => s + c.leaveToday, 0);

  const permittedAssignments = assignments.filter((a) => isClassAllowedForStaff(staff, a.classSectionId));
  const permittedAssignmentIds = new Set(permittedAssignments.map((a) => a.id));
  const permittedSubs = submissions.filter((s) => permittedAssignmentIds.has(s.assignmentId));

  const awaitingEvaluation = permittedSubs.filter((s) => s.evaluationStatus === 'Awaiting Evaluation').length;
  const pendingSubmissions = permittedSubs.filter((s) => s.submissionStatus === 'Pending').length;
  const submittedCount = permittedSubs.filter((s) => s.submissionStatus === 'Submitted').length;
  const overdueCount = permittedSubs.filter((s) => s.submissionStatus === 'Overdue').length;

  const permittedExams = exams.filter(
    (ex) =>
      isClassAllowedForStaff(staff, ex.classSectionId) &&
      (staff.role === 'PRINCIPAL' ||
        staff.permissions.canViewDepartmentOverview ||
        staff.assignedSubjectCodes.includes(ex.subjectCode))
  );

  const pendingMarksCount = permittedExams.filter(
    (e) => e.status === 'Upcoming' || e.status === 'Marks Draft'
  ).length;

  return {
    stats: {
      assignedClassesCount: classes.length,
      assignedSubjectsCount: subjects.filter(
        (sub) => staff.role === 'PRINCIPAL' || staff.assignedSubjectCodes.includes(sub.code)
      ).length,
      totalAssignedStudents,
      todayClassesCount: todayTimetable.length,
      attendancePendingCount,
      homeworkPendingEvaluationCount: awaitingEvaluation,
      marksEntryPendingCount: pendingMarksCount,
      upcomingExamsCount: permittedExams.filter((e) => e.status === 'Upcoming').length,
    },
    todayDate: 'Friday, 27 November 2026',
    todayTimetable,
    subjects: subjects.filter(
      (sub) => staff.role === 'PRINCIPAL' || staff.assignedSubjectCodes.includes(sub.code)
    ),
    upcomingExams: permittedExams,
    recentNotifications: [],
    recentAnnouncements: [],
    attendanceOverview: {
      classesRequiringAttendance,
      attendanceCompleted,
      totalPresent,
      totalAbsent,
      totalLeave,
      averageAttendanceRate:
        totalPresent + totalAbsent + totalLeave > 0
          ? Math.round((totalPresent / (totalPresent + totalAbsent + totalLeave)) * 100)
          : 0,
      weeklyTrend: [
        { label: 'Mon', percentage: 94 },
        { label: 'Tue', percentage: 96 },
        { label: 'Wed', percentage: 92 },
        { label: 'Thu', percentage: 95 },
        { label: 'Fri', percentage: 90 },
      ],
    },
    classes,
    homeworkOverview: {
      totalAssignments: permittedAssignments.length,
      pendingSubmissions,
      submittedCount,
      awaitingEvaluation,
      overdueCount,
    },
    examinationOverview: {
      upcomingCount: permittedExams.filter((e) => e.status === 'Upcoming').length,
      assignedCount: permittedExams.length,
      pendingMarksCount,
      completedCount: permittedExams.filter(
        (e) => e.status === 'Approved' || e.status === 'Results Published'
      ).length,
      awaitingApprovalCount: permittedExams.filter((e) => e.status === 'Submitted for Approval').length,
    },
    recentActivities: activities.slice(0, 6),
  };
}

export function buildPerformanceAnalytics(
  staff: StaffUser,
  students: Record<string, InternalStudentRecord>,
  attendanceRecords: ClassAttendanceRecord[],
  subjects: TeacherSubjectAssignment[],
  submissions: TeacherStudentSubmission[]
): StudentPerformanceAnalytics {
  const classes = buildAssignedClassSummaries(staff, students, attendanceRecords, subjects);
  const roster = Object.values(students).filter((s) =>
    isClassAllowedForStaff(staff, getStudentClassSectionId(s.profile))
  );

  const studentMetrics = roster.map((rec) => {
    const classSectionId = getStudentClassSectionId(rec.profile);
    const att = computeAttendanceStats(rec.attendance, rec.profile.academicYear);
    const mySubs = submissions.filter((sub) => sub.studentId === rec.profile.studentId);
    const doneSubs = mySubs.filter((sub) => sub.submissionStatus === 'Submitted').length;
    const latestExamPercentage = rec.examinations[0]?.percentage ?? 0;
    const previousExamPercentage = rec.examinations[1]?.percentage ?? latestExamPercentage;
    return {
      studentId: rec.profile.studentId,
      admissionNumber: rec.profile.admissionNumber,
      fullName: rec.profile.fullName,
      classSectionId,
      classLabel: `${rec.profile.className} – ${rec.profile.section}`,
      attendancePercentage: att.percentage,
      assignmentCompletionPercentage:
        mySubs.length > 0 ? Math.round((doneSubs / mySubs.length) * 100) : 100,
      latestExamPercentage,
      previousExamPercentage,
      trendDelta: Number((latestExamPercentage - previousExamPercentage).toFixed(1)),
    };
  });

  const classSummaries = classes.map((c) => {
    const clsStudents = studentMetrics.filter((m) => m.classSectionId === c.classSectionId);
    const top = [...clsStudents].sort((a, b) => b.latestExamPercentage - a.latestExamPercentage)[0];
    const attAvg =
      clsStudents.length > 0
        ? Math.round(clsStudents.reduce((s, m) => s + m.attendancePercentage, 0) / clsStudents.length)
        : 0;
    const hwAvg =
      clsStudents.length > 0
        ? Math.round(
            clsStudents.reduce((s, m) => s + m.assignmentCompletionPercentage, 0) / clsStudents.length
          )
        : 0;
    return {
      classSectionId: c.classSectionId,
      classLabel: `${c.className} – Section ${c.section}`,
      averageScore: c.averagePercentage,
      attendanceRate: attAvg,
      assignmentCompletionRate: hwAvg,
      topPerformer: top ? `${top.fullName} (${top.latestExamPercentage}%)` : '—',
    };
  });

  const subjectComparisons = subjects
    .filter(
      (sub) =>
        staff.role === 'PRINCIPAL' ||
        staff.permissions.canViewDepartmentOverview ||
        staff.assignedSubjectCodes.includes(sub.code)
    )
    .flatMap((sub) =>
      sub.classSections
        .filter((cs) => isClassAllowedForStaff(staff, cs))
        .map((cs) => {
          const clsStudents = roster.filter((r) => getStudentClassSectionId(r.profile) === cs);
          const getAvgForExam = (examIdx: number) => {
            const scores: number[] = [];
            for (const s of clsStudents) {
              const ex = s.examinations[examIdx];
              const m = ex?.subjects.find((x) => x.subjectCode === sub.code);
              if (m && m.totalMax > 0) {
                scores.push((m.totalObtained / m.totalMax) * 100);
              }
            }
            return scores.length > 0
              ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
              : 0;
          };
          const midAvg = getAvgForExam(0);
          const utAvg = getAvgForExam(1);
          return {
            subjectCode: sub.code,
            subjectName: sub.name,
            classLabel: cs,
            unitTestAvg: utAvg || midAvg,
            midTermAvg: midAvg,
            passRate: midAvg > 0 ? 100 : 0,
          };
        })
    );

  return { classSummaries, subjectComparisons, studentMetrics };
}

export function createDefaultTeacherTimetables(): Record<string, TeacherTimetableSlot[]> {
  return {
    'EMP-PRN-001': createTeacherTimetableForEmployee('EMP-PRN-001'),
    'EMP-TCH-104': createTeacherTimetableForEmployee('EMP-TCH-104'),
    'EMP-TCH-112': createTeacherTimetableForEmployee('EMP-TCH-112'),
    'EMP-TCH-119': createTeacherTimetableForEmployee('EMP-TCH-119'),
  };
}

export function createInitialPrincipalEventsAndAnnouncements(): {
  events: SchoolEventItem[];
  announcements: StaffAnnouncementItem[];
} {
  return {
    events: createInitialEvents(),
    announcements: createInitialStaffAnnouncements(),
  };
}
