import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  Grid,
  MenuItem,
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
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import {
  DownloadOutlined as ExportIcon,
  PrintOutlined as PrintIcon,
  SwapHorizOutlined as SwapIcon,
} from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import {
  TeacherTimetableSlot,
  TeacherTimetableWorkspaceBundle,
  TimetableDay,
} from '@xyratech/shared-types/staff';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

const DAYS: TimetableDay[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const MyTimetablePage: React.FC = () => {
  const { notify } = useStaff();
  const [workspace, setWorkspace] = useState<TeacherTimetableWorkspaceBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'swaps'>('daily');
  const [selectedDay, setSelectedDay] = useState<TimetableDay>('Friday');

  // Swap Request Modal State
  const [swapOpen, setSwapOpen] = useState(false);
  const [fromSlotId, setFromSlotId] = useState('');
  const [targetIdx, setTargetIdx] = useState<number>(0);
  const [swapReason, setSwapReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffApi.getTeacherTimetableWorkspace();
      setWorkspace(res);
      const firstTeach = res.slots.find((s) => !s.isFreePeriod && !s.isSubstitute);
      if (firstTeach && !fromSlotId) setFromSlotId(firstTeach.id);
    } catch (err: any) {
      setError(err?.message || 'Unable to load personal timetable workspace');
    } finally {
      setLoading(false);
    }
  }, [fromSlotId]);

  useEffect(() => {
    load();
  }, [load]);

  const slots: TeacherTimetableSlot[] = workspace?.slots || [];

  const dailySlots = useMemo(
    () =>
      slots
        .filter((s) => s.day === selectedDay)
        .sort((a, b) => a.periodNumber - b.periodNumber),
    [slots, selectedDay]
  );

  const periodNumbers = useMemo(() => {
    const nums = Array.from(new Set(slots.map((s) => s.periodNumber)));
    return nums.sort((a, b) => a - b);
  }, [slots]);

  const myTeachingSlots = useMemo(
    () => slots.filter((s) => !s.isFreePeriod && !s.isSubstitute && Boolean(s.classSectionId)),
    [slots]
  );

  const selectedFromSlot = useMemo(
    () => myTeachingSlots.find((s) => s.id === fromSlotId) || myTeachingSlots[0],
    [myTeachingSlots, fromSlotId]
  );

  const matchingClassTargets = useMemo(() => {
    if (!workspace || !selectedFromSlot?.classSectionId) return [];
    return workspace.eligibleSwapTargets.filter(
      (t) => t.classSectionId === selectedFromSlot.classSectionId
    );
  }, [workspace, selectedFromSlot]);

  if (loading && !workspace) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!workspace) return null;

  const handleSubmitSwap = async () => {
    const target = matchingClassTargets[targetIdx];
    if (!selectedFromSlot || !target || !swapReason.trim()) return;
    try {
      const created = await staffApi.submitPeriodSwapRequest({
        classSectionId: selectedFromSlot.classSectionId!,
        fromDay: selectedFromSlot.day,
        fromPeriod: selectedFromSlot.periodNumber,
        targetTeacherEmployeeId: target.teacherEmployeeId,
        targetDay: target.day,
        targetPeriod: target.periodNumber,
        reason: swapReason.trim(),
      });
      setSwapOpen(false);
      setSwapReason('');
      notify(
        created.hasConflict
          ? `Swap request logged with conflict notice: ${created.conflictSummary}`
          : 'Period swap request submitted for HOD/Admin approval.',
        created.hasConflict ? 'info' : 'success'
      );
      await load();
      setViewMode('swaps');
    } catch (err: any) {
      notify(err?.message || 'Unable to submit swap request', 'error');
    }
  };

  const handleExportCsv = () => {
    const rows: string[][] = [['Day', 'Period', 'Time', 'Type', 'Subject', 'Class', 'Room']];
    for (const s of slots) {
      rows.push([
        s.day,
        `P${s.periodNumber}`,
        `${s.startTime}-${s.endTime}`,
        s.isSubstitute ? 'Substitute' : s.isFreePeriod ? 'Free' : 'Teaching',
        s.isFreePeriod ? 'Free Preparation' : s.subjectName || '',
        s.classSectionId || '-',
        s.room || '-',
      ]);
    }
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-teaching-timetable.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="h5" fontWeight={700}>My Teaching Timetable</Typography>
            {workspace.publishedVersionNumber && (
              <Chip
                size="small"
                color="success"
                variant="outlined"
                label={`Published v${workspace.publishedVersionNumber} (${workspace.academicYearLabel || '2026–2027'})`}
              />
            )}
          </Box>
          <Typography variant="body2" color="text.secondary">
            Assigned classes, rooms, free preparation periods, substitute assignments &amp; controlled period swaps
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="contained"
            startIcon={<SwapIcon />}
            disabled={myTeachingSlots.length === 0}
            onClick={() => {
              setTargetIdx(0);
              setSwapOpen(true);
            }}
            sx={{ bgcolor: '#0284c7' }}
          >
            Request Period Swap
          </Button>
          <Button size="small" variant="outlined" startIcon={<ExportIcon />} onClick={handleExportCsv}>
            Export CSV
          </Button>
          <Button size="small" variant="outlined" startIcon={<PrintIcon />} onClick={() => window.print()}>
            Print
          </Button>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={viewMode}
            onChange={(_, val) => val && setViewMode(val)}
          >
            <ToggleButton value="daily">Daily</ToggleButton>
            <ToggleButton value="weekly">Weekly Grid</ToggleButton>
            <ToggleButton value="swaps">Swaps &amp; Subs ({workspace.swapRequests.length + workspace.substituteDuties.length})</ToggleButton>
          </ToggleButtonGroup>
        </Box>
      </Box>

      {workspace.timetableNotifications.length > 0 && (
        <Alert severity="info">
          <Typography variant="caption" fontWeight={700} display="block">
            Latest Timetable Update: {workspace.timetableNotifications[0].title}
          </Typography>
          <Typography variant="caption">
            {workspace.timetableNotifications[0].message}
          </Typography>
        </Alert>
      )}

      {slots.length === 0 ? (
        <EmptyState title="No Timetable Published" description="No teaching slots are currently assigned." />
      ) : viewMode === 'daily' ? (
        <Card>
          <Box sx={{ borderBottom: '1px solid #e2e8f0', px: 2 }}>
            <Tabs
              value={selectedDay}
              onChange={(_, v) => setSelectedDay(v)}
              variant="scrollable"
              scrollButtons="auto"
            >
              {DAYS.map((d) => (
                <Tab key={d} value={d} label={d === 'Friday' ? `${d} (Today)` : d} />
              ))}
            </Tabs>
          </Box>
          <CardContent sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {dailySlots.map((slot) => (
                <Box
                  key={slot.id}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    border: slot.isSubstitute
                      ? '1.5px solid #d97706'
                      : slot.status === 'Current'
                        ? '1.5px solid #0284c7'
                        : '1px solid #e2e8f0',
                    bgcolor: slot.isSubstitute
                      ? '#fffbeb'
                      : slot.status === 'Current'
                        ? '#f0f9ff'
                        : slot.isFreePeriod
                          ? '#f8fafc'
                          : '#ffffff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Chip
                      label={`Period ${slot.periodNumber}`}
                      size="small"
                      sx={{
                        fontWeight: 700,
                        bgcolor: slot.isSubstitute
                          ? '#d97706'
                          : slot.status === 'Current'
                            ? '#0284c7'
                            : '#e2e8f0',
                        color: slot.status === 'Current' || slot.isSubstitute ? '#ffffff' : '#0f172a',
                      }}
                    />
                    <Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                        <Typography variant="subtitle2" fontWeight={700}>
                          {slot.isFreePeriod ? 'Free Period / Preparation' : slot.subjectName}
                        </Typography>
                        {slot.isSubstitute && (
                          <Chip size="small" color="warning" label={`Substitute for ${slot.substituteForTeacherName}`} />
                        )}
                        {slot.coveredBySubstituteName && (
                          <Chip size="small" color="info" label={`Covered by ${slot.coveredBySubstituteName}`} />
                        )}
                        {slot.isTemporaryOverride && (
                          <Chip size="small" color="warning" variant="outlined" label="Emergency Update" />
                        )}
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        {slot.startTime} – {slot.endTime}
                        {!slot.isFreePeriod && ` • ${slot.classLabel || slot.classSectionId} • ${slot.room}`}
                      </Typography>
                    </Box>
                  </Box>
                  <StatusBadge
                    status={
                      slot.isSubstitute
                        ? 'SUBMITTED'
                        : slot.status === 'Current'
                          ? 'ACTIVE'
                          : slot.isFreePeriod
                            ? 'EXEMPT'
                            : slot.status === 'Completed'
                              ? 'PAID'
                              : 'UPCOMING'
                    }
                  />
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
      ) : viewMode === 'weekly' ? (
        <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
          <Table size="small" sx={{ minWidth: 820 }}>
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Period</TableCell>
                {DAYS.map((day) => (
                  <TableCell
                    key={day}
                    sx={{ fontWeight: 700, bgcolor: day === 'Friday' ? '#e0f2fe' : undefined }}
                  >
                    {day}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {periodNumbers.map((p) => {
                const sample = slots.find((s) => s.periodNumber === p);
                return (
                  <TableRow key={p}>
                    <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      P{p}
                      {sample && (
                        <Typography variant="caption" display="block" color="text.secondary">
                          {sample.startTime}
                        </Typography>
                      )}
                    </TableCell>
                    {DAYS.map((day) => {
                      const slot = slots.find((s) => s.day === day && s.periodNumber === p);
                      if (!slot) return <TableCell key={day}>—</TableCell>;
                      return (
                        <TableCell
                          key={day}
                          sx={{
                            bgcolor: slot.isSubstitute
                              ? '#fffbeb'
                              : slot.status === 'Current'
                                ? '#e0f2fe'
                                : slot.isFreePeriod
                                  ? '#f8fafc'
                                  : undefined,
                          }}
                        >
                          {slot.isFreePeriod ? (
                            <Typography variant="caption" color="text.secondary">
                              Free Period
                            </Typography>
                          ) : (
                            <Box>
                              <Typography variant="caption" fontWeight={700} display="block">
                                {slot.subjectName}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {slot.classSectionId} • {slot.room}
                              </Typography>
                            </Box>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Grid container spacing={2.5}>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  My Period Swap Requests ({workspace.swapRequests.length})
                </Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead sx={{ bgcolor: '#f8fafc' }}>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600 }}>Class</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Swap Details</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {workspace.swapRequests.map((sw) => (
                        <TableRow key={sw.id}>
                          <TableCell sx={{ fontWeight: 700 }}>{sw.classSectionId}</TableCell>
                          <TableCell>
                            <Typography variant="caption" fontWeight={600} display="block">
                              {sw.fromDay} P{sw.fromPeriod} ({sw.fromSubjectName}) &harr; {sw.targetDay} P{sw.targetPeriod} ({sw.targetTeacherName})
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {sw.reason} {sw.hasConflict ? `• Conflict: ${sw.conflictSummary}` : ''}
                            </Typography>
                          </TableCell>
                          <TableCell><StatusBadge status={sw.status} /></TableCell>
                        </TableRow>
                      ))}
                      {workspace.swapRequests.length === 0 && (
                        <TableRow><TableCell colSpan={3}>No period swap requests submitted yet.</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  Substitute Duties &amp; Coverage ({workspace.substituteDuties.length})
                </Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead sx={{ bgcolor: '#f8fafc' }}>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600 }}>Date / Slot</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Class</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Assignment</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {workspace.substituteDuties.map((sd) => (
                        <TableRow key={sd.id}>
                          <TableCell>{sd.date} ({sd.day} P{sd.periodNumber})</TableCell>
                          <TableCell>{sd.classSectionId}</TableCell>
                          <TableCell>
                            {sd.subjectName} ({sd.substituteTeacherName} covering {sd.absentTeacherName})
                          </TableCell>
                          <TableCell><StatusBadge status={sd.status} /></TableCell>
                        </TableRow>
                      ))}
                      {workspace.substituteDuties.length === 0 && (
                        <TableRow><TableCell colSpan={4}>No substitute coverage records assigned.</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Dialog: Request Period Swap */}
      <Dialog open={swapOpen} onClose={() => setSwapOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Request Controlled Period Swap</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>
          <TextField
            select
            fullWidth
            size="small"
            label="Your Period to Swap"
            value={fromSlotId}
            onChange={(e) => {
              setFromSlotId(e.target.value);
              setTargetIdx(0);
            }}
          >
            {myTeachingSlots.map((s) => (
              <MenuItem key={s.id} value={s.id}>
                {s.classSectionId} — {s.day} Period {s.periodNumber} ({s.subjectName})
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            fullWidth
            size="small"
            label={`Exchange With Colleague in ${selectedFromSlot?.classSectionId || 'Class'}`}
            value={matchingClassTargets.length > 0 ? targetIdx : ''}
            onChange={(e) => setTargetIdx(Number(e.target.value))}
          >
            {matchingClassTargets.map((t, idx) => (
              <MenuItem key={`${t.day}-${t.periodNumber}-${t.teacherEmployeeId}`} value={idx}>
                {t.day} P{t.periodNumber} — {t.subjectName} ({t.teacherName})
              </MenuItem>
            ))}
          </TextField>
          {matchingClassTargets.length === 0 && (
            <Alert severity="warning">
              No colleague periods found in {selectedFromSlot?.classSectionId} to exchange with.
            </Alert>
          )}
          <TextField
            fullWidth
            multiline
            rows={2}
            size="small"
            label="Reason for Swap Request (min 5 chars)"
            value={swapReason}
            onChange={(e) => setSwapReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSwapOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!selectedFromSlot || matchingClassTargets.length === 0 || swapReason.trim().length < 5}
            onClick={handleSubmitSwap}
            sx={{ bgcolor: '#0284c7' }}
          >
            Submit Swap Request
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
