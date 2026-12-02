import React from 'react';
import { Box, Card, Chip, Stack, Typography } from '@mui/material';
import { useLanguage } from '@xyratech/shared-ui';
import type { SchoolStatus } from '../types';

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      justifyContent="space-between"
      alignItems={{ xs: 'flex-start', sm: 'center' }}
      spacing={2}
      sx={{ mb: 3 }}
    >
      <Box>
        <Typography variant="h4" sx={{ fontSize: { xs: 24, md: 28 } }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.6 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {action}
    </Stack>
  );
}

const STATUS_STYLES: Record<string, { bg: string; color: string; label: string }> = {
  ACTIVE: { bg: '#e7f8f0', color: '#047857', label: 'Active' },
  PENDING_ACTIVATION: { bg: '#fef4e2', color: '#b45309', label: 'Pending activation' },
  PROVISIONING: { bg: '#e8f1ff', color: '#1d4ed8', label: 'Provisioning' },
  SUSPENDED: { bg: '#fdecec', color: '#b91c1c', label: 'Suspended' },
  ARCHIVED: { bg: '#eef1f6', color: '#556070', label: 'Archived' },
  TRIAL: { bg: '#eef2ff', color: '#4338ca', label: 'Trial' },
  EXPIRED: { bg: '#fdecec', color: '#b91c1c', label: 'Expired' },
  PENDING: { bg: '#fef4e2', color: '#b45309', label: 'Pending' },
  ACCEPTED: { bg: '#e7f8f0', color: '#047857', label: 'Accepted' },
  REVOKED: { bg: '#eef1f6', color: '#556070', label: 'Revoked' },
  SUCCESS: { bg: '#e7f8f0', color: '#047857', label: 'Success' },
  FAILURE: { bg: '#fdecec', color: '#b91c1c', label: 'Failure' },
  CANCELLED: { bg: '#eef1f6', color: '#556070', label: 'Cancelled' },
};

export function StatusChip({ status }: { status: SchoolStatus | string }) {
  const { t } = useLanguage();
  const style = STATUS_STYLES[status] || { bg: '#eef1f6', color: '#556070', label: status };
  return (
    <Chip
      size="small"
      label={t(style.label)}
      sx={{ bgcolor: style.bg, color: style.color, fontWeight: 600, fontSize: 12 }}
    />
  );
}

export function StatCard({
  label,
  value,
  hint,
  accent = '#2563eb',
  icon,
}: {
  label: string;
  value: number | string;
  hint?: string;
  accent?: string;
  icon?: React.ReactNode;
}) {
  return (
    <Card sx={{ p: 2.5, height: '100%' }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
        <Box>
          <Typography variant="caption" sx={{ color: '#6b7a90', fontWeight: 600, letterSpacing: 0.4 }}>
            {label.toUpperCase()}
          </Typography>
          <Typography variant="h4" sx={{ mt: 0.8, fontSize: 30 }}>
            {value}
          </Typography>
          {hint && (
            <Typography variant="caption" color="text.secondary">
              {hint}
            </Typography>
          )}
        </Box>
        {icon && (
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 2,
              display: 'grid',
              placeItems: 'center',
              color: accent,
              bgcolor: `${accent}14`,
            }}
          >
            {icon}
          </Box>
        )}
      </Stack>
    </Card>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <Box sx={{ py: 7, textAlign: 'center' }}>
      <Typography variant="subtitle1">{title}</Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.7 }}>
          {description}
        </Typography>
      )}
    </Box>
  );
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const locale = typeof document !== 'undefined' && document.documentElement.lang === 'ta' ? 'ta-IN' : 'en-IN';
  return new Date(value).toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const locale = typeof document !== 'undefined' && document.documentElement.lang === 'ta' ? 'ta-IN' : 'en-IN';
  return new Date(value).toLocaleString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function actionLabel(action: string): string {
  return action
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
