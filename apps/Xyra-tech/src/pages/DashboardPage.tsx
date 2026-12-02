import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Divider,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import AdminPanelSettingsRoundedIcon from '@mui/icons-material/AdminPanelSettingsRounded';
import MarkEmailUnreadRoundedIcon from '@mui/icons-material/MarkEmailUnreadRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useLanguage } from '@xyratech/shared-ui';
import { api } from '../api';
import type { DashboardData } from '../types';
import { PageHeader, StatCard, actionLabel, formatDateTime } from '../components/shared';

export function DashboardPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ data: DashboardData }>('/dashboard')
      .then((result) => setData(result.data))
      .catch((err) => setError(err.message));
  }, []);

  if (!data && !error) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '50vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !data) {
    return <Alert severity="error">{error || 'Dashboard unavailable'}</Alert>;
  }

  const totalSchools = Math.max(data.schools.total, 1);
  const statusRows = [
    { label: t('Active'), value: data.schools.active, color: '#059669' },
    { label: t('Pending activation'), value: data.schools.pending, color: '#d97706' },
    { label: t('Suspended'), value: data.schools.suspended, color: '#dc2626' },
    { label: t('Archived'), value: data.schools.archived, color: '#94a3b8' },
  ];
  const maxTrend = Math.max(1, ...data.trend.map((point) => point.total));

  return (
    <>
      <PageHeader
        title={t('Platform overview')}
        subtitle={t('Every client school, subscription and privileged action in one place.')}
        action={
          <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate('/schools/new')}>
            {t('Register school')}
          </Button>
        }
      />

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', xl: 'repeat(4, 1fr)' } }}>
        <StatCard label={t('Client schools')} value={data.schools.total} hint={`${data.schools.active} ${t('Active').toLowerCase()}`} icon={<SchoolRoundedIcon />} />
        <StatCard
          label={t('Active subscriptions')}
          value={data.subscriptions.active + data.subscriptions.trial}
          hint={`${data.subscriptions.trial} ${t('Trial')}`}
          accent="#059669"
          icon={<CheckCircleRoundedIcon />}
        />
        <StatCard
          label={t('School administrators')}
          value={data.users.schoolAdmins}
          hint={`${data.users.schoolUsers} ${t('Users')}`}
          accent="#4338ca"
          icon={<AdminPanelSettingsRoundedIcon />}
        />
        <StatCard
          label={t('Pending invitations')}
          value={data.users.pendingInvitations}
          hint={t('Awaiting administrator activation')}
          accent="#d97706"
          icon={<MarkEmailUnreadRoundedIcon />}
        />
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { xs: '1fr', lg: '1.35fr 1fr' } }}>
        <Card sx={{ p: 2.8 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Box>
              <Typography variant="h6">{t('School registrations')}</Typography>
              <Typography variant="caption" color="text.secondary">
                {t('Last six months of tenant provisioning')}
              </Typography>
            </Box>
            <Chip size="small" label={`${data.schools.total} ${t('Total')}`} />
          </Stack>

          {data.trend.length === 0 ? (
            <Box sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
              <Typography variant="body2">No registrations recorded yet.</Typography>
            </Box>
          ) : (
            <Stack direction="row" alignItems="flex-end" spacing={2.4} sx={{ height: 190, mt: 3 }}>
              {data.trend.map((point) => (
                <Box key={point.month} sx={{ flex: 1, textAlign: 'center' }}>
                  <Typography variant="caption" sx={{ fontWeight: 700 }}>
                    {point.total}
                  </Typography>
                  <Box
                    sx={{
                      mt: 0.8,
                      height: Math.max(8, (point.total / maxTrend) * 140),
                      borderRadius: 1.5,
                      background: 'linear-gradient(180deg, #3b82f6, #1d4ed8)',
                      mx: 'auto',
                      width: '70%',
                    }}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 0.8, display: 'block', fontSize: 11 }}>
                    {point.month.split(' ')[0]}
                  </Typography>
                </Box>
              ))}
            </Stack>
          )}
        </Card>

        <Card sx={{ p: 2.8 }}>
          <Typography variant="h6">{t('Tenant status')}</Typography>
          <Typography variant="caption" color="text.secondary">
            {t('Provisioning lifecycle across all client schools')}
          </Typography>

          <Stack spacing={2.2} sx={{ mt: 2.8 }}>
            {statusRows.map((row) => (
              <Box key={row.label}>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.6 }}>
                  <Typography variant="body2">{row.label}</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {row.value}
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={(row.value / totalSchools) * 100}
                  sx={{
                    height: 7,
                    borderRadius: 4,
                    bgcolor: '#eef2f7',
                    '& .MuiLinearProgress-bar': { bgcolor: row.color, borderRadius: 4 },
                  }}
                />
              </Box>
            ))}
          </Stack>

          <Divider sx={{ my: 2.4 }} />
          <Stack direction="row" justifyContent="space-between">
            <Box>
              <Typography variant="caption" color="text.secondary">
                Trials expiring in 30 days
              </Typography>
              <Typography variant="subtitle1">{data.subscriptions.expiringSoon}</Typography>
            </Box>
            <Box sx={{ textAlign: 'right' }}>
              <Typography variant="caption" color="text.secondary">
                Expired subscriptions
              </Typography>
              <Typography variant="subtitle1">{data.subscriptions.expired}</Typography>
            </Box>
          </Stack>
        </Card>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { xs: '1fr', lg: '1.35fr 1fr' } }}>
        <Card>
          <Box sx={{ p: 2.6, pb: 1 }}>
            <Typography variant="h6">{t('Recent platform activity')}</Typography>
            <Typography variant="caption" color="text.secondary">
              {t('Read-only audit entries generated by the platform engine')}
            </Typography>
          </Box>
          {data.activities.length === 0 ? (
            <Box sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>
              <Typography variant="body2">No activity recorded yet.</Typography>
            </Box>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('Action')}</TableCell>
                  <TableCell>{t('School')}</TableCell>
                  <TableCell>{t('Actor')}</TableCell>
                  <TableCell align="right">{t('When')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.activities.map((activity) => (
                  <TableRow key={activity.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {actionLabel(activity.action)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {activity.school_name || 'Platform'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {activity.actor_email || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="caption" color="text.secondary">
                        {formatDateTime(activity.created_at)}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        <Card sx={{ p: 2.8 }}>
          <Typography variant="h6">{t('Plan mix')}</Typography>
          <Typography variant="caption" color="text.secondary">
            {t('Schools by subscription tier')}
          </Typography>
          <Stack spacing={2} sx={{ mt: 2.6 }}>
            {data.plans.map((plan) => (
              <Stack key={plan.code} direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {plan.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {plan.code}
                  </Typography>
                </Box>
                <Chip size="small" label={`${plan.total} ${t('Client schools').toLowerCase()}`} />
              </Stack>
            ))}
          </Stack>
          <Button size="small" sx={{ mt: 2.5 }} onClick={() => navigate('/schools')}>
            {t('View all client schools')}
          </Button>
        </Card>
      </Box>
    </>
  );
}
