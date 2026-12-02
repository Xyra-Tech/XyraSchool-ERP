import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import { useLanguage } from '@xyratech/shared-ui';
import { api, ApiError } from '../api';
import type { Invitation, Plan, School } from '../types';
import { PageHeader, formatDateTime } from '../components/shared';

const initialForm = {
  name: '',
  code: '',
  registrationNumber: '',
  schoolType: 'K12',
  boardAffiliation: 'CBSE',
  email: '',
  phone: '',
  addressLine: '',
  city: '',
  state: '',
  country: 'India',
  postalCode: '',
  website: '',
  principalName: '',
  principalEmail: '',
  principalPhone: '',
  contactPersonName: '',
  contactPersonEmail: '',
  contactPersonPhone: '',
  logoUrl: '',
  academicYearLabel: '2026-2027',
  planCode: 'STANDARD',
  adminFullName: '',
  adminEmail: '',
};

type FormState = typeof initialForm;

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card sx={{ p: { xs: 2.4, sm: 3 } }}>
      <Typography variant="h6">{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4, mb: 2.4 }}>
        {description}
      </Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>{children}</Box>
    </Card>
  );
}

export function NewSchoolPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [form, setForm] = useState<FormState>(initialForm);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ school: School; invitation: Invitation } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api
      .get<{ data: Plan[] }>('/plans')
      .then((result) => setPlans(result.data))
      .catch(() => setPlans([]));
  }, []);

  const selectedPlan = useMemo(() => plans.find((plan) => plan.code === form.planCode), [plans, form.planCode]);

  const update = (field: keyof FormState) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((previous) => ({ ...previous, [field]: event.target.value }));
  };

  const copyLink = async () => {
    if (!created) return;
    await navigator.clipboard.writeText(created.invitation.inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await api.post<{ data: { school: School; invitation: Invitation } }>('/schools', form);
      setCreated(result.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'School provisioning failed. Please retry.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    return (
      <>
        <PageHeader
          title={t('School provisioned')}
          subtitle="The tenant environment, default configuration and subscription are ready."
        />
        <Card sx={{ p: { xs: 2.6, sm: 4 }, maxWidth: 820 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <CheckCircleRoundedIcon sx={{ color: '#059669', fontSize: 34 }} />
            <Box>
              <Typography variant="h6">{created.school.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                Tenant ID {created.school.tenantId} · Code {created.school.code}
              </Typography>
            </Box>
          </Stack>

          <Alert severity="info" sx={{ mt: 3 }}>
            Send this single-use link to the School Administrator. It expires on{' '}
            <strong>{formatDateTime(created.invitation.expiresAt)}</strong> and can only activate one account.
          </Alert>

          <Box
            sx={{
              mt: 2.5,
              p: 2,
              borderRadius: 2,
              bgcolor: '#f8fafc',
              border: '1px dashed #cbd5e1',
              wordBreak: 'break-all',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 13,
            }}
          >
            {created.invitation.inviteUrl}
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 2.5 }}>
            <Button variant="contained" startIcon={<ContentCopyRoundedIcon />} onClick={copyLink}>
              {copied ? t('Link copied') : t('Copy invitation link')}
            </Button>
            <Button variant="outlined" onClick={() => navigate(`/schools/${created.school.id}`)}>
              {t('Open school profile')}
            </Button>
            <Button
              onClick={() => {
                setCreated(null);
                setForm(initialForm);
              }}
            >
              {t('Register another school')}
            </Button>
          </Stack>

          <Divider sx={{ my: 3 }} />
          <Typography variant="subtitle2">What happens next</Typography>
          <Stack spacing={0.8} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              1. The administrator opens the link and sets their password. The school activates immediately.
            </Typography>
            <Typography variant="body2" color="text.secondary">
              2. They sign in to the School Management workspace to configure academics, classes and staff.
            </Typography>
            <Typography variant="body2" color="text.secondary">
              3. XyraTech retains control of activation, suspension, subscription and platform security.
            </Typography>
          </Stack>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={t('Register a client school')}
        subtitle="Provisioning creates the tenant, default configuration, trial subscription and the first administrator invitation atomically."
        action={
          <Button startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate('/schools')}>
            {t('Back to schools')}
          </Button>
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Box component="form" onSubmit={submit} noValidate>
        <Stack spacing={2.2}>
          <Section title={t('School identity')} description="Legal and academic identity of the tenant.">
            <TextField required label="School name" value={form.name} onChange={update('name')} />
            <TextField
              required
              label="School code"
              value={form.code}
              onChange={update('code')}
              helperText="3–12 characters, unique and immutable (letters, numbers, hyphens)"
            />
            <TextField label="Registration number" value={form.registrationNumber} onChange={update('registrationNumber')} />
            <TextField select label="School type" value={form.schoolType} onChange={update('schoolType')}>
              {['K12', 'PRIMARY', 'SECONDARY', 'HIGHER_SECONDARY'].map((value) => (
                <MenuItem key={value} value={value}>
                  {value.replaceAll('_', ' ')}
                </MenuItem>
              ))}
            </TextField>
            <TextField select label="Board affiliation" value={form.boardAffiliation} onChange={update('boardAffiliation')}>
              {['CBSE', 'ICSE', 'STATE', 'IB', 'IGCSE'].map((value) => (
                <MenuItem key={value} value={value}>
                  {value}
                </MenuItem>
              ))}
            </TextField>
            <TextField label="Academic year" value={form.academicYearLabel} onChange={update('academicYearLabel')} />
            <TextField
              label="School logo URL"
              value={form.logoUrl}
              onChange={update('logoUrl')}
              sx={{ gridColumn: { sm: 'span 2' } }}
            />
          </Section>

          <Section title={t('Contact & location')} description="Primary school contact used for platform communications.">
            <TextField required label="School email" type="email" value={form.email} onChange={update('email')} />
            <TextField required label="Phone number" value={form.phone} onChange={update('phone')} />
            <TextField
              required
              label="Address"
              value={form.addressLine}
              onChange={update('addressLine')}
              sx={{ gridColumn: { sm: 'span 2' } }}
            />
            <TextField required label="City" value={form.city} onChange={update('city')} />
            <TextField required label="State" value={form.state} onChange={update('state')} />
            <TextField required label="Country" value={form.country} onChange={update('country')} />
            <TextField required label="Postal code" value={form.postalCode} onChange={update('postalCode')} />
            <TextField
              label="Website"
              value={form.website}
              onChange={update('website')}
              sx={{ gridColumn: { sm: 'span 2' } }}
            />
          </Section>

          <Section title="Principal" description="Academic head of the school. This does not create a login account.">
            <TextField required label="Principal name" value={form.principalName} onChange={update('principalName')} />
            <TextField required label="Principal email" type="email" value={form.principalEmail} onChange={update('principalEmail')} />
            <TextField label="Principal phone" value={form.principalPhone} onChange={update('principalPhone')} />
          </Section>

          <Section title={t('Primary contact person')} description="Operational contact for provisioning and support.">
            <TextField required label="Contact name" value={form.contactPersonName} onChange={update('contactPersonName')} />
            <TextField required label="Contact email" type="email" value={form.contactPersonEmail} onChange={update('contactPersonEmail')} />
            <TextField label="Contact phone" value={form.contactPersonPhone} onChange={update('contactPersonPhone')} />
          </Section>

          <Card sx={{ p: { xs: 2.4, sm: 3 } }}>
            <Typography variant="h6">{t('Subscription plan')}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4, mb: 2.2 }}>
              Schools start on a 14-day trial of the selected plan. No payment is collected here.
            </Typography>
            <Box sx={{ display: 'grid', gap: 1.6, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}>
              {(plans.length ? plans : [{ code: form.planCode } as Plan]).map((plan) => {
                const active = form.planCode === plan.code;
                return (
                  <Box
                    key={plan.code}
                    onClick={() => setForm((previous) => ({ ...previous, planCode: plan.code }))}
                    sx={{
                      p: 2.2,
                      borderRadius: 2.5,
                      cursor: 'pointer',
                      border: active ? '2px solid #2563eb' : '1px solid #e2e8f0',
                      bgcolor: active ? '#f5f9ff' : '#fff',
                      transition: '150ms',
                      '&:hover': { borderColor: '#93c5fd' },
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="subtitle2">{plan.name || plan.code}</Typography>
                      {active && <CheckCircleRoundedIcon fontSize="small" sx={{ color: '#2563eb' }} />}
                    </Stack>
                    <Typography variant="h6" sx={{ mt: 1 }}>
                      {plan.price_monthly ? `₹${Number(plan.price_monthly).toLocaleString('en-IN')}` : '—'}
                      <Typography component="span" variant="caption" color="text.secondary">
                        {' '}
                        / month
                      </Typography>
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.6 }}>
                      {plan.max_users ? `Up to ${plan.max_users} users` : 'Unlimited users'}
                      {plan.max_students ? ` · ${plan.max_students} students` : ''}
                    </Typography>
                    {plan.modules?.length ? (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.6 }}>
                        {plan.modules.length} modules enabled
                      </Typography>
                    ) : null}
                  </Box>
                );
              })}
            </Box>
            {selectedPlan && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.6 }}>
                Modules: {selectedPlan.modules?.join(' · ')}
              </Typography>
            )}
          </Card>

          <Card sx={{ p: { xs: 2.4, sm: 3 }, borderColor: '#bfdbfe', bgcolor: '#f8fbff' }}>
            <Typography variant="h6">{t('Initial School Administrator')}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4, mb: 2.2 }}>
              Exactly one administrator account is provisioned per school. They create the principal, teachers,
              students and parents inside their own workspace.
            </Typography>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <TextField required label="Administrator name" value={form.adminFullName} onChange={update('adminFullName')} />
              <TextField required label="Administrator email" type="email" value={form.adminEmail} onChange={update('adminEmail')} />
            </Box>
          </Card>

          <Stack direction="row" justifyContent="flex-end" spacing={1.5}>
            <Button onClick={() => navigate('/schools')} disabled={busy}>
              {t('Cancel')}
            </Button>
            <Button type="submit" variant="contained" size="large" disabled={busy} sx={{ minWidth: 220 }}>
              {busy ? <CircularProgress size={22} color="inherit" /> : t('Provision school')}
            </Button>
          </Stack>
        </Stack>
      </Box>
    </>
  );
}
