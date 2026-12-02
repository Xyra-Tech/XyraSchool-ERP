import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  Typography,
} from '@mui/material';
import {
  ReceiptLongOutlined as ReceiptIcon,
  DownloadOutlined as DownloadIcon,
  PrintOutlined as PrintIcon,
} from '@mui/icons-material';
import { usePortal } from '../../app/providers/PortalProvider';
import { formatCurrencyINR, formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { FeePaymentRecord } from '@xyratech/shared-types/portal';
import {
  AccessDeniedState,
  EmptyState,
  ErrorState,
  LoadingState,
  PortalDataTable,
  StatusBadge,
  TableColumn,
  useLanguage,
} from '@xyratech/shared-ui';

export const PaymentHistoryPage: React.FC = () => {
  const { user, bundle, bundleLoading, bundleError, refreshBundle, notify, schoolContext } = usePortal();
  const { t, formatDate } = useLanguage();
  const [selectedReceipt, setSelectedReceipt] = useState<FeePaymentRecord | null>(null);

  if (user?.role !== 'PARENT') {
    return (
      <AccessDeniedState
        title={t('Parent-Only Payment History')}
        message="Payment transactions and official fee receipts are restricted to authenticated Parent accounts."
      />
    );
  }

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle || !bundle.fees) {
    return (
      <EmptyState
        title={t('No Payment History Available')}
        description="No verified payment records are associated with this account yet."
      />
    );
  }

  const { fees, student } = bundle;
  const cur = fees.currencySymbol;
  const schoolName = schoolContext?.branding?.displayName || user.schoolName || 'School';
  const schoolAddress = [
    schoolContext?.branding?.addressLine,
    schoolContext?.branding?.city,
    schoolContext?.branding?.state,
  ]
    .filter(Boolean)
    .join(', ');

  const handleDownloadReceipt = (tx: FeePaymentRecord) => {
    const text = [
      `${schoolName.toUpperCase()} — ${t('FEE RECEIPT')}`,
      ...(schoolAddress ? [schoolAddress] : []),
      ...(schoolContext?.branding?.phone ? [`Tel: ${schoolContext.branding.phone}`] : []),
      '======================================',
      `${t('Receipt Number')}:   ${tx.receiptNumber}`,
      `${t('Transaction ID')}:   ${tx.transactionId}`,
      `${t('Payment Date')}:     ${formatDate(tx.paymentDate)}`,
      `${t('Student')}:          ${student.fullName} (${student.admissionNumber})`,
      `${t('Class')} & ${t('Section')}: ${student.className} - ${student.section}`,
      `${t('Fee Category')}:     ${tx.feeType}`,
      `${t('Amount Paid')}:      ${formatCurrencyINR(tx.amount, cur)}`,
      `${t('Method')}:           ${tx.method}`,
      `Verified By:      ${tx.verifiedBy}`,
      '======================================',
      schoolContext?.branding?.platformAttribution || 'Powered by XyraTech School ERP',
    ].join('\n');

    const blob = new Blob([`\uFEFF${text}`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tx.receiptNumber}_${student.admissionNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Downloaded receipt ${tx.receiptNumber}.`, 'success');
  };

  const columns: TableColumn<FeePaymentRecord>[] = [
    {
      id: 'transactionId',
      label: t('Transaction ID'),
      sortValue: (p) => p.transactionId,
      render: (p) => (
        <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
          {p.transactionId}
        </Typography>
      ),
    },
    { id: 'paymentDate', label: t('Date'), sortValue: (p) => p.paymentDate, render: (p) => formatShortDate(p.paymentDate) },
    { id: 'feeType', label: t('Fee Type'), render: (p) => <strong>{p.feeType}</strong> },
    { id: 'amount', label: t('Amount'), align: 'right', sortValue: (p) => p.amount, render: (p) => <strong>{formatCurrencyINR(p.amount, cur)}</strong> },
    { id: 'method', label: t('Method'), render: (p) => p.method },
    {
      id: 'receiptNumber',
      label: t('Receipt No.'),
      render: (p) => (
        <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
          {p.receiptNumber}
        </Typography>
      ),
    },
    { id: 'status', label: t('Status'), render: (p) => <StatusBadge status={p.status} /> },
    {
      id: 'actions',
      label: t('Receipt'),
      align: 'right',
      render: (p) => (
        <Box sx={{ display: 'inline-flex', gap: 0.75 }}>
          <Button
            size="small"
            startIcon={<ReceiptIcon fontSize="small" />}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedReceipt(p);
            }}
          >
            {t('View')}
          </Button>
          <Button
            size="small"
            startIcon={<DownloadIcon fontSize="small" />}
            onClick={(e) => {
              e.stopPropagation();
              handleDownloadReceipt(p);
            }}
          >
            {t('Download')}
          </Button>
        </Box>
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">{t('Payment History')} — {student.fullName}</Typography>
        <Typography variant="body2" color="text.secondary">
          Complete fee payment transactions and downloadable official receipts
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <PortalDataTable
            rows={fees.payments}
            columns={columns}
            getRowId={(p) => p.id}
            searchPlaceholder="Search receipt, transaction ID, or fee type..."
            searchText={(p) => `${p.transactionId} ${p.receiptNumber} ${p.feeType} ${p.method}`}
          />
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selectedReceipt)}
        onClose={() => setSelectedReceipt(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle fontWeight={700}>
          {schoolName} — {t('Receipt')} {selectedReceipt?.receiptNumber}
        </DialogTitle>
        <DialogContent dividers>
          {selectedReceipt && (
            <Grid container spacing={1.5}>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary" display="block">
                  {t('Students')}
                </Typography>
                <Typography variant="body2" fontWeight={700}>
                  {student.fullName} ({student.admissionNumber})
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary" display="block">
                  {t('Status')}
                </Typography>
                <StatusBadge status={selectedReceipt.status} />
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary" display="block">
                  {t('Transaction ID')}
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {selectedReceipt.transactionId}
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary" display="block">
                  {t('Payment Date')}
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {formatShortDate(selectedReceipt.paymentDate)}
                </Typography>
              </Grid>
              <Grid item xs={12}>
                <Divider sx={{ my: 0.75 }} />
                <Typography variant="caption" color="text.secondary" display="block">
                  {t('Fee Category')}
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {selectedReceipt.feeType} ({selectedReceipt.method})
                </Typography>
              </Grid>
              <Grid item xs={12}>
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: 1.5,
                    bgcolor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={700}>
                    {t('Amount Paid')}
                  </Typography>
                  <Typography variant="h6" fontWeight={700} color="#065f46">
                    {formatCurrencyINR(selectedReceipt.amount, cur)}
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button onClick={() => setSelectedReceipt(null)} color="inherit">
            {t('Close')}
          </Button>
          <Button startIcon={<PrintIcon />} onClick={() => window.print()}>
            {t('Print')}
          </Button>
          {selectedReceipt && (
            <Button
              variant="contained"
              startIcon={<DownloadIcon />}
              onClick={() => handleDownloadReceipt(selectedReceipt)}
              sx={{ bgcolor: schoolContext?.branding?.primaryColor || '#0284c7' }}
            >
              {t('Download Receipt')}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
};
