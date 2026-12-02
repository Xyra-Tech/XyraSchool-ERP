import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  Link,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Paper,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import {
  School as SchoolIcon,
  Visibility,
  VisibilityOff,
  BadgeOutlined as StaffBadgeIcon,
  SupportAgentOutlined as SupportIcon,
  VerifiedUserOutlined as SecurityIcon,
  AdminPanelSettingsOutlined as PrincipalIcon,
  AccountTreeOutlined as HodIcon,
  GroupsOutlined as TeacherIcon,
  SettingsOutlined as AdminStaffIcon,
  WorkOutline as OtherStaffIcon,
} from '@mui/icons-material';
import { useLocation, useNavigate } from 'react-router-dom';
import { StaffTopRole } from '@xyratech/shared-types/staff';
import { LanguageSwitcher, useLanguage } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';
import { staffApi } from '@xyratech/api-client/staff';

// UI role options — matches the school's staff role selection screen.
// 'submitAs' is the actual StaffTopRole sent to the backend (TEACHER covers both Teacher and Assistant Teacher).
const ROLE_OPTIONS: Array<{
  value: string; // display key (unique in UI)
  submitAs: StaffTopRole; // actual role sent to API
  label: string;
  icon: React.ReactElement;
}> = [
  { value: 'PRINCIPAL', submitAs: 'PRINCIPAL', label: 'Principal', icon: <PrincipalIcon fontSize="small" /> },
  { value: 'HOD', submitAs: 'HOD', label: 'Head of Department (HoD)', icon: <HodIcon fontSize="small" /> },
  { value: 'TEACHER', submitAs: 'TEACHER', label: 'Teacher', icon: <TeacherIcon fontSize="small" /> },
  { value: 'ASSISTANT_TEACHER', submitAs: 'TEACHER', label: 'Assistant Teacher', icon: <TeacherIcon fontSize="small" /> },
  { value: 'ADMINISTRATIVE_STAFF', submitAs: 'ADMINISTRATIVE_STAFF', label: 'Administrative Staff', icon: <AdminStaffIcon fontSize="small" /> },
  { value: 'OTHER_STAFF', submitAs: 'OTHER_STAFF', label: 'Other Staff', icon: <OtherStaffIcon fontSize="small" /> },
  { value: 'MANAGEMENT', submitAs: 'MANAGEMENT', label: 'Management / Correspondent', icon: <AdminStaffIcon fontSize="small" /> },
];

export const StaffLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, authLoading } = useStaff();
  const { t } = useLanguage();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [schoolBranding, setSchoolBranding] = useState<{
    code?: string;
    displayName: string;
    logoUrl: string | null;
    primaryColor: string;
    tagline: string | null;
    email?: string | null;
    phone?: string | null;
  } | null>(null);

  useEffect(() => {
    const schoolCode = new URLSearchParams(window.location.search).get('school');
    if (!schoolCode) return;
    fetch(`/api/v1/public/school-branding/${encodeURIComponent(schoolCode)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        const b = payload?.data || payload?.branding;
        if (b) setSchoolBranding(b);
      })
      .catch(() => {
        // Fallback silently to default branding
      });
  }, []);

  // Password Reset Flow
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [maskedContact, setMaskedContact] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | undefined>();
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim()) {
      setError(t('Enter your registered username, email, mobile number, or Employee ID.'));
      return;
    }
    if (!password) {
      setError(t('Enter your password.'));
      return;
    }
    if (!selectedRole) {
      setError(t('Select your login role.'));
      return;
    }

    try {
      const selectedOpt = ROLE_OPTIONS.find((r) => r.value === selectedRole);
      // For roles not in the visible dropdown (e.g. MANAGEMENT set by demo chip), pass as-is.
      const backendRole: StaffTopRole = (selectedOpt?.submitAs ?? selectedRole) as StaffTopRole;
      const authenticated = await signIn(identifier.trim(), password, rememberMe, backendRole);
      const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

      if (authenticated.role === 'PRINCIPAL') {
        const target =
          fromPath && fromPath.startsWith('/staff/principal')
            ? fromPath
            : '/staff/principal/dashboard';
        navigate(target, { replace: true });
      } else if (authenticated.role === 'HOD') {
        const target =
          fromPath && fromPath.startsWith('/staff/hod')
            ? fromPath
            : '/staff/hod/dashboard';
        navigate(target, { replace: true });
      } else if (authenticated.role === 'MANAGEMENT') {
        navigate('/staff/management/payroll', { replace: true });
      } else if (authenticated.role === 'ADMINISTRATIVE_STAFF') {
        navigate('/staff/admin/dashboard', { replace: true });
      } else if (authenticated.role === 'OTHER_STAFF') {
        navigate('/staff/operations/dashboard', { replace: true });
      } else {
        const target =
          fromPath && fromPath.startsWith('/staff/teacher')
            ? fromPath
            : '/staff/teacher/dashboard';
        navigate(target, { replace: true });
      }
    } catch (err: any) {
      setError(err?.message || t('Sign in failed. Please verify your staff credentials.'));
    }
  };

  const openResetDialog = () => {
    setResetOpen(true);
    setResetStep(0);
    setResetIdentifier(identifier);
    setMaskedContact('');
    setDevOtpHint(undefined);
    setOtpInput('');
    setNewPassword('');
    setConfirmNewPassword('');
    setResetError(null);
    setResetSuccess(null);
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    if (!resetIdentifier.trim()) {
      setResetError(t('Enter your registered staff identifier.'));
      return;
    }
    setResetBusy(true);
    try {
      const res = await staffApi.requestPasswordReset(resetIdentifier.trim());
      setMaskedContact(res.maskedContact);
      setDevOtpHint(res.devVerificationCodeHint);
      setResetStep(1);
    } catch (err: any) {
      setResetError(err?.message || t('Unable to locate account.'));
    } finally {
      setResetBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    if (otpInput.trim().length !== 6) {
      setResetError(t('Enter the 6-digit verification code.'));
      return;
    }
    setResetBusy(true);
    try {
      await staffApi.verifyResetOtp(resetIdentifier.trim(), otpInput.trim());
      setResetStep(2);
    } catch (err: any) {
      setResetError(err?.message || t('Verification failed.'));
    } finally {
      setResetBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    if (newPassword.length < 8) {
      setResetError(t('New password must be at least 8 characters.'));
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setResetError(t('Passwords do not match.'));
      return;
    }
    setResetBusy(true);
    try {
      await staffApi.resetPassword(resetIdentifier.trim(), otpInput.trim(), newPassword);
      setResetSuccess(t('Password updated cleanly. You can now sign in with your new password.'));
      setIdentifier(resetIdentifier.trim());
      setPassword('');
    } catch (err: any) {
      setResetError(err?.message || t('Password reset failed.'));
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1.05fr 1fr' },
        bgcolor: '#f8fafc',
      }}
    >
      {/* Left Section: XyraTech Staff & Faculty Branding */}
      <Box
        sx={{
          bgcolor: '#0f172a',
          color: '#ffffff',
          p: { xs: 4, md: 6 },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderRight: { md: '1px solid #1e293b' },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: 2,
              bgcolor: schoolBranding?.logoUrl ? '#ffffff' : (schoolBranding?.primaryColor || '#0284c7'),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            {schoolBranding?.logoUrl ? (
              <img src={schoolBranding.logoUrl} alt={schoolBranding.displayName} style={{ width: 38, height: 38, objectFit: 'contain' }} />
            ) : (
              <SchoolIcon sx={{ color: '#ffffff' }} />
            )}
          </Box>
          <Box>
            <Typography variant="subtitle1" fontWeight={700} lineHeight={1.2}>
              {schoolBranding?.displayName || 'XYRATECH SCHOOL ERP'}
            </Typography>
            <Typography variant="caption" sx={{ color: '#94a3b8' }}>
              {schoolBranding?.tagline || t('School Staff & Academic Operations')}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ my: { xs: 4, md: 0 }, maxWidth: 480 }}>
          <Chip
            icon={<SecurityIcon sx={{ fontSize: 16, color: '#38bdf8 !important' }} />}
            label={t('Role-Enforced Faculty & Principal Gateway')}
            size="small"
            sx={{
              bgcolor: 'rgba(2, 132, 199, 0.16)',
              color: '#bae6fd',
              fontWeight: 600,
              mb: 2,
            }}
          />
          <Typography variant="h4" fontWeight={700} gutterBottom sx={{ lineHeight: 1.25 }}>
            {t('Unified Workspace for School Leadership & Teachers')}
          </Typography>
          <Typography variant="body1" sx={{ color: '#cbd5e1', mb: 3, lineHeight: 1.65 }}>
            {t(
              'Manage assigned classrooms, daily student attendance, assignments and evaluations, examination marks entry, and parent communication from a single central academic system.'
            )}
          </Typography>

          <Grid container spacing={1.5}>
            {[
              { label: 'Leadership', desc: 'Principal approvals & school-wide oversight' },
              { label: 'Class & Subject Teachers', desc: 'Rosters, attendance, homework & marks' },
              { label: 'HoD & Assistant Faculty', desc: 'Role-scoped department & classroom tools' },
            ].map((item) => (
              <Grid item xs={12} key={item.label}>
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    bgcolor: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(148,163,184,0.18)',
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={700} color="#f8fafc">
                    {t(item.label)}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#94a3b8' }}>
                    {t(item.desc)}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Box>

        <Typography variant="caption" sx={{ color: '#64748b' }}>
          {schoolBranding?.displayName
            ? `${schoolBranding.displayName} • Powered by XyraTech School ERP`
            : t('Academic Year 2026–2027 • Powered by XyraTech School ERP')}
        </Typography>
      </Box>

      {/* Right Section: Login Form (No Pre-Login Role Selection) */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 3, sm: 5 },
        }}
      >
        <Paper
          elevation={0}
          sx={{
            width: '100%',
            maxWidth: 460,
            p: { xs: 3, sm: 4 },
            borderRadius: 2.5,
            border: '1px solid #e2e8f0',
            bgcolor: '#ffffff',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                bgcolor: '#e0f2fe',
                color: '#0284c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <StaffBadgeIcon />
            </Box>
            <Box>
              <Typography variant="h6" fontWeight={700}>
                {t('School Staff Sign In')}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {t('Principals & Teachers sign in with one shared portal')}
              </Typography>
            </Box>
            <LanguageSwitcher sx={{ ml: 'auto' }} />
          </Box>

          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            {t('Your workspace dashboard and classroom permissions are resolved automatically upon authentication.')}
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label={t('Username, Email, Mobile, or Employee ID')}
              placeholder="e.g. priya.sharma@xyraschool.edu"
              fullWidth
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoFocus
            />

            <TextField
              label={t('Password')}
              type={showPassword ? 'text' : 'password'}
              fullWidth
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="toggle password visibility"
                      onClick={() => setShowPassword((s) => !s)}
                      edge="end"
                    >
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              select
              required
              label={t('Role')}
              fullWidth
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as string)}
              SelectProps={{
                displayEmpty: true,
                renderValue: (val) => {
                  const found = ROLE_OPTIONS.find((r) => r.value === val);
                  if (!found) {
                    // Handle hidden roles (e.g. MANAGEMENT set via demo chip)
                    if (val === 'MANAGEMENT') {
                      return (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <AdminStaffIcon fontSize="small" />
                          <Typography>{t('Management / Correspondent')}</Typography>
                        </Box>
                      );
                    }
                    return <Typography color="text.secondary">{t('Select your role')}</Typography>;
                  }
                  return (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {found.icon}
                      <Typography>{t(found.label)}</Typography>
                    </Box>
                  );
                },
              }}
              InputProps={{
                startAdornment: selectedRole ? undefined : (
                  <InputAdornment position="start">
                    <TeacherIcon fontSize="small" color="action" />
                  </InputAdornment>
                ),
              }}
            >
              {ROLE_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  <ListItemIcon sx={{ minWidth: 32 }}>{opt.icon}</ListItemIcon>
                  <ListItemText primary={t(opt.label)} />
                </MenuItem>
              ))}
            </TextField>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                }
                label={<Typography variant="body2">{t('Remember me')}</Typography>}
              />
              <Link component="button" type="button" variant="body2" fontWeight={600} onClick={openResetDialog}>
                {t('Forgot password?')}
              </Link>
            </Box>

            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={authLoading}
              sx={{ bgcolor: '#0284c7', py: 1.25 }}
            >
              {authLoading ? <CircularProgress size={22} color="inherit" /> : t('Sign In to Staff Portal')}
            </Button>
          </Box>

          {import.meta.env.DEV && (
            <>
              <Divider sx={{ my: 2.5 }}>
                <Typography variant="caption" color="text.secondary">
                  {t('Illustrative Demo Staff Accounts')}
                </Typography>
              </Divider>

              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 2 }}>
                {[
                  { label: 'Principal', id: 'principal@xyraschool.edu', pw: 'Principal@2026', role: 'PRINCIPAL' },
                  { label: 'Head of Department (HOD)', id: 'vikram.joshi@xyraschool.edu', pw: 'Teacher@2026', role: 'HOD' },
                  { label: 'Teacher', id: 'priya.sharma@xyraschool.edu', pw: 'Teacher@2026', role: 'TEACHER' },
                  { label: 'Administrative Staff', id: 'admin.office@xyraschool.edu', pw: 'Staff@2026', role: 'ADMINISTRATIVE_STAFF' },
                  { label: 'HR & Payroll Admin', id: 'payroll@xyraschool.edu', pw: 'Staff@2026', role: 'ADMINISTRATIVE_STAFF' },
                  { label: 'Finance (Disbursement)', id: 'accountant@xyraschool.edu', pw: 'Staff@2026', role: 'ADMINISTRATIVE_STAFF' },
                  { label: 'Other Staff: Librarian', id: 'library.staff@xyraschool.edu', pw: 'Staff@2026', role: 'OTHER_STAFF' },
                  { label: 'Other Staff: Driver', id: 'driver@xyraschool.edu', pw: 'Staff@2026', role: 'OTHER_STAFF' },
                  { label: 'Other Staff: School Nurse', id: 'nurse@xyraschool.edu', pw: 'Staff@2026', role: 'OTHER_STAFF' },
                  { label: 'Other Staff: Security', id: 'security@xyraschool.edu', pw: 'Staff@2026', role: 'OTHER_STAFF' },
                  { label: 'Management / Correspondent', id: 'management@xyraschool.edu', pw: 'Management@2026', role: 'MANAGEMENT' as StaffTopRole },
                ].map((demo) => (
                  <Chip
                    key={demo.label}
                    size="small"
                    clickable
                    variant="outlined"
                    label={t(demo.label)}
                    onClick={() => {
                      setIdentifier(demo.id);
                      setPassword(demo.pw);
                      setSelectedRole(demo.role);
                      setError(null);
                    }}
                    sx={{ fontWeight: 600 }}
                  />
                ))}
              </Box>
            </>
          )}

          <Box
            sx={{
              p: 1.5,
              borderRadius: 1.5,
              bgcolor: '#f8fafc',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1.25,
              mt: import.meta.env.DEV ? 0 : 2.5,
            }}
          >
            <SupportIcon sx={{ color: schoolBranding?.primaryColor || '#0284c7', fontSize: 20, mt: 0.25 }} />
            <Box>
              <Typography variant="caption" fontWeight={700} display="block">
                {t('IT & Administration Support')}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block">
                {schoolBranding?.email || 'school-helpdesk@xyraschool.edu'}
                {schoolBranding?.phone ? ` • ${schoolBranding.phone}` : ''}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {t('Parent or Student?')}{' '}
                <Link
                  href={import.meta.env.VITE_PORTAL_URL || (import.meta.env.DEV ? 'http://localhost:3002/portal/login' : '/portal/login')}
                  fontWeight={600}
                >
                  {t('Open Parent & Student Portal')}
                </Link>
              </Typography>
            </Box>
          </Box>
        </Paper>
      </Box>

      {/* Forgot Password & OTP Reset Dialog */}
      <Dialog open={resetOpen} onClose={() => setResetOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>{t('Reset Staff Password')}</DialogTitle>
        <DialogContent dividers>
          <Stepper activeStep={resetStep} sx={{ mb: 2.5 }} alternativeLabel>
            <Step><StepLabel>{t('Identify')}</StepLabel></Step>
            <Step><StepLabel>{t('Verify OTP')}</StepLabel></Step>
            <Step><StepLabel>{t('New Password')}</StepLabel></Step>
          </Stepper>

          {resetError && <Alert severity="error" sx={{ mb: 2 }}>{resetError}</Alert>}
          {resetSuccess && <Alert severity="success" sx={{ mb: 2 }}>{resetSuccess}</Alert>}

          {resetStep === 0 && (
            <Box component="form" id="staff-otp-req" onSubmit={handleRequestOtp}>
              <TextField
                label={t('Staff Email, Username, Mobile, or Employee ID')}
                fullWidth
                size="small"
                value={resetIdentifier}
                onChange={(e) => setResetIdentifier(e.target.value)}
              />
            </Box>
          )}

          {resetStep === 1 && (
            <Box component="form" id="staff-otp-verify" onSubmit={handleVerifyOtp}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {t('Code sent to')} <strong>{maskedContact}</strong>.{' '}
                {devOtpHint && (
                  <span>
                    (Dev hint: <strong>{devOtpHint}</strong>)
                  </span>
                )}
              </Typography>
              <TextField
                label={t('6-Digit Verification Code')}
                fullWidth
                size="small"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
              />
            </Box>
          )}

          {resetStep === 2 && !resetSuccess && (
            <Box component="form" id="staff-pw-reset" onSubmit={handleResetPassword} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <TextField
                label={t('New Password (min 8 characters)')}
                type="password"
                fullWidth
                size="small"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <TextField
                label={t('Confirm New Password')}
                type="password"
                fullWidth
                size="small"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button onClick={() => setResetOpen(false)} color="inherit">
            {resetSuccess ? t('Done') : t('Cancel')}
          </Button>
          {resetStep === 0 && (
            <Button type="submit" form="staff-otp-req" variant="contained" disabled={resetBusy} sx={{ bgcolor: '#0284c7' }}>
              {t('Send Code')}
            </Button>
          )}
          {resetStep === 1 && (
            <Button type="submit" form="staff-otp-verify" variant="contained" disabled={resetBusy} sx={{ bgcolor: '#0284c7' }}>
              {t('Verify Code')}
            </Button>
          )}
          {resetStep === 2 && !resetSuccess && (
            <Button type="submit" form="staff-pw-reset" variant="contained" disabled={resetBusy} sx={{ bgcolor: '#0284c7' }}>
              {t('Save New Password')}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
};
