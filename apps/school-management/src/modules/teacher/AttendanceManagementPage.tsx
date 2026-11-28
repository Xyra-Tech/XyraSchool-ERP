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
  Divider,
  Grid,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import {
  CheckCircleOutline as SubmitIcon,
  EditNoteOutlined as CorrectionIcon,
  DoneAll as BulkPresentIcon,
} from '@mui/icons-material';
import { useSearchParams } from 'react-router-dom';
import { useStaff } from '../../app/providers/StaffProvider';
import { staffApi } from '@xyratech/api-client/staff';
import {
  AttendanceCorrectionRequest,
  ClassAttendanceRecord,
  TeacherAttendanceMarkStatus,
  TeacherStudentListItem,
} from '@xyratech/shared-types/staff';
import {
  AccessDeniedState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '@xyratech/shared-ui';
import { formatDateTime } from '@xyratech/shared-utils/portalDataset';

export const AttendanceManagementPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { user, notify } = useStaff();

  const [records, setRecords] = useState<ClassAttendanceRecord[]>([]);
  const [corrections, setCorrections] = useState<AttendanceCorrectionRequest[]>([]);
  const [students, setStudents] = useState<TeacherStudentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedClass, setSelectedClass] = useState<string>(searchParams.get('class') || '');
  const [selectedDate, setSelectedDate] = useState<string>('2026-11-27');
  const [marks, setMarks] = useState<Record<string, { status: TeacherAttendanceMarkStatus; remarks: string }>>({});
  const [submitting, setSubmitting] = useState(false);

  // Correction modal
  const [corrOpen, setCorrOpen] = useState(false);
  const [corrStudentId, setCorrStudentId] = useState('');
  const [corrStatus, setCorrStatus] = useState<TeacherAttendanceMarkStatus>('PRESENT');
  const [corrReason, setCorrReason] = useState('');
  const [corrBusy, setCorrBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ws = await staffApi.getAttendanceWorkspace();
      setRecords(ws.records);
      setCorrections(ws.correctionRequests);
      setStudents(ws.students);
      if (!selectedClass) {
        const defaultCls =
          searchParams.get('class') ||
          user?.assignedClassSections.find((c) => c === '8-B') ||
          user?.assignedClassSections[0] ||
          ws.students[0]?.classSectionId ||
          '';
        setSelectedClass(defaultCls);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load attendance workspace');
    } finally {
      setLoading(false);
    }
  }, [selectedClass, searchParams, user]);

  useEffect(() => {
    load();
  }, [load]);

  const classOptions = useMemo(() => {
    const set = new Set(students.map((s) => s.classSectionId));
    return Array.from(set);
  }, [students]);

  const classRoster = useMemo(
    () =>
      students
        .filter((s) => s.classSectionId === selectedClass)
        .sort((a, b) => Number(a.rollNumber) - Number(b.rollNumber)),
    [students, selectedClass]
  );

  const existingRecord = useMemo(
    () => records.find((r) => r.classSectionId === selectedClass && r.date === selectedDate),
    [records, selectedClass, selectedDate]
  );

  // Sync draft marks when roster or existing record changes
  useEffect(() => {
    const next: Record<string, { status: TeacherAttendanceMarkStatus; remarks: string }> = {};
    for (const s of classRoster) {
      const saved = existingRecord?.entries.find((e) => e.studentId === s.studentId);
      next[s.studentId] = {
        status: saved?.status || 'PRESENT',
        remarks: saved?.remarks || '',
      };
    }
    setMarks(next);
  }, [classRoster, existingRecord]);

  const stats = useMemo(() => {
    const vals = Object.values(marks);
    const total = classRoster.length;
    const present = vals.filter((v) => v.status === 'PRESENT').length;
    const absent = vals.filter((v) => v.status === 'ABSENT').length;
    const leave = vals.filter((v) => v.status === 'LEAVE').length;
    const halfDay = vals.filter((v) => v.status === 'HALF_DAY').length;
    const pct = total > 0 ? Math.round(((present + halfDay * 0.5) / total) * 100) : 0;
    return { total, present, absent, leave, halfDay, pct };
  }, [marks, classRoster]);

  const handleBulkPresent = () => {
    const next: typeof marks = {};
    for (const s of classRoster) {
      next[s.studentId] = { status: 'PRESENT', remarks: '' };
    }
    setMarks(next);
  };

  const handleSubmit = async () => {
    if (!selectedClass || classRoster.length === 0) return;
    setSubmitting(true);
    try {
      await staffApi.submitAttendance({
        classSectionId: selectedClass,
        date: selectedDate,
        entries: classRoster.map((s) => ({
          studentId: s.studentId,
          status: marks[s.studentId]?.status || 'PRESENT',
          remarks: marks[s.studentId]?.remarks || undefined,
        })),
      });
      notify(`Attendance saved for Class ${selectedClass} (${selectedDate}).`, 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Failed to save attendance', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!corrStudentId || !corrReason.trim()) return;
    setCorrBusy(true);
    try {
      await staffApi.requestAttendanceCorrection({
        classSectionId: selectedClass,
        date: selectedDate,
        studentId: corrStudentId,
        requestedStatus: corrStatus,
        reason: corrReason.trim(),
      });
      notify('Attendance correction request submitted for Principal review.', 'success');
      setCorrOpen(false);
      setCorrReason('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to submit correction request', 'error');
    } finally {
      setCorrBusy(false);
    }
  };

  if (loading && students.length === 0) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!user) return null;

  const canMark = user.permissions.canMarkAttendance || user.role === 'PRINCIPAL';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">Attendance Management</Typography>
          <Typography variant="body2" color="text.secondary">
            Mark daily student attendance for assigned classes with duplicate protection and correction workflow
          </Typography>
        </Box>
        {user.permissions.canSubmitAttendanceCorrection && existingRecord && (
          <Button
            variant="outlined"
            startIcon={<CorrectionIcon />}
            onClick={() => {
              setCorrStudentId(classRoster[0]?.studentId || '');
              setCorrOpen(true);
            }}
          >
            Request Attendance Correction
          </Button>
        )}
      </Box>

      {!canMark && (
        <AccessDeniedState
          title="Read-Only Attendance Permission"
          message="Your teacher role does not permit marking daily class attendance. Only assigned Class or Subject Teachers may submit daily rolls."
        />
      )}

      {/* Controls & Counters */}
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={4}>
              <TextField
                select
                fullWidth
                size="small"
                label="Assigned Class & Section"
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
              >
                {classOptions.map((c) => (
                  <MenuItem key={c} value={c}>Class {c}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Attendance Date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={4} sx={{ display: 'flex', gap: 1, justifyContent: { sm: 'flex-end' } }}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<BulkPresentIcon />}
                disabled={!canMark || Boolean(existingRecord)}
                onClick={handleBulkPresent}
              >
                Mark All Present
              </Button>
              <Button
                size="small"
                variant="contained"
                startIcon={<SubmitIcon />}
                disabled={!canMark || Boolean(existingRecord) || submitting || classRoster.length === 0}
                onClick={handleSubmit}
                sx={{ bgcolor: '#0284c7' }}
              >
                {submitting ? 'Saving...' : 'Save Attendance'}
              </Button>
            </Grid>
          </Grid>

          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 2 }}>
            <Chip label={`Total: ${stats.total}`} sx={{ fontWeight: 700 }} />
            <Chip label={`Present: ${stats.present}`} sx={{ bgcolor: '#ecfdf5', color: '#065f46', fontWeight: 700 }} />
            <Chip label={`Absent: ${stats.absent}`} sx={{ bgcolor: '#fef2f2', color: '#991b1b', fontWeight: 700 }} />
            <Chip label={`Leave: ${stats.leave}`} sx={{ bgcolor: '#fffbeb', color: '#92400e', fontWeight: 700 }} />
            <Chip label={`Half Day: ${stats.halfDay}`} sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 700 }} />
            <Chip label={`Rate: ${stats.pct}%`} color="primary" variant="outlined" sx={{ fontWeight: 700 }} />
          </Box>
        </CardContent>
      </Card>

      {existingRecord && (
        <Alert severity="success" sx={{ border: '1px solid #a7f3d0' }}>
          Attendance for <strong>{existingRecord.classLabel}</strong> on <strong>{existingRecord.date}</strong> was submitted by{' '}
          <strong>{existingRecord.submittedByName}</strong> at {formatDateTime(existingRecord.submittedAt)}. Duplicate submission is locked.
        </Alert>
      )}

      {/* Attendance Roster Table */}
      <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
        <Table size="small">
          <TableHead sx={{ bgcolor: '#f8fafc' }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Roll #</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Student Name</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Admission #</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Attendance Status</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Remarks</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {classRoster.map((s) => {
              const rowState = marks[s.studentId] || { status: 'PRESENT', remarks: '' };
              const disabledRow = !canMark || Boolean(existingRecord);
              return (
                <TableRow key={s.studentId} hover>
                  <TableCell sx={{ fontWeight: 700 }}>#{s.rollNumber}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{s.fullName}</TableCell>
                  <TableCell>{s.admissionNumber}</TableCell>
                  <TableCell>
                    <ToggleButtonGroup
                      size="small"
                      exclusive
                      disabled={disabledRow}
                      value={rowState.status}
                      onChange={(_, val) => {
                        if (!val) return;
                        setMarks((prev) => ({
                          ...prev,
                          [s.studentId]: { ...rowState, status: val },
                        }));
                      }}
                    >
                      <ToggleButton value="PRESENT" color="success">Present</ToggleButton>
                      <ToggleButton value="ABSENT" color="error">Absent</ToggleButton>
                      <ToggleButton value="LEAVE" color="warning">Leave</ToggleButton>
                      <ToggleButton value="HALF_DAY" color="primary">Half Day</ToggleButton>
                    </ToggleButtonGroup>
                  </TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      placeholder="Optional note"
                      disabled={disabledRow}
                      value={rowState.remarks}
                      onChange={(e) =>
                        setMarks((prev) => ({
                          ...prev,
                          [s.studentId]: { ...rowState, remarks: e.target.value },
                        }))
                      }
                      sx={{ minWidth: 190 }}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Attendance History & Correction Requests */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>Attendance Submission History</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {records.map((rec) => {
                const pCount = rec.entries.filter((e) => e.status === 'PRESENT').length;
                return (
                  <Box key={rec.id} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                      <Typography variant="body2" fontWeight={700}>
                        {rec.classLabel} — {rec.date}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {pCount}/{rec.entries.length} present • By {rec.submittedByName}
                      </Typography>
                    </Box>
                    <StatusBadge status="PAID" />
                  </Box>
                );
              })}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>Attendance Correction Requests</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {corrections.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No correction requests filed.</Typography>
              ) : (
                corrections.map((c) => (
                  <Box key={c.id} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                      <Typography variant="body2" fontWeight={700}>
                        {c.studentName} ({c.classSectionId} • {c.date})
                      </Typography>
                      <StatusBadge status={c.status} />
                    </Box>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {c.previousStatus} → {c.requestedStatus}
                    </Typography>
                    <Typography variant="caption" color="#475569">{c.reason}</Typography>
                  </Box>
                ))
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Correction Request Dialog */}
      <Dialog open={corrOpen} onClose={() => setCorrOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Request Attendance Correction</DialogTitle>
        <DialogContent dividers>
          <Box component="form" id="att-corr-form" onSubmit={handleCorrectionSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField select fullWidth size="small" label="Student" value={corrStudentId} onChange={(e) => setCorrStudentId(e.target.value)}>
              {classRoster.map((s) => (
                <MenuItem key={s.studentId} value={s.studentId}>
                  {s.fullName} (#{s.rollNumber})
                </MenuItem>
              ))}
            </TextField>
            <TextField select fullWidth size="small" label="Requested Status" value={corrStatus} onChange={(e) => setCorrStatus(e.target.value as TeacherAttendanceMarkStatus)}>
              <MenuItem value="PRESENT">Present</MenuItem>
              <MenuItem value="HALF_DAY">Half Day</MenuItem>
              <MenuItem value="LEAVE">Leave</MenuItem>
              <MenuItem value="ABSENT">Absent</MenuItem>
            </TextField>
            <TextField
              fullWidth
              multiline
              rows={3}
              label="Justification Reason"
              placeholder="Explain why the locked attendance needs adjustment..."
              value={corrReason}
              onChange={(e) => setCorrReason(e.target.value)}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCorrOpen(false)} color="inherit">Cancel</Button>
          <Button type="submit" form="att-corr-form" variant="contained" disabled={corrBusy} sx={{ bgcolor: '#0284c7' }}>
            Submit Correction Request
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
