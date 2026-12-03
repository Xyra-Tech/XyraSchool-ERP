import React from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { FeatureDisabledState } from '@xyratech/shared-ui';
import { PortalRole } from '@xyratech/shared-types/portal';
import { PortalProvider, usePortal } from '../providers/PortalProvider';
import { PortalShell } from '../../layouts/PortalLayout/PortalShell';

// The login screen and shell chrome stay in the entry chunk so first paint never
// waits on a lazy chunk; every dashboard/module page below is code-split.
import { PortalLoginPage, ParentRegistrationPage } from '../../authentication/login/PortalLoginPage';

// ---------------------------------------------------------------------------
// Route-level code splitting (one chunk per page/feature module).
// ---------------------------------------------------------------------------
const ParentDashboardPage = React.lazy(async () => ({
  default: (await import('../../dashboards/parent/ParentDashboardPage')).ParentDashboardPage,
}));
const MyChildrenPage = React.lazy(async () => ({
  default: (await import('../../dashboards/parent/MyChildrenPage')).MyChildrenPage,
}));
const StudentDashboardPage = React.lazy(async () => ({
  default: (await import('../../dashboards/student/StudentDashboardPage')).StudentDashboardPage,
}));
const StudentProfileViewPage = React.lazy(async () => ({
  default: (await import('../../modules/student-profile/StudentProfileViewPage')).StudentProfileViewPage,
}));
const AttendancePage = React.lazy(async () => ({
  default: (await import('../../modules/attendance/AttendancePage')).AttendancePage,
}));
const ExaminationsPage = React.lazy(async () => ({
  default: (await import('../../modules/examinations/ExaminationsPage')).ExaminationsPage,
}));
const TimetablePage = React.lazy(async () => ({
  default: (await import('../../modules/timetable/TimetablePage')).TimetablePage,
}));
const HomeworkPage = React.lazy(async () => ({
  default: (await import('../../modules/homework/HomeworkPage')).HomeworkPage,
}));
const SubjectsPage = React.lazy(async () => ({
  default: (await import('../../modules/assignments/SubjectsPage')).SubjectsPage,
}));
const LearningResourcesPage = React.lazy(async () => ({
  default: (await import('../../modules/assignments/LearningResourcesPage')).LearningResourcesPage,
}));
const FeesPaymentsPage = React.lazy(async () => ({
  default: (await import('../../modules/fees/FeesPaymentsPage')).FeesPaymentsPage,
}));
const PaymentHistoryPage = React.lazy(async () => ({
  default: (await import('../../modules/payments/PaymentHistoryPage')).PaymentHistoryPage,
}));
const TransportPage = React.lazy(async () => ({
  default: (await import('../../modules/transport/TransportPage')).TransportPage,
}));
const AnnouncementsPage = React.lazy(async () => ({
  default: (await import('../../modules/announcements/AnnouncementsPage')).AnnouncementsPage,
}));
const SchoolEventsPage = React.lazy(async () => ({
  default: (await import('../../modules/announcements/SchoolEventsPage')).SchoolEventsPage,
}));
const CommunicationPage = React.lazy(async () => ({
  default: (await import('../../modules/communication/CommunicationPage')).CommunicationPage,
}));
const MyAccountPage = React.lazy(async () => ({
  default: (await import('../../modules/notifications/AccountPages')).MyAccountPage,
}));
const SettingsPage = React.lazy(async () => ({
  default: (await import('../../modules/notifications/AccountPages')).SettingsPage,
}));
const HelpSupportPage = React.lazy(async () => ({
  default: (await import('../../modules/notifications/AccountPages')).HelpSupportPage,
}));

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = usePortal();
  const location = useLocation();
  if (!user) return <Navigate to="/portal/login" state={{ from: location }} replace />;
  return <>{children}</>;
};

const RoleRoute: React.FC<{ allowedRole: PortalRole; children: React.ReactNode }> = ({
  allowedRole,
  children,
}) => {
  const { user } = usePortal();
  if (!user) return <Navigate to="/portal/login" replace />;
  if (user.role !== allowedRole) {
    return (
      <Navigate
        to={user.role === 'PARENT' ? '/portal/parent/dashboard' : '/portal/student/dashboard'}
        replace
      />
    );
  }
  return <>{children}</>;
};

const RootRedirect: React.FC = () => {
  const { user } = usePortal();
  if (!user) return <Navigate to="/portal/login" replace />;
  return (
    <Navigate
      to={user.role === 'PARENT' ? '/portal/parent/dashboard' : '/portal/student/dashboard'}
      replace
    />
  );
};

const RouteFallback: React.FC = () => (
  <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
    <CircularProgress />
  </Box>
);

const PortalFeatureRoute: React.FC<{
  featureKey: string;
  moduleName: string;
  children: React.ReactNode;
}> = ({ featureKey, moduleName, children }) => {
  const { user, hasFeature } = usePortal();
  const navigate = useNavigate();
  if (!hasFeature(featureKey)) {
    const home = user?.role === 'STUDENT' ? '/portal/student/dashboard' : '/portal/parent/dashboard';
    return <FeatureDisabledState moduleName={moduleName} onBack={() => navigate(home)} />;
  }
  return <>{children}</>;
};

export const PortalRouter: React.FC = () => (
  <PortalProvider>
    <React.Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/portal" element={<RootRedirect />} />
        <Route path="/portal/login" element={<PortalLoginPage />} />
        <Route path="/portal/register/:token" element={<ParentRegistrationPage />} />
        <Route path="/portal/track" element={<ParentRegistrationPage />} />

        {/* Parent Portal */}
        <Route
          path="/portal/parent"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRole="PARENT">
                <PortalShell />
              </RoleRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<ParentDashboardPage />} />
          <Route path="children" element={<MyChildrenPage />} />
          <Route path="student-profile" element={<PortalFeatureRoute featureKey="students.manage" moduleName="Student Management"><StudentProfileViewPage /></PortalFeatureRoute>} />
          <Route path="attendance" element={<PortalFeatureRoute featureKey="attendance.manage" moduleName="Attendance Management"><AttendancePage /></PortalFeatureRoute>} />
          <Route path="examinations" element={<PortalFeatureRoute featureKey="exams.manage" moduleName="Examinations & Results"><ExaminationsPage mode="examinations" /></PortalFeatureRoute>} />
          <Route path="timetable" element={<PortalFeatureRoute featureKey="timetable.manage" moduleName="Timetable Engine"><TimetablePage /></PortalFeatureRoute>} />
          <Route path="homework" element={<PortalFeatureRoute featureKey="homework.manage" moduleName="Homework & Assignments"><HomeworkPage /></PortalFeatureRoute>} />
          <Route path="resources" element={<PortalFeatureRoute featureKey="academics.manage" moduleName="Classes & Curriculum"><LearningResourcesPage /></PortalFeatureRoute>} />
          <Route path="fees" element={<PortalFeatureRoute featureKey="finance.fees" moduleName="Fees & Collection"><FeesPaymentsPage /></PortalFeatureRoute>} />
          <Route path="payment-history" element={<PortalFeatureRoute featureKey="finance.fees" moduleName="Fees & Collection"><PaymentHistoryPage /></PortalFeatureRoute>} />
          <Route path="transport" element={<PortalFeatureRoute featureKey="transport.manage" moduleName="Transport & Safety"><TransportPage /></PortalFeatureRoute>} />
          <Route path="events" element={<SchoolEventsPage />} />
          <Route path="announcements" element={<PortalFeatureRoute featureKey="communication.manage" moduleName="Communication Hub"><AnnouncementsPage /></PortalFeatureRoute>} />
          <Route path="communication" element={<PortalFeatureRoute featureKey="communication.manage" moduleName="Communication Hub"><CommunicationPage /></PortalFeatureRoute>} />
          <Route path="account" element={<MyAccountPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="support" element={<HelpSupportPage />} />
        </Route>

        {/* Student Portal */}
        <Route
          path="/portal/student"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRole="STUDENT">
                <PortalShell />
              </RoleRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<StudentDashboardPage />} />
          <Route path="timetable" element={<PortalFeatureRoute featureKey="timetable.manage" moduleName="Timetable Engine"><TimetablePage /></PortalFeatureRoute>} />
          <Route path="subjects" element={<PortalFeatureRoute featureKey="academics.manage" moduleName="Classes & Curriculum"><SubjectsPage /></PortalFeatureRoute>} />
          <Route path="homework" element={<PortalFeatureRoute featureKey="homework.manage" moduleName="Homework & Assignments"><HomeworkPage /></PortalFeatureRoute>} />
          <Route path="materials" element={<PortalFeatureRoute featureKey="academics.manage" moduleName="Classes & Curriculum"><LearningResourcesPage /></PortalFeatureRoute>} />
          <Route path="attendance" element={<PortalFeatureRoute featureKey="attendance.manage" moduleName="Attendance Management"><AttendancePage /></PortalFeatureRoute>} />
          <Route path="results" element={<PortalFeatureRoute featureKey="exams.manage" moduleName="Examinations & Results"><ExaminationsPage mode="results" /></PortalFeatureRoute>} />
          <Route path="progress" element={<PortalFeatureRoute featureKey="exams.manage" moduleName="Examinations & Results"><ExaminationsPage mode="progress" /></PortalFeatureRoute>} />
          <Route path="report-cards" element={<PortalFeatureRoute featureKey="exams.manage" moduleName="Examinations & Results"><ExaminationsPage mode="report-cards" /></PortalFeatureRoute>} />
          <Route path="announcements" element={<PortalFeatureRoute featureKey="communication.manage" moduleName="Communication Hub"><AnnouncementsPage /></PortalFeatureRoute>} />
          <Route path="events" element={<SchoolEventsPage />} />
          <Route path="transport" element={<PortalFeatureRoute featureKey="transport.manage" moduleName="Transport & Safety"><TransportPage /></PortalFeatureRoute>} />
          <Route path="profile" element={<StudentProfileViewPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="support" element={<HelpSupportPage />} />
        </Route>

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </React.Suspense>
  </PortalProvider>
);
