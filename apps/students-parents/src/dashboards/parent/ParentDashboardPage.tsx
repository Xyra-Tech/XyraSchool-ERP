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
  FactCheckOutlined as AttendanceIcon,
  EventNoteOutlined as ExamIcon,
  AccountBalanceWalletOutlined as FeeIcon,
  EventOutlined as EventIcon,
  ArrowForward as ArrowIcon,
  NotificationsNone as BellIcon,
  SwapHoriz as SwitchIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { usePortal } from '../../app/providers/PortalProvider';
import {
  computeAttendanceStats,
  formatCurrencyINR,
  formatDateTime,
  formatDisplayDate,
  formatShortDate,
} from '@xyratech/shared-utils/portalDataset';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MetricCard,
  StatusBadge,
  useLanguage,
} from '@xyratech/shared-ui';

export const ParentDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, formatDate } = useLanguage();
  const {
    user,
    linkedChildren,
    selectedStudentId,
    selectChild,
    bundle,
    bundleLoading,
    bundleError,
    refreshBundle,
    unreadNotificationCount,
    schoolContext,
  } = usePortal();

  if (bundleLoading && !bundle) return <LoadingState lines={4} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!user || !bundle) {
    return (
      <EmptyState
        title={schoolContext?.branding?.displayName || t('Parent Portal')}
        description="No active student record is currently linked to your parent account. As soon as your ward is admitted and enrolled by school administration, their live attendance, timetable, exam results, and fee schedules will appear right here."
      />
    );
  }

  const { student, attendance, examinations, fees, events, recentActivities } = bundle;
  const attStats = computeAttendanceStats(attendance, student.academicYear);
  const latestExam = examinations[0];
  const upcomingExamsCount = events.filter((e) => e.category === 'Examination').length;
  const upcomingEventsCount = events.length;
  const todayFormatted = formatDate(new Date());

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* A. Welcome Section */}
      <Card>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Avatar
                sx={{
                  width: 56,
                  height: 56,
                  bgcolor: '#e0f2fe',
                  color: '#0284c7',
                  fontWeight: 700,
                  fontSize: '1.2rem',
                }}
              >
                {user.fullName
                  .split(' ')
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join('')}
              </Avatar>
              <Box>
                <Typography variant="h5" color="#0f172a">
                  {t('Welcome back,')} {user.fullName}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {todayFormatted} &nbsp;•&nbsp;{' '}
                  <strong>
                    {student.fullName} ({student.className} – {student.section})
                  </strong>
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Chip
                icon={<BellIcon sx={{ fontSize: 16 }} />}
                label={`${unreadNotificationCount} ${t('Unread Alerts')}`}
                onClick={() => navigate('/portal/parent/announcements')}
                sx={{ bgcolor: '#f0f9ff', color: '#0369a1', fontWeight: 600 }}
              />
              <Button
                variant="outlined"
                size="small"
                onClick={() => navigate('/portal/parent/student-profile')}
              >
                {t('Open Student Profile')}
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* B. Children Section (Multi-Child Switcher) */}
      <Card>
        <Box
          sx={{
            px: 2.5,
            py: 1.5,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Typography variant="subtitle1" fontWeight={700}>
            {t('Linked Children')} ({linkedChildren.length})
          </Typography>
          <Button
            size="small"
            endIcon={<ArrowIcon fontSize="small" />}
            onClick={() => navigate('/portal/parent/children')}
          >
            {t('Manage Children')}
          </Button>
        </Box>
        <Divider />
        <CardContent sx={{ p: 2.25 }}>
          <Grid container spacing={2}>
            {linkedChildren.map((child) => {
              const isSelected = child.studentId === selectedStudentId;
              return (
                <Grid item xs={12} md={6} key={child.studentId}>
                  <Box
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      border: isSelected ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                      bgcolor: isSelected ? '#f0f9ff' : '#ffffff',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1.5,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar
                        sx={{
                          width: 46,
                          height: 46,
                          bgcolor: isSelected ? '#0284c7' : '#e2e8f0',
                          color: isSelected ? '#ffffff' : '#334155',
                          fontWeight: 700,
                        }}
                      >
                        {child.fullName
                          .split(' ')
                          .map((p) => p[0])
                          .join('')}
                      </Avatar>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          <Typography variant="subtitle2" fontWeight={700}>
                            {child.fullName}
                          </Typography>
                          <StatusBadge status={child.status} />
                        </Box>
                        <Typography variant="caption" color="text.secondary" display="block">
                          {child.admissionNumber} • {child.className} – Section {child.section}
                        </Typography>
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1 }}>
                      {isSelected ? (
                        <Chip
                          size="small"
                          label="Selected Child"
                          sx={{ bgcolor: '#0284c7', color: '#ffffff', fontWeight: 600 }}
                        />
                      ) : (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<SwitchIcon />}
                          onClick={() => selectChild(child.studentId)}
                        >
                          {t('Switch Child')}
                        </Button>
                      )}
                    </Box>
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </CardContent>
      </Card>

      {/* C. Summary Cards */}
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Attendance Percentage')}
            value={`${attStats.percentage}%`}
            subtext={`${attStats.presentDays} / ${attStats.workingDays} working days`}
            icon={<AttendanceIcon fontSize="small" />}
            tone="emerald"
            onClick={() => navigate('/portal/parent/attendance')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Upcoming Examinations')}
            value={upcomingExamsCount}
            subtext="Next: PA-II on 18 Dec 2026"
            icon={<ExamIcon fontSize="small" />}
            tone="azure"
            onClick={() => navigate('/portal/parent/examinations')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Pending Fee Balance')}
            value={formatCurrencyINR(fees?.pendingBalance || 0)}
            subtext={
              fees && fees.pendingBalance > 0 && fees.nextDueDate
                ? `Due ${formatShortDate(fees.nextDueDate)}`
                : 'All school dues cleared'
            }
            icon={<FeeIcon fontSize="small" />}
            tone={fees && fees.pendingBalance > 0 ? 'amber' : 'emerald'}
            onClick={() => navigate('/portal/parent/fees')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Upcoming Events')}
            value={upcomingEventsCount}
            subtext={`Next: ${events[0]?.title.slice(0, 26) || 'None'}`}
            icon={<EventIcon fontSize="small" />}
            tone="neutral"
            onClick={() => navigate('/portal/parent/events')}
          />
        </Grid>
      </Grid>

      {/* D. Academic Overview, E. Attendance Overview, F. Fees Overview */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.25, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" fontWeight={700}>
                {t('Academic Overview')}
              </Typography>
              <Button size="small" onClick={() => navigate('/portal/parent/examinations')}>
                {t('Report Cards')}
              </Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.25 }}>
              {latestExam ? (
                <>
                  <Typography variant="caption" color="text.secondary">
                    Latest Result: {latestExam.examName}
                  </Typography>
                  <Typography variant="h4" fontWeight={700} color="#0284c7" sx={{ my: 0.75 }}>
                    {latestExam.percentage}% ({latestExam.grade})
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    Marks: <strong>{latestExam.obtainedMarks}/{latestExam.totalMarks}</strong>
                    {latestExam.classRank ? ` • Class Rank #${latestExam.classRank}` : ''}
                  </Typography>
                  <StatusBadge status={latestExam.resultStatus} />
                </>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No published examination results yet.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.25, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" fontWeight={700}>
                Attendance Overview
              </Typography>
              <Button size="small" onClick={() => navigate('/portal/parent/attendance')}>
                Calendar
              </Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.25 }}>
              <Grid container spacing={1.5}>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Present Days</Typography>
                  <Typography variant="h6" fontWeight={700} color="#065f46">{attStats.presentDays}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Absent Days</Typography>
                  <Typography variant="h6" fontWeight={700} color="#991b1b">{attStats.absentDays}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Leave Days</Typography>
                  <Typography variant="h6" fontWeight={700} color="#0369a1">{attStats.leaveDays}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Percentage</Typography>
                  <Typography variant="h6" fontWeight={700} color="#0f172a">{attStats.percentage}%</Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.25, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" fontWeight={700}>
                Fees Overview
              </Typography>
              <Button size="small" onClick={() => navigate('/portal/parent/fees')}>
                Details
              </Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.25 }}>
              {fees && (
                <Grid container spacing={1.5}>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary">Total Fees</Typography>
                    <Typography variant="subtitle1" fontWeight={700}>
                      {formatCurrencyINR(fees.totalFees)}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary">Paid Fees</Typography>
                    <Typography variant="subtitle1" fontWeight={700} color="#065f46">
                      {formatCurrencyINR(fees.paidFees)}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary">Pending Balance</Typography>
                    <Typography
                      variant="subtitle1"
                      fontWeight={700}
                      color={fees.pendingBalance > 0 ? '#b45309' : '#065f46'}
                    >
                      {formatCurrencyINR(fees.pendingBalance)}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary">Upcoming Instalments</Typography>
                    <Typography variant="subtitle1" fontWeight={700}>
                      {fees.installments.filter((i) => i.status !== 'Paid').length}
                    </Typography>
                  </Grid>
                </Grid>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* G. Recent Activities */}
      <Card>
        <Box sx={{ px: 2.5, py: 1.5 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            Recent Activities for {student.fullName}
          </Typography>
        </Box>
        <Divider />
        <CardContent sx={{ p: 2.25 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {recentActivities.map((act) => (
              <Box
                key={act.id}
                sx={{
                  p: 1.5,
                  borderRadius: 1.5,
                  bgcolor: '#f8fafc',
                  border: '1px solid #f1f5f9',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 1,
                }}
              >
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Chip size="small" label={act.category} sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600 }} />
                    <Typography variant="body2" fontWeight={600}>
                      {act.title}
                    </Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    {act.description}
                  </Typography>
                </Box>
                <Typography variant="caption" color="#64748b">
                  {formatDateTime(act.timestamp)}
                </Typography>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};
