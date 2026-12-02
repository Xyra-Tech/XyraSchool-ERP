// ==============================================================================
// XyraTech School ERP — HOD, Class Teacher, Leave, Assignment & Audit Router
// ==============================================================================

import { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  buildClassTeacherWorkspace,
  buildDepartmentStudentMonitoring,
  buildHodDashboardData,
  resolveActiveStaffAssignments,
} from '@xyratech/shared-utils/hodEngine';
import { getStudentClassSectionId } from '@xyratech/shared-utils/staffDataset';
import {
  AuditLogEntry,
  DisciplineRecommendation,
  LessonPlanItem,
  StaffAnnouncementItem,
  StaffAssignmentRecord,
  StaffLeaveRequest,
  StaffUser,
  StudentAcademicRemark,
  TeacherSelfAttendanceRecord,
} from '@xyratech/shared-types/staff';
import type { PortalStateStore } from '../../app';

const ReturnMarksSchema = z.object({
  reason: z.string().min(5, 'Provide a clear correction reason (min 5 characters)').max(400),
});

const LessonPlanSchema = z.object({
  subjectCode: z.string().min(2),
  subjectName: z.string().min(2),
  classSectionId: z.string().min(2),
  unitTitle: z.string().min(3).max(160),
  topic: z.string().min(3).max(200),
  plannedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(['Completed', 'In Progress', 'Planned']).default('Planned'),
  teachingMethod: z.string().min(3).max(200),
  resourcesNote: z.string().max(180).optional(),
});

const RemarkCreateSchema = z.object({
  studentId: z.string().min(2),
  subjectCode: z.string().min(2),
  subjectName: z.string().min(2),
  category: z.enum(['Academic Progress', 'Learning Difficulty', 'Strength', 'Support Required']),
  requiresAttention: z.boolean().default(false),
  note: z.string().min(5).max(600),
});

const LeaveCreateSchema = z.object({
  leaveType: z.enum(['Casual Leave', 'Medical Leave', 'Academic Duty']),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(5).max(400),
});

const ClassTeacherStudentEditSchema = z.object({
  primaryLanguage: z.string().min(2).max(50).optional(),
  house: z.string().min(2).max(60).optional(),
  previousSchool: z.string().max(120).optional(),
  addressLine1: z.string().min(3).max(160).optional(),
});

const DisciplineCreateSchema = z.object({
  studentId: z.string().min(2),
  severity: z.enum(['Observation', 'Warning', 'Counseling Referral']),
  summary: z.string().min(5).max(500),
  actionRequested: z.string().min(4).max(300),
});

const DeptAnnouncementSchema = z.object({
  title: z.string().min(4).max(160),
  content: z.string().min(8).max(1500),
  priority: z.enum(['Normal', 'Important', 'Urgent']).default('Important'),
});

const AssignmentCreateSchema = z.object({
  employeeId: z.string().min(3),
  academicYearId: z.string().default('AY-2026-27'),
  departmentId: z.string().optional(),
  classSectionId: z.string().optional(),
  subjectCode: z.string().optional(),
  assignmentType: z.enum(['CLASS_TEACHER', 'SUBJECT_TEACHER', 'HOD', 'SUBSTITUTE']),
  effectiveStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default('2026-04-01'),
  effectiveEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default('2027-03-31'),
  notes: z.string().max(240).optional(),
});

export function recordAudit(
  store: PortalStateStore,
  staff: StaffUser,
  params: Omit<AuditLogEntry, 'id' | 'schoolId' | 'actorEmployeeId' | 'actorName' | 'actorRole' | 'timestamp'>
): void {
  store.auditLogs.unshift({
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    schoolId: staff.schoolId,
    actorEmployeeId: staff.employeeId,
    actorName: staff.fullName,
    actorRole: staff.teacherType ? `${staff.role} (${staff.teacherType})` : staff.role,
    timestamp: new Date().toISOString(),
    ...params,
  });
}

export function registerHodAndWorkspaceRoutes(
  app: Express,
  store: PortalStateStore,
  requireStaffAuth: (req: Request, res: Response, next: NextFunction) => void
): void {
  const requireHodOrPrincipal = (req: Request, res: Response, next: NextFunction): void => {
    const user = req.staffUser;
    if (!user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }
    if (user.role !== 'HOD' && user.role !== 'PRINCIPAL') {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ROLE',
        message: 'Access denied. Restricted to Head of Department or Principal accounts.',
      });
      return;
    }
    next();
  };

  // ----------------------------------------------------------------------------
  // Teacher & HOD Shared Personal Teaching Extensions
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/teacher/assignments-history', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const all = store.staffAssignments.filter(
      (a) => a.schoolId === staff.schoolId && a.employeeId === staff.employeeId
    );
    const active = resolveActiveStaffAssignments(
      staff.employeeId,
      staff.schoolId,
      store.staffAssignments
    );
    res.json({ success: true, data: { all, active } });
  });

  app.get('/api/v1/staff/teacher/lesson-plans', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const items = store.lessonPlans.filter(
      (lp) =>
        lp.schoolId === staff.schoolId &&
        (staff.role === 'PRINCIPAL' ||
          staff.role === 'HOD' ||
          lp.teacherEmployeeId === staff.employeeId ||
          staff.assignedSubjectCodes.includes(lp.subjectCode))
    );
    res.json({ success: true, data: items });
  });

  app.post('/api/v1/staff/teacher/lesson-plans', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    if (!staff.permissions.canCreateAssignments && staff.role !== 'PRINCIPAL' && staff.role !== 'HOD') {
      res.status(403).json({ success: false, code: 'FORBIDDEN_PERMISSION', message: 'Not permitted to create lesson plans.' });
      return;
    }
    const parsed = LessonPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid lesson plan' });
      return;
    }
    if (staff.role !== 'PRINCIPAL' && !staff.assignedClassSections.includes(parsed.data.classSectionId)) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_CLASS_ACCESS', message: 'Class not assigned.' });
      return;
    }
    const created: LessonPlanItem = {
      id: `lp-${Date.now()}`,
      schoolId: staff.schoolId,
      teacherEmployeeId: staff.employeeId,
      teacherName: staff.fullName,
      ...parsed.data,
    };
    store.lessonPlans.unshift(created);
    res.status(201).json({ success: true, data: created });
  });

  app.get('/api/v1/staff/teacher/remarks', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const filtered = store.studentRemarks.filter(
      (r) =>
        r.schoolId === staff.schoolId &&
        (staff.role === 'PRINCIPAL' ||
          staff.classTeacherOf === r.classSectionId ||
          staff.assignedClassSections.includes(r.classSectionId))
    );
    res.json({ success: true, data: filtered });
  });

  app.post('/api/v1/staff/teacher/remarks', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const parsed = RemarkCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid remark' });
      return;
    }
    const stu = store.students[parsed.data.studentId];
    if (!stu || (stu.schoolId || 'SCH-XYRA-01') !== staff.schoolId) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_STUDENT_ACCESS', message: 'Student outside school scope.' });
      return;
    }
    const cs = getStudentClassSectionId(stu.profile);
    if (staff.role !== 'PRINCIPAL' && !staff.assignedClassSections.includes(cs)) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_CLASS_ACCESS', message: 'Student outside your assigned classes.' });
      return;
    }
    const item: StudentAcademicRemark = {
      id: `rem-${Date.now()}`,
      schoolId: staff.schoolId,
      studentId: parsed.data.studentId,
      studentName: stu.profile.fullName,
      admissionNumber: stu.profile.admissionNumber,
      classSectionId: cs,
      subjectCode: parsed.data.subjectCode,
      subjectName: parsed.data.subjectName,
      authorEmployeeId: staff.employeeId,
      authorName: staff.fullName,
      category: parsed.data.category,
      requiresAttention: parsed.data.requiresAttention,
      note: parsed.data.note,
      createdAt: new Date().toISOString(),
    };
    store.studentRemarks.unshift(item);
    res.status(201).json({ success: true, data: item });
  });

  // Leave & Self-Attendance
  app.get('/api/v1/staff/teacher/leave', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const myLeaves = store.staffLeaveRequests.filter(
      (l) => l.schoolId === staff.schoolId && l.employeeId === staff.employeeId
    );
    const myAttendance = store.teacherSelfAttendance.filter(
      (a) => a.schoolId === staff.schoolId && a.employeeId === staff.employeeId
    );
    res.json({ success: true, data: { leaves: myLeaves, attendance: myAttendance } });
  });

  app.post('/api/v1/staff/teacher/leave', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const parsed = LeaveCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid leave request' });
      return;
    }
    if (parsed.data.endDate < parsed.data.startDate) {
      res.status(422).json({ success: false, message: 'End date cannot precede start date.' });
      return;
    }
    const ms = new Date(parsed.data.endDate).getTime() - new Date(parsed.data.startDate).getTime();
    const daysCount = Math.max(1, Math.round(ms / (1000 * 60 * 60 * 24)) + 1);
    const created: StaffLeaveRequest = {
      id: `leave-${Date.now()}`,
      schoolId: staff.schoolId,
      employeeId: staff.employeeId,
      staffName: staff.fullName,
      department: staff.department,
      role: staff.role,
      ...parsed.data,
      daysCount,
      status: 'Pending',
      submittedAt: new Date().toISOString(),
    };
    store.staffLeaveRequests.unshift(created);
    recordAudit(store, staff, {
      category: 'Leave',
      action: 'SUBMITTED_LEAVE_REQUEST',
      targetType: 'StaffLeaveRequest',
      targetId: created.id,
      newValue: `${created.leaveType} (${created.startDate} to ${created.endDate})`,
    });
    res.status(201).json({ success: true, data: created });
  });

  app.post('/api/v1/staff/teacher/self-attendance/check-in', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const today = '2026-11-27';
    const existing = store.teacherSelfAttendance.find(
      (a) => a.employeeId === staff.employeeId && a.date === today
    );
    if (existing) {
      res.status(409).json({ success: false, message: 'Today check-in is already recorded.' });
      return;
    }
    const rec: TeacherSelfAttendanceRecord = {
      id: `tatt-${Date.now()}`,
      schoolId: staff.schoolId,
      employeeId: staff.employeeId,
      staffName: staff.fullName,
      department: staff.department,
      date: today,
      checkInTime: '07:50 AM',
      status: 'PRESENT',
    };
    store.teacherSelfAttendance.unshift(rec);
    res.status(201).json({ success: true, data: rec });
  });

  // ----------------------------------------------------------------------------
  // Class Teacher Workspace (Additional responsibility for ONE assigned class)
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/teacher/class-teacher/workspace', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    if (!staff.classTeacherOf && staff.role !== 'PRINCIPAL') {
      res.status(403).json({
        success: false,
        code: 'NOT_CLASS_TEACHER',
        message: 'Class Teacher Workspace is available only when assigned as a Class Teacher.',
      });
      return;
    }
    const data = buildClassTeacherWorkspace(
      staff,
      store.students,
      store.classAttendance,
      store.teacherAssignments,
      store.studentRemarks,
      store.disciplineRecommendations
    );
    res.json({ success: true, data });
  });

  app.patch('/api/v1/staff/teacher/class-teacher/students/:studentId', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const stu = store.students[String(req.params.studentId || '')];
    if (!stu || (stu.schoolId || 'SCH-XYRA-01') !== staff.schoolId) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_STUDENT_ACCESS', message: 'Forbidden student' });
      return;
    }
    const cs = getStudentClassSectionId(stu.profile);
    if (staff.role !== 'PRINCIPAL' && (staff.classTeacherOf !== cs || !staff.permissions.canEditBasicStudentInfoAsClassTeacher)) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_PERMISSION',
        message: 'Only the assigned Class Teacher with edit clearance may modify permitted basic student fields.',
      });
      return;
    }

    const parsed = ClassTeacherStudentEditSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: 'Invalid student basic fields' });
      return;
    }

    const prevSnapshot = `${stu.profile.house || ''} | ${stu.profile.primaryLanguage} | ${stu.profile.address.line1}`;
    if (parsed.data.primaryLanguage) stu.profile.primaryLanguage = parsed.data.primaryLanguage;
    if (parsed.data.house) stu.profile.house = parsed.data.house;
    if (parsed.data.previousSchool !== undefined) stu.profile.previousSchool = parsed.data.previousSchool;
    if (parsed.data.addressLine1) stu.profile.address.line1 = parsed.data.addressLine1;

    recordAudit(store, staff, {
      category: 'Student Record',
      action: 'UPDATED_BASIC_STUDENT_INFO',
      targetType: 'Student',
      targetId: stu.profile.studentId,
      previousValue: prevSnapshot,
      newValue: `${stu.profile.house || ''} | ${stu.profile.primaryLanguage} | ${stu.profile.address.line1}`,
    });

    res.json({ success: true, data: stu.profile });
  });

  app.post('/api/v1/staff/teacher/class-teacher/discipline', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    const parsed = DisciplineCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid discipline input' });
      return;
    }
    const stu = store.students[parsed.data.studentId];
    if (!stu || (stu.schoolId || 'SCH-XYRA-01') !== staff.schoolId) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_STUDENT_ACCESS', message: 'Forbidden student' });
      return;
    }
    const cs = getStudentClassSectionId(stu.profile);
    if (staff.role !== 'PRINCIPAL' && (staff.classTeacherOf !== cs || !staff.permissions.canRecommendDiscipline)) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_PERMISSION',
        message: 'Only the assigned Class Teacher may file disciplinary recommendations.',
      });
      return;
    }
    const item: DisciplineRecommendation = {
      id: `disc-${Date.now()}`,
      schoolId: staff.schoolId,
      studentId: stu.profile.studentId,
      studentName: stu.profile.fullName,
      admissionNumber: stu.profile.admissionNumber,
      classSectionId: cs,
      recommendedByEmployeeId: staff.employeeId,
      recommendedByName: staff.fullName,
      severity: parsed.data.severity,
      summary: parsed.data.summary,
      actionRequested: parsed.data.actionRequested,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    store.disciplineRecommendations.unshift(item);
    recordAudit(store, staff, {
      category: 'Discipline',
      action: 'RECOMMENDED_DISCIPLINARY_ACTION',
      targetType: 'Student',
      targetId: stu.profile.studentId,
      newValue: `${item.severity}: ${item.actionRequested}`,
    });
    res.status(201).json({ success: true, data: item });
  });

  // ----------------------------------------------------------------------------
  // HOD Department Management Routes
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/hod/dashboard', requireStaffAuth, requireHodOrPrincipal, (req, res) => {
    const hod = req.staffUser!;
    const bundle = buildHodDashboardData({
      hod,
      accounts: store.staffAccounts,
      students: store.students,
      attendanceRecords: store.classAttendance,
      subjects: store.teacherSubjects,
      timetables: store.teacherTimetables,
      assignments: store.teacherAssignments,
      submissions: store.teacherSubmissions,
      exams: store.teacherExams,
      leaveRequests: store.staffLeaveRequests,
      correctionRequests: store.correctionRequests,
      selfAttendance: store.teacherSelfAttendance,
      remarks: store.studentRemarks,
      announcements: store.announcements,
      activities: store.teacherActivities,
    });
    res.json({ success: true, data: bundle });
  });

  app.get('/api/v1/staff/hod/department/students', requireStaffAuth, requireHodOrPrincipal, (req, res) => {
    const hod = req.staffUser!;
    const reqDept = typeof req.query.department === 'string' ? req.query.department : undefined;
    const managedDept = hod.managedDepartment || hod.department;
    if (hod.role === 'HOD' && reqDept && reqDept.toLowerCase() !== managedDept.toLowerCase()) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_DEPARTMENT_SCOPE',
        message: `HOD of ${managedDept} cannot monitor ${reqDept} department students.`,
      });
      return;
    }

    const rows = buildDepartmentStudentMonitoring(
      hod.role === 'PRINCIPAL' && reqDept ? reqDept : managedDept,
      hod.schoolId,
      store.students,
      store.teacherSubjects,
      store.studentRemarks
    );
    res.json({ success: true, data: rows });
  });

  app.get('/api/v1/staff/hod/department/timetable', requireStaffAuth, requireHodOrPrincipal, (req, res) => {
    const hod = req.staffUser!;
    const managedDept = hod.managedDepartment || hod.department;
    const deptAccounts = store.staffAccounts.filter(
      (a) =>
        a.user.schoolId === hod.schoolId &&
        (hod.role === 'PRINCIPAL' || a.user.department.toLowerCase() === managedDept.toLowerCase())
    );
    const schedules = deptAccounts.map((a) => ({
      employeeId: a.user.employeeId,
      fullName: a.user.fullName,
      designation: a.user.designation,
      slots: store.teacherTimetables[a.user.employeeId] || [],
    }));
    res.json({ success: true, data: schedules });
  });

  // HOD Examination Marks Return Workflow (Never silently overwrites teacher marks!)
  app.post(
    '/api/v1/staff/hod/examinations/:examId/return',
    requireStaffAuth,
    requireHodOrPrincipal,
    (req, res) => {
      const hod = req.staffUser!;
      const exam = store.teacherExams.find((e) => e.id === req.params.examId);
      if (!exam) {
        res.status(404).json({ success: false, message: 'Examination not found' });
        return;
      }

      const subj = store.teacherSubjects.find((s) => s.code === exam.subjectCode);
      const managedDept = hod.managedDepartment || hod.department;
      if (
        hod.role === 'HOD' &&
        (!subj || subj.department.toLowerCase() !== managedDept.toLowerCase())
      ) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_DEPARTMENT_SCOPE',
          message: `Access denied. ${exam.subjectName} belongs to another department.`,
        });
        return;
      }

      if (exam.status !== 'Submitted for Approval' && exam.status !== 'Resubmitted') {
        res.status(409).json({
          success: false,
          message: 'Only submitted or resubmitted marks can be returned for correction.',
        });
        return;
      }

      const parsed = ReturnMarksSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({
          success: false,
          message: parsed.error.issues[0]?.message || 'Correction reason is required',
        });
        return;
      }

      const prevStatus = exam.status;
      exam.status = 'Returned for Correction';
      exam.returnedBy = hod.fullName;
      exam.returnedAt = new Date().toISOString();
      exam.returnReason = parsed.data.reason;
      exam.returnHistory = [
        ...(exam.returnHistory || []),
        {
          timestamp: exam.returnedAt,
          actorEmployeeId: hod.employeeId,
          actorName: hod.fullName,
          actorRole: hod.role,
          action: 'Returned for Correction',
          reason: parsed.data.reason,
        },
      ];

      recordAudit(store, hod, {
        category: 'Marks',
        action: 'RETURNED_MARKS_FOR_CORRECTION',
        targetType: 'TeacherExamAssignment',
        targetId: `${exam.id} (${exam.classLabel} ${exam.subjectName})`,
        previousValue: prevStatus,
        newValue: 'Returned for Correction',
        reason: parsed.data.reason,
      });

      res.json({ success: true, data: exam });
    }
  );

  // HOD Department Announcements (scoped to Department, not school-wide)
  app.post(
    '/api/v1/staff/hod/department/communication',
    requireStaffAuth,
    requireHodOrPrincipal,
    (req, res) => {
      const hod = req.staffUser!;
      if (!hod.permissions.canSendDepartmentAnnouncements && hod.role !== 'PRINCIPAL') {
        res.status(403).json({ success: false, code: 'FORBIDDEN_PERMISSION', message: 'Cannot send dept announcements.' });
        return;
      }
      const parsed = DeptAnnouncementSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid notice' });
        return;
      }
      const dept = hod.managedDepartment || hod.department;
      const item: StaffAnnouncementItem = {
        id: `dann-${Date.now()}`,
        title: `[${dept} Dept] ${parsed.data.title}`,
        category: 'Academic',
        priority: parsed.data.priority,
        targetAudience: 'ALL',
        publishedAt: new Date().toISOString(),
        publishedBy: `${hod.fullName} (HOD — ${dept})`,
        isRead: true,
        content: parsed.data.content,
      };
      store.announcements.unshift(item);
      res.status(201).json({ success: true, data: item });
    }
  );

  // HOD Leave & Correction Approvals (governed by School ApprovalAuthorityConfig!)
  app.post('/api/v1/staff/hod/leave/:leaveId/resolve', requireStaffAuth, requireHodOrPrincipal, (req, res) => {
    const hod = req.staffUser!;
    if (
      hod.role === 'HOD' &&
      (store.approvalConfig.leaveApprovalAuthority === 'PRINCIPAL_ONLY' || !hod.permissions.canApproveDepartmentLeave)
    ) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_PERMISSION',
        message: 'School policy restricts leave approvals to the Principal.',
      });
      return;
    }

    const leave = store.staffLeaveRequests.find((l) => l.id === req.params.leaveId);
    if (!leave || leave.schoolId !== hod.schoolId) {
      res.status(404).json({ success: false, message: 'Leave request not found' });
      return;
    }
    const dept = hod.managedDepartment || hod.department;
    if (hod.role === 'HOD' && leave.department.toLowerCase() !== dept.toLowerCase()) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_DEPARTMENT_SCOPE',
        message: 'HOD can only review leave requests within their department.',
      });
      return;
    }

    const decision = req.body?.decision === 'Rejected' ? 'Rejected' : 'Approved';
    const prev = leave.status;
    leave.status = decision;
    leave.reviewedBy = `${hod.fullName} (${hod.role})`;
    leave.reviewedAt = new Date().toISOString();
    leave.reviewerComment = typeof req.body?.comment === 'string' ? req.body.comment : undefined;

    recordAudit(store, hod, {
      category: 'Leave',
      action: decision === 'Approved' ? 'APPROVED_STAFF_LEAVE' : 'REJECTED_STAFF_LEAVE',
      targetType: 'StaffLeaveRequest',
      targetId: leave.id,
      previousValue: prev,
      newValue: decision,
      reason: leave.reviewerComment,
    });

    res.json({ success: true, data: leave });
  });

  app.post(
    '/api/v1/staff/hod/correction-requests/:requestId/resolve',
    requireStaffAuth,
    requireHodOrPrincipal,
    (req, res) => {
      const hod = req.staffUser!;
      if (
        hod.role === 'HOD' &&
        (store.approvalConfig.attendanceCorrectionAuthority === 'PRINCIPAL_ONLY' ||
          !hod.permissions.canApproveDepartmentAttendanceCorrections)
      ) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_PERMISSION',
          message: 'Attendance correction approvals are configured for Principal only.',
        });
        return;
      }
      const corr = store.correctionRequests.find((c) => c.id === req.params.requestId);
      if (!corr) {
        res.status(404).json({ success: false, message: 'Correction request not found' });
        return;
      }
      const decision = req.body?.decision === 'Rejected' ? 'Rejected' : 'Approved';
      corr.status = decision;
      corr.reviewedBy = `${hod.fullName} (${hod.role})`;
      corr.reviewedAt = new Date().toISOString();

      if (decision === 'Approved') {
        const rec = store.classAttendance.find(
          (a) => a.classSectionId === corr.classSectionId && a.date === corr.date
        );
        const row = rec?.entries.find((e) => e.studentId === corr.studentId);
        if (row) {
          row.status = corr.requestedStatus;
          row.remarks = `Approved by HOD: ${corr.reason}`;
        }
      }

      recordAudit(store, hod, {
        category: 'Attendance',
        action: `HOD_${decision.toUpperCase()}_ATTENDANCE_CORRECTION`,
        targetType: 'AttendanceCorrectionRequest',
        targetId: corr.id,
        previousValue: String(corr.previousStatus),
        newValue: decision === 'Approved' ? corr.requestedStatus : 'Rejected',
      });

      res.json({ success: true, data: corr });
    }
  );

  app.get('/api/v1/staff/hod/audit-logs', requireStaffAuth, requireHodOrPrincipal, (req, res) => {
    const staff = req.staffUser!;
    const logs = store.auditLogs.filter((l) => l.schoolId === staff.schoolId);
    res.json({ success: true, data: logs });
  });

  // ----------------------------------------------------------------------------
  // Principal Staff Assignments & Approval Config
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/principal/assignments', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    if (staff.role !== 'PRINCIPAL') {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'Principal access required' });
      return;
    }
    res.json({
      success: true,
      data: {
        assignments: store.staffAssignments.filter((a) => a.schoolId === staff.schoolId),
        approvalConfig: store.approvalConfig,
        auditLogs: store.auditLogs.filter((l) => l.schoolId === staff.schoolId),
      },
    });
  });

  app.post('/api/v1/staff/principal/assignments', requireStaffAuth, (req, res) => {
    const staff = req.staffUser!;
    if (staff.role !== 'PRINCIPAL') {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'Principal access required' });
      return;
    }
    const parsed = AssignmentCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid assignment' });
      return;
    }
    const targetAcc = store.staffAccounts.find(
      (a) => a.user.employeeId === parsed.data.employeeId && a.user.schoolId === staff.schoolId
    );
    if (!targetAcc) {
      res.status(404).json({ success: false, message: 'Staff employee not found in this school.' });
      return;
    }

    // Development Spec Rule #7: Principal cannot be assigned as HOD through the HOD role
    if (targetAcc.user.role === 'PRINCIPAL' && parsed.data.assignmentType === 'HOD') {
      res.status(400).json({
        success: false,
        code: 'PRINCIPAL_CANNOT_BE_HOD',
        message: 'Principal retains highest authority and cannot be assigned as HOD through the HOD role.',
      });
      return;
    }

    // Rule: Principal must not be Class Teacher for any class (Principal may only take classes as Subject Teacher)
    if (targetAcc.user.role === 'PRINCIPAL' && parsed.data.assignmentType === 'CLASS_TEACHER') {
      res.status(400).json({
        success: false,
        code: 'PRINCIPAL_CANNOT_BE_CLASS_TEACHER',
        message: 'Principal retains highest academic oversight and cannot be assigned as Class Teacher for any class. Principal may only take classes as a Subject Teacher.',
      });
      return;
    }

    // Rule #1 & #2 enforcement: Archive previous active assignment cleanly without deleting history
    if (parsed.data.assignmentType === 'CLASS_TEACHER') {
      for (const a of store.staffAssignments) {
        if (
          a.employeeId === parsed.data.employeeId &&
          a.academicYearId === parsed.data.academicYearId &&
          a.assignmentType === 'CLASS_TEACHER' &&
          a.status === 'Active'
        ) {
          a.status = 'Historical';
        }
      }
      if (parsed.data.classSectionId) {
        targetAcc.user.classTeacherOf = parsed.data.classSectionId;
        targetAcc.user.permissions.canEditBasicStudentInfoAsClassTeacher = true;
        targetAcc.user.permissions.canRecommendDiscipline = true;
        if (!targetAcc.user.assignedClassSections.includes(parsed.data.classSectionId)) {
          targetAcc.user.assignedClassSections.push(parsed.data.classSectionId);
        }
      }
    }

    if (parsed.data.assignmentType === 'SUBJECT_TEACHER') {
      if (
        parsed.data.subjectCode &&
        !targetAcc.user.assignedSubjectCodes.includes(parsed.data.subjectCode)
      ) {
        targetAcc.user.assignedSubjectCodes.push(parsed.data.subjectCode);
      }
      if (
        parsed.data.classSectionId &&
        !targetAcc.user.assignedClassSections.includes(parsed.data.classSectionId)
      ) {
        targetAcc.user.assignedClassSections.push(parsed.data.classSectionId);
      }
    }

    const record: StaffAssignmentRecord = {
      id: `asg-${Date.now()}`,
      schoolId: staff.schoolId,
      staffName: targetAcc.user.fullName,
      status: 'Active',
      ...parsed.data,
    };
    store.staffAssignments.unshift(record);

    recordAudit(store, staff, {
      category: 'Assignment',
      action: `CREATED_${parsed.data.assignmentType}_ASSIGNMENT`,
      targetType: 'StaffAssignment',
      targetId: `${parsed.data.employeeId} (${parsed.data.classSectionId || parsed.data.departmentId || ''})`,
      newValue: `${parsed.data.academicYearId} Active`,
    });

    res.status(201).json({ success: true, data: record });
  });
}
