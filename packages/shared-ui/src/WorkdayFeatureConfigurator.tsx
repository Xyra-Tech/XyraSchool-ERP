import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  InputAdornment,
  MenuItem,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import RestoreRoundedIcon from '@mui/icons-material/RestoreRounded';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import {
  SchoolFeatureConfigBundle,
  WORKSPACE_ACTIONS,
  WorkdayModuleState,
  WorkspaceActionKey,
  WorkspaceActionSet,
  WorkspaceTemplateConfig,
} from '@xyratech/shared-types/staff';
import { useLanguage } from './i18n';

export interface WorkdayFeatureConfiguratorProps {
  config: SchoolFeatureConfigBundle;
  mode: 'superAdmin' | 'schoolAdmin';
  busy?: boolean;
  onSaveModules: (
    updates: Array<{ featureKey: string; enabled: boolean }>,
    reason?: string
  ) => Promise<void>;
  onCreateWorkspace: (payload: {
    name: string;
    description?: string;
    baseRole: string;
    cloneFromWorkspaceId?: string;
  }) => Promise<void>;
  onSaveWorkspace: (
    workspaceId: string,
    payload: {
      name?: string;
      description?: string;
      modules: Array<{
        featureKey: string;
        enabled: boolean;
        actions: WorkspaceActionSet;
      }>;
    },
    reason?: string
  ) => Promise<void>;
  onResetWorkspace: (workspaceId: string, reason?: string) => Promise<void>;
  onSaveUserPermissions: (
    userId: string,
    payload: {
      workspaceId?: string | null;
      overrides?: Array<{
        featureKey: string;
        enabled?: boolean | null;
        actions?: Partial<WorkspaceActionSet> | null;
        clear?: boolean;
      }>;
    },
    reason?: string
  ) => Promise<void>;
}

const ACTION_META: Record<WorkspaceActionKey, { label: string; hint: string }> = {
  view: { label: 'View', hint: 'Open workspace and view records' },
  create: { label: 'Create', hint: 'Create new records or entries' },
  edit: { label: 'Edit', hint: 'Modify existing entries' },
  approve: { label: 'Approve', hint: 'Approve workflows or requests' },
  publish: { label: 'Publish', hint: 'Publish official results, schedules or notices' },
  export: { label: 'Export', hint: 'Download spreadsheets or reports' },
};

const BASE_ROLE_OPTIONS = [
  { value: 'ADMINISTRATIVE_STAFF', label: 'Administrative Staff' },
  { value: 'TEACHER', label: 'Teacher' },
  { value: 'HOD', label: 'Head of Department (HOD)' },
  { value: 'PRINCIPAL', label: 'Principal' },
  { value: 'OTHER_STAFF', label: 'Other Staff' },
  { value: 'PARENT', label: 'Parent' },
  { value: 'STUDENT', label: 'Student' },
];

export const WorkdayFeatureConfigurator: React.FC<WorkdayFeatureConfiguratorProps> = ({
  config,
  mode,
  busy = false,
  onSaveModules,
  onCreateWorkspace,
  onSaveWorkspace,
  onResetWorkspace,
  onSaveUserPermissions,
}) => {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'modules' | 'workspaces' | 'users' | 'history'>('modules');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ENABLED' | 'DISABLED' | 'LOCKED'>('ALL');
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  // Staged school-level module changes
  const [draftModules, setDraftModules] = useState<Record<string, boolean>>({});
  const [confirmDisableMod, setConfirmDisableMod] = useState<WorkdayModuleState | null>(null);

  // Staged workspace edits
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');
  const [draftWorkspaceMods, setDraftWorkspaceMods] = useState<
    Record<string, { enabled: boolean; actions: WorkspaceActionSet }>
  >({});
  const [wsSearch, setWsSearch] = useState('');
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [newWsForm, setNewWsForm] = useState({
    name: '',
    description: '',
    baseRole: 'ADMINISTRATIVE_STAFF',
    cloneFromWorkspaceId: '',
  });
  const [confirmDiscardNextTab, setConfirmDiscardNextTab] = useState<
    'modules' | 'workspaces' | 'users' | 'history' | null
  >(null);

  // User exception staging
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [draftUserWorkspaceId, setDraftUserWorkspaceId] = useState<string>('');
  const [draftUserOverrides, setDraftUserOverrides] = useState<
    Record<string, { enabled: boolean | null; actions: Partial<WorkspaceActionSet>; clear?: boolean }>
  >({});

  useEffect(() => {
    if (config.workspaces.length > 0 && !config.workspaces.some((w) => w.id === selectedWorkspaceId)) {
      setSelectedWorkspaceId(config.workspaces[0].id);
    }
  }, [config.workspaces, selectedWorkspaceId]);

  useEffect(() => {
    if (config.users.length > 0 && !config.users.some((u) => u.id === selectedUserId)) {
      setSelectedUserId(config.users[0].id);
    }
  }, [config.users, selectedUserId]);

  const selectedWorkspace: WorkspaceTemplateConfig | null = useMemo(
    () => config.workspaces.find((w) => w.id === selectedWorkspaceId) || null,
    [config.workspaces, selectedWorkspaceId]
  );

  const selectedUser = useMemo(
    () => config.users.find((u) => u.id === selectedUserId) || null,
    [config.users, selectedUserId]
  );

  useEffect(() => {
    setDraftUserWorkspaceId(selectedUser?.workspaceId || '');
    setDraftUserOverrides({});
  }, [selectedUserId, selectedUser?.workspaceId]);

  const hasUnsavedModuleChanges = Object.keys(draftModules).length > 0;
  const hasUnsavedWsChanges = Object.keys(draftWorkspaceMods).length > 0;
  const hasUnsavedUserChanges =
    Boolean(selectedUser && (draftUserWorkspaceId || '') !== (selectedUser.workspaceId || '')) ||
    Object.keys(draftUserOverrides).length > 0;
  const hasAnyUnsaved = hasUnsavedModuleChanges || hasUnsavedWsChanges || hasUnsavedUserChanges;

  useEffect(() => {
    if (!hasAnyUnsaved || typeof window === 'undefined') return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasAnyUnsaved]);

  const isModuleUpperLocked = useCallback(
    (mod: WorkdayModuleState): boolean => {
      if (config.hardLocked) return true;
      return mode === 'schoolAdmin'
        ? !mod.platformAvailable || !mod.planAllowed || !mod.groupAllowed || Boolean(mod.platformLocked)
        : !mod.platformAvailable || !mod.groupAllowed;
    },
    [config.hardLocked, mode]
  );

  const effectiveModuleToggle = (mod: WorkdayModuleState): boolean => {
    if (mod.key in draftModules) return draftModules[mod.key];
    return mod.schoolEnabled && mod.effectiveEnabled;
  };

  const handleToggleModule = (mod: WorkdayModuleState, nextVal: boolean) => {
    setActionError(null);
    const hasDependentEnabled = config.modules.some(
      (m) => m.dependsOn.includes(mod.key) && effectiveModuleToggle(m)
    );
    if (!nextVal && (mod.activeWorkflowCount > 0 || hasDependentEnabled) && !confirmDisableMod) {
      setConfirmDisableMod(mod);
      return;
    }
    const baseline = mod.schoolEnabled && mod.effectiveEnabled;
    setDraftModules((prev) => {
      const next = { ...prev };
      if (nextVal === baseline) delete next[mod.key];
      else next[mod.key] = nextVal;

      // Auto-enable unlocked prerequisite dependencies when turning a dependent module ON
      if (nextVal) {
        const queue = [...mod.dependsOn];
        const visited = new Set<string>();
        while (queue.length > 0) {
          const depKey = queue.shift()!;
          if (visited.has(depKey)) continue;
          visited.add(depKey);
          const depMod = config.modules.find((m) => m.key === depKey);
          if (!depMod || isModuleUpperLocked(depMod)) continue;
          const depBaseline = depMod.schoolEnabled && depMod.effectiveEnabled;
          if (!depBaseline) next[depMod.key] = true;
          else if (depMod.key in next && next[depMod.key] === false) delete next[depMod.key];
          for (const parentDep of depMod.dependsOn) queue.push(parentDep);
        }
      }
      return next;
    });
  };

  const categorizedModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    const groups: Array<{ category: string; items: WorkdayModuleState[] }> = [];
    for (const cat of config.categories) {
      const items = config.modules.filter((m) => {
        if (m.moduleCategory !== cat) return false;
        const lockedByUpper = isModuleUpperLocked(m);
        const curEnabled = m.key in draftModules ? draftModules[m.key] : m.effectiveEnabled;
        if (statusFilter === 'ENABLED' && !curEnabled) return false;
        if (statusFilter === 'DISABLED' && curEnabled) return false;
        if (statusFilter === 'LOCKED' && !lockedByUpper) return false;
        if (q && !m.name.toLowerCase().includes(q) && !m.description.toLowerCase().includes(q) && !cat.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });
      if (items.length > 0) groups.push({ category: cat, items });
    }
    return groups;
  }, [config.categories, config.modules, draftModules, isModuleUpperLocked, search, statusFilter]);

  const getWsModuleRule = (featureKey: string): { enabled: boolean; actions: WorkspaceActionSet } => {
    if (draftWorkspaceMods[featureKey]) return draftWorkspaceMods[featureKey];
    return (
      selectedWorkspace?.modules[featureKey] || {
        enabled: false,
        actions: { view: false, create: false, edit: false, approve: false, publish: false, export: false },
      }
    );
  };

  const stageWsModule = (
    featureKey: string,
    updater: (cur: { enabled: boolean; actions: WorkspaceActionSet }) => { enabled: boolean; actions: WorkspaceActionSet }
  ) => {
    setActionError(null);
    const cur = getWsModuleRule(featureKey);
    const updated = updater(cur);
    setDraftWorkspaceMods((prev) => ({
      ...prev,
      [featureKey]: updated,
    }));
  };

  const handleDiscardAll = () => {
    setDraftModules({});
    setDraftWorkspaceMods({});
    setDraftUserOverrides({});
    setDraftUserWorkspaceId(selectedUser?.workspaceId || '');
    setReason('');
    setActionError(null);
  };

  const handleSaveActive = async () => {
    setActionError(null);
    try {
      if (hasUnsavedModuleChanges) {
        const updates = Object.entries(draftModules).map(([featureKey, enabled]) => ({ featureKey, enabled }));
        await onSaveModules(updates, reason || undefined);
        setDraftModules({});
      }
      if (hasUnsavedWsChanges && selectedWorkspace) {
        const modules = Object.entries(draftWorkspaceMods).map(([featureKey, val]) => ({
          featureKey,
          enabled: val.enabled,
          actions: val.actions,
        }));
        await onSaveWorkspace(selectedWorkspace.id, { modules }, reason || undefined);
        setDraftWorkspaceMods({});
      }
      if (hasUnsavedUserChanges && selectedUser) {
        const overrides = Object.entries(draftUserOverrides).map(([featureKey, val]) => ({
          featureKey,
          enabled: val.enabled,
          actions: val.actions,
          clear: val.clear,
        }));
        await onSaveUserPermissions(
          selectedUser.id,
          {
            workspaceId: draftUserWorkspaceId || null,
            overrides,
          },
          reason || undefined
        );
        setDraftUserOverrides({});
      }
      setReason('');
    } catch (err: any) {
      setActionError(err?.message || t('Failed to save configuration changes.'));
    }
  };

  const requestTabChange = (nextTab: 'modules' | 'workspaces' | 'users' | 'history') => {
    if (nextTab === tab) return;
    if (hasAnyUnsaved) {
      setConfirmDiscardNextTab(nextTab);
      return;
    }
    setTab(nextTab);
  };

  const enabledCount = config.modules.filter((m) => effectiveModuleToggle(m)).length;
  const lockedCount = config.modules.filter((m) => isModuleUpperLocked(m)).length;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* Executive Header Strip */}
      <Card sx={{ borderRadius: 2.5, border: '1px solid #e2e8f0', boxShadow: 'none' }}>
        <CardContent sx={{ p: 2.5 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ md: 'center' }}
            gap={2}
          >
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Typography variant="h6" fontWeight={700}>
                  {t('Modules & Workspace Configuration')}
                </Typography>
                <Chip size="small" color="primary" variant="outlined" label={`${t('Plan')}: ${config.planName}`} />
                {config.group && (
                  <Chip size="small" color="secondary" variant="outlined" label={`${t('Trust / Group')}: ${config.group.name}`} />
                )}
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {t('Platform availability → Subscription plan → School group → Individual school → Workspace → User exceptions (most restrictive rule wins)')}
              </Typography>
            </Box>

            <Stack direction="row" spacing={1} flexWrap="wrap">
              <Chip
                icon={<CheckCircleOutlineIcon fontSize="small" />}
                label={`${enabledCount}/${config.modules.length} ${t('Enabled')}`}
                color="success"
                variant="outlined"
              />
              {lockedCount > 0 && (
                <Chip
                  icon={<LockOutlinedIcon fontSize="small" />}
                  label={`${lockedCount} ${t('Locked')}`}
                  variant="outlined"
                />
              )}
              <Chip label={`${config.workspaces.length} ${t('Workspaces')}`} variant="outlined" />
            </Stack>
          </Stack>

          <Divider sx={{ my: 2 }} />

          <Tabs
            value={tab}
            onChange={(_, v) => requestTabChange(v)}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab value="modules" icon={<TuneRoundedIcon fontSize="small" />} iconPosition="start" label={t('School Modules')} />
            <Tab value="workspaces" label={t('Workspaces & Actions')} />
            <Tab value="users" label={t('User Exceptions')} />
            <Tab value="history" icon={<HistoryRoundedIcon fontSize="small" />} iconPosition="start" label={t('Configuration History')} />
          </Tabs>
        </CardContent>
      </Card>

      {config.subscriptionWarning && (
        <Alert severity={config.hardLocked ? 'error' : 'warning'} sx={{ borderRadius: 2 }}>
          {config.subscriptionWarning}
        </Alert>
      )}
      {actionError && <Alert severity="error">{actionError}</Alert>}

      {/* Sticky Unsaved Changes Bar */}
      {hasAnyUnsaved && (
        <Alert
          severity="warning"
          icon={<WarningAmberRoundedIcon />}
          sx={{
            position: 'sticky',
            top: 12,
            zIndex: 10,
            borderRadius: 2,
            border: '1px solid #f59e0b',
            alignItems: 'center',
          }}
          action={
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
              <TextField
                size="small"
                placeholder={t('Audit reason (optional)')}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                sx={{ bgcolor: '#fff', minWidth: 200 }}
              />
              <Button size="small" color="inherit" disabled={busy} onClick={handleDiscardAll}>
                {t('Cancel')}
              </Button>
              <Button size="small" variant="contained" color="primary" disabled={busy} onClick={handleSaveActive}>
                {t('Save Changes')}
              </Button>
            </Stack>
          }
        >
          <Typography variant="body2" fontWeight={600}>
            {t('You have unsaved configuration changes')}
          </Typography>
        </Alert>
      )}

      {/* TAB 1: Category-Based School Module Management */}
      {tab === 'modules' && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Card sx={{ borderRadius: 2, border: '1px solid #e2e8f0', boxShadow: 'none' }}>
            <CardContent sx={{ p: 2 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
                <TextField
                  size="small"
                  fullWidth
                  placeholder={t('Search modules by name, category, or capability...')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchRoundedIcon fontSize="small" color="action" />
                      </InputAdornment>
                    ),
                  }}
                />
                <Stack direction="row" spacing={0.8} flexShrink={0}>
                  {(['ALL', 'ENABLED', 'DISABLED', 'LOCKED'] as const).map((f) => (
                    <Chip
                      key={f}
                      clickable
                      color={statusFilter === f ? 'primary' : 'default'}
                      variant={statusFilter === f ? 'filled' : 'outlined'}
                      label={
                        f === 'ALL'
                          ? t('All')
                          : f === 'ENABLED'
                            ? t('Enabled')
                            : f === 'DISABLED'
                              ? t('Disabled')
                              : t('Locked')
                      }
                      onClick={() => setStatusFilter(f)}
                    />
                  ))}
                </Stack>
              </Stack>
            </CardContent>
          </Card>

          {categorizedModules.length === 0 ? (
            <Alert severity="info">{t('No modules match your current search or filter.')}</Alert>
          ) : (
            categorizedModules.map((group) => (
              <Box key={group.category}>
                <Typography
                  variant="overline"
                  sx={{ fontWeight: 700, color: 'text.secondary', letterSpacing: 0.9, display: 'block', mb: 1 }}
                >
                  {t(group.category)}
                </Typography>
                <Grid container spacing={2}>
                  {group.items.map((mod) => {
                    const checked = effectiveModuleToggle(mod);
                    const lockedUpper = isModuleUpperLocked(mod);
                    const lockHint = mod.lockReason;
                    const dirty = mod.key in draftModules;

                    return (
                      <Grid item xs={12} md={6} lg={4} key={mod.key}>
                        <Card
                          sx={{
                            height: '100%',
                            borderRadius: 2,
                            border: dirty ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                            boxShadow: 'none',
                            bgcolor: checked ? '#ffffff' : '#f8fafc',
                          }}
                        >
                          <CardContent sx={{ p: 2.25, display: 'flex', flexDirection: 'column', gap: 1.25, height: '100%' }}>
                            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                              <Box sx={{ minWidth: 0 }}>
                                <Typography variant="subtitle1" fontWeight={700}>
                                  {t(mod.name)}
                                </Typography>
                                <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ mt: 0.5 }}>
                                  <Chip
                                    size="small"
                                    color={lockedUpper ? 'default' : checked ? 'success' : 'default'}
                                    variant={checked ? 'filled' : 'outlined'}
                                    label={
                                      lockedUpper
                                        ? t('Locked')
                                        : checked
                                          ? t('Enabled')
                                          : t('Disabled')
                                    }
                                  />
                                  {mod.activeWorkflowCount > 0 && (
                                    <Chip
                                      size="small"
                                      color="warning"
                                      variant="outlined"
                                      label={`${mod.activeWorkflowCount} ${t('Active Workflows')}`}
                                    />
                                  )}
                                </Stack>
                              </Box>
                              <Tooltip title={lockHint || (checked ? t('Disable module') : t('Enable module'))}>
                                <span>
                                  <Switch
                                    checked={checked}
                                    disabled={busy || lockedUpper}
                                    onChange={(_, val) => handleToggleModule(mod, val)}
                                  />
                                </span>
                              </Tooltip>
                            </Stack>

                            <Typography variant="body2" color="text.secondary" sx={{ flexGrow: 1 }}>
                              {t(mod.description)}
                            </Typography>

                            {lockHint && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <LockOutlinedIcon fontSize="inherit" /> {lockHint}
                              </Typography>
                            )}

                            <Divider />
                            <Stack direction="row" justifyContent="space-between" alignItems="center">
                              <Typography variant="caption" color="text.secondary">
                                {mod.dependsOn.length > 0 ? `${t('Depends on')}: ${mod.dependsOn.length}` : t('Standalone module')}
                              </Typography>
                              <Button
                                size="small"
                                onClick={() => {
                                  setWsSearch(mod.name);
                                  requestTabChange('workspaces');
                                }}
                              >
                                {t('Configure Workspace Access')}
                              </Button>
                            </Stack>
                          </CardContent>
                        </Card>
                      </Grid>
                    );
                  })}
                </Grid>
              </Box>
            ))
          )}
        </Box>
      )}

      {/* TAB 2: Configurable Workspaces */}
      {tab === 'workspaces' && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card sx={{ borderRadius: 2, border: '1px solid #e2e8f0', boxShadow: 'none' }}>
            <CardContent sx={{ p: 2.25 }}>
              <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2} alignItems={{ md: 'center' }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} flex={1}>
                  <TextField
                    select
                    size="small"
                    label={t('Select Workspace Template')}
                    value={selectedWorkspaceId}
                    onChange={(e) => {
                      if (hasUnsavedWsChanges) {
                        setActionError(t('Save or cancel pending workspace changes before switching workspaces.'));
                        return;
                      }
                      setSelectedWorkspaceId(e.target.value);
                    }}
                    sx={{ minWidth: 280 }}
                  >
                    {config.workspaces.map((ws) => (
                      <MenuItem key={ws.id} value={ws.id}>
                        {t(ws.name)} ({ws.userCount})
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    size="small"
                    placeholder={t('Filter modules inside workspace...')}
                    value={wsSearch}
                    onChange={(e) => setWsSearch(e.target.value)}
                    sx={{ minWidth: 220 }}
                  />
                </Stack>

                <Stack direction="row" spacing={1}>
                  {selectedWorkspace && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<RestoreRoundedIcon />}
                      disabled={busy}
                      onClick={async () => {
                        setActionError(null);
                        try {
                          await onResetWorkspace(selectedWorkspace.id, 'Restored default workspace template');
                          setDraftWorkspaceMods({});
                        } catch (err: any) {
                          setActionError(err?.message || t('Failed to restore default workspace'));
                        }
                      }}
                    >
                      {t('Restore Default')}
                    </Button>
                  )}
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<AddRoundedIcon />}
                    disabled={busy}
                    onClick={() => setCreateWsOpen(true)}
                  >
                    {t('Create Custom Workspace')}
                  </Button>
                </Stack>
              </Stack>

              {selectedWorkspace && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                  {t(selectedWorkspace.description)} · <strong>{selectedWorkspace.userCount}</strong> {t('assigned members')}
                </Typography>
              )}
            </CardContent>
          </Card>

          {selectedWorkspace && (
            <Grid container spacing={2}>
              {config.modules
                .filter((m) => {
                  const q = wsSearch.trim().toLowerCase();
                  return !q || m.name.toLowerCase().includes(q) || m.moduleCategory.toLowerCase().includes(q);
                })
                .map((mod) => {
                  const rule = getWsModuleRule(mod.key);
                  const schoolLocked = !mod.effectiveEnabled;
                  const effectiveEnabled = mod.effectiveEnabled && rule.enabled;

                  return (
                    <Grid item xs={12} md={6} key={mod.key}>
                      <Card
                        sx={{
                          borderRadius: 2,
                          border: draftWorkspaceMods[mod.key] ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                          boxShadow: 'none',
                          bgcolor: effectiveEnabled ? '#fff' : '#f8fafc',
                        }}
                      >
                        <CardContent sx={{ p: 2 }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Box>
                              <Typography variant="subtitle2" fontWeight={700}>
                                {t(mod.name)}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {t(mod.moduleCategory)}
                                {schoolLocked ? ` · ${t('Disabled at school/plan level')}` : ''}
                              </Typography>
                            </Box>
                            <Switch
                              size="small"
                              disabled={busy || schoolLocked}
                              checked={effectiveEnabled}
                              onChange={(_, checked) =>
                                stageWsModule(mod.key, (cur) => ({
                                  enabled: checked,
                                  actions: checked
                                    ? { ...cur.actions, view: true }
                                    : { view: false, create: false, edit: false, approve: false, publish: false, export: false },
                                }))
                              }
                            />
                          </Stack>

                          <Divider sx={{ my: 1.25 }} />
                          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>
                            {t('Permitted Actions')}
                          </Typography>
                          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                            {WORKSPACE_ACTIONS.map((act) => {
                              const active = effectiveEnabled && Boolean(rule.actions[act]);
                              return (
                                <Tooltip key={act} title={t(ACTION_META[act].hint)}>
                                  <span>
                                    <Chip
                                      size="small"
                                      clickable={!busy && effectiveEnabled}
                                      disabled={busy || !effectiveEnabled}
                                      color={active ? 'primary' : 'default'}
                                      variant={active ? 'filled' : 'outlined'}
                                      label={t(ACTION_META[act].label)}
                                      onClick={() =>
                                        stageWsModule(mod.key, (cur) => ({
                                          enabled: cur.enabled,
                                          actions: {
                                            ...cur.actions,
                                            [act]: !cur.actions[act],
                                          },
                                        }))
                                      }
                                    />
                                  </span>
                                </Tooltip>
                              );
                            })}
                          </Stack>
                        </CardContent>
                      </Card>
                    </Grid>
                  );
                })}
            </Grid>
          )}
        </Box>
      )}

      {/* TAB 3: User-Specific Exceptions & Workspace Assignment */}
      {tab === 'users' && (
        <Card sx={{ borderRadius: 2, border: '1px solid #e2e8f0', boxShadow: 'none' }}>
          <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {config.users.length === 0 ? (
              <Alert severity="info">
                {t('No provisioned school user accounts found in PostgreSQL yet for per-user overrides.')}
              </Alert>
            ) : (
              <>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                  <TextField
                    select
                    size="small"
                    label={t('Select School User')}
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    fullWidth
                  >
                    {config.users.map((u) => (
                      <MenuItem key={u.id} value={u.id}>
                        {u.fullName} — {u.designation || u.role} ({u.email})
                      </MenuItem>
                    ))}
                  </TextField>

                  <TextField
                    select
                    size="small"
                    label={t('Assigned Workspace')}
                    value={draftUserWorkspaceId}
                    onChange={(e) => setDraftUserWorkspaceId(e.target.value)}
                    fullWidth
                  >
                    <MenuItem value="">{t('Automatic (Default for Staff Role)')}</MenuItem>
                    {config.workspaces.map((ws) => (
                      <MenuItem key={ws.id} value={ws.id}>
                        {t(ws.name)}
                      </MenuItem>
                    ))}
                  </TextField>
                </Stack>

                <Divider />
                <Typography variant="subtitle2" fontWeight={700}>
                  {t('User-Specific Module Restrictions')}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t('Restrictions applied here apply only to this user and never bypass school, subscription or workspace locks.')}
                </Typography>

                <Grid container spacing={1.5}>
                  {config.modules.map((mod) => {
                    const existingOvr = config.userOverrides.find(
                      (o) => o.userId === selectedUserId && o.featureKey === mod.key
                    );
                    const staged = draftUserOverrides[mod.key];
                    const curEnabled = staged ? staged.enabled : existingOvr?.enabled ?? null;
                    const disabledUpper = !mod.effectiveEnabled;

                    return (
                      <Grid item xs={12} md={6} lg={4} key={mod.key}>
                        <Box
                          sx={{
                            p: 1.5,
                            borderRadius: 2,
                            border: '1px solid #e2e8f0',
                            bgcolor: curEnabled === false ? '#fff1f2' : '#ffffff',
                          }}
                        >
                          <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Box>
                              <Typography variant="body2" fontWeight={600}>
                                {t(mod.name)}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {curEnabled === false
                                  ? t('Explicitly Restricted for User')
                                  : disabledUpper
                                    ? t('Locked by School / Plan')
                                    : t('Inherits Workspace')}
                              </Typography>
                            </Box>
                            <Switch
                              size="small"
                              disabled={busy || disabledUpper}
                              checked={!disabledUpper && curEnabled !== false}
                              onChange={(_, checked) =>
                                setDraftUserOverrides((prev) => ({
                                  ...prev,
                                  [mod.key]: {
                                    enabled: checked ? null : false,
                                    actions: {},
                                    clear: checked,
                                  },
                                }))
                              }
                            />
                          </Stack>
                        </Box>
                      </Grid>
                    );
                  })}
                </Grid>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 4: Auditable Configuration History */}
      {tab === 'history' && (
        <Card sx={{ borderRadius: 2, border: '1px solid #e2e8f0', boxShadow: 'none' }}>
          <CardContent sx={{ p: 2.5 }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
              {t('Configuration Audit Trail')}
            </Typography>
            {config.history.length === 0 ? (
              <Alert severity="info">{t('No module or workspace changes recorded yet.')}</Alert>
            ) : (
              <Stack spacing={1.25}>
                {config.history.map((h) => (
                  <Box
                    key={h.id}
                    sx={{
                      p: 1.5,
                      borderRadius: 1.5,
                      border: '1px solid #e2e8f0',
                      bgcolor: '#f8fafc',
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" flexWrap="wrap" gap={1}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Chip size="small" label={h.scope} variant="outlined" />
                        <Typography variant="body2" fontWeight={600}>
                          {h.targetName || h.targetId}
                          {h.featureKey ? ` · ${h.featureKey}` : ''}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {h.actorEmail || 'Admin'} ({h.actorRole || 'ADMIN'}) · {new Date(h.createdAt).toLocaleString()}
                      </Typography>
                    </Stack>
                    {h.reason && (
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                        {t('Reason')}: {h.reason}
                      </Typography>
                    )}
                  </Box>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      )}

      {/* Active Workflow Confirmation Dialog */}
      <Dialog open={Boolean(confirmDisableMod)} onClose={() => setConfirmDisableMod(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <WarningAmberRoundedIcon color="warning" />
          {t('Confirm Disabling Module')}
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            <strong>{confirmDisableMod ? t(confirmDisableMod.name) : ''}</strong>{' '}
            {t('currently supports active school workflows or dependent capabilities.')}
          </Typography>
          <Alert severity="info">
            {t('All existing student, staff, financial and historical records are safely preserved, while module navigation and APIs will be paused immediately upon saving.')}
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDisableMod(null)}>{t('Keep Enabled')}</Button>
          <Button
            color="warning"
            variant="contained"
            onClick={() => {
              if (!confirmDisableMod) return;
              const mod = confirmDisableMod;
              setConfirmDisableMod(null);
              const baseline = mod.schoolEnabled && mod.effectiveEnabled;
              setDraftModules((prev) => {
                const next = { ...prev };
                if (false === baseline) delete next[mod.key];
                else next[mod.key] = false;
                return next;
              });
            }}
          >
            {t('Disable Module')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Unsaved Tab Navigation Warning */}
      <Dialog open={Boolean(confirmDiscardNextTab)} onClose={() => setConfirmDiscardNextTab(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('Discard Unsaved Changes?')}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {t('You have unsaved module or workspace configuration edits. Switching sections will discard these staged edits.')}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDiscardNextTab(null)}>{t('Stay Here')}</Button>
          <Button
            color="warning"
            variant="contained"
            onClick={() => {
              const target = confirmDiscardNextTab;
              setConfirmDiscardNextTab(null);
              handleDiscardAll();
              if (target) setTab(target);
            }}
          >
            {t('Discard & Switch')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Create Custom Workspace Dialog */}
      <Dialog open={createWsOpen} onClose={() => setCreateWsOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('Create Custom Workspace')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 1.75, pt: 2 }}>
          <TextField
            size="small"
            required
            label={t('Workspace Name')}
            placeholder={t('e.g. Exam Controller Workspace')}
            value={newWsForm.name}
            onChange={(e) => setNewWsForm((p) => ({ ...p, name: e.target.value }))}
          />
          <TextField
            size="small"
            select
            label={t('Base Login Role')}
            value={newWsForm.baseRole}
            onChange={(e) => setNewWsForm((p) => ({ ...p, baseRole: e.target.value }))}
          >
            {BASE_ROLE_OPTIONS.map((r) => (
              <MenuItem key={r.value} value={r.value}>{t(r.label)}</MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            select
            label={t('Clone Permissions From (Optional)')}
            value={newWsForm.cloneFromWorkspaceId}
            onChange={(e) => setNewWsForm((p) => ({ ...p, cloneFromWorkspaceId: e.target.value }))}
          >
            <MenuItem value="">{t('Start with Base Role Defaults')}</MenuItem>
            {config.workspaces.map((ws) => (
              <MenuItem key={ws.id} value={ws.id}>{t(ws.name)}</MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            multiline
            minRows={2}
            label={t('Description')}
            value={newWsForm.description}
            onChange={(e) => setNewWsForm((p) => ({ ...p, description: e.target.value }))}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateWsOpen(false)}>{t('Cancel')}</Button>
          <Button
            variant="contained"
            disabled={busy || !newWsForm.name.trim()}
            onClick={async () => {
              try {
                await onCreateWorkspace({
                  name: newWsForm.name.trim(),
                  description: newWsForm.description.trim() || undefined,
                  baseRole: newWsForm.baseRole,
                  cloneFromWorkspaceId: newWsForm.cloneFromWorkspaceId || undefined,
                });
                setCreateWsOpen(false);
                setNewWsForm({ name: '', description: '', baseRole: 'ADMINISTRATIVE_STAFF', cloneFromWorkspaceId: '' });
              } catch (err: any) {
                setActionError(err?.message || t('Failed to create workspace'));
              }
            }}
          >
            {t('Create Workspace')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
