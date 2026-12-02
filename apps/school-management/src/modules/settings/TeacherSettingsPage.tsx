import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  FormControlLabel,
  Grid,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { staffApi } from '@xyratech/api-client/staff';
import { formatDateTime } from '@xyratech/shared-utils/portalDataset';
import { useLanguage } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const TeacherSettingsPage: React.FC = () => {
  const { user, session, updateSettings, notify } = useStaff();
  const { t } = useLanguage();
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confPw, setConfPw] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPw.length < 8) {
      notify('New password must be at least 8 characters.', 'warning');
      return;
    }
    if (newPw !== confPw) {
      notify('Passwords do not match.', 'warning');
      return;
    }
    setBusy(true);
    try {
      await staffApi.changePassword(curPw, newPw);
      notify('Password updated cleanly.', 'success');
      setCurPw('');
      setNewPw('');
      setConfPw('');
    } catch (err: any) {
      notify(err?.message || 'Unable to change password', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">{t('Account Settings & Security')}</Typography>
        <Typography variant="body2" color="text.secondary">
          Notification triggers, workspace display density, password update, and active session details
        </Typography>
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>{t('Notifications & Display Preferences')}</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {[
                { key: 'emailNotifications' as const, label: 'Email Digests & Circulars' },
                { key: 'smsAlerts' as const, label: 'Urgent SMS Escalations' },
                { key: 'attendanceReminders' as const, label: 'Daily Attendance Due Reminders' },
                { key: 'assignmentDeadlines' as const, label: 'Assignment Submission Alerts' },
                { key: 'marksReminders' as const, label: 'Marks Submission Window Reminders' },
                { key: 'compactDensity' as const, label: 'Compact Table Display Mode' },
              ].map((item) => (
                <FormControlLabel
                  key={item.key}
                  control={
                    <Switch
                      checked={Boolean(user.preferences[item.key])}
                      onChange={(e) => updateSettings({ [item.key]: e.target.checked })}
                    />
                  }
                  label={item.label}
                />
              ))}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>{t('Password & Session Security')}</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              <Box component="form" onSubmit={handlePasswordChange} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 2.5 }}>
                <TextField size="small" type="password" label={t('Current Password')} value={curPw} onChange={(e) => setCurPw(e.target.value)} required />
                <TextField size="small" type="password" label={t('New Password')} value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
                <TextField size="small" type="password" label="Confirm New Password" value={confPw} onChange={(e) => setConfPw(e.target.value)} required />
                <Button type="submit" variant="contained" disabled={busy} sx={{ bgcolor: '#0284c7', alignSelf: 'flex-start' }}>
                  Update Password
                </Button>
              </Box>
              <Divider sx={{ mb: 1.5 }} />
              <Typography variant="caption" color="text.secondary" display="block">
                <strong>Session Role:</strong> {user.role} ({user.teacherType || 'PRINCIPAL'})
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block">
                <strong>Session Expires:</strong> {session ? formatDateTime(session.expiresAt) : 'Active'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
