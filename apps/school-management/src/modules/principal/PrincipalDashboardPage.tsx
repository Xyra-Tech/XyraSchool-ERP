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
  Typography,
} from '@mui/material';
import {
  GroupsOutlined as TeachersIcon,
  PeopleOutline as StudentsIcon,
  ApprovalOutlined as ApprovalIcon,
  AccountTreeOutlined as DeptIcon,
  FactCheckOutlined as AttendanceIcon,
  InsightsOutlined as PerformanceIcon,
  SchoolOutlined as TeachingIcon,
  SupervisorAccountOutlined as ClassTeacherIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { staffApi } from '@xyratech/api-client/staff';
import { PrincipalExtendedOverview } from '@xyratech/shared-types/staff';
import { ErrorState, LoadingState, MetricCard, StatusBadge, useLanguage } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const PrincipalDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useStaff();
  const { t } = useLanguage();
  const [data, setData] = useState<PrincipalExtendedOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await staffApi.getPrincipalExtendedOverview());
    } catch (err: any) {
      setError(err?.message || 'Unable to load Principal Executive Dashboard');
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

  const { dashboard, departments, pendingGovernanceRequests, pendingLeaves } = data;
  const totalApprovals =
    dashboard.pendingMarksApprovals.length +
    dashboard.pendingCorrectionRequests.length +
    pendingGovernanceRequests.length +
    pendingLeaves.length;

  const schoolAcademicAvg =
    dashboard.classesOverview.length > 0
      ? Math.round(
          dashboard.classesOverview.reduce((sum, c) => sum + c.averagePercentage, 0) /
            dashboard.classesOverview.length
        )
      : 82;

  const hasTeaching = user.assignedSubjectCodes.length > 0 || Boolean(user.classTeacherOf);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card sx={{ borderTop: '4px solid #0f172a' }}>
        <CardContent sx={{ p: 3, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ width: 58, height: 58, bgcolor: '#0f172a', color: '#ffffff', fontWeight: 700, fontSize: '1.2rem' }}>
              {user.fullName.split(' ').slice(0, 2).map((s) => s[0]).join('')}
            </Avatar>
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="h5">{t('Principal Executive Console')} — {user.fullName}</Typography>
                <Chip size="small" label="School Leadership & Supervision" sx={{ bgcolor: '#e2e8f0', color: '#0f172a', fontWeight: 700 }} />
                {user.classTeacherOf && (
                  <Chip
                    size="small"
                    clickable
                    onClick={() => navigate('/staff/principal/teaching/class-teacher')}
                    label={`${t('Class Teacher')} • ${user.classTeacherOf}`}
                    sx={{ bgcolor: '#ecfdf5', color: '#065f46', fontWeight: 700 }}
                  />
                )}
              </Box>
              <Typography variant="body2" color="text.secondary">
                {user.employeeId} • Academic Leadership, Department Oversight & Sensitive Governance Approvals
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button size="small" variant="contained" onClick={() => navigate('/staff/principal/approvals')} sx={{ bgcolor: '#0f172a' }}>
              {t('Approvals Hub')} ({totalApprovals})
            </Button>
            {hasTeaching && (
              <Button size="small" variant="outlined" startIcon={<TeachingIcon />} onClick={() => navigate('/staff/principal/teaching/dashboard')}>
                {t('My Teaching Workspace')}
              </Button>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* School Overview Cards — Matching Section #2 */}
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} md={4}>
          <MetricCard
            label={t('Total Students')}
            value={dashboard.totalStudents}
            subtext="All classes"
            icon={<StudentsIcon />}
            tone="emerald"
            onClick={() => navigate('/staff/principal/students')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <MetricCard
            label={t('Total Teachers')}
            value={dashboard.totalTeachers}
            subtext="All departments"
            icon={<TeachersIcon />}
            tone="azure"
            onClick={() => navigate('/staff/principal/staff')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <MetricCard
            label={t('Departments')}
            value={departments.length}
            subtext="All departments"
            icon={<DeptIcon />}
            tone="neutral"
            onClick={() => navigate('/staff/principal/departments')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <MetricCard
            label={t("Today's Attendance")}
            value={`${dashboard.overallAttendanceToday}%`}
            subtext="School-wide"
            icon={<AttendanceIcon />}
            tone="emerald"
            onClick={() => navigate('/staff/principal/attendance')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <MetricCard
            label={t('Academic Performance')}
            value={`${schoolAcademicAvg}%`}
            subtext="School-wide average"
            icon={<PerformanceIcon />}
            tone="azure"
            onClick={() => navigate('/staff/principal/reports')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <MetricCard
            label={t('Pending Approvals')}
            value={totalApprovals}
            subtext="All workflows"
            icon={<ApprovalIcon />}
            tone={totalApprovals > 0 ? 'amber' : 'emerald'}
            onClick={() => navigate('/staff/principal/approvals')}
          />
        </Grid>
      </Grid>

      {/* Optional Principal Teaching Banner */}
      {hasTeaching && (
        <Card sx={{ borderLeft: '4px solid #0284c7', bgcolor: '#f0f9ff' }}>
          <CardContent sx={{ p: 2.25, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
            <Box>
              <Typography variant="subtitle1" fontWeight={700} color="#0369a1">
                Assigned Teaching Duties Within Principal Account ({user.assignedSubjectCodes.join(', ') || 'Advisory'})
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {user.classTeacherOf
                  ? `Class Teacher for ${user.classTeacherOf} • Teaching across ${user.assignedClassSections.join(', ')}`
                  : `Teaching ${user.assignedSubjectCodes.join(', ')} • All marks entry, attendance, and lesson plans run directly inside your Principal session.`}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              {user.classTeacherOf && (
                <Button size="small" variant="contained" color="success" startIcon={<ClassTeacherIcon />} onClick={() => navigate('/staff/principal/teaching/class-teacher')}>
                  Class {user.classTeacherOf} Hub
                </Button>
              )}
              <Button size="small" variant="contained" onClick={() => navigate('/staff/principal/teaching/dashboard')} sx={{ bgcolor: '#0284c7' }}>
                Open My Teaching Portal
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Department Performance & Immediate Approvals */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>Department & HOD Performance</Typography>
              <Button size="small" onClick={() => navigate('/staff/principal/departments')}>View All</Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {departments.map((d) => (
                <Box key={d.departmentName} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                    <Typography variant="subtitle2" fontWeight={700}>{d.departmentName} • {d.hodName}</Typography>
                    <Typography variant="caption" color="text.secondary">{d.teacherCount} faculty</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="caption" fontWeight={600}>Syllabus: {d.syllabusAvg}%</Typography>
                    <LinearProgress variant="determinate" value={d.syllabusAvg} sx={{ flex: 1, height: 6, borderRadius: 3 }} />
                  </Box>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>Awaiting Principal Authorization</Typography>
              <Button size="small" onClick={() => navigate('/staff/principal/approvals')}>Open Approvals Hub</Button>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {pendingGovernanceRequests.map((g) => (
                <Box key={g.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #fde68a', bgcolor: '#fffbeb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                  <Box>
                    <Typography variant="subtitle2" fontWeight={700}>{g.title}</Typography>
                    <Typography variant="caption" color="text.secondary">{g.requestedByName}</Typography>
                  </Box>
                  <StatusBadge status="Pending" />
                </Box>
              ))}
              {dashboard.pendingMarksApprovals.map((ex) => (
                <Box key={ex.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                  <Box>
                    <Typography variant="subtitle2" fontWeight={700}>Marks Publish: {ex.examName} ({ex.subjectName})</Typography>
                    <Typography variant="caption" color="text.secondary">{ex.classLabel} • {ex.assignedTeacherName}</Typography>
                  </Box>
                  <StatusBadge status={ex.status} />
                </Box>
              ))}
              {totalApprovals === 0 && (
                <Typography variant="body2" color="text.secondary">All pending approvals cleared.</Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
