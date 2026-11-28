import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { staffApi } from '@xyratech/api-client/staff';
import {
  EmployeeCompensationStructure,
  EmployeePayslipRecord,
} from '@xyratech/shared-types/staff';
import { formatCurrencyINR } from '@xyratech/shared-utils/portalDataset';
import { ErrorState, LoadingState, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const MyPayslipsPage: React.FC = () => {
  const { user } = useStaff();
  const [salaryStructure, setSalaryStructure] = useState<EmployeeCompensationStructure | null>(null);
  const [payslips, setPayslips] = useState<EmployeePayslipRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffApi.getMyPayslips();
      setSalaryStructure(res.salaryStructure);
      setPayslips(res.payslips);
    } catch (err: any) {
      setError(err?.message || 'Unable to load payslips');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !salaryStructure && payslips.length === 0) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">My Salary & Confidential Payslips</Typography>
        <Typography variant="body2" color="text.secondary">
          Strictly private compensation summary & Management-approved payslips for {user?.fullName} ({user?.employeeId})
        </Typography>
      </Box>

      <Alert severity="info" variant="outlined">
        Only payslips generated from <strong>Management-Approved or Paid</strong> monthly cycles appear here. Draft or unapproved payroll cycles remain strictly excluded.
      </Alert>

      {salaryStructure && (
        <Card>
          <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle1" fontWeight={700}>Configured Monthly Salary Structure</Typography>
            <Chip size="small" label={`Bank: ${salaryStructure.bankAccountMasked}`} variant="outlined" />
          </Box>
          <Divider />
          <CardContent sx={{ p: 2.5 }}>
            <Grid container spacing={2}>
              <Grid item xs={6} sm={3}>
                <Typography variant="caption" color="text.secondary">Basic Pay</Typography>
                <Typography variant="h6" fontWeight={700}>{formatCurrencyINR(salaryStructure.basicSalary)}</Typography>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Typography variant="caption" color="text.secondary">HRA + DA + Allowances</Typography>
                <Typography variant="h6" fontWeight={700}>
                  {formatCurrencyINR(salaryStructure.hra + salaryStructure.da + salaryStructure.specialAllowance)}
                </Typography>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Typography variant="caption" color="text.secondary">PF + PT + TDS</Typography>
                <Typography variant="h6" fontWeight={700} color="#dc2626">
                  -{formatCurrencyINR(salaryStructure.pfDeduction + salaryStructure.professionalTax + salaryStructure.tdsDeduction)}
                </Typography>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Typography variant="caption" color="text.secondary">Net Monthly Salary</Typography>
                <Typography variant="h6" fontWeight={700} color="#059669">{formatCurrencyINR(salaryStructure.netMonthly)}</Typography>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      <Card>
        <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Official Payslip History ({payslips.length})</Typography></Box>
        <Divider />
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Financial Year</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Month</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Gross Salary</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Deductions</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Net Paid</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>UTR / Reference</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {payslips.map((slip) => (
                <TableRow key={slip.id} hover>
                  <TableCell>{slip.financialYear}</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>{slip.monthLabel}</TableCell>
                  <TableCell align="right">{formatCurrencyINR(slip.grossSalary)}</TableCell>
                  <TableCell align="right">{formatCurrencyINR(slip.deductionsTotal + slip.otherDeduction)}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: '#059669' }}>{formatCurrencyINR(slip.netSalary)}</TableCell>
                  <TableCell>{slip.paymentRef || 'Pending Disbursement'}</TableCell>
                  <TableCell><StatusBadge status={slip.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
};
