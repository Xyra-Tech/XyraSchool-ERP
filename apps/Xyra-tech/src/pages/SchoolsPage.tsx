import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  ListItemText,
  MenuItem,
  Stack,
  Switch,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { useLanguage } from '@xyratech/shared-ui';
import { api, ApiError } from '../api';
import type { School, SchoolGroup } from '../types';
import { EmptyState, PageHeader, StatusChip, formatDate, formatDateTime } from '../components/shared';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING_ACTIVATION', label: 'Pending activation' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'ARCHIVED', label: 'Archived' },
];

export function SchoolsPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [tab, setTab] = useState<'schools' | 'groups'>('schools');
  const [schools, setSchools] = useState<School[]>([]);
  const [allSchools, setAllSchools] = useState<School[]>([]);
  const [groups, setGroups] = useState<SchoolGroup[]>([]);
  const [featureCatalog, setFeatureCatalog] = useState<Array<{ key: string; name: string; category: string; module_category?: string }>>([]);
  const [selectedGroup, setSelectedGroup] = useState<SchoolGroup | null>(null);
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [groupForm, setGroupForm] = useState({
    name: '',
    code: '',
    description: '',
    sharedPlanCode: 'STANDARD',
    schoolIds: [] as string[],
  });
  const [addSchoolId, setAddSchoolId] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadGroups = useCallback(async () => {
    try {
      const [gRes, catRes, sRes] = await Promise.all([
        api.get<{ data: SchoolGroup[] }>('/groups'),
        api.get<{ data: Array<{ key: string; name: string; category: string; module_category?: string }> }>('/plans/features'),
        api.get<{ data: School[] }>('/schools'),
      ]);
      setGroups(gRes.data);
      setFeatureCatalog(catRes.data);
      setAllSchools(sRes.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('Failed to load school groups'));
    }
  }, [t]);

  const loadGroupDetail = async (groupId: string) => {
    try {
      const res = await api.get<{ data: SchoolGroup }>(`/groups/${groupId}`);
      setSelectedGroup(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('Failed to load group detail'));
    }
  };

  useEffect(() => {
    if (tab === 'groups') {
      loadGroups();
    }
  }, [tab, loadGroups]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .get<{ data: School[] }>(
          `/schools?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`
        )
        .then((result) => {
          if (!cancelled) {
            setSchools(result.data);
            setError(null);
          }
        })
        .catch((err) => {
          if (!cancelled) setError(err.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, status]);

  return (
    <>
      <PageHeader
        title={tab === 'schools' ? t('Client schools') : t('School Groups & Trusts')}
        subtitle={
          tab === 'schools'
            ? t('Every tenant registered on the XyraTech platform, with provisioning and subscription state.')
            : t('Manage multi-school education trusts, shared subscription plans, and group-wide feature settings.')
        }
        action={
          tab === 'schools' ? (
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate('/schools/new')}>
              {t('Register school')}
            </Button>
          ) : (
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setGroupDialogOpen(true)}>
              {t('Create school group')}
            </Button>
          )
        }
      />

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab value="schools" label={t('Client Schools')} />
        <Tab value="groups" label={t('Trusts & School Groups')} />
      </Tabs>

      {notice && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {tab === 'groups' ? (
        <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: '1.1fr 1fr' } }}>
          <Card sx={{ p: 2.5 }}>
            <Typography variant="h6" gutterBottom>{t('Education Trusts & Groups')}</Typography>
            {groups.length === 0 ? (
              <EmptyState title={t('No school groups created')} description={t('Create a group to manage shared features and subscriptions across multiple schools.')} />
            ) : (
              <Stack spacing={1.5} sx={{ mt: 1.5 }}>
                {groups.map((grp) => (
                  <Card
                    key={grp.id}
                    variant="outlined"
                    sx={{
                      p: 2,
                      cursor: 'pointer',
                      borderColor: selectedGroup?.id === grp.id ? '#2563eb' : undefined,
                      bgcolor: selectedGroup?.id === grp.id ? '#f8fafc' : '#fff',
                    }}
                    onClick={() => loadGroupDetail(grp.id)}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                      <Box>
                        <Typography variant="subtitle1" fontWeight={700}>{grp.name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {grp.code} · {grp.shared_plan_code || 'CUSTOM'} · {grp.schools.length} {t('schools')}
                        </Typography>
                      </Box>
                      <StatusChip status={grp.status} />
                    </Stack>
                    {grp.schools.length > 0 && (
                      <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 1 }}>
                        {grp.schools.map((s) => (
                          <Chip key={s.id} size="small" label={s.name} variant="outlined" />
                        ))}
                      </Stack>
                    )}
                  </Card>
                ))}
              </Stack>
            )}
          </Card>

          <Card sx={{ p: 2.5 }}>
            {!selectedGroup ? (
              <EmptyState title={t('Select a school group')} description={t('Click a trust or school group on the left to manage member schools, shared features, and audit history.')} />
            ) : (
              <Stack spacing={2}>
                <Box>
                  <Typography variant="h6">{selectedGroup.name} ({selectedGroup.code})</Typography>
                  <Typography variant="caption" color="text.secondary">{selectedGroup.description || t('Shared trust configuration')}</Typography>
                </Box>

                <Divider />
                <Typography variant="caption" fontWeight={700} color="text.secondary">{t('MEMBER SCHOOLS')}</Typography>
                <Stack direction="row" spacing={1}>
                  <TextField
                    select
                    size="small"
                    label={t('Add school to group')}
                    value={addSchoolId}
                    onChange={(e) => setAddSchoolId(e.target.value)}
                    fullWidth
                  >
                    {allSchools.map((s) => (
                      <MenuItem key={s.id} value={s.id}>{s.name} ({s.code})</MenuItem>
                    ))}
                  </TextField>
                  <Button
                    variant="outlined"
                    size="small"
                    disabled={!addSchoolId}
                    onClick={async () => {
                      await api.post(`/groups/${selectedGroup.id}/schools`, { schoolId: addSchoolId });
                      setAddSchoolId('');
                      setNotice(t('School added to group.'));
                      await loadGroups();
                      await loadGroupDetail(selectedGroup.id);
                    }}
                  >
                    {t('Add')}
                  </Button>
                </Stack>
                <Stack spacing={0.75}>
                  {selectedGroup.schools.map((s) => (
                    <Stack key={s.id} direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 1, bgcolor: '#f8fafc', borderRadius: 1.5 }}>
                      <Box>
                        <Typography variant="body2" fontWeight={600}>{s.name}</Typography>
                        <Typography variant="caption" color="text.secondary">{s.code} · {s.plan_code}</Typography>
                      </Box>
                      <IconButton
                        size="small"
                        onClick={async () => {
                          await api.del(`/groups/${selectedGroup.id}/schools/${s.id}`);
                          setNotice(t('School removed from group.'));
                          await loadGroups();
                          await loadGroupDetail(selectedGroup.id);
                        }}
                      >
                        <DeleteOutlineRoundedIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  ))}
                </Stack>

                <Divider />
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <TextField
                    select
                    size="small"
                    label={t('Shared group plan')}
                    value={selectedGroup.shared_plan_code || 'STANDARD'}
                    onChange={async (e) => {
                      await api.put(`/groups/${selectedGroup.id}/subscription`, { sharedPlanCode: e.target.value, applyToMembers: true });
                      setNotice(t('Shared group subscription applied to member schools.'));
                      await loadGroups();
                      await loadGroupDetail(selectedGroup.id);
                    }}
                    fullWidth
                  >
                    {['STARTER', 'STANDARD', 'ENTERPRISE', 'CUSTOM'].map((p) => (
                      <MenuItem key={p} value={p}>{p}</MenuItem>
                    ))}
                  </TextField>
                </Stack>

                <Divider />
                <Typography variant="caption" fontWeight={700} color="text.secondary">{t('GROUP MODULE RESTRICTIONS')}</Typography>
                <Box sx={{ maxHeight: 280, overflowY: 'auto' }}>
                  {featureCatalog.map((feat) => {
                    const setting = selectedGroup.features.find((f) => f.feature_key === feat.key);
                    const checked = setting ? setting.enabled : true;
                    return (
                      <Stack key={feat.key} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                        <Box>
                          <Typography variant="body2" fontWeight={600}>{t(feat.name)}</Typography>
                          <Typography variant="caption" color="text.secondary">{t(feat.module_category || feat.category)}</Typography>
                        </Box>
                        <Switch
                          size="small"
                          checked={checked}
                          onChange={async (_, nextVal) => {
                            await api.put(`/groups/${selectedGroup.id}/features`, {
                              featureKey: feat.key,
                              enabled: nextVal,
                              reason: `Group setting updated to ${nextVal}`,
                            });
                            setNotice(t('Group feature configuration updated.'));
                            await loadGroups();
                            await loadGroupDetail(selectedGroup.id);
                          }}
                        />
                      </Stack>
                    );
                  })}
                </Box>

                {(selectedGroup.auditLogs || []).length > 0 && (
                  <>
                    <Divider />
                    <Typography variant="caption" fontWeight={700} color="text.secondary">{t('GROUP AUDIT HISTORY')}</Typography>
                    <Stack spacing={0.5} sx={{ maxHeight: 150, overflowY: 'auto' }}>
                      {selectedGroup.auditLogs!.map((log) => (
                        <Typography key={log.id} variant="caption" color="text.secondary">
                          {log.action} · {log.actor_email || 'Admin'} · {formatDateTime(log.created_at)}
                        </Typography>
                      ))}
                    </Stack>
                  </>
                )}
              </Stack>
            )}
          </Card>
        </Box>
      ) : (
      <Card>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.6} sx={{ p: 2.2 }}>
          <TextField
            placeholder={t('Search by school name, code or city')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            fullWidth
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" sx={{ color: '#94a3b8' }} />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            sx={{ minWidth: { sm: 210 } }}
          >
            {STATUS_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {t(option.label)}
              </MenuItem>
            ))}
          </TextField>
        </Stack>

        {error && (
          <Alert severity="error" sx={{ mx: 2.2, mb: 2 }}>
            {error}
          </Alert>
        )}

        {loading ? (
          <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
            <CircularProgress size={28} />
          </Box>
        ) : schools.length === 0 ? (
          <EmptyState
            title={t('No schools match this view')}
            description={t('Adjust the filters, or register the first client school.')}
          />
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>{t('School')}</TableCell>
                  <TableCell>{t('Location')}</TableCell>
                  <TableCell>{t('Plan')}</TableCell>
                  <TableCell>{t('School admin')}</TableCell>
                  <TableCell align="center">{t('Users')}</TableCell>
                  <TableCell>{t('Status')}</TableCell>
                  <TableCell align="right">{t('Registered')}</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {schools.map((school) => (
                  <TableRow
                    key={school.id}
                    hover
                    sx={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/schools/${school.id}`)}
                  >
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {school.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {school.code} · {school.boardAffiliation}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{school.city}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {school.state}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {school.planCode}
                      </Typography>
                      {school.subscriptionStatus && (
                        <Typography variant="caption" color="text.secondary">
                          {school.subscriptionStatus}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{school.invitationEmail || '—'}</Typography>
                      {school.invitationStatus && (
                        <Typography variant="caption" color="text.secondary">
                          {t('Invitation')} {school.invitationStatus.toLowerCase()}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="center">{school.userCount}</TableCell>
                    <TableCell>
                      <StatusChip status={school.status} />
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="caption" color="text.secondary">
                        {formatDate(school.createdAt)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <ChevronRightRoundedIcon fontSize="small" sx={{ color: '#94a3b8' }} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Card>
      )}

      <Dialog open={groupDialogOpen} onClose={() => setGroupDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{t('Create School Group / Education Trust')}</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: 1 }}>
          <TextField label={t('Group / Trust Name')} value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} />
          <TextField label={t('Group Code')} placeholder="ABC-TRUST" value={groupForm.code} onChange={(e) => setGroupForm({ ...groupForm, code: e.target.value })} />
          <TextField label={t('Description')} value={groupForm.description} onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })} />
          <TextField select label={t('Shared Plan')} value={groupForm.sharedPlanCode} onChange={(e) => setGroupForm({ ...groupForm, sharedPlanCode: e.target.value })}>
            {['STARTER', 'STANDARD', 'ENTERPRISE', 'CUSTOM'].map((p) => (
              <MenuItem key={p} value={p}>{p}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label={t('Member Schools')}
            SelectProps={{ multiple: true, renderValue: (sel) => `${(sel as string[]).length} selected` }}
            value={groupForm.schoolIds}
            onChange={(e) => setGroupForm({ ...groupForm, schoolIds: typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value })}
          >
            {allSchools.map((s) => (
              <MenuItem key={s.id} value={s.id}>
                <Checkbox checked={groupForm.schoolIds.includes(s.id)} size="small" />
                <ListItemText primary={`${s.name} (${s.code})`} />
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setGroupDialogOpen(false)}>{t('Cancel')}</Button>
          <Button
            variant="contained"
            disabled={!groupForm.name.trim() || !groupForm.code.trim()}
            onClick={async () => {
              const res = await api.post<{ data: SchoolGroup }>('/groups', groupForm);
              setGroupDialogOpen(false);
              setGroupForm({ name: '', code: '', description: '', sharedPlanCode: 'STANDARD', schoolIds: [] });
              setNotice(t('School group created.'));
              await loadGroups();
              await loadGroupDetail(res.data.id);
            }}
          >
            {t('Create group')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
