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
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { UndoOutlined as ReturnIcon } from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { HodDashboardBundle, TeacherExamAssignment } from '@xyratech/shared-types/staff';
import { formatDateTime, formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const HodExamReviewPage: React.FC = () => {
  const { user, notify } = useStaff();
  const [data, setData] = useState<HodDashboardBundle | null>(null);
  const [selectedExam, setSelectedExam] = useState<TeacherExamAssignment | null>(null);
  const [returnTarget, setReturnTarget] = useState<TeacherExamAssignment | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffApi.getHodDashboard();
      setData(res);
      if (!selectedExam && res.pendingExamReviews[0]) {
        setSelectedExam(res.pendingExamReviews[0]);
      } else if (selectedExam) {
        const refreshed = res.pendingExamReviews.find((e) => e.id === selectedExam.id);
        if (refreshed) setSelectedExam(refreshed);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load examination reviews');
    } finally {
      setLoading(false);
    }
  }, [selectedExam]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget || returnReason.trim().length < 5) {
      notify('Enter a clear correction reason (minimum 5 characters).', 'warning');
      return;
    }
    setBusy(true);
    try {
      const updated = await staffApi.returnMarksForCorrection(returnTarget.id, returnReason.trim());
      setSelectedExam(updated);
      setReturnTarget(null);
      setReturnReason('');
      notify('Marks returned to teacher with logged correction reason.', 'info');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to return marks', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const canReturn = Boolean(user?.permissions.canReturnDepartmentMarks || user?.role === 'PRINCIPAL');

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">{data.departmentName} Department — Examination Marks Review</Typography>
        <Typography variant="body2" color="text.secondary">
          Review submitted department marks and return incorrect mark sheets for teacher correction with traceable audit history
        </Typography>
      </Box>

      <Alert severity="info">
        HOD review preserves academic integrity: HODs cannot silently overwrite teacher-entered marks without logging a{' '}
        <strong>Return for Correction</strong> workflow step.
      </Alert>

      {data.pendingExamReviews.length === 0 ? (
        <EmptyState
          title="No Department Marks Pending Review"
          description="No department examination marks are currently awaiting review or correction."
        />
      ) : (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}>
            {data.pendingExamReviews.map((ex) => (
              <Card
                key={ex.id}
                onClick={() => setSelectedExam(ex)}
                sx={{
                  cursor: 'pointer',
                  borderColor: selectedExam?.id === ex.id ? '#1e40af' : '#e2e8f0',
                  bgcolor: selectedExam?.id === ex.id ? '#eff6ff' : '#ffffff',
                }}
              >
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                    <Typography variant="caption" fontWeight={700} color="#1e40af">
                      {ex.subjectCode} • {ex.classLabel}
                    </Typography>
                    <StatusBadge status={ex.status} />
                  </Box>
                  <Typography variant="subtitle1" fontWeight={700}>{ex.examName} — {ex.subjectName}</Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Submitted by {ex.assignedTeacherName} • {formatShortDate(ex.submittedAt || ex.examDate)}
                  </Typography>
                  {ex.returnReason && (
                    <Alert severity="warning" sx={{ mt: 1 }}>
                      Returned Reason: {ex.returnReason}
                    </Alert>
                  )}
                </CardContent>
              </Card>
            ))}
          </Box>

          {selectedExam && (
            <Card>
              <Box sx={{ px: 2.5, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
                <Box>
                  <Typography variant="h6" fontWeight={700}>
                    {selectedExam.examName} — {selectedExam.subjectName} ({selectedExam.classLabel})
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Faculty: {selectedExam.assignedTeacherName} • Status: {selectedExam.status}
                  </Typography>
                </Box>
                {canReturn &&
                  (selectedExam.status === 'Submitted for Approval' ||
                    selectedExam.status === 'Resubmitted') && (
                    <Button
                      variant="outlined"
                      color="warning"
                      startIcon={<ReturnIcon />}
                      onClick={() => setReturnTarget(selectedExam)}
                    >
                      Return Marks for Correction
                    </Button>
                  )}
              </Box>
              <Divider />

              <TableContainer component={Paper} elevation={0}>
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Roll #</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Student</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Theory</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Practical</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Internal</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Total</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Grade</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Remarks</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {selectedExam.rows.map((r) => (
                      <TableRow key={r.studentId} hover>
                        <TableCell sx={{ fontWeight: 700 }}>#{r.rollNumber}</TableCell>
                        <TableCell>{r.studentName} ({r.admissionNumber})</TableCell>
                        <TableCell align="right">{r.theoryObtained ?? '—'}/{r.theoryMax}</TableCell>
                        <TableCell align="right">{r.practicalObtained ?? '—'}/{r.practicalMax}</TableCell>
                        <TableCell align="right">{r.internalObtained ?? '—'}/{r.internalMax}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>{r.totalObtained}/{r.totalMax}</TableCell>
                        <TableCell><Chip size="small" label={r.grade} /></TableCell>
                        <TableCell>{r.remarks || '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              {selectedExam.returnHistory && selectedExam.returnHistory.length > 0 && (
                <Box sx={{ p: 2, bgcolor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
                  <Typography variant="caption" fontWeight={700} color="#475569" display="block" gutterBottom>
                    CORRECTION & APPROVAL TRACEABILITY LOG
                  </Typography>
                  {selectedExam.returnHistory.map((h, i) => (
                    <Typography key={i} variant="caption" display="block" color="text.secondary">
                      • {formatDateTime(h.timestamp)} — <strong>{h.action}</strong> by {h.actorName} ({h.actorRole})
                      {h.reason ? `: "${h.reason}"` : ''}
                    </Typography>
                  ))}
                </Box>
              )}
            </Card>
          )}
        </>
      )}

      {/* Return for Correction Dialog */}
      <Dialog open={Boolean(returnTarget)} onClose={() => setReturnTarget(null)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Return Examination Marks for Correction</DialogTitle>
        <DialogContent dividers>
          <Box component="form" id="hod-return-marks-form" onSubmit={handleReturn} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Returning marks for <strong>{returnTarget?.subjectName} ({returnTarget?.classLabel})</strong> unlocks entry for{' '}
              <strong>{returnTarget?.assignedTeacherName}</strong> while preserving this reason in the audit trail.
            </Typography>
            <TextField
              fullWidth
              multiline
              rows={3}
              label="Correction Reason (Mandatory)"
              placeholder="e.g. Recheck practical viva totals for Roll #14 and #19 before Principal approval..."
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              required
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReturnTarget(null)} color="inherit">Cancel</Button>
          <Button type="submit" form="hod-return-marks-form" variant="contained" color="warning" disabled={busy}>
            Confirm Return for Correction
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
