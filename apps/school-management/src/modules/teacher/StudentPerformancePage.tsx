import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { TrendingUp as UpIcon, TrendingDown as DownIcon, VisibilityOutlined as ViewIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTeacherBasePath } from '../../shared/hooks/useStaff';
import { staffApi } from '@xyratech/api-client/staff';
import { StudentPerformanceAnalytics } from '@xyratech/shared-types/staff';
import {
  ErrorState,
  LoadingState,
  PortalDataTable,
  TableColumn,
} from '@xyratech/shared-ui';

export const StudentPerformancePage: React.FC = () => {
  const navigate = useNavigate();
  const basePath = useTeacherBasePath();
  const [data, setData] = useState<StudentPerformanceAnalytics | null>(null);
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await staffApi.getPerformance());
    } catch (err: any) {
      setError(err?.message || 'Unable to load performance metrics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredStudents = useMemo(() => {
    if (!data) return [];
    return classFilter === 'ALL'
      ? data.studentMetrics
      : data.studentMetrics.filter((m) => m.classSectionId === classFilter);
  }, [data, classFilter]);

  if (loading && !data) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const columns: TableColumn<StudentPerformanceAnalytics['studentMetrics'][number]>[] = [
    {
      id: 'student',
      label: 'Student',
      sortValue: (r) => r.fullName,
      render: (r) => (
        <Box>
          <Typography variant="body2" fontWeight={700}>{r.fullName}</Typography>
          <Typography variant="caption" color="text.secondary">{r.admissionNumber} • {r.classLabel}</Typography>
        </Box>
      ),
    },
    {
      id: 'att',
      label: 'Attendance Trend',
      align: 'right',
      sortValue: (r) => r.attendancePercentage,
      render: (r) => `${r.attendancePercentage}%`,
    },
    {
      id: 'hw',
      label: 'Assignment Completion',
      align: 'right',
      sortValue: (r) => r.assignmentCompletionPercentage,
      render: (r) => `${r.assignmentCompletionPercentage}%`,
    },
    {
      id: 'prev',
      label: 'Periodic Avg',
      align: 'right',
      sortValue: (r) => r.previousExamPercentage,
      render: (r) => `${r.previousExamPercentage}%`,
    },
    {
      id: 'latest',
      label: 'Latest Exam Avg',
      align: 'right',
      sortValue: (r) => r.latestExamPercentage,
      render: (r) => <Typography variant="body2" fontWeight={700}>{r.latestExamPercentage}%</Typography>,
    },
    {
      id: 'delta',
      label: 'Progress',
      render: (r) => (
        <Chip
          size="small"
          icon={r.trendDelta >= 0 ? <UpIcon sx={{ fontSize: 15 }} /> : <DownIcon sx={{ fontSize: 15 }} />}
          label={`${r.trendDelta >= 0 ? '+' : ''}${r.trendDelta}%`}
          color={r.trendDelta >= 0 ? 'success' : 'warning'}
          variant="outlined"
          sx={{ fontWeight: 700 }}
        />
      ),
    },
    {
      id: 'profile',
      label: 'Profile',
      align: 'right',
      render: (r) => (
        <Button size="small" startIcon={<ViewIcon />} onClick={() => navigate(`${basePath}/students/${r.studentId}`)}>
          Profile
        </Button>
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h5">Student Performance Analytics</Typography>
          <Typography variant="body2" color="text.secondary">
            Class averages, subject-wise examination comparisons, attendance correlations, and individual student progress
          </Typography>
        </Box>
        <TextField
          select
          size="small"
          label="Filter Class Section"
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          sx={{ minWidth: 190, bgcolor: '#ffffff' }}
        >
          <MenuItem value="ALL">All Assigned Classes</MenuItem>
          {data.classSummaries.map((c) => (
            <MenuItem key={c.classSectionId} value={c.classSectionId}>{c.classLabel}</MenuItem>
          ))}
        </TextField>
      </Box>

      {/* Class-Wise Summaries */}
      <Grid container spacing={2.5}>
        {data.classSummaries.map((cls) => (
          <Grid item xs={12} md={6} key={cls.classSectionId}>
            <Card>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="h6" fontWeight={700} gutterBottom>{cls.classLabel}</Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
                  Top Performer: <strong>{cls.topPerformer}</strong>
                </Typography>

                {[
                  { label: 'Class Academic Average', value: cls.averageScore, color: 'primary' as const },
                  { label: 'Attendance Rate', value: cls.attendanceRate, color: 'success' as const },
                  { label: 'Assignment Completion', value: cls.assignmentCompletionRate, color: 'secondary' as const },
                ].map((bar) => (
                  <Box key={bar.label} sx={{ mb: 1.25 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.4 }}>
                      <Typography variant="caption" fontWeight={600}>{bar.label}</Typography>
                      <Typography variant="caption" fontWeight={700}>{bar.value}%</Typography>
                    </Box>
                    <LinearProgress variant="determinate" value={bar.value} color={bar.color} sx={{ height: 7, borderRadius: 4, bgcolor: '#f1f5f9' }} />
                  </Box>
                ))}
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Subject-Wise Comparison Bars */}
      <Card>
        <Box sx={{ px: 2.5, py: 1.75 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            Subject-Wise Examination Comparisons (Unit Test vs Mid-Term)
          </Typography>
        </Box>
        <Divider />
        <CardContent sx={{ p: 2.5 }}>
          <Grid container spacing={2}>
            {data.subjectComparisons.map((sub) => (
              <Grid item xs={12} md={6} key={`${sub.subjectCode}-${sub.classLabel}`}>
                <Box sx={{ p: 2, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="subtitle2" fontWeight={700}>
                      {sub.subjectName} (Class {sub.classLabel})
                    </Typography>
                    <Chip size="small" label={`Pass Rate ${sub.passRate}%`} color="success" variant="outlined" />
                  </Box>
                  <Box sx={{ mb: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption">Periodic Assessment Avg</Typography>
                      <Typography variant="caption" fontWeight={700}>{sub.unitTestAvg}%</Typography>
                    </Box>
                    <LinearProgress variant="determinate" value={sub.unitTestAvg} sx={{ height: 6, borderRadius: 3 }} />
                  </Box>
                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption">Mid-Term Examination Avg</Typography>
                      <Typography variant="caption" fontWeight={700}>{sub.midTermAvg}%</Typography>
                    </Box>
                    <LinearProgress variant="determinate" value={sub.midTermAvg} color="secondary" sx={{ height: 6, borderRadius: 3 }} />
                  </Box>
                </Box>
              </Grid>
            ))}
          </Grid>
        </CardContent>
      </Card>

      {/* Individual Student Drill-Down */}
      <PortalDataTable
        rows={filteredStudents}
        columns={columns}
        getRowId={(r) => r.studentId}
        searchPlaceholder="Search student performance..."
        searchText={(r) => `${r.fullName} ${r.admissionNumber} ${r.classLabel}`}
      />
    </Box>
  );
};
