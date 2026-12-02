import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { useAuth } from './auth/AuthProvider';
import { PlatformShell } from './layouts/PlatformShell';

// Login stays in the entry chunk (it is the most common first screen); the
// authenticated console screens are code-split per route.
import { LoginPage } from './pages/LoginPage';

const DashboardPage = React.lazy(async () => ({
  default: (await import('./pages/DashboardPage')).DashboardPage,
}));
const SchoolsPage = React.lazy(async () => ({
  default: (await import('./pages/SchoolsPage')).SchoolsPage,
}));
const NewSchoolPage = React.lazy(async () => ({
  default: (await import('./pages/NewSchoolPage')).NewSchoolPage,
}));
const SchoolDetailPage = React.lazy(async () => ({
  default: (await import('./pages/SchoolDetailPage')).SchoolDetailPage,
}));
const AuditLogsPage = React.lazy(async () => ({
  default: (await import('./pages/AuditLogsPage')).AuditLogsPage,
}));
const AcceptInvitationPage = React.lazy(async () => ({
  default: (await import('./pages/AcceptInvitationPage')).AcceptInvitationPage,
}));

function ProtectedShell() {
  const { admin, loading } = useAuth();

  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!admin) return <Navigate to="/login" replace />;
  return <PlatformShell />;
}

const RouteFallback: React.FC = () => (
  <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
    <CircularProgress />
  </Box>
);

export function App() {
  return (
    <React.Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/accept-invitation/:token" element={<AcceptInvitationPage />} />

        <Route element={<ProtectedShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="schools" element={<SchoolsPage />} />
          <Route path="schools/new" element={<NewSchoolPage />} />
          <Route path="schools/:schoolId" element={<SchoolDetailPage />} />
          <Route path="audit-logs" element={<AuditLogsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </React.Suspense>
  );
}
