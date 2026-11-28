import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { Add as AddIcon, CheckCircleOutline as CheckInIcon } from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { StaffLeaveRequest, TeacherSelfAttendanceRecord } from '@xyratech/shared-types/staff';
import { formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { ErrorState, LoadingState, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../shared/hooks/useStaff';

export const TeacherLeavePage: React.FC = () => {
  const { notify } = useStaff();
  const [leaves, setLeaves] = useState<StaffLeaveRequest[]>([]);
  const [attendance, setAttendance] = useState<TeacherSelfAttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const [leaveType, setLeaveType] = useState<StaffLeaveRequest['leaveType']>('Casual Leave');
  const [startDate, setStartDate] = useState('2026-12-08');
  const [endDate, setEndDate] = useState('2026-12-08');
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffApi.getTeacherLeaveWorkspace();
      setLeaves(res.leaves);
      setAttendance(res.attendance);
    } catch (err: any) {
      setError(err?.message || 'Unable to load personal leave and attendance');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await staffApi.submitLeaveRequest({ leaveType, startDate, endDate, reason: reason.trim() });
      notify('Leave application submitted for approval.', 'success');
      setOpen(false);
      setReason('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to submit leave request', 'error');
    }
  };

  if (loading && leaves.length === 0 && attendance.length === 0) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const checkedInToday = attendance.some((a) => a.date === '2026-11-27');

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">My Attendance & Leave Requests</Typography>
          <Typography variant="body2" color="text.secondary">
            Staff attendance log, leave applications, and approval status tracking
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            startIcon={<CheckInIcon />}
            disabled={checkedInToday}
            onClick={async () => {
              try {
                await staffApi.checkInSelfAttendance();
                notify('Check-in recorded cleanly for 27 Nov 2026.', 'success');
                await load();
              } catch (err: any) {
                notify(err?.message || 'Check-in failed', 'error');
              }
            }}
          >
            {checkedInToday ? 'Checked In Today' : 'Daily Check-In'}
          </Button>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)} sx={{ bgcolor: '#0284c7' }}>
            Apply Leave
          </Button>
        </Box>
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>Leave Applications ({leaves.length})</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {leaves.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No leave requests applied yet.</Typography>
              ) : (
                leaves.map((l) => (
                  <Box key={l.id} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                      <Typography variant="subtitle2" fontWeight={700}>
                        {l.leaveType} ({l.daysCount} day{l.daysCount > 1 ? 's' : ''})
                      </Typography>
                      <StatusBadge status={l.status} />
                    </Box>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {formatShortDate(l.startDate)} – {formatShortDate(l.endDate)}
                    </Typography>
                    <Typography variant="body2">{l.reason}</Typography>
                    {l.reviewedBy && (
                      <Typography variant="caption" color="#065f46" display="block" sx={{ mt: 0.5 }}>
                        Reviewed by {l.reviewedBy} {l.reviewerComment ? `• ${l.reviewerComment}` : ''}
                      </Typography>
                    )}
                  </Box>
                ))
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>My Staff Attendance History</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {attendance.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No staff attendance entries recorded yet.</Typography>
              ) : (
                attendance.map((a) => (
                  <Box key={a.id} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700}>{formatShortDate(a.date)}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Check-In: {a.checkInTime || '—'} {a.checkOutTime ? `• Out: ${a.checkOutTime}` : ''}
                      </Typography>
                    </Box>
                    <StatusBadge status={a.status === 'PRESENT' ? 'PAID' : a.status} />
                  </Box>
                ))
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Apply Staff Leave</DialogTitle>
        <DialogContent dividers>
          <Box component="form" id="staff-leave-form" onSubmit={handleSubmitLeave} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField select size="small" label="Leave Category" value={leaveType} onChange={(e) => setLeaveType(e.target.value as StaffLeaveRequest['leaveType'])}>
              <MenuItem value="Casual Leave">Casual Leave</MenuItem>
              <MenuItem value="Medical Leave">Medical Leave</MenuItem>
              <MenuItem value="Academic Duty">Academic Duty / Workshop</MenuItem>
            </TextField>
            <Grid container spacing={1.5}>
              <Grid item xs={6}>
                <TextField fullWidth size="small" type="date" label="Start Date" value={startDate} onChange={(e) => setStartDate(e.target.value)} InputLabelProps={{ shrink: true }} />
              </Grid>
              <Grid item xs={6}>
                <TextField fullWidth size="small" type="date" label="End Date" value={endDate} onChange={(e) => setEndDate(e.target.value)} InputLabelProps={{ shrink: true }} />
              </Grid>
            </Grid>
            <TextField size="small" multiline rows={3} label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} required />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} color="inherit">Cancel</Button>
          <Button type="submit" form="staff-leave-form" variant="contained" sx={{ bgcolor: '#0284c7' }}>Submit Application</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
