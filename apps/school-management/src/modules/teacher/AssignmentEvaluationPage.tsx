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
  List,
  ListItemButton,
  ListItemText,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  NavigateBefore as PrevIcon,
  NavigateNext as NextIcon,
  CheckCircleOutline as EvalDoneIcon,
  ReplayOutlined as ReturnIcon,
  AttachFileOutlined as FileIcon,
} from '@mui/icons-material';
import { useSearchParams } from 'react-router-dom';
import { useStaff } from '../../app/providers/StaffProvider';
import { staffApi } from '@xyratech/api-client/staff';
import { computeSchoolGrade } from '@xyratech/shared-utils/staffDataset';
import { TeacherStudentSubmission } from '@xyratech/shared-types/staff';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '@xyratech/shared-ui';
import { formatDateTime, formatShortDate } from '@xyratech/shared-utils/portalDataset';

export const AssignmentEvaluationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { user, notify } = useStaff();

  const [submissions, setSubmissions] = useState<TeacherStudentSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'pending' | 'completed' | 'overdue' | 'all'>('pending');
  const [activeId, setActiveId] = useState<string>(searchParams.get('subId') || '');

  // Working evaluation draft fields
  const [marksInput, setMarksInput] = useState<string>('');
  const [feedbackInput, setFeedbackInput] = useState<string>('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Unsaved-changes guard when navigating between submissions
  const [pendingNavTarget, setPendingNavTarget] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffApi.getAssignmentsWorkspace();
      setSubmissions(res.submissions);
      if (!activeId) {
        const paramId = searchParams.get('subId');
        const firstPending =
          res.submissions.find((s) => s.evaluationStatus === 'Awaiting Evaluation') ||
          res.submissions[0];
        setActiveId(paramId || firstPending?.id || '');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load evaluation workspace');
    } finally {
      setLoading(false);
    }
  }, [activeId, searchParams]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredList = useMemo(() => {
    return submissions.filter((s) => {
      if (filterTab === 'pending') return s.evaluationStatus === 'Awaiting Evaluation';
      if (filterTab === 'completed') return s.evaluationStatus === 'Evaluated' || s.evaluationStatus === 'Returned';
      if (filterTab === 'overdue') return s.submissionStatus === 'Overdue';
      return true;
    });
  }, [submissions, filterTab]);

  const activeSub = useMemo(
    () => submissions.find((s) => s.id === activeId) || filteredList[0] || null,
    [submissions, activeId, filteredList]
  );

  // Initialize form inputs when activeSub switches cleanly
  useEffect(() => {
    if (!activeSub) return;
    setMarksInput(activeSub.obtainedMarks !== undefined ? String(activeSub.obtainedMarks) : '');
    setFeedbackInput(activeSub.teacherFeedback || '');
    setDirty(false);
  }, [activeSub?.id]);

  const navigateToSubmission = (nextId: string) => {
    if (nextId === activeSub?.id) return;
    if (dirty) {
      setPendingNavTarget(nextId);
      return;
    }
    setActiveId(nextId);
  };

  const activeIdx = filteredList.findIndex((s) => s.id === activeSub?.id);

  const saveEvaluation = async (action: 'Evaluated' | 'Returned'): Promise<boolean> => {
    if (!activeSub) return false;
    const score = Number(marksInput);
    if (marksInput === '' || Number.isNaN(score) || score < 0 || score > activeSub.maxMarks) {
      notify(`Enter valid marks between 0 and ${activeSub.maxMarks}.`, 'warning');
      return false;
    }
    if (!feedbackInput.trim()) {
      notify('Enter concise feedback for the student.', 'warning');
      return false;
    }

    setSaving(true);
    try {
      const updated = await staffApi.evaluateSubmission(activeSub.assignmentId, activeSub.id, {
        obtainedMarks: score,
        teacherFeedback: feedbackInput.trim(),
        action,
      });
      setSubmissions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setDirty(false);
      notify(
        action === 'Evaluated'
          ? `Evaluation saved (${updated.obtainedMarks}/${updated.maxMarks}).`
          : 'Assignment returned to student for revision.',
        'success'
      );
      return true;
    } catch (err: any) {
      notify(err?.message || 'Unable to save evaluation', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  if (loading && submissions.length === 0) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const canEval = Boolean(user?.permissions.canEvaluateAssignments || user?.role === 'PRINCIPAL');
  const liveGrade =
    activeSub && marksInput !== '' && !Number.isNaN(Number(marksInput))
      ? computeSchoolGrade(Math.round((Number(marksInput) / activeSub.maxMarks) * 100)).grade
      : '—';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">Assignment Evaluation Workspace</Typography>
        <Typography variant="body2" color="text.secondary">
          Review student submissions, grade against rubrics, provide feedback, and navigate cleanly without losing unsaved edits
        </Typography>
      </Box>

      <Card>
        <Tabs
          value={filterTab}
          onChange={(_, v) => setFilterTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ px: 2, borderBottom: '1px solid #e2e8f0' }}
        >
          <Tab
            value="pending"
            label={`Awaiting Evaluation (${submissions.filter((s) => s.evaluationStatus === 'Awaiting Evaluation').length})`}
          />
          <Tab
            value="completed"
            label={`Completed (${submissions.filter((s) => s.evaluationStatus === 'Evaluated' || s.evaluationStatus === 'Returned').length})`}
          />
          <Tab
            value="overdue"
            label={`Overdue (${submissions.filter((s) => s.submissionStatus === 'Overdue').length})`}
          />
          <Tab value="all" label={`All (${submissions.length})`} />
        </Tabs>

        <Grid container>
          {/* Left Queue */}
          <Grid item xs={12} md={4} sx={{ borderRight: { md: '1px solid #e2e8f0' }, maxHeight: 580, overflowY: 'auto' }}>
            {filteredList.length === 0 ? (
              <Box sx={{ p: 3, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  No submissions in this queue.
                </Typography>
              </Box>
            ) : (
              <List disablePadding>
                {filteredList.map((s) => (
                  <ListItemButton
                    key={s.id}
                    selected={s.id === activeSub?.id}
                    onClick={() => navigateToSubmission(s.id)}
                    sx={{ borderBottom: '1px solid #f1f5f9', py: 1.5 }}
                  >
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                          <Typography variant="subtitle2" fontWeight={700} noWrap>
                            {s.studentName}
                          </Typography>
                          <StatusBadge status={s.evaluationStatus === 'Evaluated' ? 'GRADED' : s.submissionStatus} />
                        </Box>
                      }
                      secondary={
                        <>
                          <Typography variant="caption" display="block" noWrap>
                            {s.assignmentTitle}
                          </Typography>
                          <Typography variant="caption" color="#64748b">
                            {s.admissionNumber} • {s.classSectionId}
                          </Typography>
                        </>
                      }
                    />
                  </ListItemButton>
                ))}
              </List>
            )}
          </Grid>

          {/* Right Preview & Evaluation Form */}
          <Grid item xs={12} md={8}>
            {!activeSub ? (
              <Box sx={{ p: 4 }}>
                <EmptyState title="Select a Submission" description="Pick a student submission from the left queue to begin evaluating." />
              </Box>
            ) : (
              <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                  <Box>
                    <Typography variant="h6" fontWeight={700}>
                      {activeSub.studentName} ({activeSub.admissionNumber})
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {activeSub.assignmentTitle} • {activeSub.subjectName} • Due {formatShortDate(activeSub.dueDate)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<PrevIcon />}
                      disabled={activeIdx <= 0}
                      onClick={() => activeIdx > 0 && navigateToSubmission(filteredList[activeIdx - 1].id)}
                    >
                      Previous
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      endIcon={<NextIcon />}
                      disabled={activeIdx < 0 || activeIdx >= filteredList.length - 1}
                      onClick={() =>
                        activeIdx >= 0 &&
                        activeIdx < filteredList.length - 1 &&
                        navigateToSubmission(filteredList[activeIdx + 1].id)
                      }
                    >
                      Next
                    </Button>
                  </Box>
                </Box>

                {dirty && (
                  <Alert severity="warning">
                    You have unsaved feedback or marks for {activeSub.studentName}.
                  </Alert>
                )}

                {/* Submission Preview */}
                <Card sx={{ bgcolor: '#f8fafc' }}>
                  <CardContent sx={{ p: 2 }}>
                    <Typography variant="caption" fontWeight={700} color="#475569" display="block" gutterBottom>
                      STUDENT SUBMISSION PREVIEW
                    </Typography>
                    {activeSub.submissionStatus === 'Submitted' ? (
                      <>
                        <Typography variant="body2" sx={{ mb: 1 }}>
                          {activeSub.submissionNote || 'Submitted without note.'}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          {activeSub.submittedFileName && (
                            <Chip icon={<FileIcon />} size="small" label={activeSub.submittedFileName} />
                          )}
                          <Typography variant="caption" color="text.secondary">
                            Submitted {formatDateTime(activeSub.submittedAt)}
                          </Typography>
                        </Box>
                      </>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        Student status is currently <strong>{activeSub.submissionStatus}</strong>; no file uploaded yet.
                      </Typography>
                    )}
                  </CardContent>
                </Card>

                <Divider />

                <Grid container spacing={2}>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label={`Marks Obtained (Max ${activeSub.maxMarks})`}
                      disabled={!canEval}
                      value={marksInput}
                      onChange={(e) => {
                        setMarksInput(e.target.value);
                        setDirty(true);
                      }}
                      inputProps={{ min: 0, max: activeSub.maxMarks }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Calculated Grade"
                      value={liveGrade}
                      InputProps={{ readOnly: true }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <Box sx={{ display: 'flex', alignItems: 'center', height: '100%' }}>
                      <StatusBadge status={activeSub.evaluationStatus} size="medium" />
                    </Box>
                  </Grid>
                </Grid>

                <TextField
                  fullWidth
                  multiline
                  rows={3}
                  label="Teacher Evaluation Feedback"
                  disabled={!canEval}
                  value={feedbackInput}
                  onChange={(e) => {
                    setFeedbackInput(e.target.value);
                    setDirty(true);
                  }}
                />

                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, flexWrap: 'wrap' }}>
                  <Button
                    variant="outlined"
                    color="warning"
                    startIcon={<ReturnIcon />}
                    disabled={!canEval || saving}
                    onClick={() => saveEvaluation('Returned')}
                  >
                    Return for Revision
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={<EvalDoneIcon />}
                    disabled={!canEval || saving}
                    onClick={() => saveEvaluation('Evaluated')}
                    sx={{ bgcolor: '#0284c7' }}
                  >
                    {saving ? 'Saving...' : 'Save Evaluation'}
                  </Button>
                </Box>
              </Box>
            )}
          </Grid>
        </Grid>
      </Card>

      {/* Unsaved-Changes Guard Dialog */}
      <Dialog open={Boolean(pendingNavTarget)} onClose={() => setPendingNavTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Unsaved Evaluation Work</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            You have unsaved marks or feedback for <strong>{activeSub?.studentName}</strong>. What would you like to do before switching submissions?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, pb: 2, flexWrap: 'wrap', gap: 1 }}>
          <Button onClick={() => setPendingNavTarget(null)} color="inherit">Stay</Button>
          <Button
            color="error"
            onClick={() => {
              const target = pendingNavTarget!;
              setPendingNavTarget(null);
              setDirty(false);
              setActiveId(target);
            }}
          >
            Discard
          </Button>
          <Button
            variant="contained"
            onClick={async () => {
              const target = pendingNavTarget!;
              const ok = await saveEvaluation('Evaluated');
              if (ok) {
                setPendingNavTarget(null);
                setActiveId(target);
              }
            }}
            sx={{ bgcolor: '#0284c7' }}
          >
            Save & Continue
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
