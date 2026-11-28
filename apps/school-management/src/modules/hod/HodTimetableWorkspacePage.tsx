import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  LinearProgress,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  CheckCircleOutline as VerifyIcon,
  DownloadOutlined as ExportIcon,
  ReportProblemOutlined as ChangesIcon,
} from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { HodTimetableWorkspaceBundle, TimetableDay } from '@xyratech/shared-types/staff';
import { ErrorState, LoadingState, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

const DAYS: TimetableDay[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const HodTimetableWorkspacePage: React.FC = () => {
  const { notify } = useStaff();
  const [data, setData] = useState<HodTimetableWorkspaceBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState(0);
  const [selectedDay, setSelectedDay] = useState<TimetableDay>('Friday');

  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewDecision, setReviewDecision] = useState<'Verified' | 'Changes Requested'>('Verified');
  const [reviewComment, setReviewComment] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await staffApi.getHodTimetableWorkspace());
    } catch (err: any) {
      setError(err?.message || 'Unable to load Department Timetable Workspace');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const activeVer = data.activeVersion;

  const handleSubmitHodReview = async () => {
    if (!activeVer) return;
    try {
      await staffApi.submitHodTimetableReview(activeVer.id, {
        department: data.departmentName,
        decision: reviewDecision,
        comments: reviewComment.trim() || undefined,
      });
      setReviewOpen(false);
      setReviewComment('');
      notify(
        `Department Timetable Review submitted (${data.departmentName}: ${reviewDecision}).`,
        reviewDecision === 'Verified' ? 'success' : 'info'
      );
      await load();
    } catch (err: any) {
      notify(err?.message || 'Failed to submit review', 'error');
    }
  };

  const handleSwapDecision = async (swapId: string, decision: 'Approved' | 'Rejected') => {
    try {
      await staffApi.reviewPeriodSwapRequest(swapId, decision);
      notify(`Department period swap ${decision.toLowerCase()}.`, decision === 'Approved' ? 'success' : 'info');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to process swap', 'error');
    }
  };

  const exportDepartmentCsv = () => {
    const rows: string[][] = [['Teacher', 'Employee ID', 'Day', 'Period', 'Timing', 'Class', 'Subject', 'Room']];
    for (const t of data.departmentTeacherSchedules) {
      for (const s of t.slots.filter((x) => !x.isFreePeriod)) {
        rows.push([
          t.fullName,
          t.employeeId,
          s.day,
          `P${s.periodNumber}`,
          `${s.startTime}-${s.endTime}`,
          s.classSectionId || '',
          s.subjectName || '',
          s.room || '',
        ]);
      }
    }
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.departmentName.toLowerCase()}-department-timetable.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>
            {data.departmentName} Department — Timetable &amp; Workload Review
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Monitor department faculty schedules, weekly teaching load, syllabus period coverage, conflicts &amp; mandatory HOD verification
          </Typography>
        </Box>
        <Button size="small" variant="outlined" startIcon={<ExportIcon />} onClick={exportDepartmentCsv}>
          Export Dept CSV
        </Button>
      </Box>

      {/* Mandatory HOD Timetable Review Banner */}
      {activeVer && (
        <Card sx={{ borderLeft: '4px solid #1e40af' }}>
          <CardContent sx={{ p: 2, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="subtitle1" fontWeight={700}>
                  v{activeVer.versionNumber}: {activeVer.title}
                </Typography>
                <StatusBadge status={activeVer.status} />
                {data.myReview && <Chip size="small" label={`Dept Review: ${data.myReview.decision}`} color={data.myReview.decision === 'Verified' ? 'success' : 'warning'} />}
              </Box>
              <Typography variant="caption" color="text.secondary">
                HODs inspect &amp; verify only {data.departmentName} schedules cleanly. Cross-department edits remain isolated.
              </Typography>
            </Box>
            {activeVer.status !== 'Published' && (
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<VerifyIcon />}
                  onClick={() => { setReviewDecision('Verified'); setReviewOpen(true); }}
                  sx={{ bgcolor: '#059669' }}
                >
                  Verify Dept Timetable
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  startIcon={<ChangesIcon />}
                  onClick={() => { setReviewDecision('Changes Requested'); setReviewOpen(true); }}
                >
                  Request Changes
                </Button>
              </Box>
            )}
          </CardContent>
        </Card>
      )}

      <Paper elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ px: 2, borderBottom: '1px solid #e2e8f0' }}>
          <Tab label={`Department Faculty Schedules (${data.departmentTeacherSchedules.length})`} />
          <Tab label={`Subject Allocations (${data.departmentAllocations.length})`} />
          <Tab label={`Dept Conflicts (${data.departmentConflicts.length})`} />
          <Tab label={`Swap Requests (${data.departmentSwaps.length}) & Substitutes`} />
        </Tabs>

        <Box sx={{ p: 2.5 }}>
          {tab === 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {DAYS.map((d) => (
                  <Chip
                    key={d}
                    clickable
                    label={d === 'Friday' ? `${d} (Today)` : d}
                    onClick={() => setSelectedDay(d)}
                    color={selectedDay === d ? 'primary' : 'default'}
                    variant={selectedDay === d ? 'filled' : 'outlined'}
                  />
                ))}
              </Box>

              {data.departmentTeacherSchedules.map((sch) => {
                const loadPct = Math.min(100, Math.round((sch.weeklyPeriods / sch.maxWeeklyPeriods) * 100));
                const daySlots = sch.slots.filter((s) => s.day === selectedDay).sort((a, b) => a.periodNumber - b.periodNumber);
                return (
                  <Card key={sch.employeeId} variant="outlined">
                    <Box sx={{ px: 2, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                      <Box>
                        <Typography variant="subtitle1" fontWeight={700}>{sch.fullName} ({sch.employeeId})</Typography>
                        <Typography variant="caption" color="text.secondary">{sch.designation}</Typography>
                      </Box>
                      <Box sx={{ minWidth: 230 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                          <Typography variant="caption" fontWeight={600}>
                            Load: {sch.weeklyPeriods}/{sch.maxWeeklyPeriods} periods/wk
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {sch.freePeriodsCount} free slots
                          </Typography>
                        </Box>
                        <LinearProgress variant="determinate" value={loadPct} sx={{ height: 6, borderRadius: 3 }} />
                      </Box>
                    </Box>
                    <Divider />
                    <CardContent sx={{ p: 2 }}>
                      <Grid container spacing={1}>
                        {daySlots.map((slot) => (
                          <Grid item xs={12} sm={6} md={4} key={slot.id}>
                            <Box sx={{ p: 1.25, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: slot.isFreePeriod ? '#f8fafc' : '#ffffff' }}>
                              <Typography variant="caption" fontWeight={700} color="#1e40af">
                                {slot.day} P{slot.periodNumber} ({slot.startTime} – {slot.endTime})
                              </Typography>
                              <Typography variant="body2" fontWeight={600}>
                                {slot.isFreePeriod ? 'Free Period / Available for Sub' : `${slot.subjectName} (${slot.classSectionId})`}
                              </Typography>
                              {!slot.isFreePeriod && (
                                <Typography variant="caption" color="text.secondary">Room: {slot.room}</Typography>
                              )}
                            </Box>
                          </Grid>
                        ))}
                      </Grid>
                    </CardContent>
                  </Card>
                );
              })}
            </Box>
          )}

          {tab === 1 && (
            <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Class</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Subject</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Teacher</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Weekly Periods</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Practical / Lab</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.departmentAllocations.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell sx={{ fontWeight: 700 }}>{a.classSectionId}</TableCell>
                      <TableCell>{a.subjectName} ({a.subjectCode})</TableCell>
                      <TableCell>{a.teacherName}</TableCell>
                      <TableCell>{a.periodsPerWeek}</TableCell>
                      <TableCell>
                        {a.practicalPeriodsPerWeek} practical • {a.labRoom || a.preferredRoom}
                        {a.requiresDoublePeriod ? ' • Double Period' : ''}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {tab === 2 && (
            data.departmentConflicts.length === 0 ? (
              <Alert severity="success">
                No timetable scheduling conflicts detected within {data.departmentName}.
              </Alert>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {data.departmentConflicts.map((c) => (
                  <Alert key={c.id} severity={c.severity === 'Error' ? 'error' : 'warning'}>
                    {c.description}
                  </Alert>
                ))}
              </Box>
            )
          )}

          {tab === 3 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Typography variant="subtitle2" fontWeight={700}>Department Period Swap Requests</Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Class</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Requester</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Target Colleague</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Review</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.departmentSwaps.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>{s.classSectionId}</TableCell>
                        <TableCell>{s.requesterName} ({s.fromDay} P{s.fromPeriod})</TableCell>
                        <TableCell>{s.targetTeacherName} ({s.targetDay} P{s.targetPeriod})</TableCell>
                        <TableCell><StatusBadge status={s.status} /></TableCell>
                        <TableCell align="right">
                          {s.status === 'Pending' ? (
                            <Box sx={{ display: 'flex', gap: 0.75, justifyContent: 'flex-end' }}>
                              <Button size="small" variant="contained" color="success" disabled={s.hasConflict} onClick={() => handleSwapDecision(s.id, 'Approved')}>Approve</Button>
                              <Button size="small" variant="outlined" color="error" onClick={() => handleSwapDecision(s.id, 'Rejected')}>Reject</Button>
                            </Box>
                          ) : (
                            <Typography variant="caption">{s.reviewedByName || 'Processed'}</Typography>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {data.departmentSwaps.length === 0 && (
                      <TableRow><TableCell colSpan={5}>No swap requests in {data.departmentName}.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              <Typography variant="subtitle2" fontWeight={700}>Department Substitutions</Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Date / Slot</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Class &amp; Subject</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Absent Faculty</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Covering Faculty</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.departmentSubstitutes.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>{s.date} • {s.day} P{s.periodNumber}</TableCell>
                        <TableCell>{s.classSectionId} — {s.subjectName}</TableCell>
                        <TableCell>{s.absentTeacherName}</TableCell>
                        <TableCell>{s.substituteTeacherName}</TableCell>
                        <TableCell><StatusBadge status={s.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}
        </Box>
      </Paper>

      <Dialog open={reviewOpen} onClose={() => setReviewOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{data.departmentName} HOD Timetable Review — {reviewDecision}</DialogTitle>
        <DialogContent sx={{ pt: '12px !important' }}>
          <TextField
            fullWidth
            multiline
            rows={3}
            label={reviewDecision === 'Changes Requested' ? 'Required Correction Details (min 5 chars)' : 'Verification Notes (Optional)'}
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReviewOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSubmitHodReview}
            color={reviewDecision === 'Verified' ? 'success' : 'warning'}
          >
            Submit Review
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
