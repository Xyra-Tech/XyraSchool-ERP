import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { StaffTopRole } from '@xyratech/shared-types/staff';
import { StaffProvider, useStaff } from '../providers/StaffProvider';
import { TeacherShell } from '../../layouts/StaffLayout/TeacherShell';

// The login screen and the shell chrome stay in the entry chunk so first paint
// never waits on a lazy chunk; every module page below is code-split.
import { StaffLoginPage } from '../../modules/auth';

// ---------------------------------------------------------------------------
// Route-level code splitting: one chunk per feature module (barrel level), so
// opening a page only downloads the modules that page actually needs.
// ---------------------------------------------------------------------------
const PrincipalDashboardPage = React.lazy(async () => ({
  default: (await import('../../modules/principal')).PrincipalDashboardPage,
}));
const PrincipalApprovalsPage = React.lazy(async () => ({
  default: (await import('../../modules/principal')).PrincipalApprovalsPage,
}));
const PrincipalOversightPage = React.lazy(async () => ({
  default: (await import('../../modules/principal')).PrincipalOversightPage,
}));
const MyWorkPage = React.lazy(async () => ({
  default: (await import('../../modules/workflow/MyWorkPage')).MyWorkPage,
}));
const AdmissionsCrmPage = React.lazy(async () => ({
  default: (await import('../../modules/admissions/AdmissionsCrmPage')).AdmissionsCrmPage,
}));

const HodDashboardPage = React.lazy(async () => ({
  default: (await import('../../modules/hod')).HodDashboardPage,
}));
const HodDepartmentOverviewPage = React.lazy(async () => ({
  default: (await import('../../modules/hod')).HodDepartmentOverviewPage,
}));
const HodDepartmentTeachersPage = React.lazy(async () => ({
  default: (await import('../../modules/hod')).HodDepartmentTeachersPage,
}));
const HodStudentMonitoringPage = React.lazy(async () => ({
  default: (await import('../../modules/hod')).HodStudentMonitoringPage,
}));
const HodAttendanceMonitoringPage = React.lazy(async () => ({
  default: (await import('../../modules/hod')).HodAttendanceMonitoringPage,
}));
const HodExamReviewPage = React.lazy(async () => ({
  default: (await import('../../modules/hod')).HodExamReviewPage,
}));
const HodTimetableWorkspacePage = React.lazy(async () => ({
  default: (await import('../../modules/hod')).HodTimetableWorkspacePage,
}));
const HodReportsCommunicationPage = React.lazy(async () => ({
  default: (await import('../../modules/hod')).HodReportsCommunicationPage,
}));
const HodAuditLogsPage = React.lazy(async () => ({
  default: (await import('../../modules/hod')).HodAuditLogsPage,
}));

const TeacherDashboardPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).TeacherDashboardPage,
}));
const MyClassesPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).MyClassesPage,
}));
const MySubjectsPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).MySubjectsPage,
}));
const MyTimetablePage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).MyTimetablePage,
}));
const AttendanceManagementPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).AttendanceManagementPage,
}));
const HomeworkAssignmentsPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).HomeworkAssignmentsPage,
}));
const AssignmentEvaluationPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).AssignmentEvaluationPage,
}));
const ExaminationsMarksPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).ExaminationsMarksPage,
}));
const StudentPerformancePage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).StudentPerformancePage,
}));
const TeacherAnnouncementsPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).TeacherAnnouncementsPage,
}));
const TeacherCommunicationPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).TeacherCommunicationPage,
}));
const TeacherNotificationsPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).TeacherNotificationsPage,
}));
const TeacherEventsPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).TeacherEventsPage,
}));
const TeacherResourcesPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).TeacherResourcesPage,
}));
const TeacherProfilePage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).TeacherProfilePage,
}));
const TeacherStudentsDirectoryPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).TeacherStudentsDirectoryPage,
}));
const TeacherStudentProfilePage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).TeacherStudentProfilePage,
}));
const ClassTeacherWorkspacePage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).ClassTeacherWorkspacePage,
}));
const LessonPlanningPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).LessonPlanningPage,
}));
const TeacherLeavePage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).TeacherLeavePage,
}));
const TeacherWorkloadPage = React.lazy(async () => ({
  default: (await import('../../modules/teacher')).TeacherWorkloadPage,
}));

const AdminDashboardPage = React.lazy(async () => ({
  default: (await import('../../modules/admin')).AdminDashboardPage,
}));
const AdminAccountsPage = React.lazy(async () => ({
  default: (await import('../../modules/admin')).AdminAccountsPage,
}));
const AdminStudentsPage = React.lazy(async () => ({
  default: (await import('../../modules/admin')).AdminStudentsPage,
}));
const AdminStaffAndAcademicsPage = React.lazy(async () => ({
  default: (await import('../../modules/admin')).AdminStaffAndAcademicsPage,
}));
const AdminFeesAndOpsPage = React.lazy(async () => ({
  default: (await import('../../modules/admin')).AdminFeesAndOpsPage,
}));

const AdminHrAndPayrollPage = React.lazy(async () => ({
  default: (await import('../../modules/hr-payroll')).AdminHrAndPayrollPage,
}));
const MyPayslipsPage = React.lazy(async () => ({
  default: (await import('../../modules/hr-payroll')).MyPayslipsPage,
}));
const ManagementPayrollPage = React.lazy(async () => ({
  default: (await import('../../modules/hr-payroll')).ManagementPayrollPage,
}));

const CentralTimetablePage = React.lazy(async () => ({
  default: (await import('../../modules/timetable')).CentralTimetablePage,
}));
const OtherStaffOperationsPage = React.lazy(async () => ({
  default: (await import('../../modules/operations')).OtherStaffOperationsPage,
}));
const TeacherSettingsPage = React.lazy(async () => ({
  default: (await import('../../modules/settings')).TeacherSettingsPage,
}));
const TeacherSupportPage = React.lazy(async () => ({
  default: (await import('../../modules/settings')).TeacherSupportPage,
}));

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

/** Full-page fallback for routes rendered outside a shell (e.g. management payroll). */
const RouteFallback: React.FC = () => (
  <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
    <CircularProgress />
  </Box>
);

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
      <Route path="my-work" element={<MyWorkPage />} />
      <Route path="payslips" element={<MyPayslipsPage />} />
      <Route path="profile" element={<TeacherProfilePage />} />
      <Route path="settings" element={<TeacherSettingsPage />} />
      <Route path="support" element={<TeacherSupportPage />} />
    </>
  );
}

export const StaffRouter: React.FC = () => (
  <StaffProvider>
    <React.Suspense fallback={<RouteFallback />}>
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
          <Route path="my-work" element={<MyWorkPage />} />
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
          <Route path="admissions" element={<AdmissionsCrmPage />} />
          <Route path="students" element={<AdminStudentsPage />} />
          <Route path="staff" element={<AdminStaffAndAcademicsPage mode="staff" />} />
          <Route path="academics" element={<AdminStaffAndAcademicsPage mode="academics" />} />
          <Route path="timetable" element={<CentralTimetablePage />} />
          <Route path="fees" element={<AdminFeesAndOpsPage mode="fees" />} />
          <Route path="hr" element={<AdminHrAndPayrollPage initialMode="hr" />} />
          <Route path="payroll" element={<AdminHrAndPayrollPage initialMode="payroll" />} />
          <Route path="operations" element={<AdminFeesAndOpsPage mode="operations" />} />
          <Route path="my-work" element={<MyWorkPage />} />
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
          <Route path="my-work" element={<MyWorkPage />} />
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
          <Route
            path="department/communication"
            element={<HodReportsCommunicationPage mode="communication" />}
          />
          <Route path="department/audit-logs" element={<HodAuditLogsPage />} />
          <Route path="my-work" element={<MyWorkPage />} />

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
    </React.Suspense>
  </StaffProvider>
);
