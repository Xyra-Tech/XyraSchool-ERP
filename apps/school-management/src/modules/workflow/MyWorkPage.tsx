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
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  AddOutlined as AddIcon,
  AssignmentTurnedInOutlined as ApproveIcon,
  CancelOutlined as RejectIcon,
  HistoryOutlined as HistoryIcon,
  ReplayOutlined as ReturnIcon,
} from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { EmptyState, ErrorState, LoadingState, StatusBadge, useLanguage } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const MyWorkPage: React.FC = () => {
  const { notify } = useStaff();
  const { t } = useLanguage();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState(0);

  const [newOpen, setNewOpen] = useState(false);
  const [workflowCode, setWorkflowCode] = useState('LEAVE_APPROVAL');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [priority, setPriority] = useState<'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'>('NORMAL');

  const [actModal, setActModal] = useState<{
    open: boolean;
    task: any | null;
    action: 'APPROVE' | 'REJECT' | 'RETURN';
  }>({ open: false, task: null, action: 'APPROVE' });
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');

  const [detailModal, setDetailModal] = useState<any | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffApi.getMyWork();
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load My Work');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmitNew = async () => {
    if (!title.trim()) {
      notify('Please enter a request title.', 'warning');
      return;
    }
    try {
      await staffApi.submitWorkflow({
        workflowCode,
        entityType: workflowCode,
        entityId: `REQ-${Date.now()}`,
        title: title.trim(),
        summary: summary.trim(),
        priority,
      });
      notify('Request submitted to the central workflow engine.', 'success');
      setNewOpen(false);
      setTitle('');
      setSummary('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Submission failed', 'error');
    }
  };

  const handleAct = async () => {
    if (!actModal.task) return;
    if ((actModal.action === 'REJECT' || actModal.action === 'RETURN') && reason.trim().length < 3) {
      notify('A written reason is required for rejecting or returning a request.', 'warning');
      return;
    }
    try {
      await staffApi.actOnWorkflowTask(actModal.task.id, {
        action: actModal.action,
        reason: reason.trim() || undefined,
        comment: comment.trim() || undefined,
      });
      notify(`Task ${actModal.action.toLowerCase()}ed.`, 'success');
      setActModal({ open: false, task: null, action: 'APPROVE' });
      setReason('');
      setComment('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Action failed', 'error');
    }
  };

  const openDetail = async (instanceId: string) => {
    try {
      const d = await staffApi.getWorkflowDetail(instanceId);
      setDetailModal(d);
    } catch (err: any) {
      notify(err?.message || 'Failed to load history', 'error');
    }
  };

  if (loading && !data) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const {
    pendingApprovals = [],
    submittedByMe = [],
    returnedToMe = [],
    delegatedTasks = [],
    completedByMe = [],
    rejectedRequests = [],
    definitions = [],
  } = data;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">{t('My Work & Central Approvals')}</Typography>
          <Typography variant="body2" color="text.secondary">
            Unified inbox for approvals awaiting you, submitted requests, returned items, and immutable workflow history.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setNewOpen(true)}>
          {t('New Workflow Request')}
        </Button>
      </Box>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
        <Tab label={`Awaiting Me (${pendingApprovals.length})`} />
        <Tab label={`My Requests (${submittedByMe.length})`} />
        <Tab label={`Returned (${returnedToMe.length})`} />
        <Tab label={`Delegated (${delegatedTasks.length})`} />
        <Tab label={`${t('Completed')} (${completedByMe.length})`} />
        <Tab label={`${t('Rejected')} (${rejectedRequests.length})`} />
      </Tabs>

      {tab === 0 && (
        pendingApprovals.length === 0 ? (
          <EmptyState
            title={t('No Pending Approvals')}
            description="You have no workflow tasks awaiting your decision right now."
          />
        ) : (
          <Stack spacing={1.5}>
            {pendingApprovals.map((task: any) => (
              <Card key={task.id}>
                <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                      <Chip size="small" label={task.module} color="primary" variant="outlined" />
                      <Chip size="small" label={task.step_name} />
                      <StatusBadge status={task.priority} />
                    </Stack>
                    <Typography variant="subtitle1" fontWeight={700}>{task.instance_title}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Requested by {task.requester_name} • {new Date(task.created_at).toLocaleString('en-IN')}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1}>
                    <Button size="small" startIcon={<HistoryIcon />} onClick={() => openDetail(task.instance_id)}>
                      {t('History')}
                    </Button>
                    <Button
                      size="small"
                      variant="contained"
                      color="success"
                      startIcon={<ApproveIcon />}
                      onClick={() => setActModal({ open: true, task, action: 'APPROVE' })}
                    >
                      {t('Approve')}
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="warning"
                      startIcon={<ReturnIcon />}
                      onClick={() => setActModal({ open: true, task, action: 'RETURN' })}
                    >
                      Return
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      startIcon={<RejectIcon />}
                      onClick={() => setActModal({ open: true, task, action: 'REJECT' })}
                    >
                      Reject
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>
        )
      )}

      {tab === 1 && (
        submittedByMe.length === 0 ? (
          <EmptyState title="No Submitted Requests" description="Submit a request to track its approval progress here." />
        ) : (
          <Stack spacing={1.5}>
            {submittedByMe.map((inst: any) => (
              <Card key={inst.id}>
                <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                      <Chip size="small" label={inst.workflow_code} variant="outlined" />
                      <StatusBadge status={inst.status} />
                    </Stack>
                    <Typography variant="subtitle1" fontWeight={700}>{inst.title}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {inst.summary || 'No additional summary'} • Updated {new Date(inst.updated_at).toLocaleString('en-IN')}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1}>
                    <Button size="small" startIcon={<HistoryIcon />} onClick={() => openDetail(inst.id)}>
                      Timeline
                    </Button>
                    {['PENDING', 'IN_REVIEW', 'RETURNED'].includes(inst.status) && (
                      <Button
                        size="small"
                        color="error"
                        onClick={async () => {
                          await staffApi.withdrawWorkflow(inst.id, 'Withdrawn from My Work');
                          notify('Request withdrawn.', 'info');
                          load();
                        }}
                      >
                        Withdraw
                      </Button>
                    )}
                    {inst.status === 'RETURNED' && (
                      <Button
                        size="small"
                        variant="contained"
                        onClick={async () => {
                          await staffApi.resubmitWorkflow(inst.id, 'Corrected and resubmitted');
                          notify('Request resubmitted.', 'success');
                          load();
                        }}
                      >
                        Resubmit
                      </Button>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>
        )
      )}

      {tab >= 2 && (
        (() => {
          const list = tab === 2 ? returnedToMe : tab === 3 ? delegatedTasks : tab === 4 ? completedByMe : rejectedRequests;
          if (list.length === 0) {
            return <EmptyState title="Nothing in this view" description="No workflow items match this status." />;
          }
          return (
            <Stack spacing={1.5}>
              {list.map((item: any) => (
                <Card key={item.id}>
                  <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700}>
                        {item.title || item.instance_title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Status: {item.status} {item.decision_reason ? `• Reason: ${item.decision_reason}` : ''}
                      </Typography>
                    </Box>
                    <Button size="small" startIcon={<HistoryIcon />} onClick={() => openDetail(item.instance_id || item.id)}>
                      History
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          );
        })()
      )}

      {/* Submit New Workflow Dialog */}
      <Dialog open={newOpen} onClose={() => setNewOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Submit Central Workflow Request</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField select label="Workflow Type" value={workflowCode} onChange={(e) => setWorkflowCode(e.target.value)} fullWidth>
              {(definitions.length ? definitions : [{ code: 'LEAVE_APPROVAL', name: 'Staff Leave Approval' }]).map((d: any) => (
                <MenuItem key={d.code} value={d.code}>{d.name}</MenuItem>
              ))}
            </TextField>
            <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} fullWidth required />
            <TextField label="Summary / Details" value={summary} onChange={(e) => setSummary(e.target.value)} fullWidth multiline rows={3} />
            <TextField select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as any)} fullWidth>
              <MenuItem value="LOW">Low</MenuItem>
              <MenuItem value="NORMAL">Normal</MenuItem>
              <MenuItem value="HIGH">High</MenuItem>
              <MenuItem value="URGENT">Urgent</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmitNew}>Submit</Button>
        </DialogActions>
      </Dialog>

      {/* Act on Task Dialog */}
      <Dialog open={actModal.open} onClose={() => setActModal({ open: false, task: null, action: 'APPROVE' })} maxWidth="sm" fullWidth>
        <DialogTitle>{actModal.action} Workflow Task</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {(actModal.action === 'REJECT' || actModal.action === 'RETURN') && (
              <Alert severity="warning">A written reason is mandatory for {actModal.action.toLowerCase()}ing a request.</Alert>
            )}
            <TextField
              label={actModal.action === 'APPROVE' ? 'Reason (Optional)' : 'Reason (Required)'}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              fullWidth
              required={actModal.action !== 'APPROVE'}
              multiline
              rows={2}
            />
            <TextField label="Comment" value={comment} onChange={(e) => setComment(e.target.value)} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setActModal({ open: false, task: null, action: 'APPROVE' })}>Cancel</Button>
          <Button variant="contained" onClick={handleAct}>Confirm {actModal.action}</Button>
        </DialogActions>
      </Dialog>

      {/* History Dialog */}
      <Dialog open={Boolean(detailModal)} onClose={() => setDetailModal(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Immutable Workflow History</DialogTitle>
        <DialogContent>
          {detailModal && (
            <Stack spacing={1.5} sx={{ mt: 1 }}>
              <Typography variant="subtitle1" fontWeight={700}>{detailModal.instance.title}</Typography>
              {(detailModal.history || []).map((h: any) => (
                <Box key={h.id} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <Typography variant="body2" fontWeight={700}>
                    {h.action} — {h.actor_name} ({h.actor_role})
                  </Typography>
                  {h.reason && <Typography variant="caption" display="block">Reason: {h.reason}</Typography>}
                  {h.comment && <Typography variant="caption" display="block">Comment: {h.comment}</Typography>}
                  <Typography variant="caption" color="text.secondary">{new Date(h.created_at).toLocaleString('en-IN')}</Typography>
                </Box>
              ))}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailModal(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
