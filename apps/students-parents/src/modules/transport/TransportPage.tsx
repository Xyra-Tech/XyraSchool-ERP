import React from 'react';
import { Box, Card, CardContent, Chip, Divider, Grid, Typography } from '@mui/material';
import {
  DirectionsBusOutlined as BusIcon,
  RouteOutlined as RouteIcon,
  PersonOutline as CrewIcon,
} from '@mui/icons-material';
import { usePortal } from '../../app/providers/PortalProvider';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
  useLanguage,
} from '@xyratech/shared-ui';

const InfoRow: React.FC<{ label: string; value?: React.ReactNode }> = ({ label, value }) => (
  <Box
    sx={{
      display: 'flex',
      justifyContent: 'space-between',
      py: 0.75,
      borderBottom: '1px solid #f1f5f9',
      '&:last-of-type': { borderBottom: 'none' },
    }}
  >
    <Typography variant="caption" color="#64748b">
      {label}
    </Typography>
    <Typography variant="body2" fontWeight={600} component="div">
      {value || '—'}
    </Typography>
  </Box>
);

export const TransportPage: React.FC = () => {
  const { user, bundle, bundleLoading, bundleError, refreshBundle } = usePortal();
  const { t } = useLanguage();

  if (bundleLoading && !bundle) return <LoadingState lines={2} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle) {
    return (
      <EmptyState
        title={t('No Transport Data Available')}
        description="No student record or bus route enrollment is linked to this account."
      />
    );
  }

  const { transport, student } = bundle;
  const isParent = user?.role === 'PARENT';

  if (!transport.enrolled) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Box>
          <Typography variant="h5">{t('Transport Information')} — {student.fullName}</Typography>
          <Typography variant="body2" color="text.secondary">
            Assigned school bus route, boarding stops, and crew contact
          </Typography>
        </Box>
        <EmptyState
          title={t('School Transport Not Availed')}
          description={`${student.fullName} is enrolled for Private Commute and does not have an assigned school bus route.`}
          icon={<BusIcon />}
        />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">{t('Transport Information')} — {student.fullName}</Typography>
        <Typography variant="body2" color="text.secondary">
          Assigned school bus route, pickup/drop schedule, and vehicle crew details
        </Typography>
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={7}>
          <Card sx={{ height: '100%' }}>
            <Box
              sx={{
                px: 2.5,
                py: 1.5,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <RouteIcon sx={{ color: '#0284c7' }} />
                <Typography variant="subtitle1" fontWeight={700}>
                  {t('Route & Stop Assignment')}
                </Typography>
              </Box>
              <Chip
                size="small"
                label={`Route ${transport.routeNumber}`}
                sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 700 }}
              />
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              <InfoRow label="Route Name" value={transport.routeName} />
              <InfoRow label="Route Number" value={transport.routeNumber} />
              <InfoRow label="Pickup Point" value={`${transport.pickupPoint} (${transport.pickupTime})`} />
              <InfoRow label="Drop Point" value={`${transport.dropPoint} (${transport.dropTime})`} />
              {isParent && transport.feeStatus && (
                <InfoRow
                  label="Transport Fee Status"
                  value={<StatusBadge status={transport.feeStatus} />}
                />
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <CrewIcon sx={{ color: '#0284c7' }} />
              <Typography variant="subtitle1" fontWeight={700}>
                Vehicle & Crew Details
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              <InfoRow label="Vehicle Registration" value={transport.vehicleNumber} />
              <InfoRow label="Driver Name" value={transport.driverName} />
              <InfoRow label="Driver Contact" value={transport.driverPhone} />
              <InfoRow label="Bus Attendant" value={transport.attendantName || 'Assigned'} />
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
