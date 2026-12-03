import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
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
  PersonAddOutlined as AddIcon,
  LockResetOutlined as ResetIcon,
} from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import {
  AdminDesignation,
  AdminManagedAccountSummary,
  SchoolFeatureConfigBundle,
  StaffTopRole,
  WorkspaceTemplateConfig,
} from '@xyratech/shared-types/staff';
import {
  AccessDeniedState,
  ErrorState,
  LoadingState,
  StatusBadge,
  WorkdayFeatureConfigurator,
  useLanguage,
} from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const AdminAccountsPage: React.FC = () => {
  const { user, notify } = useStaff();
  const { t } = useLanguage();
  const [accounts, setAccounts] = useState<AdminManagedAccountSummary[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceTemplateConfig[]>([]);
  const [workspaceId, setWorkspaceId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Create Account Dialog
  const [openCreate, setOpenCreate] = useState(false);
  const [accountKind, setAccountKind] = useState<'STAFF' | 'STUDENT' | 'PARENT'>('STAFF');
  const [staffRole, setStaffRole] = useState<StaffTopRole>('TEACHER');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('9845099881');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('XyraPass@2026');
  const [employeeId, setEmployeeId] = useState('');
  const [department, setDepartment] = useState('Science');
  const [adminDesignation, setAdminDesignation] = useState<AdminDesignation>('Admission Officer');
  const [otherStaffCategory, setOtherStaffCategory] = useState('Librarian');
  const [allowDutyRoster, setAllowDutyRoster] = useState(false);
  const [linkedStudentIds, setLinkedStudentIds] = useState('STU2026001');
  const [permAccounts, setPermAccounts] = useState(false);
  const [permAdmissions, setPermAdmissions] = useState(true);
  const [permFees, setPermFees] = useState(false);
  const [permAcademics, setPermAcademics] = useState(false);
  const [permStaff, setPermStaff] = useState(false);

  // Reset Password Dialog
  const [resetTarget, setResetTarget] = useState<AdminManagedAccountSummary | null>(null);
  const [resetPwd, setResetPwd] = useState('XyraReset@2026');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [accList, cfg] = await Promise.all([
        staffApi.getAdminAccounts(),
        staffApi.getFeatureConfig().catch(() => null),
      ]);
      setAccounts(accList);
      if (cfg?.workspaces) setWorkspaces(cfg.workspaces);
    } catch (err: any) {
      setError(err?.message || 'Permission required to access Accounts Manager');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user?.permissions.canManageAccounts && !user?.permissions.canResetPasswords && user?.role !== 'PRINCIPAL') {
    return (
      <AccessDeniedState
        title="Account Management Restricted"
        message={`Your designation (${user?.permissions.adminDesignation || user?.designation}) does not have System/Account Management permissions.`}
      />
    );
  }

  if (loading && accounts.length === 0) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await staffApi.createAdminAccount({
        accountKind,
        fullName: fullName.trim(),
        email: email.trim(),
        mobile: mobile.trim(),
        username: username.trim(),
        password,
        staffRole: accountKind === 'STAFF' ? staffRole : undefined,
        workspaceId: workspaceId || undefined,
        employeeId: employeeId.trim() || undefined,
        department,
        adminDesignation: staffRole === 'ADMINISTRATIVE_STAFF' ? adminDesignation : undefined,
        adminModules:
          staffRole === 'ADMINISTRATIVE_STAFF'
            ? {
                canManageAccounts: permAccounts,
                canResetPasswords: permAccounts,
                canManageAdmissions: permAdmissions,
                canManageStudents: permAdmissions,
                canManageFees: permFees,
                canApplyFeeDiscounts: permFees,
                canManageAcademics: permAcademics,
                canManageStaffRecords: permStaff,
              }
            : undefined,
        otherStaffCategory: staffRole === 'OTHER_STAFF' ? otherStaffCategory : undefined,
        canAccessDutyStudentRoster: staffRole === 'OTHER_STAFF' ? allowDutyRoster : undefined,
        linkedStudentIds:
          accountKind !== 'STAFF'
            ? linkedStudentIds.split(',').map((s) => s.trim()).filter(Boolean)
            : undefined,
      });
      notify(
        res?.pendingApproval
          ? 'Sensitive Principal account created in SUSPENDED state pending Principal approval.'
          : 'Login account created and logged cleanly.',
        'success'
      );
      setOpenCreate(false);
      setFullName('');
      setEmail('');
      setUsername('');
      setEmployeeId('');
      setWorkspaceId('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to create account', 'error');
    }
  };

  const handleToggleStatus = async (acc: AdminManagedAccountSummary) => {
    try {
      const next = acc.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
      await staffApi.toggleAccountStatus(acc.id, next);
      notify(`${acc.fullName} updated to ${next}.`, 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Status update failed', 'error');
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      await staffApi.resetManagedPassword(resetTarget.id, resetPwd);
      notify(`Password reset for ${resetTarget.fullName}.`, 'success');
      setResetTarget(null);
    } catch (err: any) {
      notify(err?.message || 'Reset failed', 'error');
    }
  };

  const filtered = accounts.filter(
    (a) =>
      !search.trim() ||
      a.fullName.toLowerCase().includes(search.toLowerCase()) ||
      a.email.toLowerCase().includes(search.toLowerCase()) ||
      a.roleLabel.toLowerCase().includes(search.toLowerCase()) ||
      a.employeeIdOrStudentId.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">{t('Account & Login Management')}</Typography>
          <Typography variant="body2" color="text.secondary">
            Provision Staff, Student & Parent logins, link multi-role accounts via Employee ID, manage status, and reset passwords
          </Typography>
        </Box>
        {user?.role === 'ADMINISTRATIVE_STAFF' && user.permissions.canManageAccounts && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenCreate(true)} sx={{ bgcolor: '#0f766e' }}>
            {t('Create Login Account')}
          </Button>
        )}
      </Box>

      <Alert severity="info" variant="outlined">
        <strong>Security Boundary:</strong> Creating a Principal login queues a <strong>Pending Principal Approval</strong> governance ticket. Admin Staff can link secondary staff logins by entering an existing Employee ID (e.g., <code>EMP-TCH-104</code>).
      </Alert>

      <Card>
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
          <TextField
            size="small"
            placeholder="Search by name, email, role, or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ width: 320 }}
          />
          <Typography variant="caption" color="text.secondary">
            Showing {filtered.length} of {accounts.length} school accounts
          </Typography>
        </Box>
        <Divider />
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Name & Email</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Kind / Login Role</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Employee / Linked ID</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Scope / Designation</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((acc) => (
                <TableRow key={acc.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight={700}>{acc.fullName}</Typography>
                    <Typography variant="caption" color="text.secondary">{acc.email} • @{acc.username}</Typography>
                  </TableCell>
                  <TableCell>
                    <Chip size="small" label={`${acc.accountKind}: ${acc.roleLabel}`} variant="outlined" />
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{acc.employeeIdOrStudentId}</TableCell>
                  <TableCell>{acc.departmentOrClass}</TableCell>
                  <TableCell><StatusBadge status={acc.status} /></TableCell>
                  <TableCell align="right">
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.75 }}>
                      {user?.role === 'ADMINISTRATIVE_STAFF' && user.permissions.canResetPasswords && (
                        <Button size="small" startIcon={<ResetIcon />} onClick={() => setResetTarget(acc)}>
                          Reset Pw
                        </Button>
                      )}
                      {user?.role === 'ADMINISTRATIVE_STAFF' && acc.accountKind === 'STAFF' && acc.id !== user.id && (
                        <Button
                          size="small"
                          color={acc.status === 'ACTIVE' ? 'warning' : 'success'}
                          onClick={() => handleToggleStatus(acc)}
                        >
                          {acc.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </Button>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Create Login Account Modal */}
      <Dialog open={openCreate} onClose={() => setOpenCreate(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Provision New Portal Account</DialogTitle>
        <Box component="form" onSubmit={handleCreate}>
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              select
              label="Account Category"
              size="small"
              value={accountKind}
              onChange={(e) => setAccountKind(e.target.value as 'STAFF' | 'STUDENT' | 'PARENT')}
            >
              <MenuItem value="STAFF">School Staff Login (/staff/login)</MenuItem>
              <MenuItem value="STUDENT">Student Portal Login (/portal/login)</MenuItem>
              <MenuItem value="PARENT">Parent Portal Login (/portal/login)</MenuItem>
            </TextField>

            {accountKind === 'STAFF' && (
              <Grid container spacing={1.5}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    select
                    label="Staff Login Role"
                    size="small"
                    fullWidth
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as StaffTopRole)}
                  >
                    <MenuItem value="TEACHER">Teacher</MenuItem>
                    <MenuItem value="HOD">Head of Department (HOD)</MenuItem>
                    <MenuItem value="ADMINISTRATIVE_STAFF">Administrative Staff</MenuItem>
                    <MenuItem value="OTHER_STAFF">Other Staff</MenuItem>
                    <MenuItem value="PRINCIPAL">Principal (Requires Approval)</MenuItem>
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Employee ID (Blank to auto-generate)"
                    size="small"
                    fullWidth
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="e.g. EMP-TCH-104 to link"
                  />
                </Grid>
              </Grid>
            )}

            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={6}>
                <TextField label="Full Name" size="small" fullWidth required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="Email" type="email" size="small" fullWidth required value={email} onChange={(e) => setEmail(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField label="Username" size="small" fullWidth required value={username} onChange={(e) => setUsername(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField label="Mobile" size="small" fullWidth required value={mobile} onChange={(e) => setMobile(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField label="Initial Password" size="small" fullWidth required value={password} onChange={(e) => setPassword(e.target.value)} />
              </Grid>
            </Grid>

            {accountKind === 'STAFF' ? (
              <>
                <TextField label="Department" size="small" fullWidth value={department} onChange={(e) => setDepartment(e.target.value)} />
                {workspaces.length > 0 && (
                  <TextField
                    select
                    label={t('Assigned Workspace')}
                    size="small"
                    fullWidth
                    value={workspaceId}
                    onChange={(e) => setWorkspaceId(e.target.value)}
                  >
                    <MenuItem value="">{t('Automatic (Default for Staff Role)')}</MenuItem>
                    {workspaces.map((ws) => (
                      <MenuItem key={ws.id} value={ws.id}>{t(ws.name)}</MenuItem>
                    ))}
                  </TextField>
                )}
                {staffRole === 'ADMINISTRATIVE_STAFF' && (
                  <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <TextField
                      select
                      label="Administrative Designation"
                      size="small"
                      fullWidth
                      sx={{ mb: 1 }}
                      value={adminDesignation}
                      onChange={(e) => setAdminDesignation(e.target.value as AdminDesignation)}
                    >
                      {['Office Administrator', 'Admission Officer', 'Accountant', 'HR Administrator', 'Academic Coordinator', 'System Administrator'].map((d) => (
                        <MenuItem key={d} value={d}>{d}</MenuItem>
                      ))}
                    </TextField>
                    <Typography variant="caption" fontWeight={700} display="block">
                      Scoped Permissions (Principle of Least Privilege):
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      <FormControlLabel control={<Checkbox size="small" checked={permAdmissions} onChange={(e) => setPermAdmissions(e.target.checked)} />} label={<Typography variant="caption">Admissions & Students</Typography>} />
                      <FormControlLabel control={<Checkbox size="small" checked={permFees} onChange={(e) => setPermFees(e.target.checked)} />} label={<Typography variant="caption">Fees & Finance</Typography>} />
                      <FormControlLabel control={<Checkbox size="small" checked={permStaff} onChange={(e) => setPermStaff(e.target.checked)} />} label={<Typography variant="caption">Staff Allocations</Typography>} />
                      <FormControlLabel control={<Checkbox size="small" checked={permAcademics} onChange={(e) => setPermAcademics(e.target.checked)} />} label={<Typography variant="caption">Academic Setup</Typography>} />
                      <FormControlLabel control={<Checkbox size="small" checked={permAccounts} onChange={(e) => setPermAccounts(e.target.checked)} />} label={<Typography variant="caption">Accounts & Reset</Typography>} />
                    </Box>
                  </Box>
                )}
                {staffRole === 'OTHER_STAFF' && (
                  <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <TextField
                      select
                      label="Other Staff Operational Designation"
                      size="small"
                      fullWidth
                      sx={{ mb: 1 }}
                      value={otherStaffCategory}
                      onChange={(e) => setOtherStaffCategory(e.target.value)}
                    >
                      {[
                        'Librarian',
                        'Lab Assistant',
                        'Driver',
                        'Transport Attendant',
                        'School Nurse',
                        'Security Staff',
                        'Maintenance Staff',
                        'Canteen Staff',
                        'Hostel Warden',
                        'Housekeeping Staff',
                        'Gardener',
                        'Electrician',
                        'Plumber',
                        'Other Support Staff',
                      ].map((cat) => (
                        <MenuItem key={cat} value={cat}>{cat}</MenuItem>
                      ))}
                    </TextField>
                    <FormControlLabel
                      control={<Checkbox size="small" checked={allowDutyRoster} onChange={(e) => setAllowDutyRoster(e.target.checked)} />}
                      label={<Typography variant="caption">Allow duty-scoped student contact lookup (No marks or fees)</Typography>}
                    />
                  </Box>
                )}
              </>
            ) : (
              <TextField
                label="Linked Student ID(s) (comma-separated)"
                size="small"
                fullWidth
                value={linkedStudentIds}
                onChange={(e) => setLinkedStudentIds(e.target.value)}
              />
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpenCreate(false)}>Cancel</Button>
            <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>Create Account</Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Password Reset Modal */}
      <Dialog open={Boolean(resetTarget)} onClose={() => setResetTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Reset Account Password</DialogTitle>
        <Box component="form" onSubmit={handleReset}>
          <DialogContent dividers>
            <Typography variant="body2" sx={{ mb: 1.5 }}>
              Setting new password for <strong>{resetTarget?.fullName}</strong> ({resetTarget?.email})
            </Typography>
            <TextField
              label="New Temporary Password (min 8 chars)"
              size="small"
              fullWidth
              required
              value={resetPwd}
              onChange={(e) => setResetPwd(e.target.value)}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setResetTarget(null)}>Cancel</Button>
            <Button type="submit" variant="contained" color="warning">Reset Password</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
};

// ==============================================================================
// Workday-Inspired Modules & Workspaces Configurator for School Admin / Principal
// ==============================================================================
export const AdminFeatureManagementPage: React.FC = () => {
  const { user, notify, refreshSchoolContext } = useStaff();
  const { t } = useLanguage();
  const [config, setConfig] = useState<SchoolFeatureConfigBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cfg = await staffApi.getFeatureConfig();
      setConfig(cfg);
    } catch (err: any) {
      setError(err?.message || 'Unable to load school module and workspace configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  if (!user?.permissions.canManageAccounts && user?.role !== 'PRINCIPAL') {
    return (
      <AccessDeniedState
        title={t('Modules & Workspace Configuration')}
        message={t('Access restricted to Principal or School Administrator with account & system configuration rights.')}
      />
    );
  }

  if (loading && !config) return <LoadingState lines={5} />;
  if (error && !config) return <ErrorState message={error} onRetry={loadConfig} />;
  if (!config) return null;

  const afterMutation = async (nextCfg: SchoolFeatureConfigBundle, toastMessage: string) => {
    setConfig(nextCfg);
    await refreshSchoolContext();
    notify(toastMessage, 'success');
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <WorkdayFeatureConfigurator
        config={config}
        mode="schoolAdmin"
        busy={busy}
        onSaveModules={async (updates, reason) => {
          setBusy(true);
          try {
            const nextCfg = await staffApi.updateSchoolModules(updates, reason);
            await afterMutation(nextCfg, t('School modules updated cleanly.'));
          } finally {
            setBusy(false);
          }
        }}
        onCreateWorkspace={async (payload) => {
          setBusy(true);
          try {
            const nextCfg = await staffApi.createWorkspace(payload);
            await afterMutation(nextCfg, t('Custom workspace created.'));
          } finally {
            setBusy(false);
          }
        }}
        onSaveWorkspace={async (workspaceId, payload, reason) => {
          setBusy(true);
          try {
            const nextCfg = await staffApi.updateWorkspace(workspaceId, payload, reason);
            await afterMutation(nextCfg, t('Workspace permissions updated cleanly.'));
          } finally {
            setBusy(false);
          }
        }}
        onResetWorkspace={async (workspaceId, reason) => {
          setBusy(true);
          try {
            const nextCfg = await staffApi.resetWorkspace(workspaceId, reason);
            await afterMutation(nextCfg, t('Workspace restored to default template.'));
          } finally {
            setBusy(false);
          }
        }}
        onSaveUserPermissions={async (userId, payload, reason) => {
          setBusy(true);
          try {
            const nextCfg = await staffApi.updateUserWorkspacePermissions(userId, payload, reason);
            await afterMutation(nextCfg, t('User workspace & permissions updated cleanly.'));
          } finally {
            setBusy(false);
          }
        }}
      />
    </Box>
  );
};
