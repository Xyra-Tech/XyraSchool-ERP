import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  AddOutlined as AddIcon,
  HowToRegOutlined as ConvertIcon,
  PeopleOutline as EnquiriesIcon,
  EventAvailableOutlined as InterviewIcon,
  TrendingUpOutlined as RateIcon,
  PhoneInTalkOutlined as FollowUpIcon,
} from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { EmptyState, ErrorState, LoadingState, MetricCard, PortalDataTable, StatusBadge, TableColumn } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

const STAGES = [
  'NEW',
  'CONTACTED',
  'FOLLOW_UP',
  'APPLIED',
  'INTERVIEW_SCHEDULED',
  'OFFERED',
  'WAITLISTED',
  'ADMITTED',
  'REJECTED',
] as const;

export const AdmissionsCrmPage: React.FC = () => {
  const { notify } = useStaff();
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>({ total: 0, admitted: 0, interviews: 0, conversionRate: 0, bySource: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState('ALL');

  const [newOpen, setNewOpen] = useState(false);
  const [form, setForm] = useState({
    studentName: '',
    parentName: '',
    parentPhone: '',
    parentEmail: '',
    targetClass: '8-A',
    source: 'ONLINE' as 'ONLINE' | 'WALK_IN' | 'PHONE' | 'WEBSITE' | 'REFERRAL',
    priority: 'MEDIUM' as 'LOW' | 'MEDIUM' | 'HIGH',
    notes: '',
  });

  const [selected, setSelected] = useState<any | null>(null);
  const [followUpSummary, setFollowUpSummary] = useState('');
  const [followUpChannel, setFollowUpChannel] = useState<'CALL' | 'WALK_IN' | 'EMAIL' | 'WHATSAPP' | 'NOTE'>('CALL');
  const [convertClass, setConvertClass] = useState('8-A');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await staffApi.getAdmissionsEnquiries();
      setEnquiries(data.enquiries);
      setAnalytics(data.analytics);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Admissions CRM');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () => (stageFilter === 'ALL' ? enquiries : enquiries.filter((e) => e.stage === stageFilter)),
    [enquiries, stageFilter]
  );

  const handleCreate = async () => {
    try {
      await staffApi.createAdmissionsEnquiry(form);
      notify('Admission enquiry created.', 'success');
      setNewOpen(false);
      setForm({ studentName: '', parentName: '', parentPhone: '', parentEmail: '', targetClass: '8-A', source: 'ONLINE', priority: 'MEDIUM', notes: '' });
      await load();
    } catch (err: any) {
      notify(err?.message || 'Failed to create enquiry', 'error');
    }
  };

  const handleStageChange = async (id: string, stage: string) => {
    try {
      const upd = await staffApi.updateAdmissionsEnquiry(id, { stage });
      setSelected((prev: any) => (prev ? { ...prev, ...upd } : null));
      notify(`Stage updated to ${stage}.`, 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Update failed', 'error');
    }
  };

  const handleAddFollowUp = async () => {
    if (!selected || !followUpSummary.trim()) return;
    try {
      await staffApi.addAdmissionsFollowUp(selected.id, { channel: followUpChannel, summary: followUpSummary.trim() });
      setFollowUpSummary('');
      notify('Follow-up logged.', 'success');
      await load();
      setSelected(null);
    } catch (err: any) {
      notify(err?.message || 'Failed to log follow-up', 'error');
    }
  };

  const handleConvert = async () => {
    if (!selected) return;
    try {
      const res = await staffApi.convertAdmissionsEnquiry(selected.id, {
        classSectionId: convertClass,
        gender: 'Male',
        dateOfBirth: '2014-05-15',
        bloodGroup: 'O+',
        annualFeeAmount: 75000,
      });
      notify(`Applicant converted to Student ${res.studentCode}!`, 'success');
      setSelected(null);
      await load();
    } catch (err: any) {
      notify(err?.message || 'Conversion failed', 'error');
    }
  };

  if (loading && enquiries.length === 0) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns: TableColumn<any>[] = [
    { id: 'code', label: 'Enquiry #', render: (r) => <Typography variant="body2" fontWeight={700}>{r.enquiry_code}</Typography> },
    { id: 'student', label: 'Applicant', render: (r) => <Typography variant="body2">{r.student_name}</Typography> },
    { id: 'parent', label: 'Parent / Phone', render: (r) => <Typography variant="caption">{r.parent_name} • {r.parent_phone}</Typography> },
    { id: 'class', label: 'Target Class', render: (r) => <Chip size="small" label={r.target_class} /> },
    { id: 'source', label: 'Source', render: (r) => <Chip size="small" variant="outlined" label={r.source} /> },
    { id: 'stage', label: 'Pipeline Stage', render: (r) => <StatusBadge status={r.stage} /> },
    {
      id: 'actions',
      label: 'Actions',
      render: (r) => (
        <Button size="small" variant="outlined" onClick={() => { setSelected(r); setConvertClass(r.target_class || '8-A'); }}>
          Manage
        </Button>
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">Admissions & Enrolment CRM</Typography>
          <Typography variant="body2" color="text.secondary">
            Track leads from enquiry through interviews, follow-ups, and one-click applicant-to-student conversion.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setNewOpen(true)}>
          New Enquiry
        </Button>
      </Box>

      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard label="Total Enquiries" value={analytics.total} subtext="All active leads" icon={<EnquiriesIcon />} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard label="Interviews Scheduled" value={analytics.interviews} subtext="Awaiting assessment" icon={<InterviewIcon />} tone="amber" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard label="Admitted" value={analytics.admitted} subtext="Converted to students" icon={<ConvertIcon />} tone="emerald" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard label="Conversion Rate" value={`${analytics.conversionRate}%`} subtext="Enquiry to admission" icon={<RateIcon />} tone="azure" />
        </Grid>
      </Grid>

      <Card>
        <CardContent>
          <Stack direction="row" spacing={1} flexWrap="wrap" gap={1} alignItems="center">
            <Typography variant="caption" fontWeight={700} color="text.secondary">FILTER STAGE:</Typography>
            <Chip label="ALL" clickable color={stageFilter === 'ALL' ? 'primary' : 'default'} onClick={() => setStageFilter('ALL')} size="small" />
            {STAGES.map((st) => (
              <Chip key={st} label={st} clickable color={stageFilter === st ? 'primary' : 'default'} onClick={() => setStageFilter(st)} size="small" />
            ))}
          </Stack>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="No Enquiries Found" description="Create a new enquiry to start tracking admissions leads." />
      ) : (
        <PortalDataTable
          columns={columns}
          rows={filtered}
          getRowId={(r) => r.id}
          searchPlaceholder="Search applicant, parent, or enquiry #..."
          searchText={(r) => `${r.enquiry_code} ${r.student_name} ${r.parent_name} ${r.parent_phone}`}
        />
      )}

      {/* New Enquiry Dialog */}
      <Dialog open={newOpen} onClose={() => setNewOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>New Admission Enquiry</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Applicant Name" value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} fullWidth required />
            <TextField label="Parent / Guardian Name" value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} fullWidth required />
            <TextField label="Parent Phone" value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} fullWidth required />
            <TextField label="Parent Email" value={form.parentEmail} onChange={(e) => setForm({ ...form, parentEmail: e.target.value })} fullWidth />
            <TextField label="Target Class" value={form.targetClass} onChange={(e) => setForm({ ...form, targetClass: e.target.value })} fullWidth />
            <TextField select label="Lead Source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value as any })} fullWidth>
              {['ONLINE', 'WALK_IN', 'PHONE', 'WEBSITE', 'REFERRAL'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            </TextField>
            <TextField label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} fullWidth multiline rows={2} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate}>Save Enquiry</Button>
        </DialogActions>
      </Dialog>

      {/* Manage & Convert Dialog */}
      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{selected?.enquiry_code} — {selected?.student_name}</DialogTitle>
        <DialogContent>
          {selected && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                select
                label="Pipeline Stage"
                value={selected.stage}
                onChange={(e) => handleStageChange(selected.id, e.target.value)}
                fullWidth
              >
                {STAGES.map((st) => <MenuItem key={st} value={st}>{st}</MenuItem>)}
              </TextField>

              <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>Log Follow-Up</Typography>
                <Stack spacing={1.5}>
                  <TextField select size="small" label="Channel" value={followUpChannel} onChange={(e) => setFollowUpChannel(e.target.value as any)}>
                    {['CALL', 'WALK_IN', 'EMAIL', 'WHATSAPP', 'NOTE'].map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                  </TextField>
                  <TextField size="small" label="Summary" value={followUpSummary} onChange={(e) => setFollowUpSummary(e.target.value)} multiline rows={2} />
                  <Button size="small" variant="outlined" startIcon={<FollowUpIcon />} onClick={handleAddFollowUp}>
                    Save Follow-Up
                  </Button>
                </Stack>
              </Box>

              {!selected.converted_student_id && (
                <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                  <Typography variant="subtitle2" fontWeight={700} color="#065f46" gutterBottom>
                    Convert Applicant to Student Record
                  </Typography>
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <TextField size="small" label="Assign Class-Section" value={convertClass} onChange={(e) => setConvertClass(e.target.value)} />
                    <Button variant="contained" color="success" startIcon={<ConvertIcon />} onClick={handleConvert}>
                      Convert Now
                    </Button>
                  </Stack>
                </Box>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
