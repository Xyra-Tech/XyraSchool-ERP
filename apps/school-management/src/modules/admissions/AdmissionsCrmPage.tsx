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
  Grid,
  MenuItem,
  Stack,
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
  HowToRegOutlined as ConvertIcon,
  PeopleOutline as EnquiriesIcon,
  EventAvailableOutlined as InterviewIcon,
  TrendingUpOutlined as RateIcon,
  PhoneInTalkOutlined as FollowUpIcon,
  DocumentScannerOutlined as OcrIcon,
  LinkOutlined as LinkIcon,
  ContentCopyOutlined as CopyIcon,
} from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { EmptyState, ErrorState, LoadingState, MetricCard, PortalDataTable, StatusBadge, TableColumn, useLanguage } from '@xyratech/shared-ui';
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
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<0 | 1>(0);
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

  // OCR Document Assist State
  const [ocrOpen, setOcrOpen] = useState(false);
  const [ocrFileName, setOcrFileName] = useState('admission_form.txt');
  const [ocrRawText, setOcrRawText] = useState('');
  const [ocrResult, setOcrResult] = useState<any | null>(null);
  const [ocrReviewed, setOcrReviewed] = useState({ studentName: '', dateOfBirth: '', guardianName: '', guardianPhone: '', gender: '' });

  // Parent Self-Registration Links & Queue State
  const [regLinks, setRegLinks] = useState<any[]>([]);
  const [regSubmissions, setRegSubmissions] = useState<any[]>([]);
  const [newLinkForm, setNewLinkForm] = useState({ label: '2026 Admissions Open Link', targetClass: '6-A', maxUses: 50, expiresInDays: 14 });
  const [createdLinkUrl, setCreatedLinkUrl] = useState<string | null>(null);
  const [reviewSub, setReviewSub] = useState<any | null>(null);
  const [reviewClass, setReviewClass] = useState('6-A');
  const [rejectReason, setRejectReason] = useState('');

  const [selected, setSelected] = useState<any | null>(null);
  const [followUpSummary, setFollowUpSummary] = useState('');
  const [followUpChannel, setFollowUpChannel] = useState<'CALL' | 'WALK_IN' | 'EMAIL' | 'WHATSAPP' | 'NOTE'>('CALL');
  const [convertClass, setConvertClass] = useState('8-A');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, regData] = await Promise.all([
        staffApi.getAdmissionsEnquiries(),
        staffApi.getRegistrationLinksAndSubmissions().catch(() => ({ links: [], submissions: [] })),
      ]);
      setEnquiries(data.enquiries);
      setAnalytics(data.analytics);
      setRegLinks(regData.links || []);
      setRegSubmissions(regData.submissions || []);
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
          <Typography variant="h5">{t('Admissions & Enrolment CRM')}</Typography>
          <Typography variant="body2" color="text.secondary">
            Track leads, OCR-assisted admission review, parent self-registration links, verification queue & conversion.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
          <Button variant="outlined" startIcon={<OcrIcon />} onClick={() => { setOcrResult(null); setOcrOpen(true); }}>
            {t('OCR Document Assist')}
          </Button>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setNewOpen(true)}>
            New Enquiry
          </Button>
        </Stack>
      </Box>

      <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ borderBottom: '1px solid #e2e8f0' }}>
        <Tab label={`${t('Enquiries Pipeline')} (${enquiries.length})`} />
        <Tab label={`${t('Verification Queue')} (${regSubmissions.length})`} />
      </Tabs>

      {activeTab === 0 && (
      <>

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
      </>
      )}

      {activeTab === 1 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                {t('Create Registration Link')}
              </Typography>
              <Grid container spacing={1.5} alignItems="center">
                <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Link Label" value={newLinkForm.label} onChange={(e) => setNewLinkForm({ ...newLinkForm, label: e.target.value })} /></Grid>
                <Grid item xs={12} sm={2}><TextField fullWidth size="small" label="Target Class" value={newLinkForm.targetClass} onChange={(e) => setNewLinkForm({ ...newLinkForm, targetClass: e.target.value })} /></Grid>
                <Grid item xs={6} sm={2}><TextField fullWidth size="small" type="number" label="Max Uses" value={newLinkForm.maxUses} onChange={(e) => setNewLinkForm({ ...newLinkForm, maxUses: Number(e.target.value) })} /></Grid>
                <Grid item xs={6} sm={2}><TextField fullWidth size="small" type="number" label="Expires (Days)" value={newLinkForm.expiresInDays} onChange={(e) => setNewLinkForm({ ...newLinkForm, expiresInDays: Number(e.target.value) })} /></Grid>
                <Grid item xs={12} sm={2}>
                  <Button
                    fullWidth
                    variant="contained"
                    startIcon={<LinkIcon />}
                    onClick={async () => {
                      try {
                        const res = await staffApi.createRegistrationLink(newLinkForm);
                        setCreatedLinkUrl(res.registrationUrl);
                        notify('Parent self-registration link created.', 'success');
                        await load();
                      } catch (err: any) {
                        notify(err?.message || 'Failed to create registration link', 'error');
                      }
                    }}
                  >
                    Generate
                  </Button>
                </Grid>
              </Grid>
              {createdLinkUrl && (
                <Alert
                  severity="success"
                  sx={{ mt: 2 }}
                  action={
                    <Button
                      size="small"
                      startIcon={<CopyIcon />}
                      onClick={() => {
                        navigator.clipboard?.writeText(createdLinkUrl);
                        notify('Registration URL copied.', 'info');
                      }}
                    >
                      {t('Copy URL')}
                    </Button>
                  }
                >
                  Shareable Link: <strong>{createdLinkUrl}</strong>
                </Alert>
              )}
              {regLinks.length > 0 && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
                  Active links: {regLinks.slice(0, 3).map((l) => `${l.label} (${l.uses_count}/${l.max_uses})`).join(' • ')}
                </Typography>
              )}
            </CardContent>
          </Card>

          <Card>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>{t('Parent Self-Registration')} — {t('Verification Queue')}</Typography>
            </Box>
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell>Tracking Code</TableCell>
                    <TableCell>{t('Student Name')}</TableCell>
                    <TableCell>Parent / Phone</TableCell>
                    <TableCell>{t('Class')}</TableCell>
                    <TableCell>{t('Status')}</TableCell>
                    <TableCell align="right">{t('Action')}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {regSubmissions.length === 0 ? (
                    <TableRow><TableCell colSpan={6} align="center">No parent submissions yet.</TableCell></TableRow>
                  ) : (
                    regSubmissions.map((sub) => (
                      <TableRow key={sub.id} hover>
                        <TableCell sx={{ fontWeight: 700 }}>{sub.tracking_code}</TableCell>
                        <TableCell>{sub.student_name}</TableCell>
                        <TableCell>{sub.guardian_name} • {sub.guardian_phone}</TableCell>
                        <TableCell>{sub.target_class}</TableCell>
                        <TableCell><StatusBadge status={sub.status} /></TableCell>
                        <TableCell align="right">
                          <Button
                            size="small"
                            variant="outlined"
                            disabled={sub.status !== 'PENDING_REVIEW'}
                            onClick={() => { setReviewSub(sub); setReviewClass(sub.target_class || '6-A'); setRejectReason(''); }}
                          >
                            Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Box>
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
          <Button onClick={() => setSelected(null)}>{t('Close')}</Button>
        </DialogActions>
      </Dialog>

      {/* OCR Admission Document Assist Dialog (Human-Reviewed, Never Auto-Saves) */}
      <Dialog open={ocrOpen} onClose={() => setOcrOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>{t('OCR Document Assist')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
          <Alert severity="info" variant="outlined">
            Upload a plain-text scan or paste extracted form/certificate text to extract candidate fields for staff review.
          </Alert>
          <Stack direction="row" spacing={1} alignItems="center">
            <Button variant="outlined" component="label" size="small">
              {t('Upload File')}
              <input
                type="file"
                hidden
                accept=".txt,.csv,image/*,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setOcrFileName(file.name);
                  if (file.type.startsWith('text/') || file.name.endsWith('.txt') || file.name.endsWith('.csv')) {
                    const reader = new FileReader();
                    reader.onload = () => setOcrRawText(String(reader.result || ''));
                    reader.readAsText(file);
                  }
                }}
              />
            </Button>
            <Typography variant="caption" color="text.secondary">{ocrFileName}</Typography>
          </Stack>
          <TextField
            label="Readable Document Text (e.g. Student Name: ..., DOB: ..., Father Name: ..., Phone: ...)"
            multiline
            rows={4}
            size="small"
            fullWidth
            value={ocrRawText}
            onChange={(e) => setOcrRawText(e.target.value)}
          />
          <Button
            variant="contained"
            startIcon={<OcrIcon />}
            onClick={async () => {
              try {
                const res = await staffApi.extractOcrDocument({ fileName: ocrFileName, mimeType: 'text/plain', extractedText: ocrRawText });
                setOcrResult(res);
                setOcrReviewed({
                  studentName: res.candidateFields?.studentName || '',
                  dateOfBirth: res.candidateFields?.dateOfBirth || '',
                  guardianName: res.candidateFields?.guardianName || '',
                  guardianPhone: res.candidateFields?.guardianPhone || '',
                  gender: res.candidateFields?.gender || '',
                });
              } catch (err: any) {
                notify(err?.message || 'OCR extraction failed', 'error');
              }
            }}
          >
            Extract Candidate Fields
          </Button>
          {ocrResult && (
            <>
              <Alert severity={ocrResult.liveOcrOperational ? 'success' : 'warning'}>
                Provider Status: <strong>{ocrResult.providerStatus}</strong>. {ocrResult.warning || 'Review extracted fields carefully below.'}
              </Alert>
              <Grid container spacing={1.5}>
                <Grid item xs={12} sm={6}><TextField fullWidth size="small" label={t('Student Name')} value={ocrReviewed.studentName} onChange={(e) => setOcrReviewed({ ...ocrReviewed, studentName: e.target.value })} /></Grid>
                <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Guardian Name" value={ocrReviewed.guardianName} onChange={(e) => setOcrReviewed({ ...ocrReviewed, guardianName: e.target.value })} /></Grid>
                <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Guardian Phone" value={ocrReviewed.guardianPhone} onChange={(e) => setOcrReviewed({ ...ocrReviewed, guardianPhone: e.target.value })} /></Grid>
                <Grid item xs={12} sm={6}><TextField fullWidth size="small" label={t('Date of Birth')} value={ocrReviewed.dateOfBirth} onChange={(e) => setOcrReviewed({ ...ocrReviewed, dateOfBirth: e.target.value })} /></Grid>
              </Grid>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOcrOpen(false)}>{t('Cancel')}</Button>
          {ocrResult && (
            <Button
              variant="contained"
              color="success"
              onClick={() => {
                setForm((prev) => ({
                  ...prev,
                  studentName: ocrReviewed.studentName || prev.studentName,
                  parentName: ocrReviewed.guardianName || prev.parentName,
                  parentPhone: ocrReviewed.guardianPhone || prev.parentPhone,
                  notes: ocrReviewed.dateOfBirth ? `DOB: ${ocrReviewed.dateOfBirth} ${prev.notes}`.trim() : prev.notes,
                }));
                setOcrOpen(false);
                setNewOpen(true);
              }}
            >
              {t('Apply Reviewed Fields')}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Parent Registration Review & Approval Dialog */}
      <Dialog open={Boolean(reviewSub)} onClose={() => setReviewSub(null)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Review Application — {reviewSub?.tracking_code}</DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {reviewSub && (
            <>
              <Typography variant="body2"><strong>Student:</strong> {reviewSub.student_name} ({reviewSub.gender})</Typography>
              <Typography variant="body2"><strong>Guardian:</strong> {reviewSub.guardian_name} • {reviewSub.guardian_phone}</Typography>
              <TextField size="small" fullWidth label="Assign Class Section (if approving)" value={reviewClass} onChange={(e) => setReviewClass(e.target.value)} />
              <TextField size="small" fullWidth label="Rejection Reason (required if rejecting)" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReviewSub(null)}>{t('Close')}</Button>
          <Button
            color="error"
            onClick={async () => {
              if (!reviewSub) return;
              try {
                await staffApi.reviewRegistrationSubmission(reviewSub.id, { decision: 'REJECT', reason: rejectReason });
                notify('Registration rejected with written reason.', 'info');
                setReviewSub(null);
                await load();
              } catch (err: any) {
                notify(err?.message || 'Rejection requires a written reason', 'error');
              }
            }}
          >
            {t('Reject')}
          </Button>
          <Button
            variant="contained"
            color="success"
            onClick={async () => {
              if (!reviewSub) return;
              try {
                const res = await staffApi.reviewRegistrationSubmission(reviewSub.id, { decision: 'APPROVE', classSectionId: reviewClass });
                notify(`Approved! Student record created (${res.studentCode}).`, 'success');
                setReviewSub(null);
                await load();
              } catch (err: any) {
                notify(err?.message || 'Approval failed', 'error');
              }
            }}
          >
            {t('Approve')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
