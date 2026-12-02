import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import { LanguageSwitcher, useLanguage } from '@xyratech/shared-ui';
import { Brand } from '../components/Brand';
import { api, ApiError } from '../api';
import { NAVY } from '../theme';

interface Preview {
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  email: string;
  fullName: string;
  expiresAt: string;
}

export function AcceptInvitationPage() {
  const { token = '' } = useParams();
  const { t, language } = useLanguage();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [schoolName, setSchoolName] = useState('');

  useEffect(() => {
    api
      .getPublic<{ data: Preview }>(`/invitations/${token}/preview`)
      .then((result) => {
        setPreview(result.data);
        setFullName(result.data.fullName);
      })
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Unable to verify this invitation'));
  }, [token]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.post<{ data: { schoolId: string } }>(
        `/invitations/${token}/accept`,
        { fullName, password },
        false
      );
      setSchoolName(preview?.schoolName || result.data.schoolId);
      setPreview(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Activation failed. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: NAVY, p: 2.5 }}>
      <Box sx={{ width: '100%', maxWidth: 480 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
          <Brand light />
          <Box sx={{ bgcolor: '#fff', borderRadius: 2, p: 0.3 }}>
            <LanguageSwitcher />
          </Box>
        </Stack>

        <Card sx={{ p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
          {loadError ? (
            <>
              <Typography variant="h6">{t('Invitation unavailable')}</Typography>
              <Alert severity="error" sx={{ mt: 2 }}>{loadError}</Alert>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                Ask XyraTech to reissue an invitation link from the platform control centre.
              </Typography>
            </>
          ) : schoolName ? (
            <Box sx={{ textAlign: 'center', py: 2 }}>
              <CheckCircleRoundedIcon sx={{ fontSize: 52, color: '#059669' }} />
              <Typography variant="h5" sx={{ mt: 1.5 }}>{t('Administrator account activated')}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1.2 }}>
                {schoolName} is now active. Your School Administrator credentials are ready. Sign in to the
                School Management workspace to configure academics, classes and staff.
              </Typography>
            </Box>
          ) : !preview ? (
            <Box sx={{ display: 'grid', placeItems: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              <Typography variant="h5">{t('Activate School Administrator')}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.8 }}>
                <strong>{preview.schoolName}</strong> · {preview.schoolCode}
              </Typography>

              <Alert severity="info" sx={{ mt: 2.2 }}>
                Invitation for <strong>{preview.email}</strong>. This link expires{' '}
                {new Date(preview.expiresAt).toLocaleString(language === 'ta' ? 'ta-IN' : 'en-IN')} and can be used once.
              </Alert>

              {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

              <form onSubmit={submit} noValidate>
                <Stack spacing={2} sx={{ mt: 2.4 }}>
                  <TextField label="Full name" value={fullName} onChange={(event) => setFullName(event.target.value)} fullWidth />
                  <TextField
                    label="Create password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    helperText="At least 10 characters, including a letter and a number"
                    fullWidth
                    InputProps={{
                      startAdornment: <LockRoundedIcon fontSize="small" sx={{ mr: 1, color: '#94a3b8' }} />,
                    }}
                  />
                  <TextField
                    label="Confirm password"
                    type="password"
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    fullWidth
                  />
                  <Button type="submit" variant="contained" size="large" disabled={busy} sx={{ py: 1.3 }}>
                    {busy ? <CircularProgress size={22} color="inherit" /> : t('Activate account')}
                  </Button>
                </Stack>
              </form>
            </>
          )}
        </Card>
      </Box>
    </Box>
  );
}
