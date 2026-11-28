import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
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
  Step,
  StepLabel,
  Stepper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  AddOutlined as AddIcon,
  PaidOutlined as PayIcon,
  ReceiptLongOutlined as SlipIcon,
  SendOutlined as SubmitIcon,
} from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import {
  EmployeeCompensationStructure,
  HrPayrollWorkspaceBundle,
  MonthlyPayrollRun,
  PayrollRunItem,
} from '@xyratech/shared-types/staff';
import { formatCurrencyINR } from '@xyratech/shared-utils/portalDataset';
import { AccessDeniedState, ErrorState, LoadingState, MetricCard, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

const PAYROLL_STAGES = [
  '1. Payroll Admin Prep',
  '2. Principal Verification',
  '3. Management Final Approval',
  '4. Authorized Finance Payment',
];

function getActiveStep(status: MonthlyPayrollRun['status']): number {
  if (status === 'Draft' || status === 'Rejected / Returned') return 0;
  if (status === 'Submitted for Principal Review') return 1;
  if (status === 'Reviewed by Principal') return 2;
  if (status === 'Approved for Payment') return 3;
  return 4;
}

export const AdminHrAndPayrollPage: React.FC<{ initialMode: 'hr' | 'payroll' }> = ({ initialMode }) => {
  const { user, notify } = useStaff();
  const [data, setData] = useState<HrPayrollWorkspaceBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<number>(initialMode === 'hr' ? 0 : 1);
  const [fyFilter, setFyFilter] = useState<string>('ALL');

  // HR Modals
  const [recOpen, setRecOpen] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recDept, setRecDept] = useState('Mathematics');
  const [recDesig, setRecDesig] = useState('Subject Teacher');
  const [recDate, setRecDate] = useState('2027-01-10');

  const [empEdit, setEmpEdit] = useState<any | null>(null);
  const [empDesig, setEmpDesig] = useState('');
  const [empDept, setEmpDept] = useState('');
  const [empStatus, setEmpStatus] = useState('Active');

  // Payroll Modals
  const [compEdit, setCompEdit] = useState<EmployeeCompensationStructure | null>(null);
  const [basicSal, setBasicSal] = useState(40000);
  const [hra, setHra] = useState(12000);
  const [da, setDa] = useState(6000);
  const [specAll, setSpecAll] = useState(2500);
  const [pfDed, setPfDed] = useState(4800);
  const [tdsDed, setTdsDed] = useState(1200);

  const [newRunOpen, setNewRunOpen] = useState(false);
  const [newFy, setNewFy] = useState('FY 2026-27');
  const [newMonthLabel, setNewMonthLabel] = useState('December 2026');
  const [newMonthKey, setNewMonthKey] = useState('2026-12');

  const [selectedRun, setSelectedRun] = useState<MonthlyPayrollRun | null>(null);
  const [adjItem, setAdjItem] = useState<PayrollRunItem | null>(null);
  const [bonusAmt, setBonusAmt] = useState(0);
  const [otherDedAmt, setOtherDedAmt] = useState(0);

  useEffect(() => {
    setTab(initialMode === 'hr' ? 0 : 1);
  }, [initialMode]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ws = await staffApi.getHrPayrollWorkspace();
      setData(ws);
      setSelectedRun((prev) => {
        if (prev) {
          const updated = ws.payrollRuns.find((r) => r.id === prev.id);
          if (updated) return updated;
        }
        return ws.payrollRuns[0] || null;
      });
    } catch (err: any) {
      setError(err?.message || 'HR & Payroll permission required');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const p = user?.permissions;
  const hasAny =
    user?.role === 'PRINCIPAL' ||
    Boolean(p?.canManageHr || p?.canPreparePayroll || p?.canProcessSalaryPayments);

  if (!hasAny) {
    return (
      <AccessDeniedState
        title="HR & Payroll Module Restricted"
        message={`Your designation (${p?.adminDesignation || user?.designation}) is not authorized for HR Operations or Monthly Payroll Processing.`}
      />
    );
  }

  if (loading && !data) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data || !user) return null;

  const canHr = user.role === 'PRINCIPAL' || Boolean(p?.canManageHr);
  const canPrep = user.role === 'ADMINISTRATIVE_STAFF' && Boolean(p?.canPreparePayroll);
  const canPay = user.role === 'ADMINISTRATIVE_STAFF' && Boolean(p?.canProcessSalaryPayments);
  const canViewComp =
    user.role === 'PRINCIPAL' || Boolean(p?.canPreparePayroll || p?.canProcessSalaryPayments);

  const visibleRuns = data.payrollRuns.filter(
    (r) => fyFilter === 'ALL' || r.financialYear === fyFilter
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">HR & Payroll Administration</Typography>
          <Typography variant="body2" color="text.secondary">
            Employee records, recruitment, attendance/leave, salary structures, payroll workflow & approved payslips
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {canHr && (
            <Chip size="small" color="primary" variant="outlined" label="HR Authorized" />
          )}
          {canPrep && (
            <Chip size="small" color="info" variant="outlined" label="Payroll Prep Authorized" />
          )}
          {canPay && (
            <Chip size="small" color="success" variant="outlined" label="Finance Payment Authorized" />
          )}
        </Box>
      </Box>

      <Alert severity="info" variant="outlined">
        <strong>Strict Payroll Approval Controls:</strong> Payroll Admin prepares → Principal verifies → <strong>Management / Correspondent gives Final Approval</strong> → Separately authorized Finance Personnel disburses salary. Payslips generate only for approved/paid cycles.
      </Alert>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: '1px solid #e2e8f0' }}>
        <Tab label="HR, Recruitment & Leave (Modules 1–5)" disabled={!canHr} />
        <Tab label="Payroll, Approvals, Payslips & Reports (Modules 6–12)" disabled={!canViewComp} />
      </Tabs>

      {tab === 0 && canHr && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={3}><MetricCard label="Active Employees" value={data.employees.length} subtext="Employee records" tone="azure" icon={<SlipIcon />} /></Grid>
            <Grid item xs={12} sm={3}><MetricCard label="Open Recruitments" value={data.recruitments.length} subtext="Onboarding pipeline" tone="emerald" icon={<AddIcon />} /></Grid>
            <Grid item xs={12} sm={3}><MetricCard label="Staff Checked In" value={data.staffAttendance.length} subtext="Attendance register" tone="emerald" icon={<SlipIcon />} /></Grid>
            <Grid item xs={12} sm={3}><MetricCard label="Leave Records" value={data.leaveRequests.length} subtext="Pending & approved" tone="amber" icon={<SlipIcon />} /></Grid>
          </Grid>

          {/* 1 & 2. Employee Records */}
          <Card>
            <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Employee Records & Lifecycle (HR & Employee Records)</Typography></Box>
            <Divider />
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Emp ID</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Employee & Qualification</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Department</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Designation</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Joined</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.employees.map((e) => (
                    <TableRow key={e.id} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{e.employeeId}</TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>{e.fullName}</Typography>
                        <Typography variant="caption" color="text.secondary">{e.qualification}</Typography>
                      </TableCell>
                      <TableCell>{e.department}</TableCell>
                      <TableCell>{e.designation}</TableCell>
                      <TableCell>{e.joiningDate}</TableCell>
                      <TableCell><StatusBadge status={e.employmentStatus} /></TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          onClick={() => {
                            setEmpEdit(e);
                            setEmpDesig(e.designation);
                            setEmpDept(e.department);
                            setEmpStatus(e.employmentStatus);
                          }}
                        >
                          Edit HR
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>

          {/* 3, 4, 5. Recruitment, Attendance & Leave */}
          <Grid container spacing={2.5}>
            <Grid item xs={12} lg={6}>
              <Card sx={{ height: '100%' }}>
                <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="subtitle1" fontWeight={700}>Recruitment & Onboarding ({data.recruitments.length})</Typography>
                  <Button size="small" startIcon={<AddIcon />} onClick={() => setRecOpen(true)}>Add Opening</Button>
                </Box>
                <Divider />
                <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                  {data.recruitments.map((r) => (
                    <Box key={r.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="subtitle2" fontWeight={700}>{r.title}</Typography>
                        <Chip size="small" label={r.stage} color="primary" variant="outlined" />
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        {r.department} • Target Join: {r.targetJoiningDate} {r.candidateInProgress ? `• Candidate: ${r.candidateInProgress}` : ''}
                      </Typography>
                    </Box>
                  ))}
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} lg={6}>
              <Card sx={{ height: '100%' }}>
                <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Staff Attendance & Leave Records</Typography></Box>
                <Divider />
                <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {data.leaveRequests.map((l) => (
                    <Box key={l.id} sx={{ p: 1.25, borderRadius: 1.5, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="subtitle2" fontWeight={700}>{l.staffName} — {l.leaveType}</Typography>
                        <Typography variant="caption" color="text.secondary">{l.startDate} to {l.endDate} ({l.daysCount}d) • {l.reason}</Typography>
                      </Box>
                      <StatusBadge status={l.status} />
                    </Box>
                  ))}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>
      )}

      {tab === 1 && canViewComp && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {/* 7, 9, 11, 12: Financial Year Cycles & Workflow Stepper */}
          <Card>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Typography variant="subtitle1" fontWeight={700}>Monthly Payroll Cycles & Historical FY Archive</Typography>
                <TextField select size="small" value={fyFilter} onChange={(e) => setFyFilter(e.target.value)} sx={{ width: 150 }}>
                  <MenuItem value="ALL">All FYs</MenuItem>
                  <MenuItem value="FY 2026-27">FY 2026-27</MenuItem>
                  <MenuItem value="FY 2025-26">FY 2025-26</MenuItem>
                </TextField>
              </Box>
              {canPrep && (
                <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={() => setNewRunOpen(true)} sx={{ bgcolor: '#0f766e' }}>
                  Prepare New Monthly Payroll
                </Button>
              )}
            </Box>
            <Divider />
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Financial Year</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Month</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Gross Total</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Deductions</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Net Payable</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Approval Stage</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Inspect</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visibleRuns.map((run) => (
                    <TableRow
                      key={run.id}
                      hover
                      selected={selectedRun?.id === run.id}
                      onClick={() => setSelectedRun(run)}
                      sx={{ cursor: 'pointer' }}
                    >
                      <TableCell sx={{ fontWeight: 600 }}>{run.financialYear}</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>{run.monthLabel}</TableCell>
                      <TableCell align="right">{formatCurrencyINR(run.totalGross)}</TableCell>
                      <TableCell align="right">{formatCurrencyINR(run.totalDeductions)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: '#059669' }}>{formatCurrencyINR(run.totalNet)}</TableCell>
                      <TableCell><StatusBadge status={run.status} /></TableCell>
                      <TableCell align="right">
                        <Button size="small" onClick={() => setSelectedRun(run)}>Manage</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>

          {selectedRun && (
            <Card sx={{ borderTop: '3px solid #0284c7' }}>
              <Box sx={{ px: 2.5, py: 2, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
                <Box>
                  <Typography variant="h6" fontWeight={700}>
                    Payroll Tracking — {selectedRun.monthLabel} ({selectedRun.financialYear})
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Prepared by {selectedRun.preparedBy}
                    {selectedRun.managementApprovedBy ? ` • Final Approval: ${selectedRun.managementApprovedBy}` : ''}
                    {selectedRun.paidBy ? ` • Paid by: ${selectedRun.paidBy}` : ''}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {canPrep && (selectedRun.status === 'Draft' || selectedRun.status === 'Rejected / Returned') && (
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<SubmitIcon />}
                      onClick={async () => {
                        await staffApi.submitPayrollForPrincipalReview(selectedRun.id);
                        notify('Payroll submitted to Principal for intermediate verification.', 'success');
                        await load();
                      }}
                    >
                      Submit to Principal
                    </Button>
                  )}
                  {canPay && (
                    <Button
                      size="small"
                      variant="contained"
                      color="success"
                      startIcon={<PayIcon />}
                      disabled={selectedRun.status !== 'Approved for Payment'}
                      onClick={async () => {
                        await staffApi.disbursePayrollSalaries(selectedRun.id);
                        notify(`Salaries disbursed for ${selectedRun.monthLabel} and payslips updated.`, 'success');
                        await load();
                      }}
                    >
                      Disburse Salary Payments
                    </Button>
                  )}
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<SlipIcon />}
                    disabled={selectedRun.status !== 'Approved for Payment' && selectedRun.status !== 'Paid'}
                    onClick={async () => {
                      const slips = await staffApi.generateApprovedPayslips(selectedRun.id);
                      notify(`Generated ${slips.length} verified payslips for ${selectedRun.monthLabel}.`, 'success');
                      await load();
                    }}
                  >
                    Generate Approved Payslips
                  </Button>
                </Box>
              </Box>
              <Divider />
              <CardContent sx={{ p: 2.5 }}>
                <Stepper activeStep={getActiveStep(selectedRun.status)} alternativeLabel sx={{ mb: 2.5 }}>
                  {PAYROLL_STAGES.map((label) => (
                    <Step key={label}><StepLabel>{label}</StepLabel></Step>
                  ))}
                </Stepper>

                {selectedRun.rejectionReason && (
                  <Alert severity="warning" sx={{ mb: 2 }}>
                    <strong>Returned for Correction:</strong> {selectedRun.rejectionReason}
                  </Alert>
                )}

                <TableContainer>
                  <Table size="small">
                    <TableHead sx={{ bgcolor: '#f8fafc' }}>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600 }}>Emp ID & Name</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="right">Basic</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="right">Allowances + Bonus</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="right">Deductions</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="right">Net Pay</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Payment / UTR</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="right">Adjust</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {selectedRun.items.map((it) => (
                        <TableRow key={it.employeeId} hover>
                          <TableCell>
                            <Typography variant="body2" fontWeight={700}>{it.fullName}</Typography>
                            <Typography variant="caption" color="text.secondary">{it.employeeId} • {it.department}</Typography>
                          </TableCell>
                          <TableCell align="right">{formatCurrencyINR(it.basicSalary)}</TableCell>
                          <TableCell align="right">{formatCurrencyINR(it.allowancesTotal + it.bonusAllowance)}</TableCell>
                          <TableCell align="right">{formatCurrencyINR(it.deductionsTotal + it.otherDeduction)}</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700 }}>{formatCurrencyINR(it.netSalary)}</TableCell>
                          <TableCell>
                            <Typography variant="caption" fontWeight={600}>
                              {it.paymentStatus === 'Paid' ? `Paid • ${it.paymentRef}` : it.paymentStatus}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            {canPrep && (selectedRun.status === 'Draft' || selectedRun.status === 'Rejected / Returned') && (
                              <Button
                                size="small"
                                onClick={() => {
                                  setAdjItem(it);
                                  setBonusAmt(it.bonusAllowance);
                                  setOtherDedAmt(it.otherDeduction);
                                }}
                              >
                                Bonus/Ded
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          )}

          {/* 6. Confidential Salary Structures Table */}
          <Card>
            <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Master Salary Structures (Confidential Compensation Table)</Typography></Box>
            <Divider />
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Employee</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Basic</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">HRA + DA + Special</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">PF + PT + TDS</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Net Monthly</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.salaryStructures.map((s) => (
                    <TableRow key={s.employeeId} hover>
                      <TableCell>
                        <Typography variant="body2" fontWeight={700}>{s.fullName}</Typography>
                        <Typography variant="caption" color="text.secondary">{s.employeeId} • {s.bankAccountMasked}</Typography>
                      </TableCell>
                      <TableCell align="right">{formatCurrencyINR(s.basicSalary)}</TableCell>
                      <TableCell align="right">{formatCurrencyINR(s.hra + s.da + s.specialAllowance)}</TableCell>
                      <TableCell align="right">{formatCurrencyINR(s.pfDeduction + s.professionalTax + s.tdsDeduction)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: '#0f766e' }}>{formatCurrencyINR(s.netMonthly)}</TableCell>
                      <TableCell align="right">
                        {canPrep && (
                          <Button
                            size="small"
                            onClick={() => {
                              setCompEdit(s);
                              setBasicSal(s.basicSalary);
                              setHra(s.hra);
                              setDa(s.da);
                              setSpecAll(s.specialAllowance);
                              setPfDed(s.pfDeduction);
                              setTdsDed(s.tdsDeduction);
                            }}
                          >
                            Edit Salary
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Box>
      )}

      {/* Modals */}
      <Dialog open={recOpen} onClose={() => setRecOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Create Recruitment Requisition</DialogTitle>
        <Box
          component="form"
          onSubmit={async (e: React.FormEvent) => {
            e.preventDefault();
            await staffApi.createRecruitmentOpening({
              title: recTitle,
              department: recDept,
              designation: recDesig,
              targetJoiningDate: recDate,
            });
            notify('Recruitment opening added.', 'success');
            setRecOpen(false);
            setRecTitle('');
            await load();
          }}
        >
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <TextField label="Role Title" size="small" required value={recTitle} onChange={(e) => setRecTitle(e.target.value)} />
            <TextField label="Department" size="small" required value={recDept} onChange={(e) => setRecDept(e.target.value)} />
            <TextField label="Designation" size="small" required value={recDesig} onChange={(e) => setRecDesig(e.target.value)} />
            <TextField label="Target Joining Date" size="small" required value={recDate} onChange={(e) => setRecDate(e.target.value)} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setRecOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained">Save Opening</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={Boolean(empEdit)} onClose={() => setEmpEdit(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Update HR Employee Record</DialogTitle>
        <Box
          component="form"
          onSubmit={async (e: React.FormEvent) => {
            e.preventDefault();
            if (!empEdit) return;
            await staffApi.updateHrEmployeeRecord(empEdit.employeeId, {
              designation: empDesig,
              department: empDept,
              employmentStatus: empStatus,
            });
            notify('HR employee record updated.', 'success');
            setEmpEdit(null);
            await load();
          }}
        >
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <TextField label="Designation" size="small" value={empDesig} onChange={(e) => setEmpDesig(e.target.value)} />
            <TextField label="Department" size="small" value={empDept} onChange={(e) => setEmpDept(e.target.value)} />
            <TextField select label="Employment Status" size="small" value={empStatus} onChange={(e) => setEmpStatus(e.target.value)}>
              <MenuItem value="Active">Active</MenuItem>
              <MenuItem value="On Leave">On Leave</MenuItem>
            </TextField>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEmpEdit(null)}>Cancel</Button>
            <Button type="submit" variant="contained">Update Record</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={newRunOpen} onClose={() => setNewRunOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Create Monthly Payroll Batch</DialogTitle>
        <Box
          component="form"
          onSubmit={async (e: React.FormEvent) => {
            e.preventDefault();
            try {
              const created = await staffApi.createPayrollRun({
                financialYear: newFy,
                monthLabel: newMonthLabel,
                monthKey: newMonthKey,
              });
              setSelectedRun(created);
              notify(`Prepared Draft payroll batch for ${newMonthLabel}.`, 'success');
              setNewRunOpen(false);
              await load();
            } catch (err: any) {
              notify(err?.message || 'Unable to create run', 'error');
            }
          }}
        >
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <TextField select label="Financial Year" size="small" value={newFy} onChange={(e) => setNewFy(e.target.value)}>
              <MenuItem value="FY 2026-27">FY 2026-27</MenuItem>
              <MenuItem value="FY 2025-26">FY 2025-26</MenuItem>
            </TextField>
            <TextField label="Month Label" size="small" required value={newMonthLabel} onChange={(e) => setNewMonthLabel(e.target.value)} />
            <TextField label="Month Key (YYYY-MM)" size="small" required value={newMonthKey} onChange={(e) => setNewMonthKey(e.target.value)} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setNewRunOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>Create Draft</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={Boolean(adjItem)} onClose={() => setAdjItem(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Adjust Allowances & Deductions</DialogTitle>
        <Box
          component="form"
          onSubmit={async (e: React.FormEvent) => {
            e.preventDefault();
            if (!selectedRun || !adjItem) return;
            await staffApi.adjustPayrollLineItem(selectedRun.id, {
              employeeId: adjItem.employeeId,
              bonusAllowance: Number(bonusAmt),
              otherDeduction: Number(otherDedAmt),
            });
            notify('Line-item allowances/deductions updated.', 'success');
            setAdjItem(null);
            await load();
          }}
        >
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Typography variant="body2" fontWeight={700}>{adjItem?.fullName}</Typography>
            <TextField label="Bonus / Extra Allowance (₹)" type="number" size="small" value={bonusAmt} onChange={(e) => setBonusAmt(Number(e.target.value))} />
            <TextField label="Other Deduction / LOP (₹)" type="number" size="small" value={otherDedAmt} onChange={(e) => setOtherDedAmt(Number(e.target.value))} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setAdjItem(null)}>Cancel</Button>
            <Button type="submit" variant="contained">Save Line Item</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={Boolean(compEdit)} onClose={() => setCompEdit(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Edit Master Salary Structure</DialogTitle>
        <Box
          component="form"
          onSubmit={async (e: React.FormEvent) => {
            e.preventDefault();
            if (!compEdit) return;
            await staffApi.updateSalaryStructure(compEdit.employeeId, {
              basicSalary: Number(basicSal),
              hra: Number(hra),
              da: Number(da),
              specialAllowance: Number(specAll),
              pfDeduction: Number(pfDed),
              professionalTax: compEdit.professionalTax,
              tdsDeduction: Number(tdsDed),
            });
            notify('Compensation structure updated with audit trail.', 'success');
            setCompEdit(null);
            await load();
          }}
        >
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            <Typography variant="body2" fontWeight={700}>{compEdit?.fullName} ({compEdit?.employeeId})</Typography>
            <TextField label="Basic Salary" type="number" size="small" value={basicSal} onChange={(e) => setBasicSal(Number(e.target.value))} />
            <TextField label="HRA" type="number" size="small" value={hra} onChange={(e) => setHra(Number(e.target.value))} />
            <TextField label="DA" type="number" size="small" value={da} onChange={(e) => setDa(Number(e.target.value))} />
            <TextField label="Special Allowance" type="number" size="small" value={specAll} onChange={(e) => setSpecAll(Number(e.target.value))} />
            <TextField label="PF Deduction" type="number" size="small" value={pfDed} onChange={(e) => setPfDed(Number(e.target.value))} />
            <TextField label="TDS Deduction" type="number" size="small" value={tdsDed} onChange={(e) => setTdsDed(Number(e.target.value))} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCompEdit(null)}>Cancel</Button>
            <Button type="submit" variant="contained">Update Salary</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
};
