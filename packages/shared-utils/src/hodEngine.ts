// ==============================================================================
// XyraTech School ERP — HOD Department, Class Teacher, Leave, Approvals & Audit
// ==============================================================================

import { SchoolAnnouncementItem } from '@xyratech/shared-types/portal';
import {
  ApprovalAuthorityConfig,
  AttendanceCorrectionRequest,
  AuditLogEntry,
  ClassAttendanceRecord,
  ClassTeacherWorkspaceBundle,
  DepartmentStudentRecordView,
  DepartmentTeacherSummary,
  DisciplineRecommendation,
  HodDashboardBundle,
  LessonPlanItem,
  StaffAnnouncementItem,
  StaffAssignmentRecord,
  StaffLeaveRequest,
  StaffUser,
  StudentAcademicRemark,
  TeacherAssignmentItem,
  TeacherDashboardBundle,
  TeacherExamAssignment,
  TeacherSelfAttendanceRecord,
  TeacherStudentSubmission,
  TeacherSubjectAssignment,
  TeacherTimetableSlot,
} from '@xyratech/shared-types/staff';
import { computeAttendanceStats, InternalStudentRecord } from './portalDataset';
import {
  buildTeacherDashboardData,
  buildTeacherStudentList,
  CLASS_SECTION_CONFIGS,
  getStudentClassSectionId,
  InternalStaffAccount,
} from './staffDataset';

export const DEFAULT_APPROVAL_CONFIG: ApprovalAuthorityConfig = {
  schoolId: 'SCH-XYRA-01',
  leaveApprovalAuthority: 'HOD_PRIMARY_PRINCIPAL_SECONDARY',
  attendanceCorrectionAuthority: 'HOD_FOR_DEPARTMENT',
  requirePrincipalApprovalForHodAssignment: true,
  requirePrincipalApprovalForAcademicYear: true,
  requirePrincipalApprovalForSensitiveAccount: true,
  feeConcessionPrincipalThreshold: 5000,
};

export function createInitialStaffAssignments(): StaffAssignmentRecord[] {
  return [
    // AY 2026-27 Active Assignments
    {
      id: 'asg-1',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-TCH-104',
      staffName: 'Mrs. Priya Sharma',
      departmentId: 'DEPT-MATH',
      classSectionId: '8-A',
      assignmentType: 'CLASS_TEACHER',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
      notes: 'Primary Class Teacher for Grade 8A (max 1 class per AY)',
    },
    {
      id: 'asg-2',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-TCH-104',
      staffName: 'Mrs. Priya Sharma',
      departmentId: 'DEPT-MATH',
      classSectionId: '8-A',
      subjectCode: 'MAT-802',
      assignmentType: 'SUBJECT_TEACHER',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
    },
    {
      id: 'asg-3',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-TCH-104',
      staffName: 'Mrs. Priya Sharma',
      departmentId: 'DEPT-MATH',
      classSectionId: '8-B',
      subjectCode: 'MAT-802',
      assignmentType: 'SUBJECT_TEACHER',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
    },
    // Expired Substitute Assignment (Proves Rule: Expired assignments no longer grant access!)
    {
      id: 'asg-exp-1',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-TCH-104',
      staffName: 'Mrs. Priya Sharma',
      departmentId: 'DEPT-MATH',
      classSectionId: '7-C',
      subjectCode: 'MAT-702',
      assignmentType: 'SUBSTITUTE',
      effectiveStartDate: '2026-10-01',
      effectiveEndDate: '2026-10-31',
      status: 'Expired',
      notes: 'Temporary October medical leave substitute — ended 31 Oct 2026',
    },
    // Historical AY 2025-26 Assignment (Preserved cleanly)
    {
      id: 'asg-hist-1',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2025-26',
      employeeId: 'EMP-TCH-104',
      staffName: 'Mrs. Priya Sharma',
      departmentId: 'DEPT-MATH',
      classSectionId: '7-A',
      assignmentType: 'CLASS_TEACHER',
      effectiveStartDate: '2025-04-01',
      effectiveEndDate: '2026-03-31',
      status: 'Historical',
      notes: 'Previous academic year historical assignment',
    },
    // Principal Teaching Subject Assignments (EMP-PRN-001) - Principal is never Class Teacher
    {
      id: 'asg-prn-sub1',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-PRN-001',
      staffName: 'Dr. Rajeshwar Rao',
      departmentId: 'DEPT-ADMIN',
      classSectionId: '8-A',
      subjectCode: 'LDR-801',
      assignmentType: 'SUBJECT_TEACHER',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
      notes: 'Principal teaches Leadership & Ethics Seminar for Grade 8A',
    },
    {
      id: 'asg-prn-sub2',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-PRN-001',
      staffName: 'Dr. Rajeshwar Rao',
      departmentId: 'DEPT-ADMIN',
      classSectionId: '8-B',
      subjectCode: 'LDR-801',
      assignmentType: 'SUBJECT_TEACHER',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
      notes: 'Principal teaches Leadership & Ethics Seminar for Grade 8B',
    },
    {
      id: 'asg-prn-sub1',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-PRN-001',
      staffName: 'Dr. Rajeshwar Rao',
      departmentId: 'DEPT-ADMIN',
      classSectionId: '8-A',
      subjectCode: 'LDR-801',
      assignmentType: 'SUBJECT_TEACHER',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
    },
    // HOD Science Dept Assignment (Dr. Vikram Joshi — also Class Teacher for Grade 8B)
    {
      id: 'asg-hod-ct',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-TCH-112',
      staffName: 'Dr. Vikram Joshi',
      departmentId: 'DEPT-SCI',
      classSectionId: '8-B',
      assignmentType: 'CLASS_TEACHER',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
      notes: 'Designated Class Teacher for Grade 8B alongside Science HOD role',
    },
    {
      id: 'asg-hod-1',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-TCH-112',
      staffName: 'Dr. Vikram Joshi',
      departmentId: 'DEPT-SCI',
      assignmentType: 'HOD',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
      notes: 'Head of Department — Science (single department oversight)',
    },
    {
      id: 'asg-hod-2',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-TCH-112',
      staffName: 'Dr. Vikram Joshi',
      departmentId: 'DEPT-SCI',
      classSectionId: '8-A',
      subjectCode: 'SCI-803',
      assignmentType: 'SUBJECT_TEACHER',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
    },
    {
      id: 'asg-hod-3',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-TCH-112',
      staffName: 'Dr. Vikram Joshi',
      departmentId: 'DEPT-SCI',
      classSectionId: '8-B',
      subjectCode: 'SCI-803',
      assignmentType: 'SUBJECT_TEACHER',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
    },
    {
      id: 'asg-hod-4',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-TCH-112',
      staffName: 'Dr. Vikram Joshi',
      departmentId: 'DEPT-SCI',
      classSectionId: '5-B',
      subjectCode: 'EVS-503',
      assignmentType: 'SUBJECT_TEACHER',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
    },
    // Science Department Teacher (Ms. Kavitha Rao)
    {
      id: 'asg-sci-125',
      schoolId: 'SCH-XYRA-01',
      academicYearId: 'AY-2026-27',
      employeeId: 'EMP-TCH-125',
      staffName: 'Ms. Kavitha Rao',
      departmentId: 'DEPT-SCI',
      classSectionId: '7-C',
      subjectCode: 'SCI-703',
      assignmentType: 'SUBJECT_TEACHER',
      effectiveStartDate: '2026-04-01',
      effectiveEndDate: '2027-03-31',
      status: 'Active',
    },
  ];
}

export function resolveActiveStaffAssignments(
  employeeId: string,
  schoolId: string,
  assignments: StaffAssignmentRecord[],
  refDate = '2026-11-27'
): StaffAssignmentRecord[] {
  return assignments.filter(
    (a) =>
      a.employeeId === employeeId &&
      a.schoolId === schoolId &&
      a.status === 'Active' &&
      a.effectiveStartDate <= refDate &&
      a.effectiveEndDate >= refDate
  );
}

export function createInitialLessonPlans(): LessonPlanItem[] {
  return [
    {
      id: 'lp-1',
      schoolId: 'SCH-XYRA-01',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics',
      classSectionId: '8-A',
      teacherEmployeeId: 'EMP-TCH-104',
      teacherName: 'Mrs. Priya Sharma',
      unitTitle: 'Unit 2: Linear Equations in One Variable',
      topic: 'Solving Age & Geometry Word Problems via Linear Models',
      plannedDate: '2026-11-26',
      status: 'Completed',
      teachingMethod: 'Interactive Board Walkthrough & Pair Worksheet',
      resourcesNote: 'Chapter4_Linear_Equations_Worksheet.pdf',
    },
    {
      id: 'lp-2',
      schoolId: 'SCH-XYRA-01',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics',
      classSectionId: '8-B',
      teacherEmployeeId: 'EMP-TCH-104',
      teacherName: 'Mrs. Priya Sharma',
      unitTitle: 'Unit 3: Understanding Quadrilaterals',
      topic: 'Angle Sum Property & Diagonal Proofs of Parallelograms',
      plannedDate: '2026-11-29',
      status: 'In Progress',
      teachingMethod: 'Geoboard Construction Activity + Guided Proofs',
    },
    {
      id: 'lp-3',
      schoolId: 'SCH-XYRA-01',
      subjectCode: 'SCI-803',
      subjectName: 'Integrated Science',
      classSectionId: '8-A',
      teacherEmployeeId: 'EMP-TCH-112',
      teacherName: 'Dr. Vikram Joshi',
      unitTitle: 'Unit 3: Cell Structure & Microorganisms',
      topic: 'Microscopy Staining Lab: Plant vs Animal Cells',
      plannedDate: '2026-11-27',
      status: 'Completed',
      teachingMethod: 'Hands-on Compound Microscope Practical in Sci Lab 2',
      resourcesNote: 'Cell Microscopy Safety Guide',
    },
    {
      id: 'lp-4',
      schoolId: 'SCH-XYRA-01',
      subjectCode: 'SCI-703',
      subjectName: 'Middle School Science',
      classSectionId: '7-C',
      teacherEmployeeId: 'EMP-TCH-125',
      teacherName: 'Ms. Kavitha Rao',
      unitTitle: 'Unit 3: Heat Transfer & Convection',
      topic: 'Conduction vs Convection Experiment Demonstration',
      plannedDate: '2026-12-01',
      status: 'Planned',
      teachingMethod: 'Live Demo & Worksheet Analysis',
    },
  ];
}

export function createInitialStaffLeaveRequests(): StaffLeaveRequest[] {
  return [
    {
      id: 'leave-1',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-TCH-125',
      staffName: 'Ms. Kavitha Rao',
      department: 'Science',
      role: 'TEACHER',
      leaveType: 'Casual Leave',
      startDate: '2026-12-04',
      endDate: '2026-12-04',
      daysCount: 1,
      reason: 'Attending state STEM curriculum workshop in Mysuru.',
      status: 'Pending',
      submittedAt: '2026-11-26T09:15:00Z',
    },
    {
      id: 'leave-2',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-TCH-104',
      staffName: 'Mrs. Priya Sharma',
      department: 'Mathematics',
      role: 'TEACHER',
      leaveType: 'Academic Duty',
      startDate: '2026-11-12',
      endDate: '2026-11-12',
      daysCount: 1,
      reason: 'Regional Math Olympiad Zonal Jury representation.',
      status: 'Approved',
      submittedAt: '2026-11-05T11:00:00Z',
      reviewedBy: 'Dr. Rajeshwar Rao',
      reviewedAt: '2026-11-06T10:30:00Z',
      reviewerComment: 'Approved with Period 2 substitution by Mr. Rohan.',
    },
  ];
}

export function createInitialTeacherSelfAttendance(): TeacherSelfAttendanceRecord[] {
  return [
    {
      id: 'tatt-1',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-TCH-104',
      staffName: 'Mrs. Priya Sharma',
      department: 'Mathematics',
      date: '2026-11-27',
      checkInTime: '07:42 AM',
      status: 'PRESENT',
    },
    {
      id: 'tatt-2',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-TCH-104',
      staffName: 'Mrs. Priya Sharma',
      department: 'Mathematics',
      date: '2026-11-26',
      checkInTime: '07:45 AM',
      checkOutTime: '03:15 PM',
      status: 'PRESENT',
    },
    {
      id: 'tatt-3',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-TCH-112',
      staffName: 'Dr. Vikram Joshi',
      department: 'Science',
      date: '2026-11-27',
      checkInTime: '07:38 AM',
      status: 'PRESENT',
    },
    {
      id: 'tatt-4',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-TCH-125',
      staffName: 'Ms. Kavitha Rao',
      department: 'Science',
      date: '2026-11-27',
      checkInTime: '08:11 AM',
      status: 'LATE',
      remarks: '11 min metro transit delay',
    },
  ];
}

export function createInitialStudentRemarks(): StudentAcademicRemark[] {
  return [
    {
      id: 'rem-1',
      schoolId: 'SCH-XYRA-01',
      studentId: 'STU2026001',
      studentName: 'Aarav Kumar',
      admissionNumber: 'STU2026001',
      classSectionId: '8-A',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics',
      authorEmployeeId: 'EMP-TCH-104',
      authorName: 'Mrs. Priya Sharma',
      category: 'Strength',
      requiresAttention: false,
      note: 'Demonstrates Olympiad-level speed on linear word equations.',
      createdAt: '2026-11-24T14:20:00Z',
    },
    {
      id: 'rem-2',
      schoolId: 'SCH-XYRA-01',
      studentId: 'STU2026004',
      studentName: 'Rohan Kulkarni',
      admissionNumber: 'STU2026004',
      classSectionId: '8-A',
      subjectCode: 'SCI-803',
      subjectName: 'Integrated Science',
      authorEmployeeId: 'EMP-TCH-112',
      authorName: 'Dr. Vikram Joshi',
      category: 'Support Required',
      requiresAttention: true,
      note: 'Missed 2 practical microscopy labs; scheduled remedial lab briefing next week.',
      createdAt: '2026-11-26T16:10:00Z',
    },
    {
      id: 'rem-3',
      schoolId: 'SCH-XYRA-01',
      studentId: 'STU2026009',
      studentName: 'Kabir Sinha',
      admissionNumber: 'STU2026009',
      classSectionId: '8-B',
      subjectCode: 'SCI-803',
      subjectName: 'Integrated Science',
      authorEmployeeId: 'EMP-TCH-112',
      authorName: 'Dr. Vikram Joshi',
      category: 'Learning Difficulty',
      requiresAttention: true,
      note: 'Needs extra practice balancing chemical equations and unit conversions.',
      createdAt: '2026-11-25T15:30:00Z',
    },
    {
      id: 'rem-4',
      schoolId: 'SCH-XYRA-01',
      studentId: 'STU2026008',
      studentName: 'Devika Menon',
      admissionNumber: 'STU2026008',
      classSectionId: '8-B',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics',
      authorEmployeeId: 'EMP-TCH-104',
      authorName: 'Mrs. Priya Sharma',
      category: 'Academic Progress',
      requiresAttention: false,
      note: 'Steady improvement in Linear Equations; actively assists peer lab groups.',
      createdAt: '2026-11-26T10:45:00Z',
    },
  ];
}

export function createInitialDisciplineRecommendations(): DisciplineRecommendation[] {
  return [
    {
      id: 'disc-1',
      schoolId: 'SCH-XYRA-01',
      studentId: 'STU2026004',
      studentName: 'Rohan Kulkarni',
      admissionNumber: 'STU2026004',
      classSectionId: '8-A',
      recommendedByEmployeeId: 'EMP-TCH-104',
      recommendedByName: 'Mrs. Priya Sharma',
      severity: 'Observation',
      summary: 'Frequent unscheduled tardiness after lunch break on laboratory days.',
      actionRequested: 'Parent advisory note and mentoring check-in',
      status: 'Pending',
      createdAt: '2026-11-25T13:45:00Z',
    },
  ];
}

export function createInitialAuditLogs(): AuditLogEntry[] {
  return [
    {
      id: 'aud-1',
      schoolId: 'SCH-XYRA-01',
      category: 'Attendance',
      actorEmployeeId: 'EMP-TCH-104',
      actorName: 'Mrs. Priya Sharma',
      actorRole: 'TEACHER (CLASS_TEACHER)',
      action: 'SUBMITTED_CLASS_ATTENDANCE',
      targetType: 'ClassAttendance',
      targetId: '8-A / 2026-11-27',
      newValue: '5 Present, 1 Absent',
      timestamp: '2026-11-27T08:05:00Z',
    },
    {
      id: 'aud-2',
      schoolId: 'SCH-XYRA-01',
      category: 'Marks',
      actorEmployeeId: 'EMP-TCH-112',
      actorName: 'Dr. Vikram Joshi',
      actorRole: 'HOD',
      action: 'SUBMITTED_EXAM_MARKS',
      targetType: 'TeacherExamAssignment',
      targetId: 'texam-4 (8-A Integrated Science)',
      previousValue: 'Marks Draft',
      newValue: 'Submitted for Approval',
      timestamp: '2026-11-26T16:40:00Z',
    },
    {
      id: 'aud-3',
      schoolId: 'SCH-XYRA-01',
      category: 'Assignment',
      actorEmployeeId: 'EMP-PRN-001',
      actorName: 'Dr. Rajeshwar Rao',
      actorRole: 'PRINCIPAL',
      action: 'ASSIGNED_CLASS_TEACHER',
      targetType: 'StaffAssignment',
      targetId: 'EMP-TCH-104 -> Grade 8A (AY 2026-27)',
      previousValue: 'Grade 7A (AY 2025-26)',
      newValue: 'Grade 8A (AY 2026-27)',
      timestamp: '2026-04-01T08:30:00Z',
    },
  ];
}

export function buildClassTeacherWorkspace(
  staff: StaffUser,
  students: Record<string, InternalStudentRecord>,
  attendanceRecords: ClassAttendanceRecord[],
  assignments: TeacherAssignmentItem[],
  remarks: StudentAcademicRemark[],
  disciplineList: DisciplineRecommendation[]
): ClassTeacherWorkspaceBundle | null {
  if (!staff.classTeacherOf) return null;
  const classSectionId = staff.classTeacherOf;
  const cfg = CLASS_SECTION_CONFIGS.find((c) => c.classSectionId === classSectionId);
  const roster = buildTeacherStudentList(staff, students).filter(
    (s) => s.classSectionId === classSectionId
  );

  const avgAtt =
    roster.length > 0
      ? Math.round(roster.reduce((s, r) => s + r.attendancePercentage, 0) / roster.length)
      : 0;
  const avgAcad =
    roster.length > 0
      ? Math.round(roster.reduce((s, r) => s + r.academicAverage, 0) / roster.length)
      : 0;

  const classRemarks = remarks.filter((r) => r.classSectionId === classSectionId);
  const supportStudents = roster
    .map((s) => {
      const reasons: string[] = [];
      if (s.attendancePercentage < 85) reasons.push(`Low attendance (${s.attendancePercentage}%)`);
      if (s.academicAverage < 75) reasons.push(`Academic score below target (${s.academicAverage}%)`);
      const flagged = classRemarks.some((r) => r.studentId === s.studentId && r.requiresAttention);
      if (flagged) reasons.push('Subject teacher flagged learning support needed');
      return {
        studentId: s.studentId,
        fullName: s.fullName,
        admissionNumber: s.admissionNumber,
        attendancePercentage: s.attendancePercentage,
        academicAverage: s.academicAverage,
        reasons,
      };
    })
    .filter((s) => s.reasons.length > 0);

  return {
    classSectionId,
    classLabel: cfg ? `${cfg.className} – Section ${cfg.section}` : classSectionId,
    roomNumber: cfg?.roomNumber || 'Room TBA',
    students: roster,
    attendanceRateAvg: avgAtt,
    classAcademicAvg: avgAcad,
    subjectTeacherRemarks: classRemarks,
    disciplineRecommendations: disciplineList.filter((d) => d.classSectionId === classSectionId),
    studentsRequiringSupport: supportStudents,
    recentHomeworkSummary: assignments.filter((a) => a.classSectionId === classSectionId),
  };
}

export function buildDepartmentStudentMonitoring(
  departmentName: string,
  schoolId: string,
  students: Record<string, InternalStudentRecord>,
  subjects: TeacherSubjectAssignment[],
  remarks: StudentAcademicRemark[]
): DepartmentStudentRecordView[] {
  const deptSubjects = subjects.filter((s) => s.department.toLowerCase() === departmentName.toLowerCase());
  const rows: DepartmentStudentRecordView[] = [];

  for (const stu of Object.values(students)) {
    if ((stu.schoolId || 'SCH-XYRA-01') !== schoolId) continue;
    const cs = getStudentClassSectionId(stu.profile);
    const att = computeAttendanceStats(stu.attendance, stu.profile.academicYear);

    for (const sub of deptSubjects) {
      if (!sub.classSections.includes(cs)) continue;
      const latestExam = stu.examinations[0];
      const subMark = latestExam?.subjects.find((m) => m.subjectCode === sub.code);
      const scorePct = subMark && subMark.totalMax > 0
        ? Math.round((subMark.totalObtained / subMark.totalMax) * 100)
        : latestExam?.percentage ?? 0;

      const remark = remarks.find(
        (r) => r.studentId === stu.profile.studentId && r.subjectCode === sub.code
      );

      rows.push({
        studentId: stu.profile.studentId,
        admissionNumber: stu.profile.admissionNumber,
        rollNumber: stu.profile.rollNumber,
        fullName: stu.profile.fullName,
        classSectionId: cs,
        classLabel: `${stu.profile.className} – ${stu.profile.section}`,
        subjectCode: sub.code,
        subjectName: sub.name,
        subjectTeacher: sub.teacherName,
        attendancePercentage: att.percentage,
        subjectScorePercentage: scorePct,
        latestRemark: remark?.note,
        requiresSupport: scorePct < 75 || Boolean(remark?.requiresAttention),
      });
    }
  }

  return rows.sort((a, b) => a.classSectionId.localeCompare(b.classSectionId) || Number(a.rollNumber) - Number(b.rollNumber));
}

export function buildHodDashboardData(opts: {
  hod: StaffUser;
  accounts: InternalStaffAccount[];
  students: Record<string, InternalStudentRecord>;
  attendanceRecords: ClassAttendanceRecord[];
  subjects: TeacherSubjectAssignment[];
  timetables: Record<string, TeacherTimetableSlot[]>;
  assignments: TeacherAssignmentItem[];
  submissions: TeacherStudentSubmission[];
  exams: TeacherExamAssignment[];
  leaveRequests: StaffLeaveRequest[];
  correctionRequests: AttendanceCorrectionRequest[];
  selfAttendance: TeacherSelfAttendanceRecord[];
  remarks: StudentAcademicRemark[];
  announcements: StaffAnnouncementItem[];
  activities: ReturnType<typeof import('./staffDataset').createInitialTeacherActivities>;
}): HodDashboardBundle {
  const dept = opts.hod.managedDepartment || opts.hod.department;
  const schoolId = opts.hod.schoolId;

  const teachingDashboard: TeacherDashboardBundle = buildTeacherDashboardData(
    opts.hod,
    opts.students,
    opts.attendanceRecords,
    opts.subjects,
    opts.timetables[opts.hod.employeeId] || [],
    opts.assignments,
    opts.submissions,
    opts.exams,
    opts.activities
  );

  const deptAccounts = opts.accounts.filter(
    (a) =>
      a.user.schoolId === schoolId &&
      a.user.department.toLowerCase() === dept.toLowerCase() &&
      (a.user.role === 'HOD' || a.user.role === 'TEACHER')
  );

  const deptSubjects = opts.subjects.filter(
    (s) => s.department.toLowerCase() === dept.toLowerCase()
  );
  const deptSubCodes = new Set(deptSubjects.map((s) => s.code));

  const departmentTeachers: DepartmentTeacherSummary[] = deptAccounts.map((acc) => {
    const u = acc.user;
    const tt = opts.timetables[u.employeeId] || [];
    const weeklyPeriods = tt.filter((t) => !t.isFreePeriod).length;
    const matchedSubs = deptSubjects.filter((s) => u.assignedSubjectCodes.includes(s.code));
    const sylAvg =
      matchedSubs.length > 0
        ? Math.round(matchedSubs.reduce((sum, x) => sum + x.syllabusProgress, 0) / matchedSubs.length)
        : 76;
    const pendingMarks = opts.exams.filter(
      (ex) =>
        ex.assignedEmployeeId === u.employeeId &&
        (ex.status === 'Upcoming' || ex.status === 'Marks Draft' || ex.status === 'Returned for Correction')
    ).length;
    const todayAtt = opts.selfAttendance.find(
      (att) => att.employeeId === u.employeeId && att.date === '2026-11-27'
    );

    return {
      employeeId: u.employeeId,
      fullName: u.fullName,
      designation: u.designation,
      loginRole: u.role,
      department: u.department,
      assignedClasses: u.assignedClassSections,
      assignedSubjects: u.assignedSubjectCodes,
      weeklyPeriods: weeklyPeriods || u.assignedClassSections.length * 6,
      syllabusProgressAvg: sylAvg,
      pendingMarksCount: pendingMarks,
      todayAttendanceStatus: todayAtt?.status || 'PRESENT',
      accountStatus: u.accountStatus,
    };
  });

  const deptStudents = buildDepartmentStudentMonitoring(
    dept,
    schoolId,
    opts.students,
    opts.subjects,
    opts.remarks
  );
  const uniqueStudents = new Set(deptStudents.map((s) => s.studentId));
  const uniqueClasses = new Set(deptStudents.map((s) => s.classSectionId));

  const pendingExamReviews = opts.exams.filter(
    (ex) =>
      deptSubCodes.has(ex.subjectCode) &&
      (ex.status === 'Submitted for Approval' || ex.status === 'Resubmitted' || ex.status === 'Returned for Correction')
  );

  const pendingLeaves = opts.leaveRequests.filter(
    (l) => l.department.toLowerCase() === dept.toLowerCase() && l.status === 'Pending'
  );
  const pendingCorrections = opts.correctionRequests.filter(
    (c) =>
      c.status === 'Pending' &&
      Array.from(uniqueClasses).includes(c.classSectionId)
  );

  const presentTeachers = departmentTeachers.filter(
    (t) => t.todayAttendanceStatus === 'PRESENT' || t.todayAttendanceStatus === 'LATE'
  ).length;

  const syllabusCompletionAvg =
    deptSubjects.length > 0
      ? Math.round(deptSubjects.reduce((s, x) => s + x.syllabusProgress, 0) / deptSubjects.length)
      : 0;

  return {
    departmentId: opts.hod.departmentId || 'DEPT-SCI',
    departmentName: dept,
    departmentStats: {
      totalDepartmentTeachers: departmentTeachers.length,
      totalDepartmentSubjects: deptSubjects.length,
      totalDepartmentStudents: uniqueStudents.size,
      totalClassesCovered: uniqueClasses.size,
      departmentTeacherAttendanceRate:
        departmentTeachers.length > 0
          ? Math.round((presentTeachers / departmentTeachers.length) * 100)
          : 100,
      syllabusCompletionAvg,
      pendingMarksReviews: pendingExamReviews.length,
      pendingDepartmentApprovals: pendingLeaves.length + pendingCorrections.length,
    },
    teachingDashboard,
    departmentTeachers,
    departmentSubjects: deptSubjects,
    departmentStudentsCount: uniqueStudents.size,
    pendingExamReviews,
    pendingLeaveRequests: pendingLeaves,
    pendingCorrectionRequests: pendingCorrections,
    departmentAnnouncements: opts.announcements.filter(
      (a) => a.category === 'Academic' || a.publishedBy.includes('Vikram') || a.category === 'School Notice'
    ),
    timetableConflicts: [
      {
        teacherName: 'Ms. Kavitha Rao',
        day: 'Friday',
        periodNumber: 3,
        issue: 'Unallocated substitution watch buffer available for Grade 7C Science Lab.',
      },
    ],
  };
}
