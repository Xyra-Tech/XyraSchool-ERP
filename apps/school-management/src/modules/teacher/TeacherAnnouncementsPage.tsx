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
  Grid,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { Add as AddIcon, AttachFileOutlined as AttachIcon } from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { StaffAnnouncementItem } from '@xyratech/shared-types/staff';
import { formatDateTime, formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { ErrorState, LoadingState } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const TeacherAnnouncementsPage: React.FC = () => {
  const { user, notify } = useStaff();
  const [list, setList] = useState<StaffAnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<StaffAnnouncementItem['category']>('Academic');
  const [priority, setPriority] = useState<StaffAnnouncementItem['priority']>('Normal');
  const [targetAudience, setTargetAudience] = useState<'ALL' | 'PARENT' | 'STUDENT'>('ALL');
  const [expiryDate, setExpiryDate] = useState('2026-12-31');
  const [content, setContent] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setList(await staffApi.getAnnouncements());
    } catch (err: any) {
      setError(err?.message || 'Unable to load announcements');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await staffApi.createAnnouncement({
        title: title.trim(),
        category,
        priority,
        targetAudience,
        expiryDate,
        content: content.trim(),
        attachmentName: attachmentName.trim() || undefined,
      });
      setList((prev) => [created, ...prev]);
      setOpen(false);
      setTitle('');
      setContent('');
      setAttachmentName('');
      notify('Announcement published to central school feed.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to publish announcement', 'error');
    }
  };

  if (loading && list.length === 0) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const canPublish = Boolean(user?.permissions.canPublishAnnouncements || user?.role === 'PRINCIPAL');

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">School Announcements</Typography>
          <Typography variant="body2" color="text.secondary">
            Official school circulars, academic notices, exam alerts, and policy broadcasts
          </Typography>
        </Box>
        {canPublish && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)} sx={{ bgcolor: '#0284c7' }}>
            Publish Announcement
          </Button>
        )}
      </Box>

      {!canPublish && (
        <Alert severity="info">
          Announcement creation is restricted to Principal and Heads of Department with publishing clearance.
        </Alert>
      )}

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {list.map((ann) => (
          <Card key={ann.id} sx={{ borderLeft: ann.priority === 'Urgent' ? '4px solid #dc2626' : ann.priority === 'Important' ? '4px solid #0284c7' : undefined }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                  <Chip size="small" label={ann.priority} color={ann.priority === 'Urgent' ? 'error' : ann.priority === 'Important' ? 'primary' : 'default'} />
                  <Chip size="small" variant="outlined" label={ann.category} />
                  <Chip size="small" variant="outlined" label={`Audience: ${ann.targetAudience}`} />
                </Box>
                <Button
                  size="small"
                  onClick={async () => {
                    const updated = await staffApi.toggleAnnouncementRead(ann.id, !ann.isRead);
                    setList((prev) => prev.map((x) => (x.id === ann.id ? updated : x)));
                  }}
                >
                  {ann.isRead ? 'Mark Unread' : 'Mark Read'}
                </Button>
              </Box>
              <Typography variant="h6" fontWeight={700} gutterBottom>{ann.title}</Typography>
              <Typography variant="body2" color="#334155" sx={{ mb: 1.5 }}>{ann.content}</Typography>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary">
                  Published by {ann.publishedBy} • {formatDateTime(ann.publishedAt)}
                  {ann.expiryDate ? ` • Expires ${formatShortDate(ann.expiryDate)}` : ''}
                </Typography>
                {ann.attachmentName && (
                  <Chip size="small" icon={<AttachIcon />} label={ann.attachmentName} />
                )}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Publish School Announcement</DialogTitle>
        <DialogContent dividers>
          <Box component="form" id="ann-create-form" onSubmit={handlePublish} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField fullWidth size="small" label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={4}>
                <TextField select fullWidth size="small" label="Category" value={category} onChange={(e) => setCategory(e.target.value as StaffAnnouncementItem['category'])}>
                  <MenuItem value="School Notice">School Notice</MenuItem>
                  <MenuItem value="Academic">Academic</MenuItem>
                  <MenuItem value="Examination">Examination</MenuItem>
                  <MenuItem value="Event">Event</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField select fullWidth size="small" label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as StaffAnnouncementItem['priority'])}>
                  <MenuItem value="Normal">Normal</MenuItem>
                  <MenuItem value="Important">Important</MenuItem>
                  <MenuItem value="Urgent">Urgent</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField select fullWidth size="small" label="Audience" value={targetAudience} onChange={(e) => setTargetAudience(e.target.value as 'ALL' | 'PARENT' | 'STUDENT')}>
                  <MenuItem value="ALL">All Portal Users</MenuItem>
                  <MenuItem value="PARENT">Parents Only</MenuItem>
                  <MenuItem value="STUDENT">Students Only</MenuItem>
                </TextField>
              </Grid>
            </Grid>
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" type="date" label="Expiry Date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} InputLabelProps={{ shrink: true }} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" label="Attachment Name (Optional)" value={attachmentName} onChange={(e) => setAttachmentName(e.target.value)} />
              </Grid>
            </Grid>
            <TextField fullWidth multiline rows={3} label="Description" value={content} onChange={(e) => setContent(e.target.value)} required />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} color="inherit">Cancel</Button>
          <Button type="submit" form="ann-create-form" variant="contained" sx={{ bgcolor: '#0284c7' }}>Publish</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
