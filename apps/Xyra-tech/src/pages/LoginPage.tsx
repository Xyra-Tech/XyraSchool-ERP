import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import EmailRoundedIcon from '@mui/icons-material/EmailRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import { LanguageSwitcher, useLanguage } from '@xyratech/shared-ui';
import { Brand } from '../components/Brand';
import { useAuth } from '../auth/AuthProvider';
import { ApiError } from '../api';
import { NAVY } from '../theme';

export function LoginPage() {
  const { admin, login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (admin) return <Navigate to="/" replace />;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError(t('Enter your platform email and password.'));
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('Sign in failed. Please retry.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.05fr 1fr' } }}>
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          justifyContent: 'space-between',
          bgcolor: NAVY,
          color: '#fff',
          p: 6,
          backgroundImage:
            'radial-gradient(circle at 15% 15%, rgba(37,99,235,0.35), transparent 45%), radial-gradient(circle at 85% 85%, rgba(14,165,233,0.22), transparent 40%)',
        }}
      >
        <Brand light />

        <Box sx={{ maxWidth: 460 }}>
          <Typography variant="h3" sx={{ fontSize: 42, lineHeight: 1.18, mb: 2 }}>
            {t('Run every school from one control plane.')}
          </Typography>
          <Typography sx={{ color: 'rgba(255,255,255,0.66)', fontSize: 16, lineHeight: 1.7 }}>
            Register client schools, provision their first administrator, govern subscriptions and keep a
            tamper-evident record of every privileged action.
          </Typography>

          <Stack spacing={2} sx={{ mt: 5 }}>
            {[
              'One isolated tenant environment per school',
              'Secure, expiring School Administrator invitations',
              'Server-enforced roles, permissions and tenant isolation',
            ].map((point) => (
              <Stack key={point} direction="row" spacing={1.5} alignItems="center">
                <VerifiedUserRoundedIcon sx={{ color: '#60a5fa', fontSize: 19 }} />
                <Typography sx={{ color: 'rgba(255,255,255,0.82)', fontSize: 14 }}>{point}</Typography>
              </Stack>
            ))}
          </Stack>
        </Box>

        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.38)' }}>
          XyraTech School ERP · {t('Platform Control')} · Authorized personnel only
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', placeItems: 'center', p: { xs: 2.5, sm: 5 } }}>
        <Card sx={{ width: '100%', maxWidth: 430, p: { xs: 3, sm: 4.5 }, boxShadow: '0 20px 60px rgba(15,23,42,0.08)' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Box sx={{ display: { xs: 'block', md: 'none' } }}>
              <Brand />
            </Box>
            <LanguageSwitcher sx={{ ml: 'auto' }} />
          </Stack>

          <Typography variant="h5">{t('Super Admin sign in')}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.7, mb: 3 }}>
            {t('Platform accounts are created through trusted provisioning only.')}
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          <form onSubmit={submit} noValidate>
            <Stack spacing={2.2}>
              <TextField
                label={t('Platform email')}
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                fullWidth
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <EmailRoundedIcon fontSize="small" sx={{ color: '#94a3b8' }} />
                    </InputAdornment>
                  ),
                }}
              />
              <TextField
                label={t('Password')}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                fullWidth
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockRoundedIcon fontSize="small" sx={{ color: '#94a3b8' }} />
                    </InputAdornment>
                  ),
                }}
              />
              <Button type="submit" variant="contained" size="large" disabled={busy} sx={{ py: 1.35 }}>
                {busy ? <CircularProgress size={22} color="inherit" /> : t('Sign in to Platform Control')}
              </Button>
            </Stack>
          </form>

          {import.meta.env.DEV && (
            <Box sx={{ mt: 3, p: 1.8, borderRadius: 2, bgcolor: '#f8fafc', border: '1px dashed #dbe3ee' }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569' }}>
                Quick Login / Local Credentials (Click to fill)
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap', gap: 1 }}>
                <Chip
                  label="info.xyratech@gmail.com"
                  size="small"
                  color="primary"
                  variant="outlined"
                  clickable
                  onClick={() => {
                    setEmail('info.xyratech@gmail.com');
                    setPassword('SuperAdmin@2026');
                    setError(null);
                  }}
                />
                <Chip
                  label="superadmin@xyratech.com"
                  size="small"
                  variant="outlined"
                  clickable
                  onClick={() => {
                    setEmail('superadmin@xyratech.com');
                    setPassword('SuperAdmin@2026');
                    setError(null);
                  }}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                Password for both: <strong>SuperAdmin@2026</strong>
              </Typography>
            </Box>
          )}
        </Card>
      </Box>
    </Box>
  );
}
