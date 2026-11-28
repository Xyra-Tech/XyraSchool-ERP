import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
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
  TextField,
  Typography,
} from '@mui/material';
import { SaveOutlined as SaveIcon, SendOutlined as SubmitIcon } from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { ExamMarkRow, TeacherExamAssignment } from '@xyratech/shared-types/staff';
import { computeSchoolGrade } from '@xyratech/shared-utils/staffDataset';
import { formatShortDate } from '@xyratech/shared-utils/portalDataset';
import {
  AccessDeniedState,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const ExaminationsMarksPage: React.FC = () => {
  const { user, notify } = useStaff();
  const [exams, setExams] = useState<TeacherExamAssignment[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [draftRows, setDraftRows] = useState<ExamMarkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await staffApi.getExaminations();
      setExams(list);
      if (!selectedExamId && list[0]) {
        setSelectedExamId(list[0].id);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load examinations');
    } finally {
      setLoading(false);
    }
  }, [selectedExamId]);

  useEffect(() => {
    load();
  }, [load]);

  const activeExam = useMemo(
    () => exams.find((e) => e.id === selectedExamId) || exams[0] || null,
    [exams, selectedExamId]
  );

  useEffect(() => {
    if (activeExam) {
      setDraftRows(activeExam.rows.map((r) => ({ ...r })));
    }
  }, [activeExam]);

  const updateRowMark = (
    studentId: string,
    field: 'theoryObtained' | 'practicalObtained' | 'internalObtained',
    rawVal: string
  ) => {
    const parsed = rawVal === '' ? null : Number(rawVal);
    setDraftRows((prev) =>
      prev.map((row) => {
        if (row.studentId !== studentId) return row;
        const next = { ...row, [field]: parsed };
        const total =
          (next.theoryObtained ?? 0) + (next.practicalObtained ?? 0) + (next.internalObtained ?? 0);
        const pct =
          next.totalMax > 0 ? Number(((total / next.totalMax) * 100).toFixed(1)) : 0;
        const complete =
          next.theoryObtained !== null &&
          next.practicalObtained !== null &&
          next.internalObtained !== null;
        return {
          ...next,
          totalObtained: total,
          percentage: pct,
          grade: complete ? computeSchoolGrade(pct).grade : 'Pending',
        };
      })
    );
  };

  const validationErrors = useMemo(() => {
    const issues: string[] = [];
    for (const r of draftRows) {
      if (r.theoryObtained !== null && (r.theoryObtained < 0 || r.theoryObtained > r.theoryMax)) {
        issues.push(`${r.studentName}: Theory must be 0–${r.theoryMax}`);
      }
      if (
        r.practicalObtained !== null &&
        (r.practicalObtained < 0 || r.practicalObtained > r.practicalMax)
      ) {
        issues.push(`${r.studentName}: Practical must be 0–${r.practicalMax}`);
      }
      if (
        r.internalObtained !== null &&
        (r.internalObtained < 0 || r.internalObtained > r.internalMax)
      ) {
        issues.push(`${r.studentName}: Internal must be 0–${r.internalMax}`);
      }
    }
    return issues;
  }, [draftRows]);

  const handleSave = async (action: 'draft' | 'submit') => {
    if (!activeExam) return;
    if (validationErrors.length > 0) {
      notify(validationErrors[0], 'error');
      return;
    }
    setSaving(true);
    try {
      const updated = await staffApi.saveExamMarks(activeExam.id, {
        action,
        rows: draftRows.map((r) => ({
          studentId: r.studentId,
          theoryObtained: r.theoryObtained,
          practicalObtained: r.practicalObtained,
          internalObtained: r.internalObtained,
          remarks: r.remarks,
        })),
      });
      setExams((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
      notify(
        action === 'submit'
          ? 'Marks submitted for Principal approval (not auto-published).'
          : 'Marks saved cleanly as draft.',
        'success'
      );
    } catch (err: any) {
      notify(err?.message || 'Unable to save marks', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading && exams.length === 0) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!user) return null;

  const canEnter = user.permissions.canEnterMarks || user.role === 'PRINCIPAL';
  const canSubmit = user.permissions.canSubmitMarksForApproval || user.role === 'PRINCIPAL';
  const isLocked =
    activeExam?.status === 'Submitted for Approval' ||
    activeExam?.status === 'Approved' ||
    activeExam?.status === 'Results Published';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">Examinations & Marks Entry</Typography>
        <Typography variant="body2" color="text.secondary">
          Manage assigned exam schedules, theory/practical/internal score sheets, validation, and Principal approval workflow
        </Typography>
      </Box>

      {!canEnter && (
        <AccessDeniedState
          title="Read-Only Examination View"
          message="Your assigned role does not permit entering or modifying student examination marks."
        />
      )}

      {exams.length === 0 ? (
        <EmptyState title="No Examinations Assigned" description="No exams are currently assigned to your subjects." />
      ) : (
        <>
          {/* Assigned Exam Cards Selector */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2 }}>
            {exams.map((ex) => {
              const selected = ex.id === activeExam?.id;
              return (
                <Card
                  key={ex.id}
                  onClick={() => setSelectedExamId(ex.id)}
                  sx={{
                    cursor: 'pointer',
                    borderColor: selected ? '#0284c7' : '#e2e8f0',
                    bgcolor: selected ? '#f0f9ff' : '#ffffff',
                  }}
                >
                  <CardContent sx={{ p: 2.25 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                      <Typography variant="caption" fontWeight={700} color="#0284c7">
                        {ex.subjectCode} • {ex.classLabel}
                      </Typography>
                      <StatusBadge status={ex.status === 'Results Published' ? 'PAID' : ex.status === 'Submitted for Approval' ? 'SUBMITTED' : ex.status} />
                    </Box>
                    <Typography variant="subtitle1" fontWeight={700}>{ex.examName}</Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {ex.subjectName} • Exam {formatShortDate(ex.examDate)}
                    </Typography>
                    <Typography variant="caption" color="#475569">
                      Room: {ex.room} • Deadline: {formatShortDate(ex.submissionDeadline)}
                    </Typography>
                  </CardContent>
                </Card>
              );
            })}
          </Box>

          {/* Active Marks Entry Workspace */}
          {activeExam && (
            <Card>
              <Box sx={{ px: 2.5, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Typography variant="h6" fontWeight={700}>
                      {activeExam.examName} — {activeExam.subjectName} ({activeExam.classLabel})
                    </Typography>
                    <Chip size="small" label={activeExam.status} color={isLocked ? 'primary' : 'default'} />
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    Grading Rule: ≥90 A+, ≥80 A, ≥70 B+, ≥60 B, ≥50 C, ≥40 D, &lt;40 F • Submitted marks require Principal approval before publishing.
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<SaveIcon />}
                    disabled={!canEnter || isLocked || saving || validationErrors.length > 0}
                    onClick={() => handleSave('draft')}
                  >
                    Save Draft
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<SubmitIcon />}
                    disabled={!canEnter || !canSubmit || isLocked || saving || validationErrors.length > 0}
                    onClick={() => handleSave('submit')}
                    sx={{ bgcolor: '#0284c7' }}
                  >
                    Submit for Approval
                  </Button>
                </Box>
              </Box>
              <Divider />

              {validationErrors.length > 0 && (
                <Alert severity="error" sx={{ m: 2 }}>
                  {validationErrors[0]}
                </Alert>
              )}
              {isLocked && (
                <Alert severity="info" sx={{ m: 2 }}>
                  This mark sheet is locked ({activeExam.status}). {activeExam.approvedBy ? `Approved by ${activeExam.approvedBy}.` : 'Awaiting Principal approval.'}
                </Alert>
              )}

              <TableContainer component={Paper} elevation={0}>
                <Table size="small" sx={{ minWidth: 860 }}>
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Roll #</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Student</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Theory (/{draftRows[0]?.theoryMax ?? 0})</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Practical (/{draftRows[0]?.practicalMax ?? 0})</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Internal (/{draftRows[0]?.internalMax ?? 0})</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Total</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>%</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Grade</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Remarks</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {draftRows.map((row) => {
                      const disabled = !canEnter || isLocked;
                      const tErr = row.theoryObtained !== null && (row.theoryObtained < 0 || row.theoryObtained > row.theoryMax);
                      const pErr = row.practicalObtained !== null && (row.practicalObtained < 0 || row.practicalObtained > row.practicalMax);
                      const iErr = row.internalObtained !== null && (row.internalObtained < 0 || row.internalObtained > row.internalMax);
                      return (
                        <TableRow key={row.studentId} hover>
                          <TableCell sx={{ fontWeight: 700 }}>#{row.rollNumber}</TableCell>
                          <TableCell>
                            <Typography variant="body2" fontWeight={700}>{row.studentName}</Typography>
                            <Typography variant="caption" color="text.secondary">{row.admissionNumber}</Typography>
                          </TableCell>
                          <TableCell>
                            <TextField
                              size="small"
                              type="number"
                              disabled={disabled}
                              error={tErr}
                              value={row.theoryObtained ?? ''}
                              onChange={(e) => updateRowMark(row.studentId, 'theoryObtained', e.target.value)}
                              sx={{ width: 82 }}
                            />
                          </TableCell>
                          <TableCell>
                            <TextField
                              size="small"
                              type="number"
                              disabled={disabled || row.practicalMax === 0}
                              error={pErr}
                              value={row.practicalObtained ?? ''}
                              onChange={(e) => updateRowMark(row.studentId, 'practicalObtained', e.target.value)}
                              sx={{ width: 82 }}
                            />
                          </TableCell>
                          <TableCell>
                            <TextField
                              size="small"
                              type="number"
                              disabled={disabled || row.internalMax === 0}
                              error={iErr}
                              value={row.internalObtained ?? ''}
                              onChange={(e) => updateRowMark(row.studentId, 'internalObtained', e.target.value)}
                              sx={{ width: 82 }}
                            />
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700 }}>
                            {row.totalObtained}/{row.totalMax}
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 600 }}>
                            {row.percentage}%
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={row.grade}
                              color={row.grade === 'F' ? 'error' : row.grade === 'Pending' ? 'warning' : 'success'}
                              variant="outlined"
                              sx={{ fontWeight: 700 }}
                            />
                          </TableCell>
                          <TableCell>
                            <TextField
                              size="small"
                              placeholder="Remarks"
                              disabled={disabled}
                              value={row.remarks}
                              onChange={(e) =>
                                setDraftRows((prev) =>
                                  prev.map((x) =>
                                    x.studentId === row.studentId ? { ...x, remarks: e.target.value } : x
                                  )
                                )
                              }
                              sx={{ minWidth: 165 }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
          )}
        </>
      )}
    </Box>
  );
};
