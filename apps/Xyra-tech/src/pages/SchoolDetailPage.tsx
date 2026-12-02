import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  ListItemText,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import { useLanguage } from '@xyratech/shared-ui';
import { api, ApiError } from '../api';
import type { Invitation, SchoolDetail } from '../types';
import { EmptyState, StatusChip, actionLabel, formatDate, formatDateTime } from '../components/shared';

type StatusAction = 'activate' | 'suspend' | 'archive';

const ACTION_COPY: Record<
  StatusAction,
  { title: string; body: string; confirm: string; color: 'primary' | 'warning' | 'error' }
> = {
  activate: {
    title: 'Activate school',
    body: 'The tenant will be marked active, its subscription resumed and the School Administrator allowed to sign in.',
    confirm: 'Activate',
    color: 'primary',
  },
  suspend: {
    title: 'Suspend school',
    body: 'School access is suspended while all tenant data is retained. The school can be activated again later.',
    confirm: 'Suspend',
    color: 'warning',
  },
  archive: {
    title: 'Archive school',
    body: 'Pending administrator invitations are revoked and the subscription is cancelled. Archived schools cannot be reactivated.',
    confirm: 'Archive',
    color: 'error',
  },
};

const EMPTY_EDIT = {
  name: '',
  email: '',
  phone: '',
  city: '',
  state: '',
  website: '',
  principalName: '',
  principalEmail: '',
  contactPersonName: '',
  contactPersonEmail: '',
};

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <Stack direction="row" justifyContent="space-between" spacing={2} sx={{ py: 1.05 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 500, textAlign: 'right', wordBreak: 'break-word' }}>
        {value || '—'}
      </Typography>
    </Stack>
  );
}

export function SchoolDetailPage() {
  const { schoolId = '' } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [detail, setDetail] = useState<SchoolDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState<StatusAction | null>(null);
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [copied, setCopied] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState(EMPTY_EDIT);
  const [entitlements, setEntitlements] = useState<any | null>(null);
  const [brandForm, setBrandForm] = useState({
    displayName: '',
    logoUrl: '',
    profileImageUrl: '',
    primaryColor: '#0284c7',
    secondaryColor: '#0f172a',
    tagline: '',
    defaultLanguage: 'en' as 'en' | 'ta',
  });
  const [subForm, setSubForm] = useState({
    planCode: 'ENTERPRISE',
    status: 'ACTIVE',
    paymentStatus: 'PAID',
    discountPct: 0,
    gracePeriodDays: 7,
    readOnlyInOverdue: true,
  });
  const [roleForm, setRoleForm] = useState({
    featureKey: 'finance.fees',
    roles: ['TEACHER'] as string[],
    enabled: false,
    expiresAt: '',
    reason: '',
  });

  const load = useCallback(async () => {
    try {
      const [result, entRes] = await Promise.all([
        api.get<{ data: SchoolDetail }>(`/schools/${schoolId}`),
        api.get<{ data: any }>(`/schools/${schoolId}/entitlements`).catch(() => ({ data: null })),
      ]);
      setDetail(result.data);
      if (entRes.data) {
        setEntitlements(entRes.data);
        setBrandForm({
          displayName: entRes.data.branding?.displayName || result.data.school.name,
          logoUrl: entRes.data.branding?.logoUrl || '',
          profileImageUrl: entRes.data.branding?.profileImageUrl || '',
          primaryColor: entRes.data.branding?.primaryColor || '#0284c7',
          secondaryColor: entRes.data.branding?.secondaryColor || '#0f172a',
          tagline: entRes.data.branding?.tagline || '',
          defaultLanguage: entRes.data.branding?.defaultLanguage === 'ta' ? 'ta' : 'en',
        });
        setSubForm({
          planCode: entRes.data.subscription?.planCode || result.data.school.planCode,
          status: entRes.data.subscription?.status || 'ACTIVE',
          paymentStatus: entRes.data.subscription?.paymentStatus || 'PAID',
          discountPct: entRes.data.subscription?.discountPct || 0,
          gracePeriodDays: entRes.data.subscription?.gracePeriodDays ?? 7,
          readOnlyInOverdue: entRes.data.subscription?.readOnlyInOverdue ?? true,
        });
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('Unable to load school'));
    }
  }, [schoolId, t]);

  useEffect(() => {
    load();
  }, [load]);

  const openEdit = () => {
    if (!detail) return;
    const school = detail.school;
    setEditForm({
      name: school.name,
      email: school.email,
      phone: school.phone,
      city: school.city,
      state: school.state,
      website: school.website || '',
      principalName: school.principalName,
      principalEmail: school.principalEmail,
      contactPersonName: school.contactPersonName,
      contactPersonEmail: school.contactPersonEmail,
    });
    setEditOpen(true);
  };

  const saveEdit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/schools/${schoolId}`, editForm);
      setEditOpen(false);
      setNotice('School profile updated.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update school');
    } finally {
      setBusy(false);
    }
  };

  const runAction = async () => {
    if (!pendingAction) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`/schools/${schoolId}/${pendingAction}`);
      setNotice(`School ${pendingAction}d successfully.`);
      setPendingAction(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Unable to ${pendingAction} school`);
    } finally {
      setBusy(false);
    }
  };

  const reissue = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await api.post<{ data: Invitation }>(`/schools/${schoolId}/invitations`);
      setInvitation(result.data);
      setNotice('A fresh invitation was issued and any previous pending link revoked.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to issue invitation');
    } finally {
      setBusy(false);
    }
  };

  const copy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  if (!detail && !error) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '50vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!detail) {
    return (
      <>
        <Button startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate('/schools')} sx={{ mb: 2 }}>
          Client schools
        </Button>
        <Alert severity="error">{error}</Alert>
      </>
    );
  }

  const { school, settings, subscription } = detail;
  const pendingInvite = detail.invitations.find((entry) => entry.status === 'PENDING');

  return (
    <>
      <Button startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate('/schools')} sx={{ mb: 1.5 }}>
        Client schools
      </Button>

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', md: 'center' }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Stack direction="row" spacing={1.4} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography variant="h4" sx={{ fontSize: { xs: 23, md: 28 } }}>
              {school.name}
            </Typography>
            <StatusChip status={school.status} />
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.7 }}>
            {school.code} · Tenant {school.tenantId} · {school.city}, {school.state}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button variant="outlined" startIcon={<EditRoundedIcon />} onClick={openEdit}>
            Edit profile
          </Button>
          {school.status !== 'ACTIVE' && school.status !== 'ARCHIVED' && (
            <Button variant="contained" onClick={() => setPendingAction('activate')}>
              Activate
            </Button>
          )}
          {(school.status === 'ACTIVE' || school.status === 'PENDING_ACTIVATION') && (
            <Button color="warning" variant="outlined" onClick={() => setPendingAction('suspend')}>
              Suspend
            </Button>
          )}
          {school.status !== 'ARCHIVED' && (
            <Button color="error" onClick={() => setPendingAction('archive')}>
              Archive
            </Button>
          )}
        </Stack>
      </Stack>

      {notice && (
        <Alert severity="success" sx={{ mb: 2.5 }} onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '1.4fr 1fr' } }}>
        <Stack spacing={2}>
          <Card sx={{ p: 2.8 }}>
            <Typography variant="h6" sx={{ mb: 1 }}>School profile</Typography>
            <Divider />
            <Box sx={{ display: 'grid', columnGap: 4, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <Box>
                <InfoRow label="Registration no." value={school.registrationNumber} />
                <InfoRow label="Type" value={school.schoolType.replaceAll('_', ' ')} />
                <InfoRow label="Board" value={school.boardAffiliation} />
                <InfoRow label="Academic year" value={school.academicYearLabel} />
                <InfoRow label="Website" value={school.website} />
              </Box>
              <Box>
                <InfoRow label="School email" value={school.email} />
                <InfoRow label="Phone" value={school.phone} />
                <InfoRow label="Address" value={school.addressLine} />
                <InfoRow label="Postal code" value={school.postalCode} />
                <InfoRow label="Country" value={school.country} />
              </Box>
            </Box>
          </Card>

          <Card sx={{ p: 2.8 }}>
            <Typography variant="h6" sx={{ mb: 1 }}>Leadership & contact</Typography>
            <Divider />
            <Box sx={{ display: 'grid', columnGap: 4, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <Box>
                <InfoRow label="Principal" value={school.principalName} />
                <InfoRow label="Principal email" value={school.principalEmail} />
                <InfoRow label="Principal phone" value={school.principalPhone} />
              </Box>
              <Box>
                <InfoRow label="Contact person" value={school.contactPersonName} />
                <InfoRow label="Contact email" value={school.contactPersonEmail} />
                <InfoRow label="Contact phone" value={school.contactPersonPhone} />
              </Box>
            </Box>
          </Card>

          <Card>
            <Box sx={{ p: 2.6, pb: 1.4 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                <Box>
                  <Typography variant="h6">Administrator access</Typography>
                  <Typography variant="caption" color="text.secondary">
                    One initial School Administrator per school. They create every other account.
                  </Typography>
                </Box>
                <Button
                  size="small"
                  startIcon={<SendRoundedIcon />}
                  onClick={reissue}
                  disabled={busy || school.status === 'ARCHIVED'}
                >
                  {pendingInvite ? 'Reissue invitation' : 'Issue invitation'}
                </Button>
              </Stack>
            </Box>

            {detail.users.length === 0 ? (
              <EmptyState
                title="Administrator invitation not yet accepted"
                description={
                  pendingInvite
                    ? `Invitation sent to ${pendingInvite.email}, expires ${formatDateTime(pendingInvite.expires_at)}.`
                    : 'Issue an invitation link to provision the first administrator.'
                }
              />
            ) : (
              <Stack divider={<Divider />}>
                {detail.users.map((user) => (
                  <Stack
                    key={user.id}
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    spacing={1}
                    sx={{ px: 2.6, py: 1.6 }}
                  >
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {user.full_name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {user.email}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      {user.is_school_admin && <Chip size="small" label="School Admin" />}
                      <StatusChip status={user.status} />
                    </Stack>
                  </Stack>
                ))}
              </Stack>
            )}

            <Divider />
            <Box sx={{ p: 2.6 }}>
              <Typography variant="subtitle2" sx={{ mb: 1.2 }}>
                Invitation history
              </Typography>
              {detail.invitations.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No invitations issued.</Typography>
              ) : (
                <Stack spacing={1.2}>
                  {detail.invitations.map((entry) => (
                    <Stack
                      key={entry.id}
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      spacing={0.6}
                    >
                      <Box>
                        <Typography variant="body2">{entry.email}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          Issued {formatDate(entry.created_at)} · Expires {formatDate(entry.expires_at)}
                        </Typography>
                      </Box>
                      <StatusChip status={entry.status} />
                    </Stack>
                  ))}
                </Stack>
              )}
            </Box>
          </Card>
        </Stack>

        <Stack spacing={2}>
          <Card sx={{ p: 2.8 }}>
            <Typography variant="h6">Subscription</Typography>
            <Divider sx={{ my: 1.4 }} />
            <InfoRow label="Plan" value={school.planCode} />
            <InfoRow label="Status" value={subscription?.status || '—'} />
            <InfoRow label="Trial ends" value={subscription?.trial_ends_at ? formatDate(subscription.trial_ends_at) : '—'} />
            <InfoRow label="Registered" value={formatDate(school.createdAt)} />
            <InfoRow label="Activated" value={formatDate(school.activatedAt)} />
          </Card>

          <Card sx={{ p: 2.8 }}>
            <Typography variant="h6">School configuration</Typography>
            <Divider sx={{ my: 1.4 }} />
            <InfoRow label="Timezone" value={settings?.timezone} />
            <InfoRow label="Default language" value={settings?.default_language?.toUpperCase()} />
            <InfoRow label="Periods / day" value={settings ? String(settings.periods_per_day) : '—'} />
            <InfoRow label="Period length" value={settings ? `${settings.period_minutes} min` : '—'} />
            <InfoRow label="Attendance mode" value={settings?.attendance_mode} />
            <InfoRow label="Examination mode" value={settings?.examination_mode} />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2, mb: 0.8 }}>
              Enabled modules
            </Typography>
            <Stack direction="row" gap={0.7} flexWrap="wrap" useFlexGap>
              {(settings?.module_access || []).map((module) => (
                <Chip key={module} size="small" label={module} variant="outlined" />
              ))}
            </Stack>
          </Card>

          <Card>
            <Box sx={{ p: 2.6, pb: 1 }}>
              <Typography variant="h6">{t('School Identity & Branding')}</Typography>
              <Typography variant="caption" color="text.secondary">
                {t('Custom logo, display name & colours shown in this school\'s portals')}
              </Typography>
            </Box>
            <Box sx={{ px: 2.6, pb: 2.6, display: 'grid', gap: 1.5 }}>
              <TextField
                size="small"
                label={t('Display name')}
                value={brandForm.displayName}
                onChange={(e) => setBrandForm({ ...brandForm, displayName: e.target.value })}
              />
              <TextField
                size="small"
                label={t('Logo URL')}
                value={brandForm.logoUrl}
                onChange={(e) => setBrandForm({ ...brandForm, logoUrl: e.target.value })}
              />
              <TextField
                size="small"
                label={t('Profile image URL')}
                value={brandForm.profileImageUrl}
                onChange={(e) => setBrandForm({ ...brandForm, profileImageUrl: e.target.value })}
              />
              <Stack direction="row" spacing={1.5}>
                <TextField
                  size="small"
                  label={t('Primary colour')}
                  value={brandForm.primaryColor}
                  onChange={(e) => setBrandForm({ ...brandForm, primaryColor: e.target.value })}
                  fullWidth
                />
                <TextField
                  size="small"
                  label={t('Secondary colour')}
                  value={brandForm.secondaryColor}
                  onChange={(e) => setBrandForm({ ...brandForm, secondaryColor: e.target.value })}
                  fullWidth
                />
              </Stack>
              <TextField
                size="small"
                label={t('Tagline / Motto')}
                value={brandForm.tagline}
                onChange={(e) => setBrandForm({ ...brandForm, tagline: e.target.value })}
              />
              <TextField
                select
                size="small"
                label={t('Default school language')}
                value={brandForm.defaultLanguage}
                onChange={(e) => setBrandForm({ ...brandForm, defaultLanguage: e.target.value as 'en' | 'ta' })}
              >
                <MenuItem value="en">English</MenuItem>
                <MenuItem value="ta">தமிழ் (Tamil)</MenuItem>
              </TextField>
              <Button
                variant="contained"
                size="small"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await api.put(`/schools/${schoolId}/branding`, brandForm);
                    setNotice(t('School branding saved.'));
                    await load();
                  } catch (err) {
                    setError(err instanceof ApiError ? err.message : t('Branding update failed'));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t('Save branding')}
              </Button>
            </Box>
          </Card>

          <Card>
            <Box sx={{ p: 2.6, pb: 1 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                <Box>
                  <Typography variant="h6">{t('Subscription & Feature Entitlements')}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {t('Plan lifecycle, billing status & per-school module overrides')}
                  </Typography>
                </Box>
                {entitlements?.group && (
                  <Chip
                    size="small"
                    color="primary"
                    variant="outlined"
                    label={`${t('Trust / Group')}: ${entitlements.group.name}`}
                  />
                )}
              </Stack>
            </Box>
            <Box sx={{ px: 2.6, pb: 2.6, display: 'grid', gap: 1.5 }}>
              <Stack direction="row" spacing={1.5}>
                <TextField
                  select
                  size="small"
                  label={t('Plan')}
                  value={subForm.planCode}
                  onChange={(e) => setSubForm({ ...subForm, planCode: e.target.value })}
                  fullWidth
                >
                  {['STARTER', 'STANDARD', 'ENTERPRISE', 'CUSTOM'].map((p) => (
                    <MenuItem key={p} value={p}>{p}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  size="small"
                  label={t('Lifecycle')}
                  value={subForm.status}
                  onChange={(e) => setSubForm({ ...subForm, status: e.target.value })}
                  fullWidth
                >
                  {['TRIAL', 'ACTIVE', 'PAYMENT_DUE', 'GRACE_PERIOD', 'OVERDUE', 'SUSPENDED', 'CANCELLED', 'EXPIRED', 'RENEWED'].map((s) => (
                    <MenuItem key={s} value={s}>{s}</MenuItem>
                  ))}
                </TextField>
              </Stack>
              <Stack direction="row" spacing={1.5}>
                <TextField
                  select
                  size="small"
                  label={t('Payment status')}
                  value={subForm.paymentStatus}
                  onChange={(e) => setSubForm({ ...subForm, paymentStatus: e.target.value })}
                  fullWidth
                >
                  {['PAID', 'PENDING', 'OVERDUE', 'FAILED', 'TRIAL'].map((ps) => (
                    <MenuItem key={ps} value={ps}>{ps}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  size="small"
                  type="number"
                  label={t('Grace days')}
                  value={subForm.gracePeriodDays}
                  onChange={(e) => setSubForm({ ...subForm, gracePeriodDays: Number(e.target.value) || 0 })}
                  fullWidth
                />
              </Stack>
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={subForm.readOnlyInOverdue}
                    onChange={(_, checked) => setSubForm({ ...subForm, readOnlyInOverdue: checked })}
                  />
                }
                label={<Typography variant="caption">{t('Read-only access during overdue billing')}</Typography>}
              />
              <Button
                variant="outlined"
                size="small"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await api.patch(`/schools/${schoolId}/subscription`, subForm);
                    setNotice(t('Subscription updated.'));
                    await load();
                  } catch (err) {
                    setError(err instanceof ApiError ? err.message : t('Subscription update failed'));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t('Update subscription')}
              </Button>

              {entitlements?.catalog && (
                <>
                  <Divider sx={{ my: 0.5 }} />
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                    {t('FEATURE ACCESS OVERRIDES (EFFECTIVE)')}
                  </Typography>
                  <Box sx={{ maxHeight: 240, overflowY: 'auto' }}>
                    {entitlements.catalog.map((feat: any) => {
                      const enabled = Boolean(entitlements.schoolFeatureMap?.[feat.key] ?? entitlements.featureMap?.[feat.key]);
                      return (
                        <Stack key={feat.key} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                          <Box>
                            <Typography variant="body2" fontWeight={600}>{t(feat.name)}</Typography>
                            <Typography variant="caption" color="text.secondary">{feat.key}</Typography>
                          </Box>
                          <Switch
                            size="small"
                            checked={enabled}
                            onChange={async (_, checked) => {
                              setBusy(true);
                              try {
                                await api.put(`/schools/${schoolId}/overrides`, {
                                  featureKey: feat.key,
                                  enabled: checked,
                                  reason: `Super Admin toggled ${feat.key} to ${checked}`,
                                });
                                await load();
                              } catch (err) {
                                setError(err instanceof ApiError ? err.message : t('Override failed'));
                              } finally {
                                setBusy(false);
                              }
                            }}
                          />
                        </Stack>
                      );
                    })}
                  </Box>

                  <Divider sx={{ my: 0.5 }} />
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                    {t('ROLE-BASED FEATURE RESTRICTIONS')}
                  </Typography>
                  <TextField
                    select
                    size="small"
                    label={t('Feature')}
                    value={roleForm.featureKey}
                    onChange={(e) => setRoleForm({ ...roleForm, featureKey: e.target.value })}
                  >
                    {entitlements.catalog.map((feat: any) => (
                      <MenuItem key={feat.key} value={feat.key}>{t(feat.name)} ({feat.key})</MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    select
                    size="small"
                    label={t('Roles')}
                    SelectProps={{
                      multiple: true,
                      renderValue: (selected) => (selected as string[]).join(', '),
                    }}
                    value={roleForm.roles}
                    onChange={(e) => setRoleForm({ ...roleForm, roles: typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value })}
                  >
                    {['PRINCIPAL', 'HOD', 'TEACHER', 'ADMINISTRATIVE_STAFF', 'OTHER_STAFF', 'MANAGEMENT', 'PARENT', 'STUDENT'].map((r) => (
                      <MenuItem key={r} value={r}>
                        <Checkbox checked={roleForm.roles.includes(r)} size="small" />
                        <ListItemText primary={r} />
                      </MenuItem>
                    ))}
                  </TextField>
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <FormControlLabel
                      control={
                        <Switch
                          size="small"
                          checked={roleForm.enabled}
                          onChange={(_, checked) => setRoleForm({ ...roleForm, enabled: checked })}
                        />
                      }
                      label={<Typography variant="caption">{roleForm.enabled ? t('Enabled') : t('Disabled')}</Typography>}
                    />
                    <TextField
                      size="small"
                      type="date"
                      label={t('Expiry date (optional)')}
                      InputLabelProps={{ shrink: true }}
                      value={roleForm.expiresAt}
                      onChange={(e) => setRoleForm({ ...roleForm, expiresAt: e.target.value })}
                      fullWidth
                    />
                  </Stack>
                  <TextField
                    size="small"
                    label={t('Reason')}
                    placeholder={t('e.g. Finance module restricted to Principal & Office Admin')}
                    value={roleForm.reason}
                    onChange={(e) => setRoleForm({ ...roleForm, reason: e.target.value })}
                  />
                  <Button
                    variant="contained"
                    size="small"
                    disabled={busy || roleForm.roles.length === 0}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await api.put(`/schools/${schoolId}/role-restrictions`, {
                          ...roleForm,
                          expiresAt: roleForm.expiresAt ? new Date(roleForm.expiresAt).toISOString() : null,
                        });
                        setNotice(t('Role restriction saved.'));
                        setRoleForm((prev) => ({ ...prev, reason: '' }));
                        await load();
                      } catch (err) {
                        setError(err instanceof ApiError ? err.message : t('Role restriction failed'));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {t('Apply role restriction')}
                  </Button>

                  {(entitlements.roleRestrictions || []).length > 0 && (
                    <Stack spacing={0.8} sx={{ mt: 0.5 }}>
                      {entitlements.roleRestrictions.map((rr: any) => (
                        <Stack
                          key={rr.id}
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          sx={{ p: 1, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}
                        >
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="caption" fontWeight={700} display="block">
                              {rr.role_code} · {rr.feature_key} ({rr.enabled ? t('Enabled') : t('Disabled')})
                            </Typography>
                            {rr.reason && (
                              <Typography variant="caption" color="text.secondary" display="block">
                                {rr.reason}
                              </Typography>
                            )}
                          </Box>
                          <IconButton
                            size="small"
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await api.del(`/schools/${schoolId}/role-restrictions`, {
                                  featureKey: rr.feature_key,
                                  roleCode: rr.role_code,
                                });
                                await load();
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            <DeleteOutlineRoundedIcon fontSize="small" />
                          </IconButton>
                        </Stack>
                      ))}
                    </Stack>
                  )}

                  {(entitlements.roleRestrictionHistory || []).length > 0 && (
                    <Box sx={{ mt: 1 }}>
                      <Typography variant="caption" color="text.secondary" fontWeight={700}>
                        {t('ROLE CHANGE HISTORY')}
                      </Typography>
                      <Stack spacing={0.5} sx={{ mt: 0.5, maxHeight: 140, overflowY: 'auto' }}>
                        {entitlements.roleRestrictionHistory.slice(0, 10).map((h: any) => (
                          <Typography key={h.id} variant="caption" color="text.secondary">
                            {h.role_code} · {h.feature_key} → {h.enabled ? t('Enabled') : t('Disabled')} ({h.actor_email || 'Admin'}) · {formatDateTime(h.created_at)}
                          </Typography>
                        ))}
                      </Stack>
                    </Box>
                  )}
                </>
              )}
            </Box>
          </Card>

          <Card>
            <Box sx={{ p: 2.6, pb: 1 }}>
              <Typography variant="h6">Activity</Typography>
              <Typography variant="caption" color="text.secondary">
                Immutable audit entries for this tenant
              </Typography>
            </Box>
            {detail.activity.length === 0 ? (
              <Box sx={{ p: 3, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">No activity recorded.</Typography>
              </Box>
            ) : (
              <Stack divider={<Divider />}>
                {detail.activity.map((entry) => (
                  <Box key={entry.id} sx={{ px: 2.6, py: 1.4 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {actionLabel(entry.action)}
                      </Typography>
                      <StatusChip status={entry.result} />
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {entry.actor_email || 'System'} · {formatDateTime(entry.created_at)}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            )}
          </Card>
        </Stack>
      </Box>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit school profile</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, pt: 1 }}>
            <TextField label="School name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
            <TextField label="Phone" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
            <TextField label="School email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
            <TextField label="Website" value={editForm.website} onChange={(e) => setEditForm({ ...editForm, website: e.target.value })} />
            <TextField label="City" value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} />
            <TextField label="State" value={editForm.state} onChange={(e) => setEditForm({ ...editForm, state: e.target.value })} />
            <TextField label="Principal name" value={editForm.principalName} onChange={(e) => setEditForm({ ...editForm, principalName: e.target.value })} />
            <TextField label="Principal email" value={editForm.principalEmail} onChange={(e) => setEditForm({ ...editForm, principalEmail: e.target.value })} />
            <TextField label="Contact name" value={editForm.contactPersonName} onChange={(e) => setEditForm({ ...editForm, contactPersonName: e.target.value })} />
            <TextField label="Contact email" value={editForm.contactPersonEmail} onChange={(e) => setEditForm({ ...editForm, contactPersonEmail: e.target.value })} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={saveEdit} disabled={busy}>
            Save changes
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(pendingAction)} onClose={() => setPendingAction(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{pendingAction ? ACTION_COPY[pendingAction].title : ''}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {pendingAction ? ACTION_COPY[pendingAction].body : ''}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingAction(null)}>Cancel</Button>
          <Button
            variant="contained"
            color={pendingAction ? ACTION_COPY[pendingAction].color : 'primary'}
            onClick={runAction}
            disabled={busy}
          >
            {pendingAction ? ACTION_COPY[pendingAction].confirm : 'Confirm'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(invitation)} onClose={() => setInvitation(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Administrator invitation link</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            This link is shown once. It expires {invitation ? formatDateTime(invitation.expiresAt) : ''}.
          </Alert>
          <Box
            sx={{
              p: 1.8,
              borderRadius: 2,
              bgcolor: '#f8fafc',
              border: '1px dashed #cbd5e1',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 12.5,
              wordBreak: 'break-all',
            }}
          >
            {invitation?.inviteUrl}
          </Box>
        </DialogContent>
        <DialogActions>
          <Tooltip title="Copy">
            <IconButton onClick={() => invitation && copy(invitation.inviteUrl)}>
              <ContentCopyRoundedIcon />
            </IconButton>
          </Tooltip>
          <Typography variant="caption" sx={{ flex: 1, pl: 1 }}>
            {copied ? 'Copied to clipboard' : ''}
          </Typography>
          <Button onClick={() => setInvitation(null)}>Done</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
