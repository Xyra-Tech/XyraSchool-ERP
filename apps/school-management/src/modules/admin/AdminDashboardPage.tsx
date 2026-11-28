import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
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
import {
  ManageAccountsOutlined as AccountsIcon,
  PersonAddAlt1Outlined as StudentsIcon,
  BadgeOutlined as StaffIcon,
  CurrencyRupeeOutlined as FeesIcon,
  ApprovalOutlined as ApprovalIcon,
  AccountBalanceOutlined as AcademicsIcon,
  LocalShippingOutlined as OpsIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { staffApi } from '@xyratech/api-client/staff';
import { AdminDashboardBundle } from '@xyratech/shared-types/staff';
import { formatCurrencyINR, formatDateTime } from '@xyratech/shared-utils/portalDataset';
import { ErrorState, LoadingState, MetricCard, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useStaff();
  const [data, setData] = useState<AdminDashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await staffApi.getAdminDashboard());
    } catch (err: any) {
      setError(err?.message || 'Unable to load Administrative Operational Dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!user || !data) return null;

  const p = user.permissions;
  const quickModules = [
    {
      label: 'Accounts & Logins',
      desc: 'Staff, Student & Parent logins',
      allowed: Boolean(p.canManageAccounts || p.canResetPasswords),
      path: '/staff/admin/accounts',
      icon: <AccountsIcon fontSize="small" />,
    },
    {
      label: 'Admissions & Students',
      desc: 'Enrollments, transfers & profiles',
      allowed: Boolean(p.canManageAdmissions || p.canManageStudents),
      path: '/staff/admin/students',
      icon: <StudentsIcon fontSize="small" />,
    },
    {
      label: 'Staff & Role Allocation',
      desc: 'HOD, Class Teacher & subjects',
      allowed: Boolean(p.canManageStaffRecords),
      path: '/staff/admin/staff',
      icon: <StaffIcon fontSize="small" />,
    },
    {
      label: 'Academic Administration',
      desc: 'Academic years, sections & subjects',
      allowed: Boolean(p.canManageAcademics),
      path: '/staff/admin/academics',
      icon: <AcademicsIcon fontSize="small" />,
    },
    {
      label: 'Fees & Finance',
      desc: 'Receipts, ledgers & concessions',
      allowed: Boolean(p.canManageFees || p.canApplyFeeDiscounts),
      path: '/staff/admin/fees',
      icon: <FeesIcon fontSize="small" />,
    },
    {
      label: 'HR & Employee Lifecycle',
      desc: 'Recruitment, staff attendance & leave',
      allowed: Boolean(p.canManageHr),
      path: '/staff/admin/hr',
      icon: <StaffIcon fontSize="small" />,
    },
    {
      label: 'Payroll & Approved Payslips',
      desc: 'Salary structure, runs & disbursement',
      allowed: Boolean(p.canPreparePayroll || p.canProcessSalaryPayments),
      path: '/staff/admin/payroll',
      icon: <FeesIcon fontSize="small" />,
    },
    {
      label: 'School Operations',
      desc: 'Transport, library & certificates',
      allowed: Boolean(p.canManageOperations),
      path: '/staff/admin/operations',
      icon: <OpsIcon fontSize="small" />,
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card sx={{ borderTop: '4px solid #0f766e' }}>
        <CardContent sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Avatar sx={{ width: 58, height: 58, bgcolor: '#0f766e', color: '#ffffff', fontWeight: 700, fontSize: '1.2rem' }}>
                {user.fullName.split(' ').slice(0, 2).map((s) => s[0]).join('')}
              </Avatar>
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography variant="h5">Central Operations Console — {user.fullName}</Typography>
                  <Chip
                    size="small"
                    label={p.adminDesignation || 'Administrative Staff'}
                    sx={{ bgcolor: '#ccfbf1', color: '#115e59', fontWeight: 700 }}
                  />
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {user.employeeId} • {user.department} • Daily School Operations & Record Administration
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {(p.canManageAdmissions || p.canManageStudents) && (
                <Button size="small" variant="contained" onClick={() => navigate('/staff/admin/students')} sx={{ bgcolor: '#0f766e' }}>
                  New Admission
                </Button>
              )}
              {p.canManageFees && (
                <Button size="small" variant="outlined" onClick={() => navigate('/staff/admin/fees')}>
                  Fee Desk
                </Button>
              )}
              {p.canManageAccounts && (
                <Button size="small" variant="outlined" onClick={() => navigate('/staff/admin/accounts')}>
                  Manage Logins
                </Button>
              )}
            </Box>
          </Box>
        </CardContent>
      </Card>

      <Alert severity="info" variant="outlined">
        <strong>Governance Rule Enforced:</strong> Your login operates under <strong>{p.adminDesignation || 'Administrative Staff'}</strong> permissions. Sensitive governance requests (e.g., Principal accounts, HOD nominations, active academic years, or fee concessions above ₹5,000) route automatically to the <strong>Principal Approvals Hub</strong>.
      </Alert>

      {/* Operational KPIs */}
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} lg={3}>
          <MetricCard
            label="Active Logins"
            value={data.stats.totalActiveAccounts}
            subtext={`${data.stats.totalStaff} staff • portal users`}
            icon={<AccountsIcon />}
            tone="azure"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <MetricCard
            label="Enrolled Students"
            value={data.stats.totalStudents}
            subtext={`${data.stats.totalAcademicSections} sections (${user.academicYear})`}
            icon={<StudentsIcon />}
            tone="emerald"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <MetricCard
            label="Fees Collected"
            value={formatCurrencyINR(data.stats.totalFeesCollected)}
            subtext={`Outstanding: ${formatCurrencyINR(data.stats.totalFeesOutstanding)}`}
            icon={<FeesIcon />}
            tone="emerald"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <MetricCard
            label="Awaiting Principal Sign-Off"
            value={data.stats.pendingGovernanceRequests}
            subtext="Governance & policy queue"
            icon={<ApprovalIcon />}
            tone={data.stats.pendingGovernanceRequests > 0 ? 'amber' : 'neutral'}
          />
        </Grid>
      </Grid>

      {/* Permission-Divided Operational Modules */}
      <Box>
        <Typography variant="subtitle1" fontWeight={700} color="#0f172a" sx={{ mb: 1.5 }}>
          Permitted Operational Workspaces ({quickModules.filter((m) => m.allowed).length} of {quickModules.length} enabled for {p.adminDesignation || 'your account'})
        </Typography>
        <Grid container spacing={2}>
          {quickModules.map((mod) => (
            <Grid item xs={12} sm={6} md={4} key={mod.label}>
              <Card
                onClick={() => mod.allowed && navigate(mod.path)}
                sx={{
                  height: '100%',
                  cursor: mod.allowed ? 'pointer' : 'not-allowed',
                  opacity: mod.allowed ? 1 : 0.55,
                  border: mod.allowed ? '1px solid #cbd5e1' : '1px dashed #cbd5e1',
                  '&:hover': mod.allowed ? { borderColor: '#0f766e' } : undefined,
                }}
              >
                <CardContent sx={{ p: 2.25 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Box sx={{ color: mod.allowed ? '#0f766e' : '#94a3b8' }}>{mod.icon}</Box>
                    <Chip
                      size="small"
                      label={mod.allowed ? 'Authorized' : 'Restricted'}
                      color={mod.allowed ? 'success' : 'default'}
                      variant="outlined"
                    />
                  </Box>
                  <Typography variant="subtitle2" fontWeight={700}>{mod.label}</Typography>
                  <Typography variant="caption" color="text.secondary">{mod.desc}</Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>

      <Grid container spacing={2.5}>
        {/* Fee Summary by Class */}
        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" fontWeight={700}>Fee Ledger by Class Section</Typography>
              {p.canManageFees && (
                <Button size="small" onClick={() => navigate('/staff/admin/fees')}>Open Fee Desk</Button>
              )}
            </Box>
            <Divider />
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Class</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Expected</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Collected</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Pending</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.feeCollectionByClass.map((row) => (
                    <TableRow key={row.classSectionId} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{row.classSectionId}</TableCell>
                      <TableCell align="right">{formatCurrencyINR(row.expected)}</TableCell>
                      <TableCell align="right" sx={{ color: '#059669', fontWeight: 600 }}>
                        {formatCurrencyINR(row.collected)}
                      </TableCell>
                      <TableCell align="right" sx={{ color: row.pending > 0 ? '#d97706' : '#059669', fontWeight: 600 }}>
                        {formatCurrencyINR(row.pending)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>

        {/* Governance Approvals & Audit Trail */}
        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Recent Governance Queue & Audit Activity
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {data.pendingGovernanceRequests.map((g) => (
                <Box key={g.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #fde68a', bgcolor: '#fffbeb' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                    <Typography variant="subtitle2" fontWeight={700}>{g.title}</Typography>
                    <StatusBadge status="Pending" />
                  </Box>
                  <Typography variant="caption" color="text.secondary">{g.description}</Typography>
                </Box>
              ))}
              {data.recentAuditLogs.slice(0, 5).map((log) => (
                <Box key={log.id} sx={{ p: 1.25, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" fontWeight={700}>{log.action}</Typography>
                    <Typography variant="caption" color="text.secondary">{formatDateTime(log.timestamp)}</Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {log.actorName} → {log.targetId} {log.newValue ? `(${log.newValue})` : ''}
                  </Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
