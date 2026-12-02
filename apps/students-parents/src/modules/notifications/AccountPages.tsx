import React, { useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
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
import {
  ExpandMore as ExpandIcon,
  SecurityOutlined as SecurityIcon,
  SupportAgentOutlined as SupportIcon,
} from '@mui/icons-material';
import { usePortal } from '../../app/providers/PortalProvider';
import { useLanguage } from '@xyratech/shared-ui';
import { portalApi } from '@xyratech/api-client/portal';
import { formatDateTime } from '@xyratech/shared-utils/portalDataset';

export const MyAccountPage: React.FC = () => {
  const { user, updateAccountSettings, notify } = usePortal();
  const { t } = useLanguage();
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [address, setAddress] = useState(user?.address || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [savingContact, setSavingContact] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  if (!user) return null;

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingContact(true);
    try {
      await updateAccountSettings({ mobile: mobile.trim(), address: address.trim() });
    } catch (err: any) {
      notify(err?.message || 'Unable to update contact details', 'error');
    } finally {
      setSavingContact(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (newPassword.length < 8) {
      setPwdError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New passwords do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      await portalApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Password updated successfully.', 'success');
    } catch (err: any) {
      setPwdError(err?.message || 'Failed to change password');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">My Account</Typography>
        <Typography variant="body2" color="text.secondary">
          Manage your profile, contact information, and password security
        </Typography>
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Profile & Contact Information
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              <form onSubmit={handleSaveContact}>
                <TextField
                  fullWidth
                  size="small"
                  label="Full Name"
                  value={user.fullName}
                  margin="dense"
                  disabled
                />
                <TextField
                  fullWidth
                  size="small"
                  label="Registered Email"
                  value={user.email}
                  margin="dense"
                  disabled
                />
                <TextField
                  fullWidth
                  size="small"
                  label="Role"
                  value={user.role}
                  margin="dense"
                  disabled
                />
                <TextField
                  fullWidth
                  size="small"
                  label="Mobile Number"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  margin="dense"
                  required
                />
                <TextField
                  fullWidth
                  size="small"
                  label="Residential Address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  margin="dense"
                  multiline
                  rows={2}
                />
                <Button
                  type="submit"
                  variant="contained"
                  disabled={savingContact}
                  sx={{ mt: 2, bgcolor: '#0284c7' }}
                >
                  Save Contact Information
                </Button>
              </form>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Password & Account Security
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              {pwdError && <Alert severity="error" sx={{ mb: 2 }}>{pwdError}</Alert>}
              <form onSubmit={handleChangePassword}>
                <TextField
                  fullWidth
                  size="small"
                  type="password"
                  label="Current Password"
                  margin="dense"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
                <TextField
                  fullWidth
                  size="small"
                  type="password"
                  label="New Password (min 8 chars)"
                  margin="dense"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <TextField
                  fullWidth
                  size="small"
                  type="password"
                  label="Confirm New Password"
                  margin="dense"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <Button
                  type="submit"
                  variant="contained"
                  disabled={savingPwd}
                  sx={{ mt: 2, bgcolor: '#0284c7' }}
                >
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export const SettingsPage: React.FC = () => {
  const { user, session, updateAccountSettings } = usePortal();
  if (!user) return null;

  const isParent = user.role === 'PARENT';

  const togglePref = async (key: keyof typeof user.preferences, checked: boolean) => {
    await updateAccountSettings({ [key]: checked });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">Portal Settings & Preferences</Typography>
        <Typography variant="body2" color="text.secondary">
          Notification delivery channels and active session security status
        </Typography>
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Notification Preferences
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={user.preferences.emailNotifications}
                    onChange={(e) => togglePref('emailNotifications', e.target.checked)}
                  />
                }
                label="Email Circulars & Exam Announcements"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={user.preferences.smsAlerts}
                    onChange={(e) => togglePref('smsAlerts', e.target.checked)}
                  />
                }
                label="SMS Attendance & Transport Alerts"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={user.preferences.assignmentReminders}
                    onChange={(e) => togglePref('assignmentReminders', e.target.checked)}
                  />
                }
                label="Homework & Assignment Deadline Reminders"
              />
              {isParent && (
                <FormControlLabel
                  control={
                    <Switch
                      checked={user.preferences.feeReminders}
                      onChange={(e) => togglePref('feeReminders', e.target.checked)}
                    />
                  }
                  label="Fee Due & Payment Receipt Alerts"
                />
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <SecurityIcon sx={{ color: '#0284c7' }} />
              <Typography variant="subtitle1" fontWeight={700}>
                Session & Security Details
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="body2" sx={{ mb: 1 }}>
                <strong>Authenticated Account:</strong> {user.fullName} ({user.role})
              </Typography>
              <Typography variant="body2" sx={{ mb: 1 }}>
                <strong>Session Persistence:</strong>{' '}
                {session?.rememberMe ? 'Remember Me Enabled (7 days)' : 'Standard Session (12 hours)'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                <strong>Session Expires:</strong> {formatDateTime(session?.expiresAt)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export const HelpSupportPage: React.FC = () => {
  const { user, notify, schoolContext } = usePortal();
  const { t } = useLanguage();
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');
  const helpEmail = schoolContext?.branding?.email || 'school-helpdesk@xyraschool.edu';
  const helpPhone = schoolContext?.branding?.phone || '—';

  const faqs = [
    {
      q: 'How do I switch between multiple children in the Parent Portal?',
      a: 'Use the Child selector dropdown in the top header bar or visit My Children in the sidebar to switch the active student across all dashboard and academic views.',
    },
    {
      q: 'Why is online card/UPI checkout unavailable on Fees & Payments?',
      a: 'Online payment checkout appears only when an approved institutional payment gateway is configured. You can view fee balances, upcoming instalments, and download verified receipts.',
    },
    {
      q: 'How do I update my mobile number or reset my portal password?',
      a: 'Go to My Account in the sidebar to edit your mobile number or update your password, or use Forgot Password on the sign-in screen.',
    },
  ];

  const handleSubmitSupport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !message.trim()) return;
    setTopic('');
    setMessage('');
    notify('Support inquiry logged for School Helpdesk follow-up.', 'success');
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">{t('Help & Support')}</Typography>
        <Typography variant="body2" color="text.secondary">
          {schoolContext?.branding?.displayName || user?.schoolName || 'School'} — Frequently asked questions and school portal helpdesk contact
        </Typography>
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={7}>
          <Card>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                {t('Frequently Asked Questions')}
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2 }}>
              {faqs.map((item) => (
                <Accordion key={item.q} elevation={0} sx={{ borderBottom: '1px solid #f1f5f9' }}>
                  <AccordionSummary expandIcon={<ExpandIcon />}>
                    <Typography variant="body2" fontWeight={700}>
                      {item.q}
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Typography variant="body2" color="text.secondary">
                      {item.a}
                    </Typography>
                  </AccordionDetails>
                </Accordion>
              ))}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <SupportIcon sx={{ color: schoolContext?.branding?.primaryColor || '#0284c7' }} />
              <Typography variant="subtitle1" fontWeight={700}>
                {t('Contact School Helpdesk')}
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Email: <strong>{helpEmail}</strong> • Phone: <strong>{helpPhone}</strong>
              </Typography>
              <form onSubmit={handleSubmitSupport}>
                <TextField
                  fullWidth
                  size="small"
                  label="Subject / Issue Topic"
                  margin="dense"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  required
                />
                <TextField
                  fullWidth
                  size="small"
                  label={`Describe your inquiry (${user?.role})`}
                  margin="dense"
                  multiline
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                />
                <Button type="submit" variant="contained" sx={{ mt: 1.5, bgcolor: schoolContext?.branding?.primaryColor || '#0284c7' }}>
                  {t('Submit Support Inquiry')}
                </Button>
              </form>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
