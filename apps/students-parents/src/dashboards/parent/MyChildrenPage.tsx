import React from 'react';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  Typography,
} from '@mui/material';
import {
  SwapHoriz as SwitchIcon,
  PersonOutline as ProfileIcon,
  FactCheckOutlined as AttendanceIcon,
  AccountBalanceWalletOutlined as FeeIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { usePortal } from '../../app/providers/PortalProvider';
import { formatCurrencyINR } from '@xyratech/shared-utils/portalDataset';
import { EmptyState, LoadingState, StatusBadge, useLanguage } from '@xyratech/shared-ui';

export const MyChildrenPage: React.FC = () => {
  const navigate = useNavigate();
  const { linkedChildren, selectedStudentId, selectChild, bundleLoading } = usePortal();
  const { t } = useLanguage();

  if (bundleLoading && linkedChildren.length === 0) return <LoadingState lines={2} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">{t('My Children')}</Typography>
        <Typography variant="body2" color="text.secondary">
          Select a linked child to switch the active context across all Parent Portal pages.
        </Typography>
      </Box>

      {linkedChildren.length === 0 ? (
        <EmptyState
          title={t('No Children Linked Yet')}
          description="No students are currently linked to your parent account. Once school administration admits your ward and records your parent email or mobile, they will appear here automatically."
        />
      ) : (
        <Grid container spacing={2.5}>
        {linkedChildren.map((child) => {
          const active = child.studentId === selectedStudentId;
          return (
            <Grid item xs={12} md={6} key={child.studentId}>
              <Card
                sx={{
                  height: '100%',
                  border: active ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                }}
              >
                <CardContent sx={{ p: 2.5 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 1.5,
                      mb: 2,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Avatar
                        sx={{
                          width: 56,
                          height: 56,
                          bgcolor: active ? '#0284c7' : '#e0f2fe',
                          color: active ? '#ffffff' : '#0284c7',
                          fontWeight: 700,
                        }}
                      >
                        {child.fullName
                          .split(' ')
                          .map((p) => p[0])
                          .join('')}
                      </Avatar>
                      <Box>
                        <Typography variant="h6" fontWeight={700}>
                          {child.fullName}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {child.className} – Section {child.section} • Roll #{child.rollNumber}
                        </Typography>
                        <Typography variant="caption" color="#64748b" sx={{ fontFamily: 'monospace' }}>
                          Admission No: {child.admissionNumber}
                        </Typography>
                      </Box>
                    </Box>
                    <StatusBadge status={child.status} />
                  </Box>

                  <Divider sx={{ my: 1.75 }} />

                  <Grid container spacing={1.5} sx={{ mb: 2 }}>
                    <Grid item xs={6}>
                      <Typography variant="caption" color="text.secondary" display="block">
                        Class Teacher
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {child.classTeacher}
                      </Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="caption" color="text.secondary" display="block">
                        House / Group
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {child.house || 'General'}
                      </Typography>
                    </Grid>
                    <Grid item xs={4}>
                      <Typography variant="caption" color="text.secondary" display="block">
                        Attendance
                      </Typography>
                      <Typography variant="subtitle2" fontWeight={700} color="#065f46">
                        {child.attendancePercentage}%
                      </Typography>
                    </Grid>
                    <Grid item xs={4}>
                      <Typography variant="caption" color="text.secondary" display="block">
                        Academic Avg
                      </Typography>
                      <Typography variant="subtitle2" fontWeight={700} color="#0284c7">
                        {child.academicAverage}%
                      </Typography>
                    </Grid>
                    <Grid item xs={4}>
                      <Typography variant="caption" color="text.secondary" display="block">
                        Pending Fees
                      </Typography>
                      <Typography
                        variant="subtitle2"
                        fontWeight={700}
                        color={(child.pendingFees || 0) > 0 ? '#b45309' : '#065f46'}
                      >
                        {formatCurrencyINR(child.pendingFees || 0)}
                      </Typography>
                    </Grid>
                  </Grid>

                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {active ? (
                      <Chip
                        size="small"
                        label="Active Child Context"
                        sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 700 }}
                      />
                    ) : (
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<SwitchIcon />}
                        onClick={() => selectChild(child.studentId)}
                        sx={{ bgcolor: '#0284c7' }}
                      >
                        Switch to Child
                      </Button>
                    )}

                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<ProfileIcon />}
                      onClick={() => {
                        selectChild(child.studentId);
                        navigate('/portal/parent/student-profile');
                      }}
                    >
                      Profile
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AttendanceIcon />}
                      onClick={() => {
                        selectChild(child.studentId);
                        navigate('/portal/parent/attendance');
                      }}
                    >
                      Attendance
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<FeeIcon />}
                      onClick={() => {
                        selectChild(child.studentId);
                        navigate('/portal/parent/fees');
                      }}
                    >
                      Fees
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
        </Grid>
      )}
    </Box>
  );
};
