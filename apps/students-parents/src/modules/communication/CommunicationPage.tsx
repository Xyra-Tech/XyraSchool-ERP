import React, { useState } from 'react';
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
import {
  SendOutlined as SendIcon,
  VisibilityOutlined as ViewIcon,
} from '@mui/icons-material';
import { usePortal } from '../../app/providers/PortalProvider';
import { formatDateTime } from '@xyratech/shared-utils/portalDataset';
import { CommunicationMessage } from '@xyratech/shared-types/portal';
import {
  AccessDeniedState,
  EmptyState,
  ErrorState,
  LoadingState,
  PortalDataTable,
  StatusBadge,
  TableColumn,
  useLanguage,
} from '@xyratech/shared-ui';

export const CommunicationPage: React.FC = () => {
  const { user, bundle, bundleLoading, bundleError, refreshBundle, sendParentMessage } = usePortal();
  const { t } = useLanguage();
  const [composeOpen, setComposeOpen] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState<CommunicationMessage | null>(null);

  if (user?.role !== 'PARENT') {
    return (
      <AccessDeniedState
        title={t('Parent-Teacher Communication Restricted')}
        message="Parent-teacher messaging and formal school correspondence logs are restricted to Parent accounts."
      />
    );
  }

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle) {
    return (
      <EmptyState
        title={t('No Communication Thread Available')}
        description="No linked student found. Parent-teacher messaging activates once your ward is enrolled."
      />
    );
  }

  const { student, communications = [] } = bundle;

  const recipients = [
    `${student.classTeacher} (Class Teacher)`,
    ...student.subjects.map((s) => `${s.teacherName} (${s.name})`),
    'School Administration Desk',
  ];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!recipient || !subject.trim() || !body.trim()) {
      setFormError('Recipient, subject, and message content are required.');
      return;
    }
    setSending(true);
    try {
      await sendParentMessage(recipient, subject.trim(), body.trim());
      setComposeOpen(false);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const columns: TableColumn<CommunicationMessage>[] = [
    { id: 'date', label: 'Date', sortValue: (m) => m.date, render: (m) => formatDateTime(m.date) },
    {
      id: 'channel',
      label: 'Channel',
      render: (m) => <Chip size="small" label={m.channel} sx={{ fontWeight: 600 }} />,
    },
    { id: 'subject', label: 'Subject', render: (m) => <strong>{m.subject}</strong> },
    {
      id: 'parties',
      label: 'From / To',
      render: (m) => (
        <Box>
          <Typography variant="body2">{m.senderName}</Typography>
          <Typography variant="caption" color="text.secondary">
            To: {m.recipientName}
          </Typography>
        </Box>
      ),
    },
    { id: 'deliveryStatus', label: 'Delivery', render: (m) => <StatusBadge status={m.deliveryStatus} /> },
    {
      id: 'actions',
      label: 'Details',
      align: 'right',
      render: (m) => (
        <Button
          size="small"
          startIcon={<ViewIcon fontSize="small" />}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedMsg(m);
          }}
        >
          Read
        </Button>
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h5">Communication — {student.fullName}</Typography>
          <Typography variant="body2" color="text.secondary">
            Parent-teacher correspondence, portal messages, and delivery status log
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<SendIcon />}
          onClick={() => {
            setRecipient(recipients[0]);
            setSubject('');
            setBody('');
            setFormError(null);
            setComposeOpen(true);
          }}
          sx={{ bgcolor: '#0284c7' }}
        >
          Message Teacher / School
        </Button>
      </Box>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <PortalDataTable
            rows={communications}
            columns={columns}
            getRowId={(m) => m.id}
            searchPlaceholder="Search subject, teacher, or content..."
            searchText={(m) => `${m.subject} ${m.senderName} ${m.recipientName} ${m.body}`}
            onRowClick={(row) => setSelectedMsg(row)}
          />
        </CardContent>
      </Card>

      {/* Compose Message Dialog */}
      <Dialog open={composeOpen} onClose={() => setComposeOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSend}>
          <DialogTitle fontWeight={700}>Send Message ({student.fullName})</DialogTitle>
          <DialogContent dividers>
            {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
            <TextField
              select
              fullWidth
              size="small"
              label="Recipient"
              margin="dense"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              required
            >
              {recipients.map((r) => (
                <MenuItem key={r} value={r}>
                  {r}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              size="small"
              label="Subject"
              margin="dense"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />
            <TextField
              fullWidth
              size="small"
              label="Message"
              margin="dense"
              multiline
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
            />
          </DialogContent>
          <DialogActions sx={{ px: 2.5, py: 1.5 }}>
            <Button onClick={() => setComposeOpen(false)} color="inherit">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={sending} sx={{ bgcolor: '#0284c7' }}>
              Send Message
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Message Detail Dialog */}
      <Dialog open={Boolean(selectedMsg)} onClose={() => setSelectedMsg(null)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>{selectedMsg?.subject}</DialogTitle>
        <DialogContent dividers>
          {selectedMsg && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              <Typography variant="caption" color="text.secondary">
                From: <strong>{selectedMsg.senderName}</strong> ({selectedMsg.senderRole}) • To:{' '}
                <strong>{selectedMsg.recipientName}</strong>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Sent: {formatDateTime(selectedMsg.date)} • Delivery:{' '}
                <strong>{selectedMsg.deliveryStatus}</strong>
              </Typography>
              <Box sx={{ p: 2, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                  {selectedMsg.body}
                </Typography>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button onClick={() => setSelectedMsg(null)} variant="contained" sx={{ bgcolor: '#0284c7' }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
