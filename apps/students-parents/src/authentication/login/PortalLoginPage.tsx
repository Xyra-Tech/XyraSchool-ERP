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
  LockOutlined as LockIcon,
  SupportAgentOutlined as SupportIcon,
  CheckCircleOutline as VerifiedIcon,
} from '@mui/icons-material';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { LanguageSwitcher, useLanguage } from '@xyratech/shared-ui';
import { usePortal } from '../../app/providers/PortalProvider';
import { portalApi } from '@xyratech/api-client/portal';

export const PortalLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, authLoading } = usePortal();
  const { t } = useLanguage();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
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

  // Forgot Password / Account Verification / Reset Dialog State
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [maskedContact, setMaskedContact] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | undefined>(undefined);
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
      setError(t('Please enter your registered email address, mobile number, or username.'));
      return;
    }
    if (!password) {
      setError(t('Please enter your password.'));
      return;
    }

    try {
      const authenticatedUser = await signIn(identifier.trim(), password, rememberMe);
      const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

      if (authenticatedUser.role === 'PARENT') {
        const safeTarget =
          fromPath && fromPath.startsWith('/portal/parent')
            ? fromPath
            : '/portal/parent/dashboard';
        navigate(safeTarget, { replace: true });
      } else {
        const safeTarget =
          fromPath && fromPath.startsWith('/portal/student')
            ? fromPath
            : '/portal/student/dashboard';
        navigate(safeTarget, { replace: true });
      }
    } catch (err: any) {
      setError(err?.message || t('Sign in failed. Please check your credentials.'));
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
      setResetError(t('Enter your registered email, mobile number, or username.'));
      return;
    }
    setResetBusy(true);
    try {
      const res = await portalApi.requestPasswordReset(resetIdentifier.trim());
      setMaskedContact(res.maskedContact);
      setDevOtpHint(res.devVerificationCodeHint);
      setResetStep(1);
    } catch (err: any) {
      setResetError(err?.message || t('Unable to verify account.'));
    } finally {
      setResetBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    if (otpInput.trim().length !== 6) {
      setResetError(t('Please enter the 6-digit verification code.'));
      return;
    }
    setResetBusy(true);
    try {
      await portalApi.verifyResetOtp(resetIdentifier.trim(), otpInput.trim());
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
      setResetError(t('New password must be at least 8 characters long.'));
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setResetError(t('Passwords do not match.'));
      return;
    }
    setResetBusy(true);
    try {
      await portalApi.resetPassword(resetIdentifier.trim(), otpInput.trim(), newPassword);
      setResetSuccess(t('Password reset complete. You can now sign in with your new password.'));
      setIdentifier(resetIdentifier.trim());
      setPassword('');
    } catch (err: any) {
      setResetError(err?.message || t('Failed to reset password.'));
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        bgcolor: '#f8fafc',
      }}
    >
      <Grid container sx={{ minHeight: '100vh' }}>
        {/* Left Split Section: XyraTech Branding & School Illustration */}
        <Grid
          item
          xs={12}
          md={6}
          sx={{
            bgcolor: '#0f172a',
            color: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            p: { xs: 3.5, sm: 5, md: 6 },
            borderRight: { md: '1px solid #1e293b' },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                bgcolor: schoolBranding?.logoUrl ? '#ffffff' : (schoolBranding?.primaryColor || '#0284c7'),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {schoolBranding?.logoUrl ? (
                <img src={schoolBranding.logoUrl} alt={schoolBranding.displayName} style={{ width: 36, height: 36, objectFit: 'contain' }} />
              ) : (
                <SchoolIcon sx={{ color: '#ffffff', fontSize: 24 }} />
              )}
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={700} lineHeight={1.2}>
                {schoolBranding?.displayName || 'XYRATECH SCHOOL ERP'}
              </Typography>
              <Typography variant="caption" sx={{ color: '#94a3b8' }}>
                {schoolBranding?.tagline || t('Connected Family & Student Portal')}
              </Typography>
            </Box>
          </Box>

          <Box sx={{ my: { xs: 4, md: 0 }, maxWidth: 480 }}>
            <Chip
              size="small"
              label={t('Academic Year 2026–2027')}
              sx={{
                bgcolor: 'rgba(2, 132, 199, 0.2)',
                color: '#7dd3fc',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                fontWeight: 600,
                mb: 2.5,
              }}
            />

            <Typography
              variant="h4"
              sx={{
                fontWeight: 700,
                fontSize: { xs: '1.75rem', md: '2.15rem' },
                lineHeight: 1.25,
                mb: 2,
              }}
            >
              {t('One unified portal for families and students.')}
            </Typography>

            <Typography variant="body1" sx={{ color: '#cbd5e1', lineHeight: 1.65, mb: 4 }}>
              {t(
                'Track daily attendance, timetables, homework assignments, learning resources, examination report cards, school notices, and fee receipts from a single secure workspace.'
              )}
            </Typography>

            {/* Clean Educational SVG Illustration */}
            <Box
              aria-hidden="true"
              sx={{
                p: 2.5,
                borderRadius: 2.5,
                bgcolor: '#1e293b',
                border: '1px solid #334155',
              }}
            >
              <svg
                viewBox="0 0 420 150"
                width="100%"
                height="135"
                role="img"
                aria-label="XyraTech Education Illustration"
              >
                <rect x="8" y="12" width="180" height="126" rx="8" fill="#0f172a" stroke="#334155" />
                <rect x="22" y="28" width="90" height="10" rx="4" fill="#0284c7" />
                <rect x="22" y="48" width="145" height="8" rx="4" fill="#334155" />
                <rect x="22" y="64" width="120" height="8" rx="4" fill="#334155" />
                <rect x="22" y="90" width="66" height="30" rx="6" fill="#064e3b" stroke="#10b981" />
                <rect x="98" y="90" width="66" height="30" rx="6" fill="#0c4a6e" stroke="#38bdf8" />

                <rect x="206" y="12" width="206" height="58" rx="8" fill="#0f172a" stroke="#334155" />
                <circle cx="234" cy="41" r="14" fill="#0284c7" opacity="0.25" />
                <circle cx="234" cy="41" r="6" fill="#38bdf8" />
                <rect x="260" y="29" width="120" height="9" rx="4" fill="#e2e8f0" />
                <rect x="260" y="45" width="84" height="7" rx="3" fill="#64748b" />

                <rect x="206" y="80" width="206" height="58" rx="8" fill="#0f172a" stroke="#334155" />
                <circle cx="234" cy="109" r="14" fill="#10b981" opacity="0.25" />
                <circle cx="234" cy="109" r="6" fill="#10b981" />
                <rect x="260" y="97" width="132" height="9" rx="4" fill="#e2e8f0" />
                <rect x="260" y="113" width="96" height="7" rx="3" fill="#64748b" />
              </svg>
            </Box>
          </Box>

          <Typography variant="caption" sx={{ color: '#94a3b8' }}>
            {schoolBranding?.displayName
              ? `${schoolBranding.displayName} • Powered by XyraTech School ERP`
              : `${t('Role-based access control automatically routes parents and students after sign-in.')} • Powered by XyraTech School ERP`}
          </Typography>
        </Grid>

        {/* Right Split Section: Common Login Form */}
        <Grid
          item
          xs={12}
          md={6}
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            p: { xs: 2.5, sm: 4, md: 6 },
          }}
        >
          <Paper
            elevation={0}
            sx={{
              width: '100%',
              maxWidth: 440,
              p: { xs: 3, sm: 4 },
              borderRadius: 2.5,
              border: '1px solid #e2e8f0',
              bgcolor: '#ffffff',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: 2,
                  bgcolor: schoolBranding?.logoUrl ? '#ffffff' : '#e0f2fe',
                  color: schoolBranding?.primaryColor || '#0284c7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                {schoolBranding?.logoUrl ? (
                  <img src={schoolBranding.logoUrl} alt={schoolBranding.displayName} style={{ width: 38, height: 38, objectFit: 'contain' }} />
                ) : (
                  <SchoolIcon />
                )}
              </Box>
              <Box>
                <Typography variant="subtitle1" fontWeight={700} color="#0f172a" lineHeight={1.2}>
                  {schoolBranding?.displayName || t('Parent & Student Portal')}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {schoolBranding?.code
                    ? `${t('School Code')}: ${schoolBranding.code}`
                    : schoolBranding?.tagline || t('Connected Family & Student Portal')}
                </Typography>
              </Box>
              <LanguageSwitcher sx={{ ml: 'auto' }} />
            </Box>

            <Typography variant="h5" fontWeight={700} color="#0f172a" gutterBottom>
              {t('Portal Sign In')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
              {t('Sign in with your registered mobile number, email address, or username.')}
            </Typography>

            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <TextField
                fullWidth
                label={t('Email, Mobile Number, or Username')}
                placeholder="e.g. parent@xyraschool.edu or STU2026001"
                margin="normal"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                required
              />

              <TextField
                fullWidth
                label={t('Password')}
                type={showPassword ? 'text' : 'password'}
                margin="normal"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        aria-label={showPassword ? t('Hide password') : t('Show password')}
                        onClick={() => setShowPassword((p) => !p)}
                        edge="end"
                        size="small"
                      >
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  mt: 1,
                  mb: 2,
                }}
              >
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

                <Link
                  component="button"
                  type="button"
                  variant="body2"
                  onClick={openResetDialog}
                  sx={{ fontWeight: 600, color: '#0284c7' }}
                >
                  {t('Forgot password?')}
                </Link>
              </Box>

              <Button
                type="submit"
                fullWidth
                variant="contained"
                size="large"
                disabled={authLoading}
                startIcon={authLoading ? undefined : <LockIcon />}
                sx={{
                  py: 1.25,
                  bgcolor: '#0284c7',
                  '&:hover': { bgcolor: '#0369a1' },
                }}
              >
                {authLoading ? <CircularProgress size={24} color="inherit" /> : t('Sign In to Portal')}
              </Button>
            </form>

            {import.meta.env.DEV && (
              <>
                <Divider sx={{ my: 2.5 }} />
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: 1.5,
                    bgcolor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <Typography variant="caption" fontWeight={700} color="#475569" display="block" sx={{ mb: 1 }}>
                    {t('DEVELOPMENT DEMO CREDENTIALS (CLICK TO FILL)')}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    <Chip
                      size="small"
                      clickable
                      label="Parent: parent@xyraschool.edu"
                      onClick={() => {
                        setIdentifier('parent@xyraschool.edu');
                        setPassword('Parent@2026');
                        setError(null);
                      }}
                      sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 600 }}
                    />
                    <Chip
                      size="small"
                      clickable
                      label="Student: STU2026001"
                      onClick={() => {
                        setIdentifier('STU2026001');
                        setPassword('Student@2026');
                        setError(null);
                      }}
                      sx={{ bgcolor: '#d1fae5', color: '#065f46', fontWeight: 600 }}
                    />
                  </Box>
                </Box>
              </>
            )}

            {/* Support Information */}
            <Box
              sx={{
                mt: 2.5,
                display: 'flex',
                flexDirection: 'column',
                gap: 0.75,
                color: '#64748b',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SupportIcon sx={{ fontSize: 18, color: schoolBranding?.primaryColor || '#0284c7' }} />
                <Typography variant="caption">
                  {t('Need access help? Contact School Helpdesk:')}{' '}
                  <strong>{schoolBranding?.email || 'school-helpdesk@xyraschool.edu'}</strong>
                  {schoolBranding?.phone ? (
                    <>
                      {' '}• <strong>{schoolBranding.phone}</strong>
                    </>
                  ) : null}
                </Typography>
              </Box>
              <Typography variant="caption">
                {t('Have an admission registration link or tracking code?')}{' '}
                <Link component="button" type="button" fontWeight={600} onClick={() => navigate('/portal/track')}>
                  {t('Track Application')}
                </Link>
              </Typography>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Forgot Password / Verification / Reset Dialog */}
      <Dialog open={resetOpen} onClose={() => setResetOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>{t('Account Verification & Password Reset')}</DialogTitle>
        <DialogContent dividers>
          <Stepper activeStep={resetStep} alternativeLabel sx={{ mb: 3 }}>
            <Step>
              <StepLabel>{t('Identify')}</StepLabel>
            </Step>
            <Step>
              <StepLabel>{t('Verify')}</StepLabel>
            </Step>
            <Step>
              <StepLabel>{t('Reset')}</StepLabel>
            </Step>
          </Stepper>

          {resetError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {resetError}
            </Alert>
          )}
          {resetSuccess && (
            <Alert severity="success" icon={<VerifiedIcon />} sx={{ mb: 2 }}>
              {resetSuccess}
            </Alert>
          )}

          {resetStep === 0 && (
            <form id="reset-step-0" onSubmit={handleRequestOtp}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {t(
                  'Enter your registered email, mobile number, or student username to receive a 6-digit verification code.'
                )}
              </Typography>
              <TextField
                fullWidth
                size="small"
                label={t('Email, Mobile, or Username')}
                value={resetIdentifier}
                onChange={(e) => setResetIdentifier(e.target.value)}
                required
              />
            </form>
          )}

          {resetStep === 1 && (
            <form id="reset-step-1" onSubmit={handleVerifyOtp}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {t('Enter the 6-digit verification code sent to')} <strong>{maskedContact}</strong>.
              </Typography>
              {devOtpHint && (
                <Alert severity="info" sx={{ mb: 1.5 }}>
                  {t('Development verification code:')} <strong>{devOtpHint}</strong>
                </Alert>
              )}
              <TextField
                fullWidth
                size="small"
                label={t('6-Digit Verification Code')}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.trim())}
                inputProps={{ maxLength: 6 }}
                required
              />
            </form>
          )}

          {resetStep === 2 && !resetSuccess && (
            <form id="reset-step-2" onSubmit={handleResetPassword}>
              <TextField
                fullWidth
                size="small"
                type="password"
                label={t('New Password (min 8 chars)')}
                margin="dense"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <TextField
                fullWidth
                size="small"
                type="password"
                label={t('Confirm New Password')}
                margin="dense"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
              />
            </form>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button onClick={() => setResetOpen(false)} color="inherit">
            {resetSuccess ? t('Back to Sign In') : t('Cancel')}
          </Button>
          {resetStep === 0 && (
            <Button
              type="submit"
              form="reset-step-0"
              variant="contained"
              disabled={resetBusy}
              sx={{ bgcolor: '#0284c7' }}
            >
              {t('Send Verification Code')}
            </Button>
          )}
          {resetStep === 1 && (
            <Button
              type="submit"
              form="reset-step-1"
              variant="contained"
              disabled={resetBusy}
              sx={{ bgcolor: '#0284c7' }}
            >
              {t('Verify Code')}
            </Button>
          )}
          {resetStep === 2 && !resetSuccess && (
            <Button
              type="submit"
              form="reset-step-2"
              variant="contained"
              disabled={resetBusy}
              sx={{ bgcolor: '#0284c7' }}
            >
              {t('Update Password')}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export const ParentRegistrationPage: React.FC = () => {
  const { token } = useParams<{ token?: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [trackingInput, setTrackingInput] = useState(
    () => new URLSearchParams(window.location.search).get('code') || ''
  );
  const [trackingResult, setTrackingResult] = useState<any | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackBusy, setTrackBusy] = useState(false);

  const [meta, setMeta] = useState<any | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [metaLoading, setMetaLoading] = useState(Boolean(token));

  const [studentName, setStudentName] = useState('');
  const [targetClass, setTargetClass] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('Unspecified');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [relationship, setRelationship] = useState('Parent');
  const [addressLine, setAddressLine] = useState('');
  const [notes, setNotes] = useState('');
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<any | null>(null);

  useEffect(() => {
    if (!token) {
      setMetaLoading(false);
      return;
    }
    setMetaLoading(true);
    portalApi
      .getPublicRegistrationMeta(token)
      .then((data) => {
        setMeta(data);
        if (data?.targetClass) setTargetClass(data.targetClass);
      })
      .catch((err: any) => {
        setMetaError(err?.response?.data?.message || err?.message || 'Registration link unavailable');
      })
      .finally(() => setMetaLoading(false));
  }, [token]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackingResult(null);
    if (!trackingInput.trim()) return;
    setTrackBusy(true);
    try {
      const res = await portalApi.trackPublicRegistration(trackingInput.trim());
      setTrackingResult(res);
    } catch (err: any) {
      setTrackError(err?.response?.data?.message || err?.message || 'Application not found');
    } finally {
      setTrackBusy(false);
    }
  };

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmitError(null);
    setSubmitBusy(true);
    try {
      const result = await portalApi.submitPublicRegistration(token, {
        studentName,
        targetClass,
        dateOfBirth: dateOfBirth || undefined,
        gender,
        guardianName,
        guardianPhone,
        guardianEmail: guardianEmail || undefined,
        relationship,
        address: addressLine ? { line1: addressLine } : {},
        notes,
      });
      setSubmittedData(result);
      if (result?.submission?.tracking_code) {
        setTrackingInput(result.submission.tracking_code);
      }
    } catch (err: any) {
      setSubmitError(err?.response?.data?.message || err?.message || 'Failed to submit registration');
    } finally {
      setSubmitBusy(false);
    }
  };

  const branding = meta?.branding;

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f8fafc', py: { xs: 3, md: 5 }, px: 2 }}>
      <Box sx={{ maxWidth: 680, mx: 'auto' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                bgcolor: branding?.logoUrl ? '#fff' : (branding?.primaryColor || '#0284c7'),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {branding?.logoUrl ? (
                <img src={branding.logoUrl} alt={branding.displayName} style={{ width: 34, height: 34, objectFit: 'contain' }} />
              ) : (
                <SchoolIcon sx={{ color: '#fff' }} />
              )}
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>
                {branding?.displayName || t('Parent Self-Registration')}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {token ? meta?.label || t('Parent Self-Registration') : t('Application Tracking')}
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <LanguageSwitcher />
            <Button size="small" onClick={() => navigate('/portal/login')}>
              {t('Back')}
            </Button>
          </Box>
        </Box>

        {token ? (
          <Paper elevation={0} sx={{ p: { xs: 2.5, sm: 3.5 }, borderRadius: 2.5, border: '1px solid #e2e8f0' }}>
            {metaLoading ? (
              <Box sx={{ py: 5, textAlign: 'center' }}><CircularProgress /></Box>
            ) : metaError ? (
              <Alert severity="error">{metaError}</Alert>
            ) : submittedData ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Alert severity="success">
                  Application submitted for verification. Keep your tracking code for status updates:
                  <strong> {submittedData.submission?.tracking_code}</strong>
                </Alert>
                {submittedData.duplicateWarning && (
                  <Alert severity="warning">
                    A previous record with similar details was detected; admissions staff will verify before creating a new student record.
                  </Alert>
                )}
                <Button variant="outlined" onClick={() => navigate('/portal/track')}>
                  {t('Track Application')}
                </Button>
              </Box>
            ) : (
              <Box component="form" onSubmit={handleSubmitRegistration} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Typography variant="h6" fontWeight={700}>{t('Parent Self-Registration')}</Typography>
                <Typography variant="body2" color="text.secondary">
                  Submit admission details for school verification. Student records are activated only after administrator review.
                </Typography>
                {submitError && <Alert severity="error">{submitError}</Alert>}
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField required fullWidth size="small" label={t('Student Name')} value={studentName} onChange={(e) => setStudentName(e.target.value)} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField required fullWidth size="small" label={t('Class')} value={targetClass} onChange={(e) => setTargetClass(e.target.value)} placeholder="e.g. Class 6" />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth size="small" type="date" label={t('Date of Birth')} InputLabelProps={{ shrink: true }} value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField select fullWidth size="small" label="Gender" SelectProps={{ native: true }} value={gender} onChange={(e) => setGender(e.target.value)}>
                      <option value="Unspecified">Prefer not to say</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </TextField>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField required fullWidth size="small" label="Guardian Name" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField required fullWidth size="small" label={t('Primary Parent / Guardian Phone')} value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth size="small" type="email" label="Guardian Email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth size="small" label="Relationship" value={relationship} onChange={(e) => setRelationship(e.target.value)} />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField fullWidth size="small" label={t('Address')} value={addressLine} onChange={(e) => setAddressLine(e.target.value)} />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField fullWidth size="small" multiline rows={2} label="Additional Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </Grid>
                </Grid>
                <Button type="submit" variant="contained" disabled={submitBusy} sx={{ bgcolor: branding?.primaryColor || '#0284c7' }}>
                  {submitBusy ? <CircularProgress size={22} color="inherit" /> : t('Submit Registration')}
                </Button>
              </Box>
            )}
          </Paper>
        ) : (
          <Paper elevation={0} sx={{ p: { xs: 2.5, sm: 3.5 }, borderRadius: 2.5, border: '1px solid #e2e8f0' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>{t('Application Tracking')}</Typography>
            <Box component="form" onSubmit={handleTrack} sx={{ display: 'flex', gap: 1.5, mb: 2, flexWrap: 'wrap' }}>
              <TextField
                size="small"
                fullWidth
                sx={{ flex: 1, minWidth: 220 }}
                label="Tracking Code (e.g. REG-2026-...)"
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value)}
              />
              <Button type="submit" variant="contained" disabled={trackBusy} sx={{ bgcolor: '#0284c7' }}>
                {t('Check Status')}
              </Button>
            </Box>
            {trackError && <Alert severity="error" sx={{ mb: 2 }}>{trackError}</Alert>}
            {trackingResult && (
              <Alert severity={trackingResult.status === 'APPROVED' ? 'success' : trackingResult.status === 'REJECTED' ? 'error' : 'info'}>
                <strong>{trackingResult.tracking_code}</strong> • {t('Status')}: <strong>{trackingResult.status}</strong> ({t('Class')}: {trackingResult.target_class})
                {trackingResult.review_reason ? ` — ${trackingResult.review_reason}` : ''}
              </Alert>
            )}
          </Paper>
        )}
      </Box>
    </Box>
  );
};
