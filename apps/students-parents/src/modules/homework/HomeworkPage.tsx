import React, { useMemo, useState } from 'react';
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
  InputAdornment,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import {
  UploadFileOutlined as SubmitIcon,
  DownloadOutlined as DownloadIcon,
  Search as SearchIcon,
  AssignmentOutlined as HwIcon,
} from '@mui/icons-material';
import { usePortal } from '../../app/providers/PortalProvider';
import { formatDateTime, formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { HomeworkAssignment, HomeworkStatus } from '@xyratech/shared-types/portal';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
  useLanguage,
} from '@xyratech/shared-ui';

export const HomeworkPage: React.FC = () => {
  const { bundle, bundleLoading, bundleError, refreshBundle, submitHomework, notify } = usePortal();
  const { t } = useLanguage();
  const [statusFilter, setStatusFilter] = useState<'ALL' | HomeworkStatus>('ALL');
  const [search, setSearch] = useState('');

  // Submission Modal State
  const [submittingHw, setSubmittingHw] = useState<HomeworkAssignment | null>(null);
  const [subNote, setSubNote] = useState('');
  const [subFile, setSubFile] = useState<File | null>(null);
  const [subError, setSubError] = useState<string | null>(null);
  const [subBusy, setSubBusy] = useState(false);

  const filtered = useMemo(() => {
    if (!bundle) return [];
    return bundle.homework.filter((hw) => {
      if (statusFilter !== 'ALL' && hw.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return `${hw.title} ${hw.subjectName} ${hw.teacherName} ${hw.instructions}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [bundle, statusFilter, search]);

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle) {
    return (
      <EmptyState
        title={t('No Homework Assigned')}
        description="No assignments or homework tasks found for this student account yet."
      />
    );
  }

  const handleDownloadAttachment = (fileName: string) => {
    const blob = new Blob(
      [`Illustrative Assignment Attachment: ${fileName}\nStudent: ${bundle.student.fullName}`],
      { type: 'text/plain;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Downloaded "${fileName}".`, 'info');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittingHw) return;
    if (!subNote.trim() || !subFile) {
      setSubError('Please add submission notes and attach your assignment file.');
      return;
    }
    setSubError(null);
    setSubBusy(true);
    try {
      await submitHomework(submittingHw.id, subNote.trim(), subFile.name);
      setSubmittingHw(null);
    } catch (err: any) {
      setSubError(err?.message || 'Submission failed');
    } finally {
      setSubBusy(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">
          Homework & Assignments — {bundle.student.fullName}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          View assignment instructions, deadlines, attachments, and submit completed coursework
        </Typography>
      </Box>

      {/* Filters */}
      <Card>
        <CardContent sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
          <TextField
            size="small"
            placeholder="Search assignment, subject, or teacher..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ fontSize: 18, color: '#64748b' }} />
                </InputAdornment>
              ),
            }}
            sx={{ minWidth: { xs: '100%', sm: 260 }, flex: 1 }}
          />
          <TextField
            select
            size="small"
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | HomeworkStatus)}
            sx={{ minWidth: 165 }}
          >
            <MenuItem value="ALL">All Assignments</MenuItem>
            <MenuItem value="Pending">Pending</MenuItem>
            <MenuItem value="Submitted">Submitted</MenuItem>
            <MenuItem value="Graded">Graded</MenuItem>
            <MenuItem value="Overdue">Overdue</MenuItem>
          </TextField>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Matching Assignments"
          description="No homework assignments match your current filter or search."
          icon={<HwIcon />}
        />
      ) : (
        <Grid container spacing={2.5}>
          {filtered.map((hw) => (
            <Grid item xs={12} md={6} key={hw.id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ p: 2.5, flex: 1 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 1.5,
                      mb: 1,
                    }}
                  >
                    <Chip
                      size="small"
                      label={`${hw.subjectName} (${hw.subjectCode})`}
                      sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 600 }}
                    />
                    <StatusBadge status={hw.status} />
                  </Box>

                  <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                    {hw.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                    Assigned by <strong>{hw.teacherName}</strong> on {formatShortDate(hw.assignedDate)} •
                    Due: <strong>{formatShortDate(hw.dueDate)}</strong>
                  </Typography>

                  <Typography variant="body2" color="#334155" sx={{ mb: 2, lineHeight: 1.55 }}>
                    {hw.instructions}
                  </Typography>

                  {hw.attachments.length > 0 && (
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
                      {hw.attachments.map((att) => (
                        <Button
                          key={att.id}
                          size="small"
                          variant="outlined"
                          startIcon={<DownloadIcon />}
                          onClick={() => handleDownloadAttachment(att.fileName)}
                        >
                          {att.fileName} ({att.fileSize})
                        </Button>
                      ))}
                    </Box>
                  )}

                  {hw.submittedAt && (
                    <Alert severity="info" sx={{ mt: 1 }}>
                      Submitted on {formatDateTime(hw.submittedAt)} ({hw.submittedFileName})
                      {hw.gradeFeedback ? (
                        <Box sx={{ mt: 0.5, fontWeight: 600 }}>{hw.gradeFeedback}</Box>
                      ) : null}
                    </Alert>
                  )}
                </CardContent>

                {(hw.status === 'Pending' || hw.status === 'Overdue') && (
                  <>
                    <Divider />
                    <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'flex-end' }}>
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<SubmitIcon />}
                        onClick={() => {
                          setSubmittingHw(hw);
                          setSubNote('');
                          setSubFile(null);
                          setSubError(null);
                        }}
                        sx={{ bgcolor: '#0284c7' }}
                      >
                        Submit Assignment
                      </Button>
                    </Box>
                  </>
                )}
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Submit Assignment Modal */}
      <Dialog
        open={Boolean(submittingHw)}
        onClose={() => setSubmittingHw(null)}
        maxWidth="sm"
        fullWidth
      >
        <form onSubmit={handleSubmit}>
          <DialogTitle fontWeight={700}>Submit Assignment</DialogTitle>
          <DialogContent dividers>
            <Typography variant="subtitle2" fontWeight={700} gutterBottom>
              {submittingHw?.title}
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
              {submittingHw?.subjectName} • Due {formatShortDate(submittingHw?.dueDate)}
            </Typography>
            {subError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {subError}
              </Alert>
            )}

            <TextField
              fullWidth
              size="small"
              label="Submission Notes"
              multiline
              rows={3}
              value={subNote}
              onChange={(e) => setSubNote(e.target.value)}
              sx={{ mb: 2 }}
              required
            />

            <Button
              component="label"
              variant="outlined"
              fullWidth
              startIcon={<SubmitIcon />}
              sx={{ py: 1.5, borderStyle: 'dashed' }}
            >
              {subFile ? `Selected: ${subFile.name}` : 'Attach Assignment PDF / Image'}
              <input
                type="file"
                hidden
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                onChange={(e) => setSubFile(e.target.files?.[0] || null)}
              />
            </Button>
          </DialogContent>
          <DialogActions sx={{ px: 2.5, py: 1.5 }}>
            <Button onClick={() => setSubmittingHw(null)} color="inherit">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={subBusy}
              sx={{ bgcolor: '#0284c7' }}
            >
              Confirm Submission
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};
