import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppBar,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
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
  Toolbar,
  Typography,
} from '@mui/material';
import {
  AccountBalanceOutlined as TrustIcon,
  CheckCircleOutline as ApproveIcon,
  ExitToApp as LogoutIcon,
  KeyboardReturnOutlined as RejectIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { staffApi } from '@xyratech/api-client/staff';
import { ManagementPayrollWorkspaceBundle, MonthlyPayrollRun } from '@xyratech/shared-types/staff';
import { formatCurrencyINR, formatDateTime } from '@xyratech/shared-utils/portalDataset';
import { ErrorState, LoadingState, MetricCard, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const ManagementPayrollPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, signOut, notify } = useStaff();
  const [data, setData] = useState<ManagementPayrollWorkspaceBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fyFilter, setFyFilter] = useState('ALL');
  const [rejectTarget, setRejectTarget] = useState<MonthlyPayrollRun | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await staffApi.getManagementPayrollWorkspace());
    } catch (err: any) {
      setError(err?.message || 'Management / Correspondent authority required');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  const handleApprove = async (runId: string) => {
    try {
      await staffApi.decideManagementPayroll(runId, 'Approve');
      notify('Final Management approval granted! Authorized Finance Personnel may now disburse salaries.', 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Approval failed', 'error');
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await staffApi.decideManagementPayroll(rejectTarget.id, 'Reject', rejectReason.trim());
      notify('Payroll cycle returned to Payroll Administrator for correction.', 'warning');
      setRejectTarget(null);
      setRejectReason('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Rejection failed', 'error');
    }
  };

  const filteredRuns = (data?.allRuns || []).filter(
    (r) => fyFilter === 'ALL' || r.financialYear === fyFilter
  );

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f8fafc' }}>
      <AppBar position="sticky" elevation={0} sx={{ bgcolor: '#ffffff', color: '#0f172a', borderBottom: '1px solid #e2e8f0' }}>
        <Toolbar sx={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 38, height: 38, borderRadius: 2, bgcolor: '#4c1d95', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrustIcon fontSize="small" />
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={700} lineHeight={1.2}>
                Management / Correspondent — Final Payroll Approval Workspace
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {user.schoolName} • Restricted Final Approval Authority (Non-Admin Portal)
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Chip size="small" label={`${user.fullName} (${user.role})`} sx={{ bgcolor: '#ede9fe', color: '#4c1d95', fontWeight: 700 }} />
            <Button
              size="small"
              variant="outlined"
              startIcon={<LogoutIcon />}
              onClick={async () => {
                await signOut();
                navigate('/staff/login', { replace: true });
              }}
            >
              Sign Out
            </Button>
          </Box>
        </Toolbar>
      </AppBar>

      <Box sx={{ maxWidth: 1280, mx: 'auto', p: { xs: 2, md: 3.5 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
        {loading && !data ? (
          <LoadingState lines={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : data ? (
          <>
            <Card sx={{ borderTop: '4px solid #4c1d95' }}>
              <CardContent sx={{ p: 3, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Avatar sx={{ width: 56, height: 56, bgcolor: '#4c1d95', color: '#ffffff', fontWeight: 700 }}>
                    {user.fullName.split(' ').slice(0, 2).map((s) => s[0]).join('')}
                  </Avatar>
                  <Box>
                    <Typography variant="h5">Welcome, {user.fullName}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {user.designation} • Final Authority over Monthly Payroll Approval after Principal Verification
                    </Typography>
                  </Box>
                </Box>
                <Chip color="secondary" variant="outlined" label={`Pending Final Decisions: ${data.pendingApprovalRuns.length}`} />
              </CardContent>
            </Card>

            <Alert severity="info" variant="outlined">
              This restricted workspace covers <strong>Final Monthly Payroll Approval, Department Cost Review & Historical FY Audits</strong> only. Student records, marks, and payroll disbursement execution remain strictly separated.
            </Alert>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={4}>
                <MetricCard
                  label="Awaiting Final Approval"
                  value={data.pendingApprovalRuns.length}
                  subtext="Principal-verified cycles"
                  icon={<ApproveIcon />}
                  tone={data.pendingApprovalRuns.length > 0 ? 'amber' : 'emerald'}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <MetricCard
                  label="Monthly Net Outlay"
                  value={formatCurrencyINR((data.pendingApprovalRuns[0] || data.allRuns[0])?.totalNet || 0)}
                  subtext={(data.pendingApprovalRuns[0] || data.allRuns[0])?.monthLabel || 'Current Cycle'}
                  icon={<TrustIcon />}
                  tone="azure"
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <MetricCard
                  label="Historical Cycles Stored"
                  value={data.allRuns.length}
                  subtext="Multi-FY archive"
                  icon={<TrustIcon />}
                  tone="neutral"
                />
              </Grid>
            </Grid>

            {/* Pending Final Approval Cycles */}
            {data.pendingApprovalRuns.map((run) => (
              <Card key={run.id} sx={{ borderLeft: '4px solid #f59e0b' }}>
                <Box sx={{ px: 2.5, py: 2, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
                  <Box>
                    <Typography variant="h6" fontWeight={700}>
                      Pending Final Approval: {run.monthLabel} ({run.financialYear})
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Prepared by {run.preparedBy} • Verified by {run.principalReviewedBy} ({formatDateTime(run.principalReviewedAt)})
                    </Typography>
                    {run.principalRemarks && (
                      <Typography variant="body2" color="#0369a1" sx={{ mt: 0.5 }}>
                        Principal Verification Note: &ldquo;{run.principalRemarks}&rdquo;
                      </Typography>
                    )}
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1.25 }}>
                    <Button
                      variant="contained"
                      color="success"
                      startIcon={<ApproveIcon />}
                      onClick={() => handleApprove(run.id)}
                    >
                      Approve Final Payroll
                    </Button>
                    <Button
                      variant="outlined"
                      color="warning"
                      startIcon={<RejectIcon />}
                      onClick={() => setRejectTarget(run)}
                    >
                      Reject & Return
                    </Button>
                  </Box>
                </Box>
                <Divider />
                <TableContainer>
                  <Table size="small">
                    <TableHead sx={{ bgcolor: '#f8fafc' }}>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600 }}>Employee</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Department</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="right">Gross Salary</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="right">Deductions</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="right">Net Payable</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {run.items.map((item) => (
                        <TableRow key={item.employeeId} hover>
                          <TableCell sx={{ fontWeight: 600 }}>{item.fullName} ({item.employeeId})</TableCell>
                          <TableCell>{item.department}</TableCell>
                          <TableCell align="right">{formatCurrencyINR(item.grossSalary)}</TableCell>
                          <TableCell align="right">{formatCurrencyINR(item.deductionsTotal + item.otherDeduction)}</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700 }}>{formatCurrencyINR(item.netSalary)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Card>
            ))}

            {/* Department Summary & FY Historical Ledger */}
            <Grid container spacing={2.5}>
              <Grid item xs={12} md={5}>
                <Card sx={{ height: '100%' }}>
                  <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Department Monthly Payroll Summary</Typography></Box>
                  <Divider />
                  <TableContainer>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: '#f8fafc' }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 600 }}>Department</TableCell>
                          <TableCell sx={{ fontWeight: 600 }} align="right">Staff</TableCell>
                          <TableCell sx={{ fontWeight: 600 }} align="right">Net Cost</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {data.departmentCostSummary.map((d) => (
                          <TableRow key={d.department} hover>
                            <TableCell sx={{ fontWeight: 600 }}>{d.department}</TableCell>
                            <TableCell align="right">{d.headcount}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700 }}>{formatCurrencyINR(d.netTotal)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Card>
              </Grid>

              <Grid item xs={12} md={7}>
                <Card sx={{ height: '100%' }}>
                  <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="subtitle1" fontWeight={700}>Historical Financial Year Payroll Archive</Typography>
                    <TextField select size="small" value={fyFilter} onChange={(e) => setFyFilter(e.target.value)} sx={{ width: 150 }}>
                      <MenuItem value="ALL">All FYs</MenuItem>
                      <MenuItem value="FY 2026-27">FY 2026-27</MenuItem>
                      <MenuItem value="FY 2025-26">FY 2025-26</MenuItem>
                    </TextField>
                  </Box>
                  <Divider />
                  <TableContainer>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: '#f8fafc' }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 600 }}>FY</TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>Month</TableCell>
                          <TableCell sx={{ fontWeight: 600 }} align="right">Net Outlay</TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {filteredRuns.map((r) => (
                          <TableRow key={r.id} hover>
                            <TableCell>{r.financialYear}</TableCell>
                            <TableCell sx={{ fontWeight: 600 }}>{r.monthLabel}</TableCell>
                            <TableCell align="right">{formatCurrencyINR(r.totalNet)}</TableCell>
                            <TableCell><StatusBadge status={r.status} /></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Card>
              </Grid>
            </Grid>
          </>
        ) : null}
      </Box>

      {/* Reject & Return Modal */}
      <Dialog open={Boolean(rejectTarget)} onClose={() => setRejectTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Reject & Return Monthly Payroll</DialogTitle>
        <Box component="form" onSubmit={handleRejectSubmit}>
          <DialogContent dividers>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Returning <strong>{rejectTarget?.monthLabel}</strong> to the Payroll Administrator for correction:
            </Typography>
            <TextField
              label="Mandatory Reason for Rejection"
              size="small"
              fullWidth
              multiline
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button type="submit" variant="contained" color="warning">Confirm Return</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
};
