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
  Drawer,
  Grid,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { Add as AddIcon, RateReviewOutlined as EvaluateIcon, Publish as PublishIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTeacherBasePath } from '../../shared/hooks/useStaff';
import { useStaff } from '../../app/providers/StaffProvider';
import { staffApi } from '@xyratech/api-client/staff';
import {
  TeacherAssignmentItem,
  TeacherStudentSubmission,
  TeacherSubjectAssignment,
} from '@xyratech/shared-types/staff';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PortalDataTable,
  StatusBadge,
  TableColumn,
} from '@xyratech/shared-ui';
import { formatShortDate } from '@xyratech/shared-utils/portalDataset';

export const HomeworkAssignmentsPage: React.FC = () => {
  const navigate = useNavigate();
  const basePath = useTeacherBasePath();
  const { user, notify } = useStaff();

  const [assignments, setAssignments] = useState<TeacherAssignmentItem[]>([]);
  const [submissions, setSubmissions] = useState<TeacherStudentSubmission[]>([]);
  const [subjects, setSubjects] = useState<TeacherSubjectAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeAssignment, setActiveAssignment] = useState<TeacherAssignmentItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Create form state
  const [classSectionId, setClassSectionId] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [assignedDate, setAssignedDate] = useState('2026-11-27');
  const [dueDate, setDueDate] = useState('2026-12-04');
  const [maxMarks, setMaxMarks] = useState(20);
  const [attachmentName, setAttachmentName] = useState('');
  const [status, setStatus] = useState<'Draft' | 'Published'>('Published');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ws, subs] = await Promise.all([
        staffApi.getAssignmentsWorkspace(),
        staffApi.getSubjects(),
      ]);
      setAssignments(ws.assignments);
      setSubmissions(ws.submissions);
      setSubjects(subs);
      if (!classSectionId && user?.assignedClassSections[0]) {
        setClassSectionId(user.assignedClassSections[0]);
      }
      if (!subjectCode && subs[0]) {
        setSubjectCode(subs[0].code);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load assignments');
    } finally {
      setLoading(false);
    }
  }, [classSectionId, subjectCode, user]);

  useEffect(() => {
    load();
  }, [load]);

  const activeSubs = useMemo(
    () =>
      activeAssignment
        ? submissions.filter((s) => s.assignmentId === activeAssignment.id)
        : [],
    [activeAssignment, submissions]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !instructions.trim()) {
      notify('Enter an assignment title and clear instructions.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await staffApi.createAssignment({
        classSectionId,
        subjectCode,
        title: title.trim(),
        instructions: instructions.trim(),
        assignedDate,
        dueDate,
        maxMarks: Number(maxMarks),
        attachmentName: attachmentName.trim() || undefined,
        status,
      });
      notify(`Assignment ${status === 'Published' ? 'published' : 'saved as draft'}.`, 'success');
      setCreateOpen(false);
      setTitle('');
      setInstructions('');
      setAttachmentName('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to create assignment', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishDraft = async (a: TeacherAssignmentItem) => {
    try {
      await staffApi.updateAssignment(a.id, { status: 'Published' });
      notify(`Published "${a.title}".`, 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to publish draft', 'error');
    }
  };

  if (loading && assignments.length === 0) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const canCreate = Boolean(user?.permissions.canCreateAssignments || user?.role === 'PRINCIPAL');

  const columns: TableColumn<TeacherAssignmentItem>[] = [
    {
      id: 'title',
      label: 'Assignment',
      sortValue: (r) => r.title,
      render: (r) => (
        <Box>
          <Typography variant="body2" fontWeight={700}>{r.title}</Typography>
          <Typography variant="caption" color="text.secondary">
            {r.subjectName} • {r.classLabel}
          </Typography>
        </Box>
      ),
    },
    {
      id: 'due',
      label: 'Due Date',
      sortValue: (r) => r.dueDate,
      render: (r) => formatShortDate(r.dueDate),
    },
    {
      id: 'progress',
      label: 'Submissions',
      render: (r) => (
        <Typography variant="caption" fontWeight={600}>
          {r.submittedCount}/{r.totalStudents} Submitted ({r.evaluatedCount} Graded)
        </Typography>
      ),
    },
    {
      id: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status === 'Published' ? 'ACTIVE' : r.status} />,
    },
    {
      id: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <Box sx={{ display: 'flex', gap: 0.75, justifyContent: 'flex-end' }}>
          {r.status === 'Draft' && canCreate && (
            <Button size="small" variant="outlined" startIcon={<PublishIcon />} onClick={() => handlePublishDraft(r)}>
              Publish
            </Button>
          )}
          <Button size="small" variant="contained" onClick={() => setActiveAssignment(r)} sx={{ bgcolor: '#0284c7' }}>
            Submissions ({r.totalStudents})
          </Button>
        </Box>
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">Homework & Assignments</Typography>
          <Typography variant="body2" color="text.secondary">
            Create class homework, attach study worksheets, and manage student submissions
          </Typography>
        </Box>
        {canCreate && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreateOpen(true)}
            sx={{ bgcolor: '#0284c7' }}
          >
            Create Assignment
          </Button>
        )}
      </Box>

      {!canCreate && (
        <Alert severity="info">
          Your role permits viewing and evaluating student submissions, while creating new class assignments is restricted to Subject/Class Teachers.
        </Alert>
      )}

      {assignments.length === 0 ? (
        <EmptyState title="No Assignments Yet" description="Create your first class homework assignment." />
      ) : (
        <PortalDataTable
          rows={assignments}
          columns={columns}
          getRowId={(r) => r.id}
          searchPlaceholder="Search assignment title or subject..."
          searchText={(r) => `${r.title} ${r.subjectName} ${r.classLabel}`}
          filterLabel="Status"
          filterOptions={[
            { label: 'Published', value: 'Published' },
            { label: 'Draft', value: 'Draft' },
            { label: 'Closed', value: 'Closed' },
          ]}
          filterValue={(r) => r.status}
        />
      )}

      {/* Create Assignment Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Create Homework Assignment</DialogTitle>
        <DialogContent dividers>
          <Box component="form" id="create-hw-form" onSubmit={handleCreate} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={6}>
                <TextField select fullWidth size="small" label="Assigned Class" value={classSectionId} onChange={(e) => setClassSectionId(e.target.value)}>
                  {(user?.assignedClassSections || []).map((c) => (
                    <MenuItem key={c} value={c}>Class {c}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField select fullWidth size="small" label="Subject" value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)}>
                  {subjects.map((s) => (
                    <MenuItem key={s.code} value={s.code}>{s.name} ({s.code})</MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>

            <TextField fullWidth size="small" label="Assignment Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <TextField fullWidth multiline rows={3} label="Instructions" value={instructions} onChange={(e) => setInstructions(e.target.value)} required />

            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={4}>
                <TextField fullWidth size="small" type="date" label="Assigned Date" value={assignedDate} onChange={(e) => setAssignedDate(e.target.value)} InputLabelProps={{ shrink: true }} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField fullWidth size="small" type="date" label="Due Date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} InputLabelProps={{ shrink: true }} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField fullWidth size="small" type="number" label="Max Marks" value={maxMarks} onChange={(e) => setMaxMarks(Number(e.target.value))} inputProps={{ min: 1, max: 200 }} />
              </Grid>
            </Grid>

            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={7}>
                <TextField fullWidth size="small" label="Attachment Filename (Optional)" placeholder="e.g. Worksheet_Set5.pdf" value={attachmentName} onChange={(e) => setAttachmentName(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={5}>
                <TextField select fullWidth size="small" label="Publish Mode" value={status} onChange={(e) => setStatus(e.target.value as 'Draft' | 'Published')}>
                  <MenuItem value="Published">Publish Immediately</MenuItem>
                  <MenuItem value="Draft">Save as Draft</MenuItem>
                </TextField>
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)} color="inherit">Cancel</Button>
          <Button type="submit" form="create-hw-form" variant="contained" disabled={saving} sx={{ bgcolor: '#0284c7' }}>
            {saving ? 'Saving...' : 'Save Assignment'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Submission Roster Drawer */}
      <Drawer
        anchor="right"
        open={Boolean(activeAssignment)}
        onClose={() => setActiveAssignment(null)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 540 } } }}
      >
        {activeAssignment && (
          <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box>
              <Typography variant="h6" fontWeight={700}>{activeAssignment.title}</Typography>
              <Typography variant="caption" color="text.secondary">
                {activeAssignment.classLabel} • {activeAssignment.subjectName} • Max Marks: {activeAssignment.maxMarks}
              </Typography>
            </Box>
            <Divider />
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {activeSubs.map((sub) => (
                <Card key={sub.id}>
                  <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                      <Typography variant="subtitle2" fontWeight={700}>
                        {sub.studentName} (#{sub.rollNumber})
                      </Typography>
                      <StatusBadge status={sub.submissionStatus} />
                    </Box>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {sub.admissionNumber} • Evaluation: {sub.evaluationStatus}
                    </Typography>
                    {sub.submittedFileName && (
                      <Chip size="small" label={sub.submittedFileName} sx={{ mt: 0.75, mr: 1 }} />
                    )}
                    {sub.evaluationStatus === 'Evaluated' && (
                      <Chip
                        size="small"
                        color="success"
                        label={`Score: ${sub.obtainedMarks}/${sub.maxMarks} (${sub.grade})`}
                        sx={{ mt: 0.75 }}
                      />
                    )}
                    <Box sx={{ mt: 1 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<EvaluateIcon />}
                        onClick={() => navigate(`${basePath}/assignment-evaluation?subId=${sub.id}`)}
                      >
                        Evaluate in Workspace
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          </Box>
        )}
      </Drawer>
    </Box>
  );
};
