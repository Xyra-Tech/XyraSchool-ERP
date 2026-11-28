import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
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
import { StaffAssignmentRecord, TeacherTimetableSlot } from '@xyratech/shared-types/staff';
import { formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { ErrorState, LoadingState, StatusBadge } from '@xyratech/shared-ui';

export const TeacherWorkloadPage: React.FC = () => {
  const [assignments, setAssignments] = useState<{
    all: StaffAssignmentRecord[];
    active: StaffAssignmentRecord[];
  } | null>(null);
  const [slots, setSlots] = useState<TeacherTimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [asg, tt] = await Promise.all([
        staffApi.getAssignmentsHistory(),
        staffApi.getTimetable(),
      ]);
      setAssignments(asg);
      setSlots(tt);
    } catch (err: any) {
      setError(err?.message || 'Unable to load teaching workload');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !assignments) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!assignments) return null;

  const teachingPeriods = slots.filter((s) => !s.isFreePeriod).length;
  const freePeriods = slots.filter((s) => s.isFreePeriod).length;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">My Workload & Academic-Year Assignments</Typography>
        <Typography variant="body2" color="text.secondary">
          Weekly period allocation alongside active, historical, and expired staff assignment audit history
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: 2.5, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
          <Chip label={`Active Weekly Teaching Periods: ${teachingPeriods}`} color="primary" />
          <Chip label={`Preparation / Free Periods: ${freePeriods}`} variant="outlined" />
          <Chip label={`Currently Effective Assignments: ${assignments.active.length}`} color="success" />
        </CardContent>
      </Card>

      <Card>
        <Box sx={{ px: 2.5, py: 1.5 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            Staff Assignments Ledger (Active & Historical Records Preserved)
          </Typography>
        </Box>
        <Divider />
        <TableContainer component={Paper} elevation={0}>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Academic Year</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Class / Dept</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Subject</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Effective Period</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {assignments.all.map((a) => (
                <TableRow key={a.id} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{a.academicYearId}</TableCell>
                  <TableCell>{a.assignmentType.replace(/_/g, ' ')}</TableCell>
                  <TableCell>{a.classSectionId || a.departmentId || '—'}</TableCell>
                  <TableCell>{a.subjectCode || '—'}</TableCell>
                  <TableCell>
                    {formatShortDate(a.effectiveStartDate)} – {formatShortDate(a.effectiveEndDate)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={a.status === 'Active' ? 'ACTIVE' : a.status === 'Expired' ? 'OVERDUE' : 'INACTIVE'}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
};
