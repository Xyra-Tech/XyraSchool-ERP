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
  LinearProgress,
  Typography,
} from '@mui/material';
import {
  FactCheckOutlined as AttendanceIcon,
  TrendingUpOutlined as PerfIcon,
  EventNoteOutlined as ExamIcon,
  AssignmentOutlined as HomeworkIcon,
  Schedule as TimeIcon,
  CampaignOutlined as NoticeIcon,
  ArrowForward as ArrowIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { usePortal } from '../../app/providers/PortalProvider';
import {
  computeAttendanceStats,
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

export const StudentDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { bundle, bundleLoading, bundleError, refreshBundle } = usePortal();
  const { t } = useLanguage();

  if (bundleLoading && !bundle) return <LoadingState lines={4} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle) {
    return (
      <EmptyState
        title="Student Profile Pending Enrollment"
        description="Your student portal login is active, but your academic enrollment has not been linked by the school administration yet."
      />
    );
  }

  const { student, attendance, examinations, timetable, homework, announcements, events } = bundle;
  const attStats = computeAttendanceStats(attendance, student.academicYear);
  const latestExam = examinations[0];
  const pendingHw = homework.filter((h) => h.status === 'Pending' || h.status === 'Overdue');
  const completedHw = homework.filter((h) => h.status === 'Submitted' || h.status === 'Graded');
  const upcomingExamsCount = events.filter((e) => e.category === 'Examination').length;

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayName = dayNames[new Date().getDay()];
  const todaySchedule =
    timetable.find((t) => t.day === todayName) || timetable[0];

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
                  width: 60,
                  height: 60,
                  bgcolor: '#d1fae5',
                  color: '#065f46',
                  fontWeight: 700,
                  fontSize: '1.25rem',
                }}
              >
                {student.firstName[0]}
                {student.lastName[0]}
              </Avatar>
              <Box>
                <Typography variant="h5">{t('Welcome,')} {student.fullName}</Typography>
                <Typography variant="body2" color="text.secondary" fontWeight={500}>
                  {student.className} – {t('Section')} {student.section} &nbsp;•&nbsp; {t('Admission Number')}:{' '}
                  <strong>{student.admissionNumber}</strong> &nbsp;•&nbsp; AY {student.academicYear}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button
                variant="outlined"
                size="small"
                onClick={() => navigate('/portal/student/timetable')}
              >
                {t('Full Timetable')}
              </Button>
              <Button
                variant="contained"
                size="small"
                onClick={() => navigate('/portal/student/homework')}
                sx={{ bgcolor: '#0284c7' }}
              >
                {t('Homework')} ({pendingHw.length})
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* B. Academic Summary Cards */}
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Attendance Percentage')}
            value={`${attStats.percentage}%`}
            subtext={`${attStats.presentDays} / ${attStats.workingDays} working days`}
            icon={<AttendanceIcon fontSize="small" />}
            tone="emerald"
            onClick={() => navigate('/portal/student/attendance')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Academic Performance')}
            value={latestExam ? `${latestExam.percentage}%` : 'N/A'}
            subtext={latestExam ? `${t('Grade')} ${latestExam.grade} • ${latestExam.examName}` : 'No exams'}
            icon={<PerfIcon fontSize="small" />}
            tone="azure"
            onClick={() => navigate('/portal/student/results')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Upcoming Examinations')}
            value={upcomingExamsCount}
            subtext="Next: Periodic Assessment – II"
            icon={<ExamIcon fontSize="small" />}
            tone="neutral"
            onClick={() => navigate('/portal/student/events')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Pending Assignments')}
            value={pendingHw.length}
            subtext={`${completedHw.length} completed this term`}
            icon={<HomeworkIcon fontSize="small" />}
            tone={pendingHw.length > 0 ? 'amber' : 'emerald'}
            onClick={() => navigate('/portal/student/homework')}
          />
        </Grid>
      </Grid>

      {/* C. Today's Timetable & D. Homework Summary */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box
              sx={{
                px: 2.5,
                py: 1.5,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TimeIcon sx={{ color: '#0284c7', fontSize: 20 }} />
                <Typography variant="subtitle1" fontWeight={700}>
                  Today’s Timetable ({todaySchedule?.day || 'Weekday'})
                </Typography>
              </Box>
              <Button
                size="small"
                endIcon={<ArrowIcon fontSize="small" />}
                onClick={() => navigate('/portal/student/timetable')}
              >
                Weekly View
              </Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.25 }}>
              {todaySchedule ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {todaySchedule.periods.map((p) => (
                    <Box
                      key={p.periodNumber}
                      sx={{
                        p: 1.35,
                        borderRadius: 1.5,
                        border: '1px solid #f1f5f9',
                        bgcolor: '#f8fafc',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 1.5,
                      }}
                    >
                      <Box>
                        <Typography variant="body2" fontWeight={700}>
                          Period {p.periodNumber}: {p.subjectName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {p.teacherName} • {p.room}
                        </Typography>
                      </Box>
                      <Chip
                        size="small"
                        label={`${p.startTime} – ${p.endTime}`}
                        sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 600 }}
                      />
                    </Box>
                  ))}
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No classes scheduled today.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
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
                Homework Summary
              </Typography>
              <Button
                size="small"
                endIcon={<ArrowIcon fontSize="small" />}
                onClick={() => navigate('/portal/student/homework')}
              >
                All Homework
              </Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.25 }}>
              <Box sx={{ display: 'flex', gap: 1.5, mb: 2, flexWrap: 'wrap' }}>
                <Chip
                  size="small"
                  label={`Pending: ${pendingHw.length}`}
                  sx={{ bgcolor: '#fef3c7', color: '#92400e', fontWeight: 700 }}
                />
                <Chip
                  size="small"
                  label={`Completed: ${completedHw.length}`}
                  sx={{ bgcolor: '#d1fae5', color: '#065f46', fontWeight: 700 }}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {homework.slice(0, 4).map((hw) => (
                  <Box
                    key={hw.id}
                    sx={{
                      p: 1.35,
                      borderRadius: 1.5,
                      border: '1px solid #f1f5f9',
                      bgcolor: '#f8fafc',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 1.5,
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={700} noWrap>
                        {hw.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {hw.subjectName} • Due {formatShortDate(hw.dueDate)}
                      </Typography>
                    </Box>
                    <StatusBadge status={hw.status} />
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* E. Examination Summary & F. Announcements */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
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
                Examination & Subject Performance
              </Typography>
              <Button size="small" onClick={() => navigate('/portal/student/results')}>
                Full Results
              </Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.25 }}>
              {latestExam ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    {latestExam.examName} — {latestExam.percentage}% (Grade {latestExam.grade})
                  </Typography>
                  {latestExam.subjects.map((sub) => {
                    const pct = Math.round((sub.totalObtained / sub.totalMax) * 100);
                    return (
                      <Box key={sub.subjectCode}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.35 }}>
                          <Typography variant="caption" fontWeight={600}>
                            {sub.subjectName}
                          </Typography>
                          <Typography variant="caption" fontWeight={700} color="#0284c7">
                            {sub.totalObtained}/{sub.totalMax} ({sub.grade})
                          </Typography>
                        </Box>
                        <LinearProgress
                          variant="determinate"
                          value={pct}
                          sx={{ height: 7, borderRadius: 1, bgcolor: '#f1f5f9' }}
                        />
                      </Box>
                    );
                  })}
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No examination records yet.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box
              sx={{
                px: 2.5,
                py: 1.5,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <NoticeIcon sx={{ color: '#0284c7', fontSize: 20 }} />
                <Typography variant="subtitle1" fontWeight={700}>
                  Announcements & Upcoming Events
                </Typography>
              </Box>
              <Button size="small" onClick={() => navigate('/portal/student/announcements')}>
                View All
              </Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.25 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {announcements.slice(0, 3).map((ann) => (
                  <Box
                    key={ann.id}
                    sx={{
                      p: 1.35,
                      borderRadius: 1.5,
                      border: '1px solid #f1f5f9',
                      bgcolor: ann.isRead ? '#ffffff' : '#f0f9ff',
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.35 }}>
                      <Chip size="small" label={ann.category} sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600 }} />
                      <Typography variant="caption" color="#64748b">
                        {formatShortDate(ann.publishedAt)}
                      </Typography>
                    </Box>
                    <Typography variant="body2" fontWeight={700}>
                      {ann.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {ann.content}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
