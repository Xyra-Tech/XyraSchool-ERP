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
} from '@xyratech/shared-ui';

export const PaymentHistoryPage: React.FC = () => {
  const { user, bundle, bundleLoading, bundleError, refreshBundle, notify } = usePortal();
  const [selectedReceipt, setSelectedReceipt] = useState<FeePaymentRecord | null>(null);

  if (user?.role !== 'PARENT') {
    return (
      <AccessDeniedState
        title="Parent-Only Payment History"
        message="Payment transactions and official fee receipts are restricted to authenticated Parent accounts."
      />
    );
  }

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle || !bundle.fees) {
    return (
      <EmptyState
        title="No Payment History Available"
        description="No verified payment records are associated with this account yet."
      />
    );
  }

  const { fees, student } = bundle;
  const cur = fees.currencySymbol;

  const handleDownloadReceipt = (tx: FeePaymentRecord) => {
    const text = [
      'XYRATECH PUBLIC ACADEMY — FEE RECEIPT',
      '======================================',
      `Receipt Number:   ${tx.receiptNumber}`,
      `Transaction ID:   ${tx.transactionId}`,
      `Date:             ${formatShortDate(tx.paymentDate)}`,
      `Student:          ${student.fullName} (${student.admissionNumber})`,
      `Class & Section:  ${student.className} - ${student.section}`,
      `Fee Description:  ${tx.feeType}`,
      `Amount Paid:      ${formatCurrencyINR(tx.amount, cur)}`,
      `Payment Method:   ${tx.method}`,
      `Verified By:      ${tx.verifiedBy}`,
      '======================================',
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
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
      label: 'Transaction ID',
      sortValue: (p) => p.transactionId,
      render: (p) => (
        <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
          {p.transactionId}
        </Typography>
      ),
    },
    { id: 'paymentDate', label: 'Date', sortValue: (p) => p.paymentDate, render: (p) => formatShortDate(p.paymentDate) },
    { id: 'feeType', label: 'Fee Type', render: (p) => <strong>{p.feeType}</strong> },
    { id: 'amount', label: 'Amount', align: 'right', sortValue: (p) => p.amount, render: (p) => <strong>{formatCurrencyINR(p.amount, cur)}</strong> },
    { id: 'method', label: 'Method', render: (p) => p.method },
    {
      id: 'receiptNumber',
      label: 'Receipt No.',
      render: (p) => (
        <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
          {p.receiptNumber}
        </Typography>
      ),
    },
    { id: 'status', label: 'Status', render: (p) => <StatusBadge status={p.status} /> },
    {
      id: 'actions',
      label: 'Receipt',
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
            View
          </Button>
          <Button
            size="small"
            startIcon={<DownloadIcon fontSize="small" />}
            onClick={(e) => {
              e.stopPropagation();
              handleDownloadReceipt(p);
            }}
          >
            Download
          </Button>
        </Box>
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">Payment History — {student.fullName}</Typography>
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
        <DialogTitle fontWeight={700}>Receipt — {selectedReceipt?.receiptNumber}</DialogTitle>
        <DialogContent dividers>
          {selectedReceipt && (
            <Grid container spacing={1.5}>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary" display="block">
                  Student
                </Typography>
                <Typography variant="body2" fontWeight={700}>
                  {student.fullName} ({student.admissionNumber})
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary" display="block">
                  Status
                </Typography>
                <StatusBadge status={selectedReceipt.status} />
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary" display="block">
                  Transaction ID
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {selectedReceipt.transactionId}
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary" display="block">
                  Payment Date
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {formatShortDate(selectedReceipt.paymentDate)}
                </Typography>
              </Grid>
              <Grid item xs={12}>
                <Divider sx={{ my: 0.75 }} />
                <Typography variant="caption" color="text.secondary" display="block">
                  Fee Category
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
                    Amount Paid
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
            Close
          </Button>
          <Button startIcon={<PrintIcon />} onClick={() => window.print()}>
            Print
          </Button>
          {selectedReceipt && (
            <Button
              variant="contained"
              startIcon={<DownloadIcon />}
              onClick={() => handleDownloadReceipt(selectedReceipt)}
              sx={{ bgcolor: '#0284c7' }}
            >
              Download Receipt
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
};
