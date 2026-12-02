import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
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
  GroupsOutlined as TeachersIcon,
  LibraryBooksOutlined as SubjectsIcon,
  PeopleOutline as StudentsIcon,
  ClassOutlined as ClassesIcon,
  FactCheckOutlined as AttendanceIcon,
  TrendingUpOutlined as SyllabusIcon,
  RateReviewOutlined as ReviewIcon,
  ApprovalOutlined as ApprovalIcon,
  Schedule as TimetableIcon,
  SupervisorAccountOutlined as ClassTeacherIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { staffApi } from '@xyratech/api-client/staff';
import { HodDashboardBundle } from '@xyratech/shared-types/staff';
import {
  ErrorState,
  LoadingState,
  MetricCard,
  StatusBadge,
  useLanguage,
} from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const HodDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useStaff();
  const { t } = useLanguage();
  const [data, setData] = useState<HodDashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await staffApi.getHodDashboard());
    } catch (err: any) {
      setError(err?.message || 'Unable to load HOD Dashboard');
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

  const { departmentStats, teachingDashboard } = data;
  const homeroomClass = user.classTeacherOf
    ? teachingDashboard.classes.find((c) => c.classSectionId === user.classTeacherOf)
    : undefined;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Distinct HOD Welcome Header */}
      <Card sx={{ borderTop: '4px solid #1e40af' }}>
        <CardContent sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Avatar sx={{ width: 60, height: 60, bgcolor: '#1e3a8a', color: '#ffffff', fontWeight: 700, fontSize: '1.25rem' }}>
                {user.fullName.split(' ').slice(0, 2).map((p) => p[0]).join('')}
              </Avatar>
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography variant="h5">{t('HOD Workspace')} — {user.fullName}</Typography>
                  <Chip size="small" label={`HOD • ${data.departmentName} ${t('Department')}`} sx={{ bgcolor: '#dbeafe', color: '#1e3a8a', fontWeight: 700 }} />
                  {user.classTeacherOf && (
                    <Chip
                      size="small"
                      clickable
                      onClick={() => navigate('/staff/hod/teaching/class-teacher')}
                      label={`${t('Class Teacher')} • ${user.classTeacherOf}`}
                      sx={{ bgcolor: '#ecfdf5', color: '#065f46', fontWeight: 700 }}
                    />
                  )}
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {user.employeeId} • {user.designation} • Dual Department Management + Teaching Access
                </Typography>
                <Typography variant="caption" color="#64748b">
                  {teachingDashboard.todayDate} • AY {user.academicYear}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {user.classTeacherOf && (
                <Button
                  size="small"
                  variant="outlined"
                  color="success"
                  startIcon={<ClassTeacherIcon />}
                  onClick={() => navigate('/staff/hod/teaching/class-teacher')}
                >
                  My Class ({user.classTeacherOf})
                </Button>
              )}
              <Button size="small" variant="contained" onClick={() => navigate('/staff/hod/department/examinations')} sx={{ bgcolor: '#1e40af' }}>
                Review Dept Marks ({departmentStats.pendingMarksReviews})
              </Button>
              <Button size="small" variant="outlined" onClick={() => navigate('/staff/hod/teaching/attendance')}>
                My Class Attendance
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* SECTION A: DEPARTMENT-LEVEL STATISTICS */}
      <Box>
        <Typography variant="subtitle1" fontWeight={700} color="#1e3a8a" sx={{ mb: 1.5 }}>
          {t('Department Overview')} — {data.departmentName} ({data.departmentId})
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <MetricCard
              label={t('Department Teachers')}
              value={departmentStats.totalDepartmentTeachers}
              subtext="Active subject faculty"
              icon={<TeachersIcon />}
              tone="azure"
              onClick={() => navigate('/staff/hod/department/teachers')}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <MetricCard
              label={t('Department Subjects')}
              value={departmentStats.totalDepartmentSubjects}
              subtext="Across school grades"
              icon={<SubjectsIcon />}
              tone="neutral"
              onClick={() => navigate('/staff/hod/department/overview')}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <MetricCard
              label={t('Department Students')}
              value={departmentStats.totalDepartmentStudents}
              subtext={`Across ${departmentStats.totalClassesCovered} classes`}
              icon={<StudentsIcon />}
              tone="emerald"
              onClick={() => navigate('/staff/hod/department/students')}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <MetricCard
              label={t('Dept Teacher Attendance')}
              value={`${departmentStats.departmentTeacherAttendanceRate}%`}
              subtext="Today faculty check-in"
              icon={<AttendanceIcon />}
              tone="emerald"
              onClick={() => navigate('/staff/hod/department/attendance')}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <MetricCard
              label={t('Syllabus Completion')}
              value={`${departmentStats.syllabusCompletionAvg}%`}
              subtext="Department average"
              icon={<SyllabusIcon />}
              tone="azure"
              onClick={() => navigate('/staff/hod/department/overview')}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <MetricCard
              label={t('Pending Marks Reviews')}
              value={departmentStats.pendingMarksReviews}
              subtext="Return / verify queue"
              icon={<ReviewIcon />}
              tone={departmentStats.pendingMarksReviews > 0 ? 'amber' : 'emerald'}
              onClick={() => navigate('/staff/hod/department/examinations')}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <MetricCard
              label="Dept Pending Approvals"
              value={departmentStats.pendingDepartmentApprovals}
              subtext="Leave & attendance corrections"
              icon={<ApprovalIcon />}
              tone={departmentStats.pendingDepartmentApprovals > 0 ? 'rose' : 'emerald'}
              onClick={() => navigate('/staff/hod/department/attendance')}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <MetricCard
              label="Classes Covered"
              value={departmentStats.totalClassesCovered}
              subtext="Timetable & monitoring"
              icon={<ClassesIcon />}
              tone="neutral"
              onClick={() => navigate('/staff/hod/department/timetable')}
            />
          </Grid>
        </Grid>
      </Box>

      {/* SECTION B: DESIGNATED CLASS TEACHER RESPONSIBILITY (Only when HOD is also Class Teacher) */}
      {user.classTeacherOf && (
        <Card sx={{ borderLeft: '4px solid #059669', bgcolor: '#f0fdf4' }}>
          <CardContent sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5, flexWrap: 'wrap' }}>
                  <ClassTeacherIcon sx={{ color: '#059669' }} />
                  <Typography variant="subtitle1" fontWeight={700} color="#065f46">
                    My Class Teacher Homeroom — {homeroomClass ? `${homeroomClass.className} – Section ${homeroomClass.section}` : `Class ${user.classTeacherOf}`}
                  </Typography>
                  {homeroomClass && (
                    <Chip size="small" label={`Room ${homeroomClass.roomNumber}`} sx={{ bgcolor: '#dcfce7', color: '#166534', fontWeight: 600 }} />
                  )}
                </Box>
                <Typography variant="body2" color="#1e293b">
                  {homeroomClass
                    ? `${homeroomClass.totalStudents} Students • Class Avg ${homeroomClass.averagePercentage}% • Today Attendance: ${
                        homeroomClass.attendanceMarkedToday
                          ? `${homeroomClass.presentToday} Present, ${homeroomClass.absentToday} Absent`
                          : 'Pending Marking'
                      }`
                    : 'Manage holistic student progress, parent contacts, discipline recommendations, and cross-subject remarks for your class.'}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button
                  size="small"
                  variant="contained"
                  color="success"
                  onClick={() => navigate('/staff/hod/teaching/class-teacher')}
                >
                  Open Class {user.classTeacherOf} Workspace
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="success"
                  onClick={() => navigate(`/staff/hod/teaching/students?class=${encodeURIComponent(user.classTeacherOf!)}`)}
                >
                  Class {user.classTeacherOf} Roster
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* SECTION C: PERSONAL TEACHING OVERVIEW (Visually Distinct Container) */}
      <Card sx={{ bgcolor: '#f8fafc', borderStyle: 'dashed' }}>
        <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="subtitle1" fontWeight={700} color="#0284c7">
            My Personal Teaching Workspace ({teachingDashboard.classes.length} Classes • {teachingDashboard.subjects.length} Subjects)
          </Typography>
          <Button size="small" startIcon={<TimetableIcon />} onClick={() => navigate('/staff/hod/teaching/timetable')}>
            Open My Teaching Timetable
          </Button>
        </Box>
        <Divider />
        <CardContent sx={{ p: 2.5 }}>
          <Grid container spacing={2}>
            {[
              { label: 'My Assigned Classes', val: teachingDashboard.stats.assignedClassesCount, to: '/staff/hod/teaching/classes' },
              { label: 'My Subjects', val: teachingDashboard.stats.assignedSubjectsCount, to: '/staff/hod/teaching/subjects' },
              { label: "My Today's Periods", val: teachingDashboard.stats.todayClassesCount, to: '/staff/hod/teaching/timetable' },
              { label: 'My Pending Homework Eval', val: teachingDashboard.stats.homeworkPendingEvaluationCount, to: '/staff/hod/teaching/assignment-evaluation' },
              { label: 'My Pending Marks Entry', val: teachingDashboard.stats.marksEntryPendingCount, to: '/staff/hod/teaching/examinations' },
            ].map((item) => (
              <Grid item xs={6} sm={4} md={2.4} key={item.label}>
                <Box
                  onClick={() => navigate(item.to)}
                  sx={{
                    p: 1.75,
                    borderRadius: 2,
                    bgcolor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    cursor: 'pointer',
                    '&:hover': { borderColor: '#0284c7' },
                  }}
                >
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>{item.label}</Typography>
                  <Typography variant="h5" fontWeight={700} color="#0284c7">{item.val}</Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </CardContent>
      </Card>

      {/* Pending Approvals & Department Faculty Snapshot */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>Department Teachers Snapshot</Typography>
              <Button size="small" onClick={() => navigate('/staff/hod/department/teachers')}>Manage View</Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {data.departmentTeachers.map((t) => (
                <Box key={t.employeeId} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                    <Typography variant="subtitle2" fontWeight={700}>{t.fullName} ({t.employeeId})</Typography>
                    <StatusBadge status={t.todayAttendanceStatus === 'PRESENT' ? 'ACTIVE' : t.todayAttendanceStatus} />
                  </Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Classes: {t.assignedClasses.join(', ')} • Subjects: {t.assignedSubjects.join(', ')}
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.75 }}>
                    <Typography variant="caption" fontWeight={600}>Syllabus: {t.syllabusProgressAvg}%</Typography>
                    <LinearProgress variant="determinate" value={t.syllabusProgressAvg} sx={{ flex: 1, height: 6, borderRadius: 3 }} />
                  </Box>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>Department Alerts & Pending Reviews</Typography>
              <Button size="small" onClick={() => navigate('/staff/hod/department/examinations')}>Review Queue</Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {data.pendingExamReviews.map((ex) => (
                <Alert key={ex.id} severity="info" action={<Button size="small" onClick={() => navigate('/staff/hod/department/examinations')}>Inspect</Button>}>
                  <strong>{ex.subjectName} ({ex.classLabel})</strong> — {ex.status} by {ex.assignedTeacherName}
                </Alert>
              ))}
              {data.pendingLeaveRequests.map((l) => (
                <Alert key={l.id} severity="warning" action={<Button size="small" onClick={() => navigate('/staff/hod/department/attendance')}>Review</Button>}>
                  Leave Request: <strong>{l.staffName}</strong> ({l.leaveType}, {l.startDate})
                </Alert>
              ))}
              {data.timetableConflicts.map((c, idx) => (
                <Alert key={idx} severity="info">
                  Timetable Note ({c.teacherName}): {c.issue}
                </Alert>
              ))}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
