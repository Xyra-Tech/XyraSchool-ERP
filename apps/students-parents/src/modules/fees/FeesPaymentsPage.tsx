import React from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  Grid,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import {
  AccountBalanceWalletOutlined as TotalIcon,
  CheckCircleOutline as PaidIcon,
  ErrorOutline as PendingIcon,
  EventNoteOutlined as DueIcon,
  ReceiptLongOutlined as HistoryIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { usePortal } from '../../app/providers/PortalProvider';
import { formatCurrencyINR, formatShortDate } from '@xyratech/shared-utils/portalDataset';
import {
  AccessDeniedState,
  EmptyState,
  ErrorState,
  LoadingState,
  MetricCard,
  StatusBadge,
  useLanguage,
} from '@xyratech/shared-ui';

export const FeesPaymentsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, bundle, bundleLoading, bundleError, refreshBundle } = usePortal();
  const { t } = useLanguage();

  if (user?.role !== 'PARENT') {
    return (
      <AccessDeniedState
        title={t('Parent-Only Financial Section')}
        message="Fee structures, balances, and payment records are restricted to authenticated Parent accounts."
      />
    );
  }

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle || !bundle.fees) {
    return (
      <EmptyState
        title={t('No Fee Schedule Available')}
        description="No active student record or fee schedule is linked to your account yet. When school administration admits or links your ward, fee breakdown and payment receipts will be accessible here."
      />
    );
  }

  const { fees, student } = bundle;
  const cur = fees.currencySymbol;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h5">{t('Fees & Payments')} — {student.fullName}</Typography>
          <Typography variant="body2" color="text.secondary">
            Annual fee structure, paid amounts, pending balances, and upcoming instalments
          </Typography>
        </Box>
        <Button
          variant="outlined"
          size="small"
          startIcon={<HistoryIcon />}
          onClick={() => navigate('/portal/parent/payment-history')}
        >
          {t('View Payment History & Receipts')}
        </Button>
      </Box>

      {!fees.paymentGatewayConfigured && (
        <Alert severity="info" sx={{ border: '1px solid #bae6fd' }}>
          <strong>Payment Notice:</strong> {fees.paymentGatewayNotice}
        </Alert>
      )}

      {/* Summary Cards */}
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Total Annual Fees')}
            value={formatCurrencyINR(fees.totalFees, cur)}
            subtext={`AY ${student.academicYear}`}
            icon={<TotalIcon fontSize="small" />}
            tone="neutral"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Paid Amount')}
            value={formatCurrencyINR(fees.paidFees, cur)}
            subtext={`${fees.payments.length} verified payments`}
            icon={<PaidIcon fontSize="small" />}
            tone="emerald"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Pending Balance')}
            value={formatCurrencyINR(fees.pendingBalance, cur)}
            subtext={fees.pendingBalance > 0 ? 'Balance due' : 'All dues settled'}
            icon={<PendingIcon fontSize="small" />}
            tone={fees.pendingBalance > 0 ? 'amber' : 'emerald'}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Next Due Date')}
            value={fees.nextDueDate ? formatShortDate(fees.nextDueDate) : 'None'}
            subtext={fees.pendingBalance > 0 ? 'Upcoming instalment' : 'No pending due'}
            icon={<DueIcon fontSize="small" />}
            tone="azure"
          />
        </Grid>
      </Grid>

      <Grid container spacing={2.5}>
        {/* Fee Structure Table */}
        <Grid item xs={12} lg={7}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                {t('Fee Structure Breakdown')}
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 0 }}>
              <TableContainer component={Paper} elevation={0} sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>{t('Category')}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Annual</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>{t('Paid')}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>{t('Pending')}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{t('Status')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {fees.feeStructure.map((item) => (
                      <TableRow key={item.id} hover>
                        <TableCell sx={{ fontWeight: 600 }}>
                          {item.category}
                          {item.dueDate ? (
                            <Typography variant="caption" display="block" color="text.secondary">
                              Due: {formatShortDate(item.dueDate)}
                            </Typography>
                          ) : null}
                        </TableCell>
                        <TableCell align="right">{formatCurrencyINR(item.annualAmount, cur)}</TableCell>
                        <TableCell align="right">{formatCurrencyINR(item.paidAmount, cur)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, color: item.pendingAmount > 0 ? '#b45309' : '#0f172a' }}>
                          {formatCurrencyINR(item.pendingAmount, cur)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={item.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Instalments */}
        <Grid item xs={12} lg={5}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Fee Instalment Schedule
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.25 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {fees.installments.map((inst) => (
                  <Box
                    key={inst.id}
                    sx={{
                      p: 1.5,
                      borderRadius: 2,
                      border: '1px solid #e2e8f0',
                      bgcolor: inst.status === 'Due' ? '#fffbeb' : '#f8fafc',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 1.5,
                    }}
                  >
                    <Box>
                      <Typography variant="body2" fontWeight={700}>
                        {inst.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Due Date: {formatShortDate(inst.dueDate)}
                      </Typography>
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="body2" fontWeight={700} sx={{ mb: 0.25 }}>
                        {formatCurrencyINR(inst.amount, cur)}
                      </Typography>
                      <StatusBadge status={inst.status} />
                    </Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
