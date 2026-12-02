import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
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
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import {
  PaymentOutlined as PayIcon,
  DiscountOutlined as DiscountIcon,
  WorkspacePremiumOutlined as CertIcon,
} from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import {
  FeeLedgerRow,
  LibraryBookRecord,
  SchoolCertificateRecord,
  TransportRouteRecord,
} from '@xyratech/shared-types/staff';
import { formatCurrencyINR } from '@xyratech/shared-utils/portalDataset';
import { AccessDeniedState, ErrorState, LoadingState, MetricCard, StatusBadge, useLanguage } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const AdminFeesAndOpsPage: React.FC<{ mode: 'fees' | 'operations' }> = ({ mode }) => {
  const { user, notify } = useStaff();
  const { t } = useLanguage();
  const [ledgers, setLedgers] = useState<FeeLedgerRow[]>([]);
  const [ops, setOps] = useState<{
    transportRoutes: TransportRouteRecord[];
    libraryCatalog: LibraryBookRecord[];
    certificates: SchoolCertificateRecord[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Payment & Concession Dialogs
  const [payTarget, setPayTarget] = useState<FeeLedgerRow | null>(null);
  const [payAmount, setPayAmount] = useState(5000);
  const [payMethod, setPayMethod] = useState('Online Bank Transfer / UPI');

  const [concTarget, setConcTarget] = useState<FeeLedgerRow | null>(null);
  const [concAmount, setConcAmount] = useState(3000);
  const [concReason, setConcReason] = useState('');

  // Certificate Modal
  const [certOpen, setCertOpen] = useState(false);
  const [certStudentId, setCertStudentId] = useState('STU2026001');
  const [certType, setCertType] = useState<SchoolCertificateRecord['certificateType']>('Bonafide Certificate');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (mode === 'fees') {
        setLedgers(await staffApi.getAdminFees());
      } else {
        setOps(await staffApi.getAdminOperations());
      }
    } catch (err: any) {
      setError(err?.message || 'Permission required');
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  if (mode === 'fees' && !user?.permissions.canManageFees && !user?.permissions.canApplyFeeDiscounts && user?.role !== 'PRINCIPAL') {
    return (
      <AccessDeniedState
        title="Fees & Finance Restricted"
        message={`Your designation (${user?.permissions.adminDesignation || user?.designation}) does not have Accountant / Finance Desk access.`}
      />
    );
  }
  if (mode === 'operations' && !user?.permissions.canManageOperations && user?.role !== 'PRINCIPAL') {
    return (
      <AccessDeniedState
        title="Operations Module Restricted"
        message={`Your designation (${user?.permissions.adminDesignation || user?.designation}) does not include Transport, Library & Certificates operations.`}
      />
    );
  }

  if (loading && ledgers.length === 0 && !ops) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  if (mode === 'fees') {
    const totalExpected = ledgers.reduce((s, r) => s + r.totalFees, 0);
    const totalPaid = ledgers.reduce((s, r) => s + r.paidFees, 0);
    const totalPending = ledgers.reduce((s, r) => s + r.pendingBalance, 0);

    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Box>
          <Typography variant="h5">{t('Fees & Finance Administration')}</Typography>
          <Typography variant="body2" color="text.secondary">
            Manage central student fee ledgers, generate official receipts synced to Parent Portal, and process fee concessions
          </Typography>
        </Box>

        <Alert severity="info" variant="outlined">
          Discounts up to <strong>₹5,000</strong> apply immediately. Fee concessions above <strong>₹5,000</strong> automatically queue to the <strong>Principal Approvals Hub</strong>.
        </Alert>

        <Grid container spacing={2}>
          <Grid item xs={12} sm={4}><MetricCard label={t('Total Annual Receivable')} value={formatCurrencyINR(totalExpected)} subtext="Central fee structure" icon={<PayIcon />} tone="azure" /></Grid>
          <Grid item xs={12} sm={4}><MetricCard label={t('Collected Revenue')} value={formatCurrencyINR(totalPaid)} subtext="Verified receipts" icon={<PayIcon />} tone="emerald" /></Grid>
          <Grid item xs={12} sm={4}><MetricCard label={t('Outstanding Balance')} value={formatCurrencyINR(totalPending)} subtext="Pending installments" icon={<DiscountIcon />} tone={totalPending > 0 ? 'amber' : 'emerald'} /></Grid>
        </Grid>

        <Card>
          <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Student Fee Ledgers ({ledgers.length})</Typography></Box>
          <Divider />
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>{t('Student')}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{t('Class')}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} align="right">{t('Total')}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} align="right">{t('Paid')}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} align="right">Balance</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{t('Status')}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} align="right">{t('Actions')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {ledgers.map((r) => (
                  <TableRow key={r.studentId} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>{r.fullName}</Typography>
                      <Typography variant="caption" color="text.secondary">{r.studentId} • {t('Guardian')}: {r.parentName}</Typography>
                    </TableCell>
                    <TableCell>{r.classLabel}</TableCell>
                    <TableCell align="right">{formatCurrencyINR(r.totalFees)}</TableCell>
                    <TableCell align="right" sx={{ color: '#059669', fontWeight: 600 }}>{formatCurrencyINR(r.paidFees)}</TableCell>
                    <TableCell align="right" sx={{ color: r.pendingBalance > 0 ? '#d97706' : '#059669', fontWeight: 700 }}>{formatCurrencyINR(r.pendingBalance)}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell align="right">
                      {user?.role === 'ADMINISTRATIVE_STAFF' && (
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.75 }}>
                          {r.pendingBalance > 0 && user.permissions.canManageFees && (
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => {
                                setPayTarget(r);
                                setPayAmount(Math.min(5000, r.pendingBalance));
                              }}
                              sx={{ bgcolor: '#0f766e' }}
                            >
                              {t('Collect Fee')}
                            </Button>
                          )}
                          {r.pendingBalance > 0 && user.permissions.canApplyFeeDiscounts && (
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => {
                                setConcTarget(r);
                                setConcReason('');
                              }}
                            >
                              {t('Concession')}
                            </Button>
                          )}
                        </Box>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>

        {/* Collect Fee Modal */}
        <Dialog open={Boolean(payTarget)} onClose={() => setPayTarget(null)} maxWidth="xs" fullWidth>
          <DialogTitle fontWeight={700}>Record Payment & Issue Receipt</DialogTitle>
          <Box
            component="form"
            onSubmit={async (e: React.FormEvent) => {
              e.preventDefault();
              if (!payTarget) return;
              try {
                const res = await staffApi.recordFeePayment(payTarget.studentId, {
                  amount: Number(payAmount),
                  method: payMethod,
                  feeType: 'Term Tuition Installment',
                });
                notify(`Receipt ${res.receiptNumber} generated & synced to Parent Portal.`, 'success');
                setPayTarget(null);
                await load();
              } catch (err: any) {
                notify(err?.message || 'Payment failed', 'error');
              }
            }}
          >
            <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Typography variant="body2"><strong>{payTarget?.fullName}</strong> • Pending: {formatCurrencyINR(payTarget?.pendingBalance || 0)}</Typography>
              <TextField label="Payment Amount (₹)" type="number" size="small" required value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} />
              <TextField select label="Payment Method" size="small" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                <MenuItem value="Online Bank Transfer / UPI">Online Bank Transfer / UPI</MenuItem>
                <MenuItem value="Demand Draft / Cheque">Demand Draft / Cheque</MenuItem>
                <MenuItem value="POS Card Desk">POS Card Desk</MenuItem>
              </TextField>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setPayTarget(null)}>Cancel</Button>
              <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>Confirm & Issue Receipt</Button>
            </DialogActions>
          </Box>
        </Dialog>

        {/* Concession Modal */}
        <Dialog open={Boolean(concTarget)} onClose={() => setConcTarget(null)} maxWidth="xs" fullWidth>
          <DialogTitle fontWeight={700}>Apply / Request Fee Concession</DialogTitle>
          <Box
            component="form"
            onSubmit={async (e: React.FormEvent) => {
              e.preventDefault();
              if (!concTarget) return;
              try {
                const res = await staffApi.applyFeeConcession(concTarget.studentId, {
                  amount: Number(concAmount),
                  reason: concReason,
                });
                notify(
                  res?.pendingPrincipalApproval
                    ? 'Concession exceeds ₹5,000 threshold — routed to Principal Approval Hub.'
                    : 'Fee concession applied immediately.',
                  'success'
                );
                setConcTarget(null);
                await load();
              } catch (err: any) {
                notify(err?.message || 'Failed', 'error');
              }
            }}
          >
            <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Typography variant="body2"><strong>{concTarget?.fullName}</strong></Typography>
              <TextField label="Concession Amount (₹)" type="number" size="small" required value={concAmount} onChange={(e) => setConcAmount(Number(e.target.value))} />
              <TextField label="Justification (Min 5 chars)" size="small" multiline rows={2} required value={concReason} onChange={(e) => setConcReason(e.target.value)} />
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setConcTarget(null)}>Cancel</Button>
              <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>Submit Concession</Button>
            </DialogActions>
          </Box>
        </Dialog>
      </Box>
    );
  }

  // Operations Mode
  if (!ops) return null;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">School Operations — Transport, Library & Certificates</Typography>
          <Typography variant="body2" color="text.secondary">
            Administer campus routes, central library catalog & official student certificates
          </Typography>
        </Box>
        {user?.role === 'ADMINISTRATIVE_STAFF' && (
          <Button variant="contained" startIcon={<CertIcon />} onClick={() => setCertOpen(true)} sx={{ bgcolor: '#0f766e' }}>
            Issue Certificate
          </Button>
        )}
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Transport Fleet Routes ({ops.transportRoutes.length})</Typography></Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {ops.transportRoutes.map((t) => (
                <Box key={t.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                  <Typography variant="subtitle2" fontWeight={700}>{t.routeNumber} — {t.routeName}</Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {t.vehicleNumber} • Driver: {t.driverName} ({t.driverPhone}) • {t.assignedStudents}/{t.capacity} seats
                  </Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Issued Student Certificates ({ops.certificates.length})</Typography></Box>
            <Divider />
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Cert #</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Student</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {ops.certificates.map((c) => (
                    <TableRow key={c.id} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{c.certificateNumber}</TableCell>
                      <TableCell>{c.certificateType}</TableCell>
                      <TableCell>{c.studentName} ({c.classLabel})</TableCell>
                      <TableCell><StatusBadge status={c.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>
      </Grid>

      <Dialog open={certOpen} onClose={() => setCertOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Issue Official Student Certificate</DialogTitle>
        <Box
          component="form"
          onSubmit={async (e: React.FormEvent) => {
            e.preventDefault();
            try {
              const res = await staffApi.issueCertificate({ studentId: certStudentId, certificateType: certType });
              notify(`Issued ${res.certificateNumber} (${res.certificateType}).`, 'success');
              setCertOpen(false);
              await load();
            } catch (err: any) {
              notify(err?.message || 'Certificate issuance failed', 'error');
            }
          }}
        >
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <TextField label="Student ID" size="small" required value={certStudentId} onChange={(e) => setCertStudentId(e.target.value)} />
            <TextField select label="Certificate Type" size="small" value={certType} onChange={(e) => setCertType(e.target.value as any)}>
              {['Bonafide Certificate', 'Transfer Certificate', 'Fee Clearance', 'Study Certificate'].map((t) => (
                <MenuItem key={t} value={t}>{t}</MenuItem>
              ))}
            </TextField>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCertOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>Generate Certificate</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
};
