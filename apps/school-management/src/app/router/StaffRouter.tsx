import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { StaffTopRole } from '@xyratech/shared-types/staff';
import { StaffProvider, useStaff } from '../providers/StaffProvider';
import { TeacherShell } from '../../layouts/StaffLayout/TeacherShell';

// Modular Page Imports
import { StaffLoginPage } from '../../modules/auth';
import {
  PrincipalDashboardPage,
  PrincipalApprovalsPage,
  PrincipalOversightPage,
} from '../../modules/principal';
import {
  HodDashboardPage,
  HodDepartmentOverviewPage,
  HodDepartmentTeachersPage,
  HodStudentMonitoringPage,
  HodAttendanceMonitoringPage,
  HodExamReviewPage,
  HodTimetableWorkspacePage,
  HodReportsCommunicationPage,
  HodAuditLogsPage,
} from '../../modules/hod';
import {
  TeacherDashboardPage,
  MyClassesPage,
  MySubjectsPage,
  MyTimetablePage,
  AttendanceManagementPage,
  HomeworkAssignmentsPage,
  AssignmentEvaluationPage,
  ExaminationsMarksPage,
  StudentPerformancePage,
  TeacherAnnouncementsPage,
  TeacherCommunicationPage,
  TeacherNotificationsPage,
  TeacherEventsPage,
  TeacherResourcesPage,
  TeacherProfilePage,
  TeacherStudentsDirectoryPage,
  TeacherStudentProfilePage,
  ClassTeacherWorkspacePage,
  LessonPlanningPage,
  TeacherLeavePage,
  TeacherWorkloadPage,
} from '../../modules/teacher';
import {
  AdminDashboardPage,
  AdminAccountsPage,
  AdminStudentsPage,
  AdminStaffAndAcademicsPage,
  AdminFeesAndOpsPage,
} from '../../modules/admin';
import {
  AdminHrAndPayrollPage,
  MyPayslipsPage,
  ManagementPayrollPage,
} from '../../modules/hr-payroll';
import { CentralTimetablePage } from '../../modules/timetable';
import { OtherStaffOperationsPage } from '../../modules/operations';
import {
  TeacherSettingsPage,
  TeacherSupportPage,
} from '../../modules/settings';

const StaffProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useStaff();
  const location = useLocation();
  if (!user) return <Navigate to="/staff/login" state={{ from: location }} replace />;
  return <>{children}</>;
};

const getHomeRouteForRole = (role: StaffTopRole) => {
  if (role === 'PRINCIPAL') return '/staff/principal/dashboard';
  if (role === 'MANAGEMENT') return '/staff/management/payroll';
  if (role === 'HOD') return '/staff/hod/dashboard';
  if (role === 'ADMINISTRATIVE_STAFF') return '/staff/admin/dashboard';
  if (role === 'OTHER_STAFF') return '/staff/operations/dashboard';
  return '/staff/teacher/dashboard';
};

const StaffRoleRoute: React.FC<{ allowedRoles: StaffTopRole[]; children: React.ReactNode }> = ({
  allowedRoles,
  children,
}) => {
  const { user } = useStaff();
  if (!user) return <Navigate to="/staff/login" replace />;
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }
  return <>{children}</>;
};

const StaffRootRedirect: React.FC = () => {
  const { user } = useStaff();
  if (!user) return <Navigate to="/staff/login" replace />;
  return <Navigate to={getHomeRouteForRole(user.role)} replace />;
};

/**
 * Shared nested teaching routes rendered under both Teacher Portal (/staff/teacher/*)
 * and HOD Teaching Workspace (/staff/hod/teaching/*) without duplicating logic.
 */
function renderSharedTeachingChildRoutes() {
  return (
    <>
      <Route path="classes" element={<MyClassesPage />} />
      <Route path="subjects" element={<MySubjectsPage />} />
      <Route path="workload" element={<TeacherWorkloadPage />} />
      <Route path="timetable" element={<MyTimetablePage />} />
      <Route path="lesson-planning" element={<LessonPlanningPage />} />
      <Route path="students" element={<TeacherStudentsDirectoryPage />} />
      <Route path="students/:studentId" element={<TeacherStudentProfilePage />} />
      <Route path="student-profiles" element={<TeacherStudentProfilePage />} />
      <Route path="class-teacher" element={<ClassTeacherWorkspacePage />} />
      <Route path="attendance" element={<AttendanceManagementPage />} />
      <Route path="assignments" element={<HomeworkAssignmentsPage />} />
      <Route path="assignment-evaluation" element={<AssignmentEvaluationPage />} />
      <Route path="examinations" element={<ExaminationsMarksPage />} />
      <Route path="performance" element={<StudentPerformancePage />} />
      <Route path="announcements" element={<TeacherAnnouncementsPage />} />
      <Route path="communication" element={<TeacherCommunicationPage />} />
      <Route path="notifications" element={<TeacherNotificationsPage />} />
      <Route path="events" element={<TeacherEventsPage />} />
      <Route path="resources" element={<TeacherResourcesPage />} />
      <Route path="leave" element={<TeacherLeavePage />} />
      <Route path="payslips" element={<MyPayslipsPage />} />
      <Route path="profile" element={<TeacherProfilePage />} />
      <Route path="settings" element={<TeacherSettingsPage />} />
      <Route path="support" element={<TeacherSupportPage />} />
    </>
  );
}

export const StaffRouter: React.FC = () => (
  <StaffProvider>
    <Routes>
      <Route path="/" element={<StaffRootRedirect />} />
      <Route path="/staff" element={<StaffRootRedirect />} />
      <Route path="/staff/login" element={<StaffLoginPage />} />

      {/* Principal Leadership, Governance Approvals & Optional Teaching Workspace */}
      <Route
        path="/staff/principal"
        element={
          <StaffProtectedRoute>
            <StaffRoleRoute allowedRoles={['PRINCIPAL']}>
              <TeacherShell mode="PRINCIPAL" />
            </StaffRoleRoute>
          </StaffProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<PrincipalDashboardPage />} />
        <Route path="approvals" element={<PrincipalApprovalsPage />} />
        <Route path="departments" element={<PrincipalOversightPage tab="departments" />} />
        <Route path="staff" element={<AdminStaffAndAcademicsPage mode="staff" />} />
        <Route path="students" element={<TeacherStudentsDirectoryPage />} />
        <Route path="academics" element={<PrincipalOversightPage tab="academics" />} />
        <Route path="attendance" element={<AttendanceManagementPage />} />
        <Route path="examinations" element={<ExaminationsMarksPage />} />
        <Route path="timetable" element={<CentralTimetablePage />} />
        <Route path="oversight" element={<PrincipalOversightPage tab="oversight" />} />
        <Route path="reports" element={<StudentPerformancePage />} />
        <Route path="audit-logs" element={<PrincipalOversightPage tab="audit-logs" />} />
        <Route path="announcements" element={<TeacherAnnouncementsPage />} />
        <Route path="payslips" element={<MyPayslipsPage />} />
        <Route path="profile" element={<TeacherProfilePage />} />
        <Route path="settings" element={<TeacherSettingsPage />} />
        <Route path="support" element={<TeacherSupportPage />} />

        <Route path="teaching">
          <Route index element={<Navigate to="/staff/principal/teaching/dashboard" replace />} />
          <Route path="dashboard" element={<TeacherDashboardPage />} />
          {renderSharedTeachingChildRoutes()}
        </Route>
      </Route>

      {/* Administrative Staff Central Operational ERP Workspace */}
      <Route
        path="/staff/admin"
        element={
          <StaffProtectedRoute>
            <StaffRoleRoute allowedRoles={['ADMINISTRATIVE_STAFF', 'PRINCIPAL']}>
              <TeacherShell mode="ADMIN" />
            </StaffRoleRoute>
          </StaffProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="accounts" element={<AdminAccountsPage />} />
        <Route path="students" element={<AdminStudentsPage />} />
        <Route path="staff" element={<AdminStaffAndAcademicsPage mode="staff" />} />
        <Route path="academics" element={<AdminStaffAndAcademicsPage mode="academics" />} />
        <Route path="timetable" element={<CentralTimetablePage />} />
        <Route path="fees" element={<AdminFeesAndOpsPage mode="fees" />} />
        <Route path="hr" element={<AdminHrAndPayrollPage initialMode="hr" />} />
        <Route path="payroll" element={<AdminHrAndPayrollPage initialMode="payroll" />} />
        <Route path="operations" element={<AdminFeesAndOpsPage mode="operations" />} />
        <Route path="payslips" element={<MyPayslipsPage />} />
        <Route path="profile" element={<TeacherProfilePage />} />
        <Route path="settings" element={<TeacherSettingsPage />} />
        <Route path="support" element={<TeacherSupportPage />} />
      </Route>

      {/* Management / Correspondent Restricted Payroll Approval Workspace */}
      <Route
        path="/staff/management/payroll"
        element={
          <StaffProtectedRoute>
            <StaffRoleRoute allowedRoles={['MANAGEMENT']}>
              <ManagementPayrollPage />
            </StaffRoleRoute>
          </StaffProtectedRoute>
        }
      />

      {/* Other Staff Scoped Designation-Based Operational Portal */}
      <Route
        path="/staff/operations"
        element={
          <StaffProtectedRoute>
            <StaffRoleRoute allowedRoles={['OTHER_STAFF', 'PRINCIPAL', 'ADMINISTRATIVE_STAFF']}>
              <TeacherShell mode="OTHER_STAFF" />
            </StaffRoleRoute>
          </StaffProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<OtherStaffOperationsPage view="dashboard" />} />
        <Route path="duties" element={<OtherStaffOperationsPage view="duties" />} />
        <Route path="attendance" element={<OtherStaffOperationsPage view="attendance" />} />
        <Route path="schedule" element={<OtherStaffOperationsPage view="schedule" />} />
        <Route path="leave" element={<TeacherLeavePage />} />
        <Route path="reports" element={<OtherStaffOperationsPage view="reports" />} />
        <Route path="designation" element={<OtherStaffOperationsPage view="designation" />} />
        <Route path="notifications" element={<TeacherNotificationsPage />} />
        <Route path="payslips" element={<MyPayslipsPage />} />
        <Route path="profile" element={<TeacherProfilePage />} />
        <Route path="settings" element={<TeacherSettingsPage />} />
        <Route path="support" element={<TeacherSupportPage />} />
      </Route>

      {/* HOD Portal Workspace (Combined HOD Department Management + Teaching Workspace) */}
      <Route
        path="/staff/hod"
        element={
          <StaffProtectedRoute>
            <StaffRoleRoute allowedRoles={['HOD', 'PRINCIPAL']}>
              <TeacherShell mode="HOD" />
            </StaffRoleRoute>
          </StaffProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<HodDashboardPage />} />
        <Route path="department/overview" element={<HodDepartmentOverviewPage />} />
        <Route path="department/teachers" element={<HodDepartmentTeachersPage />} />
        <Route path="department/students" element={<HodStudentMonitoringPage />} />
        <Route path="department/attendance" element={<HodAttendanceMonitoringPage />} />
        <Route path="department/examinations" element={<HodExamReviewPage />} />
        <Route path="department/timetable" element={<HodTimetableWorkspacePage />} />
        <Route path="department/reports" element={<HodReportsCommunicationPage mode="reports" />} />
        <Route path="department/communication" element={<HodReportsCommunicationPage mode="communication" />} />
        <Route path="department/audit-logs" element={<HodAuditLogsPage />} />

        <Route path="teaching">
          <Route index element={<Navigate to="/staff/hod/dashboard" replace />} />
          <Route path="dashboard" element={<TeacherDashboardPage />} />
          {renderSharedTeachingChildRoutes()}
        </Route>
      </Route>

      {/* Standard Teacher Portal Workspace */}
      <Route
        path="/staff/teacher"
        element={
          <StaffProtectedRoute>
            <StaffRoleRoute allowedRoles={['TEACHER', 'PRINCIPAL']}>
              <TeacherShell mode="TEACHER" />
            </StaffRoleRoute>
          </StaffProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<TeacherDashboardPage />} />
        {renderSharedTeachingChildRoutes()}
      </Route>

      <Route path="*" element={<StaffRootRedirect />} />
    </Routes>
  </StaffProvider>
);
