import React, { useCallback, useEffect, useState } from 'react';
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import {
  ClassOutlined as ClassIcon,
  LibraryBooksOutlined as SubjectIcon,
  PeopleOutline as StudentIcon,
  Schedule as ScheduleIcon,
  FactCheckOutlined as AttendanceIcon,
  AssignmentOutlined as HomeworkIcon,
  GradingOutlined as MarksIcon,
  EventNoteOutlined as ExamIcon,
  ArrowForward as ArrowIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { staffApi } from '@xyratech/api-client/staff';
import { TeacherDashboardBundle } from '@xyratech/shared-types/staff';
import { formatDateTime, formatShortDate } from '@xyratech/shared-utils/portalDataset';
import {
  ErrorState,
  LoadingState,
  MetricCard,
  StatusBadge,
  useLanguage,
} from '@xyratech/shared-ui';
import { useStaff, useTeacherBasePath } from '../../shared/hooks/useStaff';

export const TeacherDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const basePath = useTeacherBasePath();
  const { user } = useStaff();
  const { t } = useLanguage();
  const [data, setData] = useState<TeacherDashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await staffApi.getTeacherDashboard());
    } catch (err: any) {
      setError(err?.message || 'Unable to load Teacher Dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!user || !data) return null;

  const initials = user.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Welcome Header */}
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Avatar
                sx={{
                  width: 60,
                  height: 60,
                  bgcolor: '#e0f2fe',
                  color: '#0284c7',
                  fontWeight: 700,
                  fontSize: '1.25rem',
                }}
              >
                {initials}
              </Avatar>
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography variant="h5">{t('Welcome back,')} {user.fullName}</Typography>
                  <Chip
                    size="small"
                    label={user.teacherType?.replace(/_/g, ' ') || 'TEACHER'}
                    sx={{ bgcolor: '#ecfdf5', color: '#065f46', fontWeight: 700 }}
                  />
                  {user.classTeacherOf && (
                    <Chip
                      size="small"
                      label={`Class Teacher • ${user.classTeacherOf}`}
                      color="primary"
                      variant="outlined"
                    />
                  )}
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {user.employeeId} • {user.designation} • Department of {user.department}
                </Typography>
                <Typography variant="caption" color="#64748b">
                  {data.todayDate} • Academic Year {user.academicYear}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {user.classTeacherOf && (
                <Button size="small" variant="outlined" onClick={() => navigate(`${basePath}/class-teacher`)}>
                  {t('Class Teacher Hub')}
                </Button>
              )}
              <Button
                variant="contained"
                size="small"
                disabled={!user.permissions.canMarkAttendance}
                onClick={() => navigate(`${basePath}/attendance`)}
                sx={{ bgcolor: '#0284c7' }}
              >
                {t('Mark Attendance')}
              </Button>
              <Button
                variant="outlined"
                size="small"
                onClick={() => navigate(`${basePath}/assignment-evaluation`)}
              >
                {t('Evaluate Submissions')}
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Dashboard Statistics — All 8 Overview Cards */}
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Total Assigned Classes')}
            value={data.stats.assignedClassesCount}
            subtext={user.classTeacherOf ? `${t('Class Teacher')} ${user.classTeacherOf}` : 'Teaching sections'}
            icon={<ClassIcon />}
            tone="azure"
            onClick={() => navigate(`${basePath}/classes`)}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Total Assigned Subjects')}
            value={data.stats.assignedSubjectsCount}
            subtext="Curriculum allocations"
            icon={<SubjectIcon />}
            tone="neutral"
            onClick={() => navigate(`${basePath}/subjects`)}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t("Today's Periods")}
            value={data.stats.todayClassesCount}
            subtext="Scheduled classes"
            icon={<ScheduleIcon />}
            tone="azure"
            onClick={() => navigate(`${basePath}/timetable`)}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Assigned Students')}
            value={data.stats.totalAssignedStudents}
            subtext="Active roster count"
            icon={<StudentIcon />}
            tone="emerald"
            onClick={() => navigate(`${basePath}/students`)}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Attendance Pending')}
            value={data.stats.attendancePendingCount}
            subtext="Sections due today"
            icon={<AttendanceIcon />}
            tone={data.stats.attendancePendingCount > 0 ? 'amber' : 'emerald'}
            onClick={() => navigate(`${basePath}/attendance`)}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Homework Pending')}
            value={data.stats.homeworkPendingEvaluationCount}
            subtext="Awaiting evaluation"
            icon={<HomeworkIcon />}
            tone="amber"
            onClick={() => navigate(`${basePath}/assignment-evaluation`)}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label="Marks Entry Pending"
            value={data.stats.marksEntryPendingCount}
            subtext="Drafts & returned"
            icon={<MarksIcon />}
            tone={data.stats.marksEntryPendingCount > 0 ? 'rose' : 'emerald'}
            onClick={() => navigate(`${basePath}/examinations`)}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label="Upcoming Exams"
            value={data.stats.upcomingExamsCount}
            subtext="Assigned schedule"
            icon={<ExamIcon />}
            tone="neutral"
            onClick={() => navigate(`${basePath}/examinations`)}
          />
        </Grid>
      </Grid>

      {/* Today's Timetable & Attendance Overview */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={7}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.75, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>Today's Timetable</Typography>
              <Button size="small" endIcon={<ArrowIcon />} onClick={() => navigate(`${basePath}/timetable`)}>
                Full Timetable
              </Button>
            </Box>
            <Divider />
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Period</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Timing</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Subject</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Class</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Room</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.todayTimetable.map((slot) => (
                    <TableRow key={slot.id} sx={{ bgcolor: slot.status === 'Current' ? '#f0f9ff' : undefined }}>
                      <TableCell sx={{ fontWeight: 700 }}>P{slot.periodNumber}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{slot.startTime} – {slot.endTime}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{slot.subjectName}</TableCell>
                      <TableCell>{slot.classLabel}</TableCell>
                      <TableCell>{slot.room}</TableCell>
                      <TableCell>
                        <StatusBadge
                          status={slot.status === 'Current' ? 'ACTIVE' : slot.status === 'Completed' ? 'PAID' : 'UPCOMING'}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>

        <Grid item xs={12} lg={5}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.75, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>Pending Academic Tasks & Attendance</Typography>
              <Button
                size="small"
                variant="contained"
                disabled={!user.permissions.canMarkAttendance}
                onClick={() => navigate(`${basePath}/attendance`)}
                sx={{ bgcolor: '#0284c7' }}
              >
                Mark Attendance
              </Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {[
                { label: 'Attendance Pending Classes', val: data.stats.attendancePendingCount, to: `${basePath}/attendance` },
                { label: 'Submissions Awaiting Evaluation', val: data.homeworkOverview.awaitingEvaluation, to: `${basePath}/assignment-evaluation` },
                { label: 'Examination Marks Pending', val: data.stats.marksEntryPendingCount, to: `${basePath}/examinations` },
              ].map((t) => (
                <Box
                  key={t.label}
                  onClick={() => navigate(t.to)}
                  sx={{
                    p: 1.5,
                    borderRadius: 1.5,
                    bgcolor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    '&:hover': { borderColor: '#0284c7' },
                  }}
                >
                  <Typography variant="body2" fontWeight={600}>{t.label}</Typography>
                  <Chip size="small" label={t.val} color={t.val > 0 ? 'warning' : 'success'} />
                </Box>
              ))}
              <Box>
                <Typography variant="caption" fontWeight={700} color="#475569" display="block" sx={{ mb: 0.75 }}>
                  WEEKLY CLASS ATTENDANCE TREND
                </Typography>
                {data.attendanceOverview.weeklyTrend.map((d) => (
                  <Box key={d.label} sx={{ mb: 0.75 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" fontWeight={600}>{d.label}</Typography>
                      <Typography variant="caption" fontWeight={700}>{d.percentage}%</Typography>
                    </Box>
                    <LinearProgress variant="determinate" value={d.percentage} sx={{ height: 5, borderRadius: 3 }} />
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* My Classes & My Subjects */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.75, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>My Classes</Typography>
              <Button size="small" onClick={() => navigate(`${basePath}/classes`)}>Manage Classes</Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {data.classes.map((cls) => (
                <Box key={cls.classSectionId} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                  <Box>
                    <Typography variant="subtitle2" fontWeight={700}>
                      {cls.className} – Section {cls.section}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {cls.subjectNames.join(', ') || 'Advisory'} • {cls.totalStudents} Students • Avg {cls.averagePercentage}%
                    </Typography>
                  </Box>
                  <Button size="small" variant="outlined" onClick={() => navigate(`${basePath}/classes?highlight=${cls.classSectionId}`)}>
                    View
                  </Button>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.75, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>My Subjects & Syllabus Progress</Typography>
              <Button size="small" onClick={() => navigate(`${basePath}/subjects`)}>All Subjects</Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {(data.subjects || []).map((sub) => (
                <Box key={sub.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="subtitle2" fontWeight={700}>{sub.name} ({sub.code})</Typography>
                    <Typography variant="caption" fontWeight={700}>{sub.syllabusProgress}%</Typography>
                  </Box>
                  <LinearProgress variant="determinate" value={sub.syllabusProgress} sx={{ height: 6, borderRadius: 3, mb: 0.5 }} />
                  <Typography variant="caption" color="text.secondary">Classes: {sub.classSections.join(', ')}</Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Upcoming Exams, Recent Notifications & Recent Announcements */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.75, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>Upcoming & Assigned Exams</Typography>
              <Button size="small" onClick={() => navigate(`${basePath}/examinations`)}>Marks</Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {(data.upcomingExams || []).slice(0, 4).map((ex) => (
                <Box key={ex.id} sx={{ py: 0.75, borderBottom: '1px solid #f1f5f9' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2" fontWeight={700}>{ex.subjectName} ({ex.classSectionId})</Typography>
                    <StatusBadge status={ex.status} />
                  </Box>
                  <Typography variant="caption" color="text.secondary">{ex.examName} • {formatShortDate(ex.examDate)}</Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.75, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>Recent Notifications</Typography>
              <Button size="small" onClick={() => navigate(`${basePath}/notifications`)}>All</Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {(data.recentNotifications && data.recentNotifications.length > 0
                ? data.recentNotifications
                : data.recentActivities
              )
                .slice(0, 4)
                .map((item: any) => (
                  <Box key={item.id} sx={{ py: 0.75, borderBottom: '1px solid #f1f5f9' }}>
                    <Typography variant="caption" color="#0284c7" fontWeight={700}>{item.category}</Typography>
                    <Typography variant="body2" fontWeight={600}>{item.title}</Typography>
                    <Typography variant="caption" color="text.secondary">{item.message || item.description}</Typography>
                  </Box>
                ))}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.75, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>Recent Announcements</Typography>
              <Button size="small" onClick={() => navigate(`${basePath}/announcements`)}>Open</Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {(data.recentAnnouncements || []).slice(0, 4).map((ann) => (
                <Box key={ann.id} sx={{ py: 0.75, borderBottom: '1px solid #f1f5f9' }}>
                  <Typography variant="caption" color="#0284c7" fontWeight={700}>
                    {ann.priority} • {formatDateTime(ann.publishedAt)}
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>{ann.title}</Typography>
                  <Typography variant="caption" color="text.secondary">{ann.publishedBy}</Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
