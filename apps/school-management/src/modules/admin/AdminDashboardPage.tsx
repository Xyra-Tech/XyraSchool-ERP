import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  LinearProgress,
  Step,
  StepLabel,
  Stepper,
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
  ManageAccountsOutlined as AccountsIcon,
  PersonAddAlt1Outlined as StudentsIcon,
  BadgeOutlined as StaffIcon,
  CurrencyRupeeOutlined as FeesIcon,
  ApprovalOutlined as ApprovalIcon,
  AccountBalanceOutlined as AcademicsIcon,
  LocalShippingOutlined as OpsIcon,
  AutoAwesomeOutlined as WizardIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { staffApi } from '@xyratech/api-client/staff';
import { AdminDashboardBundle } from '@xyratech/shared-types/staff';
import { formatCurrencyINR, formatDateTime } from '@xyratech/shared-utils/portalDataset';
import { ErrorState, LoadingState, MetricCard, StatusBadge, useLanguage } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

const ONBOARDING_STEPS = [
  { key: 'school_profile', label: 'School Profile', optional: false },
  { key: 'academic_year', label: 'Academic Year', optional: false },
  { key: 'classes_sections', label: 'Classes & Sections', optional: true },
  { key: 'staff_info', label: 'Staff Information', optional: true },
  { key: 'student_info', label: 'Student Information', optional: true },
  { key: 'final_review', label: 'Final Review', optional: false },
] as const;

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, notify, schoolContext, refreshSchoolContext, hasFeature } = useStaff();
  const { t } = useLanguage();
  const [data, setData] = useState<AdminDashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Onboarding Wizard State
  const [onboarding, setOnboarding] = useState<any | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  const [savingWizard, setSavingWizard] = useState(false);
  const [profileForm, setProfileForm] = useState({
    displayName: '',
    tagline: '',
    phone: '',
    website: '',
    primaryColor: '#0284c7',
  });
  const [wizAy, setWizAy] = useState({ id: 'AY-2026-27', label: '2026–2027 Academic Year', startDate: '2026-06-01', endDate: '2027-04-30' });
  const [wizCls, setWizCls] = useState({ className: 'Grade 9', section: 'A', roomNumber: 'Rm 305' });
  const [autoGenAdm, setAutoGenAdm] = useState(true);
  const [requireDob, setRequireDob] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bundle, onb] = await Promise.all([
        staffApi.getAdminDashboard(),
        staffApi.getOnboarding().catch(() => null),
      ]);
      setData(bundle);
      if (onb) {
        setOnboarding(onb);
        setWizardStep(Math.min(Math.max(Number(onb.currentStep || 0), 0), ONBOARDING_STEPS.length - 1));
        setAutoGenAdm(Boolean(onb.autoGenerateAdmissionNo ?? true));
        setRequireDob(Boolean(onb.requireDobOnQuickAdd ?? false));
        setProfileForm({
          displayName: onb.data?.schoolProfile?.displayName || schoolContext?.branding?.displayName || '',
          tagline: onb.data?.schoolProfile?.tagline || schoolContext?.branding?.tagline || '',
          phone: onb.data?.schoolProfile?.phone || schoolContext?.branding?.phone || '',
          website: onb.data?.schoolProfile?.website || schoolContext?.branding?.website || '',
          primaryColor: onb.data?.schoolProfile?.primaryColor || schoolContext?.branding?.primaryColor || '#0284c7',
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load Administrative Operational Dashboard');
    } finally {
      setLoading(false);
    }
  }, [schoolContext?.branding?.displayName, schoolContext?.branding?.tagline, schoolContext?.branding?.phone, schoolContext?.branding?.website, schoolContext?.branding?.primaryColor]);

  useEffect(() => {
    load();
  }, [load]);

  const persistOnboarding = async (
    nextStep: number,
    markMode: 'complete' | 'skip' | 'save',
    extraData: Record<string, unknown> = {}
  ) => {
    const stepKey = ONBOARDING_STEPS[wizardStep]?.key;
    const prevCompleted: string[] = Array.isArray(onboarding?.completedSteps) ? onboarding.completedSteps : [];
    const prevSkipped: string[] = Array.isArray(onboarding?.skippedSteps) ? onboarding.skippedSteps : [];
    let completedSteps = [...prevCompleted];
    let skippedSteps = [...prevSkipped];

    if (stepKey) {
      if (markMode === 'complete') {
        completedSteps = Array.from(new Set([...completedSteps, stepKey]));
        skippedSteps = skippedSteps.filter((k) => k !== stepKey);
      } else if (markMode === 'skip') {
        skippedSteps = Array.from(new Set([...skippedSteps, stepKey]));
      }
    }

    setSavingWizard(true);
    try {
      const updated = await staffApi.saveOnboarding({
        currentStep: Math.min(Math.max(nextStep, 0), ONBOARDING_STEPS.length - 1),
        completedSteps,
        skippedSteps,
        autoGenerateAdmissionNo: autoGenAdm,
        requireDobOnQuickAdd: requireDob,
        schoolProfile: wizardStep === 0 && profileForm.displayName.trim() ? profileForm : undefined,
        data: {
          ...(onboarding?.data || {}),
          schoolProfile: profileForm,
          ...extraData,
        },
      });
      setOnboarding((prev: any) => ({ ...(prev || {}), ...updated }));
      setWizardStep(Math.min(Math.max(nextStep, 0), ONBOARDING_STEPS.length - 1));
      if (wizardStep === 0) {
        await refreshSchoolContext();
      }
      notify('Onboarding progress saved automatically.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to save onboarding progress', 'error');
    } finally {
      setSavingWizard(false);
    }
  };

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
      allowed: Boolean(p.canManageAdmissions || p.canManageStudents) && hasFeature('students.manage'),
      path: '/staff/admin/students',
      icon: <StudentsIcon fontSize="small" />,
    },
    {
      label: 'Staff & Role Allocation',
      desc: 'HOD, Class Teacher & subjects',
      allowed: Boolean(p.canManageStaffRecords) && hasFeature('staff.manage'),
      path: '/staff/admin/staff',
      icon: <StaffIcon fontSize="small" />,
    },
    {
      label: 'Academic Administration',
      desc: 'Academic years, sections & subjects',
      allowed: Boolean(p.canManageAcademics) && hasFeature('academics.manage'),
      path: '/staff/admin/academics',
      icon: <AcademicsIcon fontSize="small" />,
    },
    {
      label: 'Fees & Finance',
      desc: 'Receipts, ledgers & concessions',
      allowed: Boolean(p.canManageFees || p.canApplyFeeDiscounts) && hasFeature('finance.fees'),
      path: '/staff/admin/fees',
      icon: <FeesIcon fontSize="small" />,
    },
    {
      label: 'HR & Employee Lifecycle',
      desc: 'Recruitment, staff attendance & leave',
      allowed: Boolean(p.canManageHr) && hasFeature('hr.manage'),
      path: '/staff/admin/hr',
      icon: <StaffIcon fontSize="small" />,
    },
    {
      label: 'Payroll & Approved Payslips',
      desc: 'Salary structure, runs & disbursement',
      allowed: Boolean(p.canPreparePayroll || p.canProcessSalaryPayments) && hasFeature('hr.payroll'),
      path: '/staff/admin/payroll',
      icon: <FeesIcon fontSize="small" />,
    },
    {
      label: 'School Operations',
      desc: 'Transport, library & certificates',
      allowed: Boolean(p.canManageOperations) && (hasFeature('library.manage') || hasFeature('transport.manage') || hasFeature('certificates.manage')),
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

      {/* Resumable 6-Step School Onboarding Wizard Card */}
      {(p.canManageAccounts || p.canManageAcademics) && (
        <Card sx={{ border: '1px solid #bfdbfe', bgcolor: '#f8fbff' }}>
          <CardContent sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
              <Box sx={{ flex: 1, minWidth: 240 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                  <WizardIcon color="primary" fontSize="small" />
                  <Typography variant="subtitle1" fontWeight={700}>
                    {t('School Onboarding Wizard')}
                  </Typography>
                  <Chip
                    size="small"
                    color={(onboarding?.completionPct || 0) >= 100 ? 'success' : 'primary'}
                    label={`${onboarding?.completionPct || 0}% ${t('Completed')}`}
                  />
                </Box>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                  Step-by-step guided setup: School profile, Academic year, Classes & sections, Staff, Students, and Final review. Progress auto-saves.
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={Number(onboarding?.completionPct || 0)}
                  sx={{ height: 7, borderRadius: 4, bgcolor: '#e0f2fe' }}
                />
              </Box>
              <Button
                variant="contained"
                startIcon={<WizardIcon />}
                onClick={() => setWizardOpen(true)}
                sx={{ bgcolor: '#0284c7' }}
              >
                {(onboarding?.completionPct || 0) >= 100 ? t('Edit') : t('Resume Setup')}
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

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

      {/* Interactive 6-Step School Onboarding Wizard Dialog */}
      <Dialog open={wizardOpen} onClose={() => setWizardOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="h6" fontWeight={700}>{t('School Onboarding Wizard')}</Typography>
          <Chip size="small" color="primary" label={`${onboarding?.completionPct || 0}%`} />
        </DialogTitle>
        <DialogContent dividers>
          <Stepper activeStep={wizardStep} alternativeLabel sx={{ mb: 3, overflowX: 'auto' }}>
            {ONBOARDING_STEPS.map((st, idx) => {
              const skipped = Array.isArray(onboarding?.skippedSteps) && onboarding.skippedSteps.includes(st.key);
              const done = Array.isArray(onboarding?.completedSteps) && onboarding.completedSteps.includes(st.key);
              return (
                <Step key={st.key} completed={done} onClick={() => setWizardStep(idx)} sx={{ cursor: 'pointer' }}>
                  <StepLabel optional={st.optional ? <Typography variant="caption">{skipped ? t('Skipped') : 'Optional'}</Typography> : undefined}>
                    {t(st.label)}
                  </StepLabel>
                </Step>
              );
            })}
          </Stepper>

          {wizardStep === 0 && (
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <Alert severity="info" variant="outlined">
                  Configure your school display name, tagline, phone, website, and accent colour shown across logins, headers, report cards, and receipts.
                </Alert>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" required label="School Display Name" value={profileForm.displayName} onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" label="Tagline / Motto" value={profileForm.tagline} onChange={(e) => setProfileForm({ ...profileForm, tagline: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" label="Office Phone" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" label="Website" value={profileForm.website} onChange={(e) => setProfileForm({ ...profileForm, website: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField fullWidth size="small" type="color" label="Primary Theme Colour" value={profileForm.primaryColor} onChange={(e) => setProfileForm({ ...profileForm, primaryColor: e.target.value })} />
              </Grid>
            </Grid>
          )}

          {wizardStep === 1 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Alert severity="info">
                Live configured Academic Years in this school: <strong>{onboarding?.liveCounts?.academicYears ?? 1}</strong>. Add or confirm an academic year below.
              </Alert>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth size="small" required label="Academic Year ID" value={wizAy.id} onChange={(e) => setWizAy({ ...wizAy, id: e.target.value })} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth size="small" required label="Display Label" value={wizAy.label} onChange={(e) => setWizAy({ ...wizAy, label: e.target.value })} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth size="small" type="date" label="Start Date" InputLabelProps={{ shrink: true }} value={wizAy.startDate} onChange={(e) => setWizAy({ ...wizAy, startDate: e.target.value })} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth size="small" type="date" label="End Date" InputLabelProps={{ shrink: true }} value={wizAy.endDate} onChange={(e) => setWizAy({ ...wizAy, endDate: e.target.value })} />
                </Grid>
              </Grid>
              <Box>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={async () => {
                    try {
                      await staffApi.createAcademicYear({ ...wizAy, activateImmediately: false });
                      notify('Academic year added to configuration.', 'success');
                      await persistOnboarding(1, 'save', { academicYearDraft: wizAy });
                    } catch (err: any) {
                      notify(err?.message || 'Academic year already exists or could not be added', 'warning');
                    }
                  }}
                >
                  Create Academic Year Record
                </Button>
              </Box>
            </Box>
          )}

          {wizardStep === 2 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Alert severity="info">
                Configured Classes & Sections: <strong>{onboarding?.liveCounts?.classSections ?? 0}</strong>. Add a class section or go to Academic Admin later.
              </Alert>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <TextField fullWidth size="small" label="Class Name" value={wizCls.className} onChange={(e) => setWizCls({ ...wizCls, className: e.target.value })} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField fullWidth size="small" label="Section" value={wizCls.section} onChange={(e) => setWizCls({ ...wizCls, section: e.target.value })} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField fullWidth size="small" label="Room Number" value={wizCls.roomNumber} onChange={(e) => setWizCls({ ...wizCls, roomNumber: e.target.value })} />
                </Grid>
              </Grid>
              <Box>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={async () => {
                    try {
                      await staffApi.createClassSection({ ...wizCls, capacity: 40 });
                      notify('Class & section added cleanly.', 'success');
                      await load();
                    } catch (err: any) {
                      notify(err?.message || 'Could not add duplicate class section', 'warning');
                    }
                  }}
                >
                  Add Class & Section
                </Button>
              </Box>
            </Box>
          )}

          {wizardStep === 3 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Alert severity="info">
                Active Staff Accounts in this school: <strong>{onboarding?.liveCounts?.staff ?? 0}</strong>.
              </Alert>
              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                <Button variant="outlined" onClick={() => { setWizardOpen(false); navigate('/staff/admin/staff'); }}>
                  Open Staff Directory & Duties
                </Button>
                <Button variant="outlined" onClick={() => { setWizardOpen(false); navigate('/staff/admin/accounts'); }}>
                  Provision Staff Logins
                </Button>
              </Box>
            </Box>
          )}

          {wizardStep === 4 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Alert severity="info">
                Enrolled Student Records: <strong>{onboarding?.liveCounts?.students ?? 0}</strong>. Configure admission defaults below:
              </Alert>
              <FormControlLabel
                control={<Checkbox checked={autoGenAdm} onChange={(e) => setAutoGenAdm(e.target.checked)} />}
                label="Auto-generate Admission Numbers when omitted during Quick Add or Bulk Import"
              />
              <FormControlLabel
                control={<Checkbox checked={requireDob} onChange={(e) => setRequireDob(e.target.checked)} />}
                label="Require Date of Birth during Student Quick Add"
              />
              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                <Button variant="outlined" onClick={() => { setWizardOpen(false); navigate('/staff/admin/students'); }}>
                  Open Student Quick Add & Bulk Import
                </Button>
              </Box>
            </Box>
          )}

          {wizardStep === 5 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Alert severity="success">
                Review setup status across all modules before completing initial onboarding. You can reopen and edit any configuration later.
              </Alert>
              <Grid container spacing={1.5}>
                {ONBOARDING_STEPS.map((st) => {
                  const done = Array.isArray(onboarding?.completedSteps) && onboarding.completedSteps.includes(st.key);
                  const skipped = Array.isArray(onboarding?.skippedSteps) && onboarding.skippedSteps.includes(st.key);
                  return (
                    <Grid item xs={12} sm={6} key={st.key}>
                      <Box sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="body2" fontWeight={600}>{t(st.label)}</Typography>
                        <Chip size="small" label={done ? t('Completed') : skipped ? t('Skipped') : t('Pending')} color={done ? 'success' : skipped ? 'default' : 'warning'} />
                      </Box>
                    </Grid>
                  );
                })}
              </Grid>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Button disabled={wizardStep === 0 || savingWizard} onClick={() => persistOnboarding(wizardStep - 1, 'save')}>
            {t('Back')}
          </Button>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button onClick={() => setWizardOpen(false)} color="inherit">{t('Close')}</Button>
            {ONBOARDING_STEPS[wizardStep]?.optional && (
              <Button disabled={savingWizard} onClick={() => persistOnboarding(wizardStep + 1, 'skip')}>
                {t('Skip Optional Step')}
              </Button>
            )}
            {wizardStep < ONBOARDING_STEPS.length - 1 ? (
              <Button
                variant="contained"
                disabled={savingWizard || (wizardStep === 0 && !profileForm.displayName.trim())}
                onClick={() => persistOnboarding(wizardStep + 1, 'complete')}
                sx={{ bgcolor: '#0284c7' }}
              >
                {t('Save & Continue')}
              </Button>
            ) : (
              <Button
                variant="contained"
                color="success"
                disabled={savingWizard}
                onClick={async () => {
                  await persistOnboarding(wizardStep, 'complete');
                  setWizardOpen(false);
                }}
              >
                {t('Complete Setup')}
              </Button>
            )}
          </Box>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
