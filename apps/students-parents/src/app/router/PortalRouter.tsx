import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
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
          <Route path="student-profile" element={<StudentProfileViewPage />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="examinations" element={<ExaminationsPage mode="examinations" />} />
          <Route path="timetable" element={<TimetablePage />} />
          <Route path="homework" element={<HomeworkPage />} />
          <Route path="resources" element={<LearningResourcesPage />} />
          <Route path="fees" element={<FeesPaymentsPage />} />
          <Route path="payment-history" element={<PaymentHistoryPage />} />
          <Route path="transport" element={<TransportPage />} />
          <Route path="events" element={<SchoolEventsPage />} />
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="communication" element={<CommunicationPage />} />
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
          <Route path="timetable" element={<TimetablePage />} />
          <Route path="subjects" element={<SubjectsPage />} />
          <Route path="homework" element={<HomeworkPage />} />
          <Route path="materials" element={<LearningResourcesPage />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="results" element={<ExaminationsPage mode="results" />} />
          <Route path="progress" element={<ExaminationsPage mode="progress" />} />
          <Route path="report-cards" element={<ExaminationsPage mode="report-cards" />} />
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="events" element={<SchoolEventsPage />} />
          <Route path="transport" element={<TransportPage />} />
          <Route path="profile" element={<StudentProfileViewPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="support" element={<HelpSupportPage />} />
        </Route>

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </React.Suspense>
  </PortalProvider>
);
