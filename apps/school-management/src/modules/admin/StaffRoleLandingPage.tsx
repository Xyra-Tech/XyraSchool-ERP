import React from 'react';
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  Toolbar,
  Typography,
} from '@mui/material';
import {
  ExitToApp as LogoutIcon,
  School as SchoolIcon,
  AdminPanelSettingsOutlined as OfficeIcon,
  SupportOutlined as OpsIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useStaff } from '../../app/providers/StaffProvider';

export const StaffRoleLandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, signOut } = useStaff();
  if (!user) return null;

  const isAdminStaff = user.role === 'ADMINISTRATIVE_STAFF';
  const responsibilities = isAdminStaff
    ? [
        'Admissions & enrollment verification',
        'Office records, circulars & certificate dispatch',
        'Fee desk & student office coordination',
      ]
    : [
        'Library catalog, book circulation & reading room',
        'Campus operations & transport/facility support',
        'Non-teaching school coordination',
      ];

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f8fafc' }}>
      <AppBar position="sticky" elevation={0} sx={{ bgcolor: '#ffffff', color: '#0f172a', borderBottom: '1px solid #e2e8f0' }}>
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: '#0284c7', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <SchoolIcon fontSize="small" />
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={700} lineHeight={1.2}>
                {isAdminStaff ? 'Office & Administration Workspace' : 'Non-Teaching Staff Workspace'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {user.schoolName} • AY {user.academicYear}
              </Typography>
            </Box>
          </Box>
          <Button
            size="small"
            variant="outlined"
            startIcon={<LogoutIcon />}
            onClick={async () => {
              await signOut();
              navigate('/staff/login', { replace: true });
            }}
          >
            Sign Out
          </Button>
        </Toolbar>
      </AppBar>

      <Box sx={{ maxWidth: 1000, mx: 'auto', p: { xs: 2, md: 4 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Card>
          <CardContent sx={{ p: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Avatar sx={{ width: 56, height: 56, bgcolor: '#e0f2fe', color: '#0284c7' }}>
                {isAdminStaff ? <OfficeIcon /> : <OpsIcon />}
              </Avatar>
              <Box>
                <Typography variant="h5">Welcome, {user.fullName}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {user.employeeId} • {user.designation} • {user.department}
                </Typography>
              </Box>
            </Box>
            <Chip label={user.role.replace(/_/g, ' ')} color="primary" variant="outlined" />
          </CardContent>
        </Card>

        <Grid container spacing={2.5}>
          {responsibilities.map((item) => (
            <Grid item xs={12} md={4} key={item}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                    Assigned Scope
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {item}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>
    </Box>
  );
};
