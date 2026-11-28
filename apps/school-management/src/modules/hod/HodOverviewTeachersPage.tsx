import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { staffApi } from '@xyratech/api-client/staff';
import { HodDashboardBundle, TeacherTimetableSlot } from '@xyratech/shared-types/staff';
import { ErrorState, LoadingState, StatusBadge } from '@xyratech/shared-ui';

export const HodDepartmentOverviewPage: React.FC = () => {
  const [data, setData] = useState<HodDashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await staffApi.getHodDashboard());
    } catch (err: any) {
      setError(err?.message || 'Unable to load department overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">{data.departmentName} Department Overview</Typography>
        <Typography variant="body2" color="text.secondary">
          Academic monitoring across department curriculum units, syllabus completion, and announcements
        </Typography>
      </Box>

      <Grid container spacing={2.5}>
        {data.departmentSubjects.map((sub) => (
          <Grid item xs={12} md={4} key={sub.id}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="caption" color="#1e40af" fontWeight={700}>
                  {sub.code} • Classes: {sub.classSections.join(', ')}
                </Typography>
                <Typography variant="h6" fontWeight={700}>{sub.name}</Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                  Faculty Lead: {sub.teacherName}
                </Typography>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="caption" fontWeight={600}>Syllabus Completion</Typography>
                  <Typography variant="caption" fontWeight={700}>{sub.syllabusProgress}%</Typography>
                </Box>
                <LinearProgress variant="determinate" value={sub.syllabusProgress} sx={{ height: 7, borderRadius: 4 }} />
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Card>
        <Box sx={{ px: 2.5, py: 1.5 }}>
          <Typography variant="subtitle1" fontWeight={700}>Recent Department & Academic Notices</Typography>
        </Box>
        <Divider />
        <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          {data.departmentAnnouncements.map((a) => (
            <Box key={a.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 0.5 }}>
                <Chip size="small" label={a.priority} color="primary" variant="outlined" />
                <Typography variant="subtitle2" fontWeight={700}>{a.title}</Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">{a.content}</Typography>
            </Box>
          ))}
        </CardContent>
      </Card>
    </Box>
  );
};

export const HodDepartmentTeachersPage: React.FC = () => {
  const [data, setData] = useState<HodDashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await staffApi.getHodDashboard());
    } catch (err: any) {
      setError(err?.message || 'Unable to load department teachers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">{data.departmentName} Department Faculty</Typography>
        <Typography variant="body2" color="text.secondary">
          Permitted teaching allocations, weekly workload, syllabus progress, pending marks, and attendance status
        </Typography>
      </Box>

      <Alert severity="info">
        Confidential staff payroll, compensation, and private HR files remain restricted from HOD department views.
      </Alert>

      <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
        <Table size="small">
          <TableHead sx={{ bgcolor: '#f8fafc' }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Employee ID</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Teacher</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Role / Designation</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Assigned Classes</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Subjects</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600 }}>Weekly Periods</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600 }}>Syllabus</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600 }}>Pending Marks</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Today Att.</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.departmentTeachers.map((t) => (
              <TableRow key={t.employeeId} hover>
                <TableCell sx={{ fontWeight: 700 }}>{t.employeeId}</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>{t.fullName}</TableCell>
                <TableCell>{t.designation}</TableCell>
                <TableCell>{t.assignedClasses.join(', ')}</TableCell>
                <TableCell>{t.assignedSubjects.join(', ')}</TableCell>
                <TableCell align="right">{t.weeklyPeriods}</TableCell>
                <TableCell align="right">{t.syllabusProgressAvg}%</TableCell>
                <TableCell align="right">{t.pendingMarksCount}</TableCell>
                <TableCell>
                  <StatusBadge status={t.todayAttendanceStatus === 'PRESENT' ? 'ACTIVE' : t.todayAttendanceStatus} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export const HodDepartmentTimetablePage: React.FC = () => {
  const [schedules, setSchedules] = useState<
    Array<{ employeeId: string; fullName: string; designation: string; slots: TeacherTimetableSlot[] }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSchedules(await staffApi.getHodDepartmentTimetable());
    } catch (err: any) {
      setError(err?.message || 'Unable to load department timetable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading && schedules.length === 0) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">Department Master Timetable & Workload</Typography>
        <Typography variant="body2" color="text.secondary">
          Teacher-wise period allocation, room utilization, and substitution availability across department staff
        </Typography>
      </Box>

      {schedules.map((sch) => (
        <Card key={sch.employeeId}>
          <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>{sch.fullName} ({sch.employeeId})</Typography>
              <Typography variant="caption" color="text.secondary">{sch.designation}</Typography>
            </Box>
            <Chip
              size="small"
              label={`${sch.slots.filter((s) => !s.isFreePeriod).length} Assigned Slots/Week`}
              color="primary"
              variant="outlined"
            />
          </Box>
          <Divider />
          <CardContent sx={{ p: 2 }}>
            {sch.slots.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No timetable periods allocated in current weekly template.
              </Typography>
            ) : (
              <Grid container spacing={1}>
                {sch.slots.filter((s) => s.day === 'Friday').map((slot) => (
                  <Grid item xs={12} sm={6} md={4} key={slot.id}>
                    <Box sx={{ p: 1.25, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: slot.isFreePeriod ? '#f8fafc' : '#ffffff' }}>
                      <Typography variant="caption" fontWeight={700} color="#1e40af">
                        Fri Period {slot.periodNumber} ({slot.startTime} – {slot.endTime})
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {slot.isFreePeriod ? 'Free Period / Available for Substitution' : `${slot.subjectName} (${slot.classLabel})`}
                      </Typography>
                      {!slot.isFreePeriod && (
                        <Typography variant="caption" color="text.secondary">Room: {slot.room}</Typography>
                      )}
                    </Box>
                  </Grid>
                ))}
              </Grid>
            )}
          </CardContent>
        </Card>
      ))}
    </Box>
  );
};
