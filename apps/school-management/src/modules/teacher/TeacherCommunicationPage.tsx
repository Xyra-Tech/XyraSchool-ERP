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
  TextField,
  Typography,
} from '@mui/material';
import { SendOutlined as SendIcon } from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { TeacherCommunicationThread, TeacherParentOption } from '@xyratech/shared-types/staff';
import { formatDateTime } from '@xyratech/shared-utils/portalDataset';
import {
  AccessDeniedState,
  EmptyState,
  LoadingState,
  StatusBadge,
} from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const TeacherCommunicationPage: React.FC = () => {
  const { user, notify } = useStaff();
  const [threads, setThreads] = useState<TeacherCommunicationThread[]>([]);
  const [parents, setParents] = useState<TeacherParentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [composeOpen, setComposeOpen] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [category, setCategory] = useState<TeacherCommunicationThread['category']>('Academic Progress');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffApi.getCommunications();
      setThreads(res.threads);
      setParents(res.parents);
      if (!studentId && res.parents[0]) setStudentId(res.parents[0].studentId);
    } catch (err: any) {
      setError(err?.message || 'Access restricted to Parent Communication');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const created = await staffApi.sendParentCommunication({
        studentId,
        category,
        subject: subject.trim(),
        body: body.trim(),
      });
      setThreads((prev) => [created, ...prev]);
      setComposeOpen(false);
      setSubject('');
      setBody('');
      notify('Message delivered via XyraTech School Portal.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to send message', 'error');
    } finally {
      setSending(false);
    }
  };

  if (loading) return <LoadingState lines={3} />;
  if (error || !user?.permissions.canCommunicateWithParents && user?.role !== 'PRINCIPAL') {
    return (
      <AccessDeniedState
        title="Parent Communication Restricted"
        message={error || 'Your assigned teacher role is not authorized to contact parents directly.'}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">Parent Communication</Typography>
          <Typography variant="body2" color="text.secondary">
            Student-linked parent correspondence audited with teacher identification and role-based contact controls
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<SendIcon />} onClick={() => setComposeOpen(true)} sx={{ bgcolor: '#0284c7' }}>
          Message Parent
        </Button>
      </Box>

      {!user.permissions.canViewParentContact && user.role !== 'PRINCIPAL' && (
        <Alert severity="info">
          Direct parent phone numbers are masked for your role; messages are delivered safely through the XyraTech Parent Portal.
        </Alert>
      )}

      {threads.length === 0 ? (
        <EmptyState title="No Messages Yet" description="No parent communication messages logged for your assigned classes." />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {threads.map((msg) => (
            <Card key={msg.id}>
              <CardContent sx={{ p: 2.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Chip size="small" label={msg.category} sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 700 }} />
                    <Chip size="small" variant="outlined" label={`${msg.studentName} (${msg.classSectionId})`} />
                  </Box>
                  <StatusBadge status={msg.deliveryStatus} />
                </Box>
                <Typography variant="subtitle1" fontWeight={700}>{msg.subject}</Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                  From: {msg.senderName} ({msg.senderRole}) → To: {msg.recipientName} • {formatDateTime(msg.date)}
                </Typography>
                <Typography variant="body2" color="#334155">{msg.body}</Typography>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}

      <Dialog open={composeOpen} onClose={() => setComposeOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Send Message to Linked Parent</DialogTitle>
        <DialogContent dividers>
          <Box component="form" id="parent-comm-form" onSubmit={handleSend} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField select fullWidth size="small" label="Student & Guardian" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              {parents.map((p) => (
                <MenuItem key={p.studentId} value={p.studentId}>
                  {p.studentName} ({p.classSectionId}) — Guardian: {p.parentName}
                  {p.parentPhone ? ` (${p.parentPhone})` : ''}
                </MenuItem>
              ))}
            </TextField>
            <TextField select fullWidth size="small" label="Category" value={category} onChange={(e) => setCategory(e.target.value as TeacherCommunicationThread['category'])}>
              <MenuItem value="Academic Progress">Academic Progress</MenuItem>
              <MenuItem value="Attendance">Attendance</MenuItem>
              <MenuItem value="Homework">Homework</MenuItem>
              <MenuItem value="PTM & Schedule">PTM & Schedule</MenuItem>
              <MenuItem value="General">General</MenuItem>
            </TextField>
            <TextField fullWidth size="small" label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
            <TextField fullWidth multiline rows={4} label="Message" value={body} onChange={(e) => setBody(e.target.value)} required />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setComposeOpen(false)} color="inherit">Cancel</Button>
          <Button type="submit" form="parent-comm-form" variant="contained" disabled={sending} sx={{ bgcolor: '#0284c7' }}>
            {sending ? 'Sending...' : 'Send via Portal'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
