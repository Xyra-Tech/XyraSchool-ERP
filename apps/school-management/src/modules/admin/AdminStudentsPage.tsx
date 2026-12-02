import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  LinearProgress,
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
  PersonAddOutlined as AdmitIcon,
  EditOutlined as EditIcon,
  FlashOnOutlined as QuickAddIcon,
  UploadFileOutlined as ImportIcon,
  FactCheckOutlined as TrackerIcon,
  FolderSharedOutlined as ProfileIcon,
  SendOutlined as RemindIcon,
  LinkOutlined as LinkIcon,
  DownloadOutlined as DownloadIcon,
} from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { formatCurrencyINR } from '@xyratech/shared-utils/portalDataset';
import { AccessDeniedState, ErrorState, LoadingState, StatusBadge, useLanguage } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

const BULK_EXPECTED_FIELDS = [
  { key: 'firstName', label: 'First Name*' },
  { key: 'lastName', label: 'Last Name' },
  { key: 'admissionNumber', label: 'Admission Number' },
  { key: 'dateOfBirth', label: 'Date of Birth (YYYY-MM-DD)' },
  { key: 'gender', label: 'Gender' },
  { key: 'classSectionId', label: 'Class & Section (e.g. 8-A)*' },
  { key: 'guardianName', label: 'Guardian Name' },
  { key: 'guardianPhone', label: 'Guardian Phone*' },
  { key: 'guardianEmail', label: 'Guardian Email' },
  { key: 'relationship', label: 'Relationship' },
  { key: 'addressLine1', label: 'Address Line 1' },
  { key: 'city', label: 'City' },
];

const PROFILE_SECTIONS = [
  { key: 'basic', label: 'Basic Information' },
  { key: 'guardian', label: 'Parent / Guardian Information' },
  { key: 'academic', label: 'Academic Information' },
  { key: 'address', label: 'Address' },
  { key: 'medical', label: 'Medical Information' },
  { key: 'transport', label: 'Transport Information' },
  { key: 'documents', label: 'Documents' },
  { key: 'additional', label: 'Additional Information' },
] as const;

export const AdminStudentsPage: React.FC = () => {
  const { user, notify } = useStaff();
  const { t } = useLanguage();
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<0 | 1>(0);

  // Full Admit Dialog (preserved)
  const [admitOpen, setAdmitOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Female');
  const [classSectionId, setClassSectionId] = useState('8-A');
  const [fatherName, setFatherName] = useState('');
  const [fatherPhone, setFatherPhone] = useState('+91 98450 88771');
  const [motherName, setMotherName] = useState('');
  const [annualFeeAmount, setAnnualFeeAmount] = useState(72000);
  const [createLogins, setCreateLogins] = useState(true);

  // Edit / Promote / Transfer Dialog
  const [editStu, setEditStu] = useState<any | null>(null);
  const [editClass, setEditClass] = useState('Grade 8');
  const [editSection, setEditSection] = useState('A');
  const [editStatus, setEditStatus] = useState('ACTIVE');

  // Student Quick Add Dialog + Verified Sibling Link
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickForm, setQuickForm] = useState({
    studentName: '',
    admissionNumber: '',
    dateOfBirth: '',
    gender: 'Unspecified',
    classSectionId: '8-A',
    guardianPhone: '',
    guardianName: '',
    relationship: 'Primary Guardian',
  });
  const [siblingQuery, setSiblingQuery] = useState('');
  const [siblingCandidates, setSiblingCandidates] = useState<any[]>([]);
  const [selectedSiblingGuardian, setSelectedSiblingGuardian] = useState<any | null>(null);

  // Missing Information Tracker State
  const [trackerFilter, setTrackerFilter] = useState('ALL');
  const [trackerData, setTrackerData] = useState<{ students: any[]; summary: any }>({
    students: [],
    summary: { total: 0, complete: 0, incomplete: 0, missingDocs: 0, missingParent: 0, missingAcademic: 0, missingContact: 0 },
  });
  const [selectedTrackerCodes, setSelectedTrackerCodes] = useState<string[]>([]);
  const [trackerLoading, setTrackerLoading] = useState(false);

  // Section-Based Student 360 Editor Dialog State
  const [profile360Open, setProfile360Open] = useState(false);
  const [profile360Loading, setProfile360Loading] = useState(false);
  const [profile360, setProfile360] = useState<any | null>(null);
  const [sectionTab, setSectionTab] = useState(0);
  const [sectionSaving, setSectionSaving] = useState(false);
  const [secBasic, setSecBasic] = useState<any>({});
  const [secGuardianSearch, setSecGuardianSearch] = useState('');
  const [secGuardianResults, setSecGuardianResults] = useState<any[]>([]);
  const [secNewGuardian, setSecNewGuardian] = useState({ fullName: '', phone: '', email: '', relationship: 'Mother' });
  const [secEmergency, setSecEmergency] = useState({ name: '', phone: '', relation: '' });
  const [secAcademic, setSecAcademic] = useState<any>({ classSectionId: '', rollNumber: '', house: '', academicYear: '', previousSchool: '' });
  const [secAddress, setSecAddress] = useState<any>({ line1: '', line2: '', city: '', state: '', postalCode: '' });
  const [secMedical, setSecMedical] = useState<any>({ bloodGroup: '', allergies: '', conditions: '', doctorContact: '', medications: '' });
  const [secTransport, setSecTransport] = useState<any>({ mode: 'Parent Drop', routeName: '', stopName: '', vehicleNo: '', driverContact: '' });
  const [secAdditional, setSecAdditional] = useState<any>({ hobbies: '', languages: '', scholarship: '', remarks: '' });
  const [docForm, setDocForm] = useState({ docType: 'BIRTH_CERTIFICATE', fileName: '', notes: '', verified: false });

  // Bulk Import Dialog State
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkBase64, setBulkBase64] = useState('');
  const [bulkColumnMap, setBulkColumnMap] = useState<Record<string, string>>({});
  const [bulkPreview, setBulkPreview] = useState<any | null>(null);
  const [bulkResult, setBulkResult] = useState<any | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStudents(await staffApi.getAdminStudents());
    } catch (err: any) {
      setError(err?.message || 'Permission required to access Admissions & Students');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTracker = useCallback(async (filter = trackerFilter) => {
    setTrackerLoading(true);
    try {
      const data = await staffApi.getStudentDirectoryStatus(filter);
      setTrackerData(data);
    } catch {
      // Non-fatal fallback
    } finally {
      setTrackerLoading(false);
    }
  }, [trackerFilter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (activeTab === 1) {
      loadTracker(trackerFilter);
    }
  }, [activeTab, trackerFilter, loadTracker]);

  const hydrate360Forms = (d: any) => {
    setProfile360(d);
    setSecBasic({
      firstName: d.first_name || '',
      lastName: d.last_name || '',
      gender: d.gender || 'Unspecified',
      dateOfBirth: d.date_of_birth ? String(d.date_of_birth).slice(0, 10) : '',
      bloodGroup: d.blood_group || '',
      nationality: d.nationality || '',
      mobile: d.mobile || '',
      email: d.email || '',
    });
    setSecEmergency({
      name: d.emergency_contact_json?.name || '',
      phone: d.emergency_contact_json?.phone || '',
      relation: d.emergency_contact_json?.relation || '',
    });
    setSecAcademic({
      classSectionId: d.class_section_id || '',
      rollNumber: d.roll_number || '',
      house: d.house || '',
      academicYear: d.academic_year || '',
      previousSchool: d.previous_academic_json?.previousSchool || '',
    });
    setSecAddress({
      line1: d.address_json?.line1 || '',
      line2: d.address_json?.line2 || '',
      city: d.address_json?.city || '',
      state: d.address_json?.state || '',
      postalCode: d.address_json?.postalCode || '',
    });
    setSecMedical({
      bloodGroup: d.blood_group || '',
      allergies: d.medical_restricted?.allergies || '',
      conditions: d.medical_restricted?.conditions || '',
      doctorContact: d.medical_restricted?.doctorContact || '',
      medications: d.medical_restricted?.medications || '',
    });
    setSecTransport({
      mode: d.transport_json?.mode || 'Parent Drop',
      routeName: d.transport_json?.routeName || '',
      stopName: d.transport_json?.stopName || '',
      vehicleNo: d.transport_json?.vehicleNo || '',
      driverContact: d.transport_json?.driverContact || '',
    });
    setSecAdditional({
      hobbies: d.additional_json?.hobbies || '',
      languages: d.additional_json?.languages || '',
      scholarship: d.additional_json?.scholarship || '',
      remarks: d.additional_json?.remarks || '',
    });
  };

  const openStudent360 = async (studentCode: string) => {
    setProfile360Open(true);
    setProfile360Loading(true);
    setSectionTab(0);
    setProfile360(null);
    try {
      const data = await staffApi.getStudent360(studentCode);
      hydrate360Forms(data);
    } catch (err: any) {
      notify(err?.message || 'Detailed 360 profile unavailable for this record yet.', 'warning');
      setProfile360Open(false);
    } finally {
      setProfile360Loading(false);
    }
  };

  const save360Section = async (sectionKey: string, payload: Record<string, unknown>) => {
    if (!profile360) return;
    setSectionSaving(true);
    try {
      const res = await staffApi.updateStudentSection(profile360.student_code, sectionKey, payload);
      const refreshed = await staffApi.getStudent360(profile360.student_code);
      hydrate360Forms(refreshed);
      notify(`Saved ${sectionKey} section (${res.completeness?.completionPct ?? refreshed.completeness?.completionPct ?? 0}% complete).`, 'success');
      await load();
      if (activeTab === 1) await loadTracker(trackerFilter);
    } catch (err: any) {
      notify(err?.message || `Failed to save ${sectionKey} section`, 'error');
    } finally {
      setSectionSaving(false);
    }
  };

  if (!user?.permissions.canManageStudents && !user?.permissions.canManageAdmissions && user?.role !== 'PRINCIPAL') {
    return (
      <AccessDeniedState
        title="Student Records & Admissions Restricted"
        message={`Your designation (${user?.permissions.adminDesignation || user?.designation}) cannot manage student admissions or registry edits.`}
      />
    );
  }

  if (loading && students.length === 0) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const canModifyStudents =
    user?.role === 'PRINCIPAL' || Boolean(user?.permissions.canManageStudents) || Boolean(user?.permissions.canManageAdmissions);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickBusy(true);
    try {
      const res = await staffApi.quickAddStudent({
        studentName: quickForm.studentName,
        admissionNumber: quickForm.admissionNumber || undefined,
        dateOfBirth: quickForm.dateOfBirth || undefined,
        gender: quickForm.gender,
        classSectionId: quickForm.classSectionId,
        guardianPhone: quickForm.guardianPhone,
        guardianName: quickForm.guardianName || undefined,
        relationship: quickForm.relationship,
        linkGuardianId: selectedSiblingGuardian?.id || undefined,
      });
      notify(
        `Quick Added ${quickForm.studentName} (${res.student?.admission_number || res.admissionNumber}) • ${res.completeness?.completionPct ?? 40}% complete.`,
        'success'
      );
      setQuickOpen(false);
      setQuickForm({ studentName: '', admissionNumber: '', dateOfBirth: '', gender: 'Unspecified', classSectionId: '8-A', guardianPhone: '', guardianName: '', relationship: 'Primary Guardian' });
      setSelectedSiblingGuardian(null);
      setSiblingCandidates([]);
      setSiblingQuery('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Quick Add failed', 'error');
    } finally {
      setQuickBusy(false);
    }
  };

  const handleBulkFileChange = async (file: File) => {
    setBulkResult(null);
    setBulkPreview(null);
    setBulkFileName(file.name);
    const reader = new FileReader();
    reader.onload = async () => {
      const resultStr = String(reader.result || '');
      const base64 = resultStr.includes(',') ? resultStr.split(',')[1] : resultStr;
      setBulkBase64(base64);
      setBulkBusy(true);
      try {
        const preview = await staffApi.previewBulkImport({ fileName: file.name, contentBase64: base64 });
        setBulkPreview(preview);
        const autoMap: Record<string, string> = {};
        (preview.expectedHeaders || []).forEach((h: string) => {
          const match = (preview.detectedHeaders || []).find((d: string) => d.toLowerCase() === h.toLowerCase());
          if (match) autoMap[h] = match;
        });
        setBulkColumnMap(autoMap);
      } catch (err: any) {
        notify(err?.message || 'Unable to parse uploaded file', 'error');
      } finally {
        setBulkBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await staffApi.admitStudent({
        firstName,
        lastName,
        gender,
        classSectionId,
        fatherName,
        fatherPhone,
        motherName,
        annualFeeAmount: Number(annualFeeAmount),
        createLogins,
      });
      notify(
        `Admitted ${res.profile.fullName} (${res.profile.studentId}). ${
          res.createdLogins?.length ? res.createdLogins.join(' | ') : ''
        }`,
        'success'
      );
      setAdmitOpen(false);
      setFirstName('');
      setLastName('');
      setFatherName('');
      setMotherName('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Admission failed', 'error');
    }
  };

  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStu) return;
    try {
      await staffApi.updateAdminStudent(editStu.studentId, {
        className: editClass,
        section: editSection,
        status: editStatus,
      });
      notify(`Updated enrollment record for ${editStu.fullName}.`, 'success');
      setEditStu(null);
      await load();
    } catch (err: any) {
      notify(err?.message || 'Student update failed', 'error');
    }
  };

  const filtered = students.filter(
    (s) =>
      !search.trim() ||
      s.fullName.toLowerCase().includes(search.toLowerCase()) ||
      s.studentId.toLowerCase().includes(search.toLowerCase()) ||
      s.classSectionId.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">{t('Admissions & Student Records')}</Typography>
          <Typography variant="body2" color="text.secondary">
            Quick Add, 8-section progressive profiles, bulk Excel/CSV import, sibling linking & completeness tracking
          </Typography>
        </Box>
        {canModifyStudents && (
          <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
            <Button variant="contained" startIcon={<QuickAddIcon />} onClick={() => setQuickOpen(true)} sx={{ bgcolor: '#0284c7' }}>
              {t('Quick Add Student')}
            </Button>
            <Button variant="outlined" startIcon={<ImportIcon />} onClick={() => { setBulkPreview(null); setBulkResult(null); setBulkOpen(true); }}>
              {t('Bulk Import (Excel / CSV)')}
            </Button>
            <Button variant="outlined" startIcon={<AdmitIcon />} onClick={() => setAdmitOpen(true)}>
              {t('New Student Admission')}
            </Button>
          </Stack>
        )}
      </Box>

      <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ borderBottom: '1px solid #e2e8f0' }}>
        <Tab label={t('Student Directory')} icon={<ProfileIcon fontSize="small" />} iconPosition="start" />
        <Tab label={t('Missing Information Tracker')} icon={<TrackerIcon fontSize="small" />} iconPosition="start" />
      </Tabs>

      {activeTab === 0 && (
      <Card>
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="Search student ID, name, or class (e.g. 8-A)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ width: { xs: '100%', sm: 340 } }}
          />
          <Typography variant="caption" color="text.secondary">
            {filtered.length} {t('Students').toLowerCase()}
          </Typography>
        </Box>
        <Divider />
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Student ID</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>{t('Student Name')}</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>{t('Class')} & {t('Section')}</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Parent Contact</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Fee Balance</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>{t('Status')}</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">{t('Actions')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((s) => (
                <TableRow key={s.studentId} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{s.studentId}</TableCell>
                  <TableCell>{s.fullName}</TableCell>
                  <TableCell>{s.className} – {s.section}</TableCell>
                  <TableCell>
                    <Typography variant="caption" display="block" fontWeight={600}>{s.parents?.fatherName || '—'}</Typography>
                    <Typography variant="caption" color="text.secondary">{s.parents?.fatherPhone || '—'}</Typography>
                  </TableCell>
                  <TableCell>{formatCurrencyINR(s.pendingBalance || 0)}</TableCell>
                  <TableCell><StatusBadge status={s.status} /></TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={1} justifyContent="flex-end" flexWrap="wrap">
                      <Button size="small" variant="outlined" onClick={() => openStudent360(s.studentId)}>
                        {t('Profile (8 Sections)')}
                      </Button>
                      {canModifyStudents && (
                        <Button
                          size="small"
                          startIcon={<EditIcon />}
                          onClick={() => {
                            setEditStu(s);
                            setEditClass(s.className);
                            setEditSection(s.section);
                            setEditStatus(s.status);
                          }}
                        >
                          {t('Promote / Transfer')}
                        </Button>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
      )}

      {activeTab === 1 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardContent sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
              <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
                {[
                  { key: 'ALL', label: `${t('All Profiles')} (${trackerData.summary?.total || 0})` },
                  { key: 'INCOMPLETE', label: `${t('Incomplete Only')} (${trackerData.summary?.incomplete || 0})` },
                  { key: 'COMPLETE', label: `${t('Complete Profiles')} (${trackerData.summary?.complete || 0})` },
                  { key: 'MISSING_DOCS', label: `${t('Missing Docs')} (${trackerData.summary?.missingDocs || 0})` },
                  { key: 'MISSING_PARENT', label: `${t('Missing Parent')} (${trackerData.summary?.missingParent || 0})` },
                  { key: 'MISSING_ACADEMIC', label: `${t('Missing Academic')} (${trackerData.summary?.missingAcademic || 0})` },
                  { key: 'MISSING_CONTACT', label: `${t('Missing Contact')} (${trackerData.summary?.missingContact || 0})` },
                ].map((f) => (
                  <Chip
                    key={f.key}
                    clickable
                    size="small"
                    color={trackerFilter === f.key ? 'primary' : 'default'}
                    label={f.label}
                    onClick={() => setTrackerFilter(f.key)}
                  />
                ))}
              </Stack>
              <Button
                size="small"
                variant="contained"
                startIcon={<RemindIcon />}
                disabled={selectedTrackerCodes.length === 0}
                onClick={async () => {
                  try {
                    const res = await staffApi.sendMissingProfileReminders(selectedTrackerCodes);
                    notify(`Missing profile reminders logged for ${res.remindedCount} student(s).`, 'success');
                    setSelectedTrackerCodes([]);
                  } catch (err: any) {
                    notify(err?.message || 'Failed to dispatch reminders', 'error');
                  }
                }}
              >
                {t('Send Bulk Reminders')} ({selectedTrackerCodes.length})
              </Button>
            </CardContent>
          </Card>

          <Card>
            {trackerLoading ? (
              <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress size={26} /></Box>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell padding="checkbox" />
                      <TableCell>Student</TableCell>
                      <TableCell>Class</TableCell>
                      <TableCell>Completion</TableCell>
                      <TableCell>Missing Areas</TableCell>
                      <TableCell align="right">{t('Action')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {trackerData.students.map((st) => {
                      const checked = selectedTrackerCodes.includes(st.studentCode);
                      const gaps = [
                        st.missingMandatoryDocs ? 'Docs' : null,
                        st.missingParentInfo ? 'Parent' : null,
                        st.missingAcademicInfo ? 'Academic' : null,
                        st.missingContactInfo ? 'Contact/Address' : null,
                      ].filter(Boolean);
                      return (
                        <TableRow key={st.studentCode} hover>
                          <TableCell padding="checkbox">
                            <Checkbox
                              size="small"
                              checked={checked}
                              onChange={() =>
                                setSelectedTrackerCodes((prev) =>
                                  prev.includes(st.studentCode) ? prev.filter((c) => c !== st.studentCode) : [...prev, st.studentCode]
                                )
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" fontWeight={700}>{st.fullName}</Typography>
                            <Typography variant="caption" color="text.secondary">{st.admissionNumber}</Typography>
                          </TableCell>
                          <TableCell>{st.classSectionId}</TableCell>
                          <TableCell sx={{ minWidth: 140 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <LinearProgress variant="determinate" value={Number(st.completionPct || 0)} sx={{ flex: 1, height: 6, borderRadius: 3 }} />
                              <Typography variant="caption" fontWeight={700}>{st.completionPct}%</Typography>
                            </Box>
                          </TableCell>
                          <TableCell>
                            {gaps.length ? (
                              <Stack direction="row" spacing={0.5} flexWrap="wrap">
                                {gaps.map((g) => <Chip key={g} size="small" color="warning" variant="outlined" label={g} />)}
                              </Stack>
                            ) : (
                              <Chip size="small" color="success" label="Complete" />
                            )}
                          </TableCell>
                          <TableCell align="right">
                            <Button size="small" variant="outlined" onClick={() => openStudent360(st.studentCode)}>
                              {t('Complete Profile')}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Card>
        </Box>
      )}

      {/* Admission Dialog */}
      <Dialog open={admitOpen} onClose={() => setAdmitOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>New Student Admission</DialogTitle>
        <Box component="form" onSubmit={handleAdmit}>
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={6}>
                <TextField label="First Name" size="small" fullWidth required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="Last Name" size="small" fullWidth required value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField select label="Gender" size="small" fullWidth value={gender} onChange={(e) => setGender(e.target.value as any)}>
                  <MenuItem value="Female">Female</MenuItem>
                  <MenuItem value="Male">Male</MenuItem>
                  <MenuItem value="Other">Other</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField select label="Class & Section Allocation" size="small" fullWidth value={classSectionId} onChange={(e) => setClassSectionId(e.target.value)}>
                  {['8-A', '8-B', '5-B', '7-C'].map((cs) => (
                    <MenuItem key={cs} value={cs}>Class {cs}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="Father / Primary Guardian" size="small" fullWidth required value={fatherName} onChange={(e) => setFatherName(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="Guardian Phone" size="small" fullWidth required value={fatherPhone} onChange={(e) => setFatherPhone(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="Mother Name" size="small" fullWidth required value={motherName} onChange={(e) => setMotherName(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="Annual Fee Allocation (₹)" type="number" size="small" fullWidth value={annualFeeAmount} onChange={(e) => setAnnualFeeAmount(Number(e.target.value))} />
              </Grid>
            </Grid>
            <FormControlLabel
              control={<Checkbox checked={createLogins} onChange={(e) => setCreateLogins(e.target.checked)} />}
              label="Auto-provision linked Student & Parent portal login accounts"
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setAdmitOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>Confirm Admission</Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Promote / Transfer Dialog */}
      <Dialog open={Boolean(editStu)} onClose={() => setEditStu(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Update Class or Enrollment Status</DialogTitle>
        <Box component="form" onSubmit={handleSaveStudentEdit}>
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
            <Typography variant="body2" fontWeight={600}>
              {editStu?.fullName} ({editStu?.studentId})
            </Typography>
            <TextField label="Grade / Class" size="small" fullWidth value={editClass} onChange={(e) => setEditClass(e.target.value)} />
            <TextField label="Section" size="small" fullWidth value={editSection} onChange={(e) => setEditSection(e.target.value)} />
            <TextField select label="Enrollment Status" size="small" fullWidth value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
              <MenuItem value="ACTIVE">ACTIVE</MenuItem>
              <MenuItem value="TRANSFERRED">TRANSFERRED</MenuItem>
              <MenuItem value="GRADUATED">GRADUATED</MenuItem>
              <MenuItem value="INACTIVE">WITHDRAWN / INACTIVE</MenuItem>
            </TextField>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditStu(null)}>{t('Cancel')}</Button>
            <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>{t('Save changes')}</Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Student Quick Add Dialog (with Verified Parent / Sibling Linking) */}
      <Dialog open={quickOpen} onClose={() => setQuickOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>{t('Quick Add Student')}</DialogTitle>
        <Box component="form" onSubmit={handleQuickAdd}>
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
            <Alert severity="info" variant="outlined">
              Enter minimum initial details now; complete remaining 8 profile sections anytime later.
            </Alert>
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={6}>
                <TextField required fullWidth size="small" label={t('Student Name')} value={quickForm.studentName} onChange={(e) => setQuickForm({ ...quickForm, studentName: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" label={t('Admission Number')} placeholder="Leave blank to auto-generate" value={quickForm.admissionNumber} onChange={(e) => setQuickForm({ ...quickForm, admissionNumber: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" type="date" label={t('Date of Birth')} InputLabelProps={{ shrink: true }} value={quickForm.dateOfBirth} onChange={(e) => setQuickForm({ ...quickForm, dateOfBirth: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" label={`${t('Class')} & ${t('Section')} (e.g. 8-A)`} required value={quickForm.classSectionId} onChange={(e) => setQuickForm({ ...quickForm, classSectionId: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField required fullWidth size="small" label={t('Primary Parent / Guardian Phone')} value={quickForm.guardianPhone} onChange={(e) => setQuickForm({ ...quickForm, guardianPhone: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" label="Guardian Name" value={quickForm.guardianName} onChange={(e) => setQuickForm({ ...quickForm, guardianName: e.target.value })} />
              </Grid>
            </Grid>

            <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <Typography variant="caption" fontWeight={700} display="block" sx={{ mb: 1 }}>
                {t('Search Existing Parent / Sibling Link')} (Explicit confirmation — no blind phone merge)
              </Typography>
              <Stack direction="row" spacing={1}>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Search verified parent phone, email, or name (min 3 chars)..."
                  value={siblingQuery}
                  onChange={(e) => setSiblingQuery(e.target.value)}
                />
                <Button
                  size="small"
                  variant="outlined"
                  onClick={async () => {
                    if (siblingQuery.trim().length < 3) return;
                    try {
                      setSiblingCandidates(await staffApi.searchGuardians(siblingQuery.trim()));
                    } catch {
                      setSiblingCandidates([]);
                    }
                  }}
                >
                  {t('Search')}
                </Button>
              </Stack>
              {selectedSiblingGuardian && (
                <Chip
                  size="small"
                  color="success"
                  icon={<LinkIcon />}
                  label={`${t('Link Verified Sibling Parent')}: ${selectedSiblingGuardian.full_name} (${selectedSiblingGuardian.phone})`}
                  onDelete={() => setSelectedSiblingGuardian(null)}
                  sx={{ mt: 1 }}
                />
              )}
              {siblingCandidates.length > 0 && (
                <Stack spacing={0.75} sx={{ mt: 1, maxHeight: 140, overflowY: 'auto' }}>
                  {siblingCandidates.map((cand) => (
                    <Box
                      key={cand.id}
                      sx={{ p: 1, borderRadius: 1, bgcolor: '#fff', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                      <Box>
                        <Typography variant="caption" fontWeight={700} display="block">{cand.full_name} ({cand.phone})</Typography>
                        <Typography variant="caption" color="text.secondary">
                          Linked siblings: {(cand.linked_students || []).map((x: any) => x.fullName).join(', ') || 'None'}
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        onClick={() => {
                          setSelectedSiblingGuardian(cand);
                          setQuickForm((prev) => ({
                            ...prev,
                            guardianPhone: cand.phone || prev.guardianPhone,
                            guardianName: cand.full_name || prev.guardianName,
                          }));
                        }}
                      >
                        Link Parent
                      </Button>
                    </Box>
                  ))}
                </Stack>
              )}
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setQuickOpen(false)}>{t('Cancel')}</Button>
            <Button type="submit" variant="contained" disabled={quickBusy} sx={{ bgcolor: '#0284c7' }}>
              {t('Save')}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Bulk Import Dialog (Excel .xlsx / CSV, Column Mapper, Preview, Batch Commit + BOM Error CSV) */}
      <Dialog open={bulkOpen} onClose={() => setBulkOpen(false)} maxWidth="lg" fullWidth>
        <DialogTitle fontWeight={700}>{t('Bulk Import (Excel / CSV)')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center">
            <Button
              size="small"
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={async () => handleDownloadBlob(await staffApi.downloadBulkImportTemplate('csv'), 'xyratech_student_import_template.csv')}
            >
              {t('Download Sample Template')} (CSV)
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={async () => handleDownloadBlob(await staffApi.downloadBulkImportTemplate('xlsx'), 'xyratech_student_import_template.xlsx')}
            >
              {t('Download Sample Template')} (Excel .xlsx)
            </Button>
            <Button variant="contained" component="label" startIcon={<ImportIcon />} sx={{ bgcolor: '#0f766e' }}>
              {t('Upload File')} (.csv / .xlsx)
              <input
                type="file"
                hidden
                accept=".csv,.xlsx"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleBulkFileChange(file);
                }}
              />
            </Button>
            {bulkFileName && <Chip label={bulkFileName} size="small" />}
          </Stack>

          {bulkBusy && <LinearProgress />}

          {bulkPreview && (
            <>
              <Grid container spacing={1}>
                <Grid item><Chip label={`Total: ${bulkPreview.summary?.totalRows || 0}`} /></Grid>
                <Grid item><Chip color="success" label={`Valid: ${bulkPreview.summary?.validCount || 0}`} /></Grid>
                <Grid item><Chip color="error" label={`Invalid: ${bulkPreview.summary?.invalidCount || 0}`} /></Grid>
                <Grid item><Chip color="warning" label={`Duplicates: ${bulkPreview.summary?.duplicateCount || 0}`} /></Grid>
              </Grid>

              <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <Typography variant="caption" fontWeight={700} display="block" sx={{ mb: 1 }}>
                  Column Mapping (adjust if spreadsheet headers differ)
                </Typography>
                <Grid container spacing={1}>
                  {BULK_EXPECTED_FIELDS.map((f) => (
                    <Grid item xs={12} sm={4} md={3} key={f.key}>
                      <TextField
                        select
                        fullWidth
                        size="small"
                        label={f.label}
                        value={bulkColumnMap[f.key] || ''}
                        onChange={(e) => setBulkColumnMap((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      >
                        <MenuItem value="">(Default: {f.key})</MenuItem>
                        {(bulkPreview.detectedHeaders || []).map((dh: string) => (
                          <MenuItem key={dh} value={dh}>{dh}</MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                  ))}
                </Grid>
                <Button
                  size="small"
                  variant="outlined"
                  sx={{ mt: 1.25 }}
                  onClick={async () => {
                    setBulkBusy(true);
                    try {
                      setBulkPreview(await staffApi.previewBulkImport({ fileName: bulkFileName, contentBase64: bulkBase64, columnMap: bulkColumnMap }));
                    } finally {
                      setBulkBusy(false);
                    }
                  }}
                >
                  {t('Preview & Validate')}
                </Button>
              </Box>

              <TableContainer sx={{ maxHeight: 260, border: '1px solid #e2e8f0', borderRadius: 1 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell>Row</TableCell>
                      <TableCell>{t('Student Name')}</TableCell>
                      <TableCell>{t('Admission Number')}</TableCell>
                      <TableCell>{t('Class')}</TableCell>
                      <TableCell>Phone</TableCell>
                      <TableCell>Validation</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(bulkPreview.rows || []).slice(0, 100).map((row: any) => (
                      <TableRow key={row.rowNumber} sx={{ bgcolor: !row.valid ? '#fef2f2' : row.warnings?.length ? '#fffbeb' : undefined }}>
                        <TableCell>{row.rowNumber}</TableCell>
                        <TableCell>{row.firstName} {row.lastName}</TableCell>
                        <TableCell>{row.admissionNumber || '(auto)'}</TableCell>
                        <TableCell>{row.classSectionId}</TableCell>
                        <TableCell>{row.guardianPhone}</TableCell>
                        <TableCell>
                          {row.valid ? (
                            <Chip size="small" color={row.warnings?.length ? 'warning' : 'success'} label={row.warnings?.[0] || 'Ready'} />
                          ) : (
                            <Typography variant="caption" color="error.main">{(row.errors || []).join('; ')}</Typography>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )}

          {bulkResult && (
            <Alert severity="success" action={
              bulkResult.errorCsv ? (
                <Button
                  size="small"
                  color="inherit"
                  startIcon={<DownloadIcon />}
                  onClick={() => handleDownloadBlob(new Blob([bulkResult.errorCsv], { type: 'text/csv;charset=utf-8' }), 'bulk_import_errors.csv')}
                >
                  {t('Download Error Report')}
                </Button>
              ) : undefined
            }>
              Import complete: <strong>{bulkResult.job?.success_count || 0}</strong> imported,{' '}
              <strong>{bulkResult.job?.skipped_count || 0}</strong> skipped,{' '}
              <strong>{bulkResult.job?.failed_count || 0}</strong> failed.
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkOpen(false)}>{t('Close')}</Button>
          {bulkPreview && !bulkResult && (
            <Button
              variant="contained"
              color="success"
              disabled={bulkBusy || !(bulkPreview.summary?.validCount > 0)}
              onClick={async () => {
                setBulkBusy(true);
                try {
                  const res = await staffApi.commitBulkImport({
                    fileName: bulkFileName,
                    idempotencyKey: `imp-${Date.now()}-${bulkFileName}`,
                    rows: bulkPreview.rows,
                    skipInvalid: true,
                  });
                  setBulkResult(res);
                  await load();
                } catch (err: any) {
                  notify(err?.message || 'Import commit failed', 'error');
                } finally {
                  setBulkBusy(false);
                }
              }}
            >
              {t('Confirm Import')}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Section-Based 8-Tab Student 360 Progressive Profile Dialog */}
      <Dialog open={profile360Open} onClose={() => setProfile360Open(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="h6" fontWeight={700}>
            {profile360 ? `${profile360.first_name} ${profile360.last_name} (${profile360.admission_number})` : 'Student Profile'}
          </Typography>
          {profile360?.completeness && (
            <Chip size="small" color={profile360.completeness.completionPct >= 80 ? 'success' : 'primary'} label={`${profile360.completeness.completionPct}% Complete`} />
          )}
        </DialogTitle>
        <DialogContent dividers>
          {profile360Loading || !profile360 ? (
            <Box sx={{ py: 5, textAlign: 'center' }}><CircularProgress /></Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <LinearProgress variant="determinate" value={Number(profile360.completeness?.completionPct || 0)} sx={{ height: 7, borderRadius: 4 }} />
              <Tabs value={sectionTab} onChange={(_, v) => setSectionTab(v)} variant="scrollable" scrollButtons="auto">
                {PROFILE_SECTIONS.map((s) => (
                  <Tab key={s.key} label={t(s.label)} />
                ))}
              </Tabs>

              {sectionTab === 0 && (
                <Grid container spacing={1.5}>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="First Name" value={secBasic.firstName || ''} onChange={(e) => setSecBasic({ ...secBasic, firstName: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Last Name" value={secBasic.lastName || ''} onChange={(e) => setSecBasic({ ...secBasic, lastName: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Gender" value={secBasic.gender || ''} onChange={(e) => setSecBasic({ ...secBasic, gender: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" type="date" label={t('Date of Birth')} InputLabelProps={{ shrink: true }} value={secBasic.dateOfBirth || ''} onChange={(e) => setSecBasic({ ...secBasic, dateOfBirth: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Blood Group" value={secBasic.bloodGroup || ''} onChange={(e) => setSecBasic({ ...secBasic, bloodGroup: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Nationality" value={secBasic.nationality || ''} onChange={(e) => setSecBasic({ ...secBasic, nationality: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Mobile" value={secBasic.mobile || ''} onChange={(e) => setSecBasic({ ...secBasic, mobile: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Email" value={secBasic.email || ''} onChange={(e) => setSecBasic({ ...secBasic, email: e.target.value })} /></Grid>
                  <Grid item xs={12}><Button variant="contained" disabled={sectionSaving} onClick={() => save360Section('basic', secBasic)}>{t('Save Section')}</Button></Grid>
                </Grid>
              )}

              {sectionTab === 1 && (
                <Stack spacing={2}>
                  <Typography variant="subtitle2" fontWeight={700}>Linked Parents & Guardians</Typography>
                  {(profile360.guardians || []).map((g: any) => (
                    <Box key={g.id} sx={{ p: 1.25, borderRadius: 1.5, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="body2" fontWeight={700}>{g.full_name} ({g.relationship})</Typography>
                        <Typography variant="caption" color="text.secondary">{g.phone} {g.email ? `• ${g.email}` : ''}</Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5}>
                        {g.is_primary && <Chip size="small" color="primary" label="Primary" />}
                        {g.is_verified && <Chip size="small" color="success" label="Verified" />}
                      </Stack>
                    </Box>
                  ))}
                  <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <Typography variant="caption" fontWeight={700} display="block" sx={{ mb: 1 }}>Link Verified Parent (Sibling Link) or Add Additional Guardian</Typography>
                    <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                      <TextField size="small" fullWidth placeholder="Search existing parent phone or name..." value={secGuardianSearch} onChange={(e) => setSecGuardianSearch(e.target.value)} />
                      <Button size="small" variant="outlined" onClick={async () => setSecGuardianResults(secGuardianSearch.trim().length >= 3 ? await staffApi.searchGuardians(secGuardianSearch.trim()) : [])}>{t('Search')}</Button>
                    </Stack>
                    {secGuardianResults.map((cand) => (
                      <Box key={cand.id} sx={{ p: 1, mb: 0.5, bgcolor: '#fff', borderRadius: 1, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="caption">{cand.full_name} ({cand.phone})</Typography>
                        <Button size="small" onClick={async () => { await staffApi.linkStudentGuardian(profile360.student_code, { guardianId: cand.id }); hydrate360Forms(await staffApi.getStudent360(profile360.student_code)); setSecGuardianResults([]); }}>Link</Button>
                      </Box>
                    ))}
                    <Grid container spacing={1} sx={{ mt: 0.5 }}>
                      <Grid item xs={12} sm={3}><TextField fullWidth size="small" label="New Guardian Name" value={secNewGuardian.fullName} onChange={(e) => setSecNewGuardian({ ...secNewGuardian, fullName: e.target.value })} /></Grid>
                      <Grid item xs={12} sm={3}><TextField fullWidth size="small" label="Phone" value={secNewGuardian.phone} onChange={(e) => setSecNewGuardian({ ...secNewGuardian, phone: e.target.value })} /></Grid>
                      <Grid item xs={12} sm={3}><TextField fullWidth size="small" label="Email" value={secNewGuardian.email} onChange={(e) => setSecNewGuardian({ ...secNewGuardian, email: e.target.value })} /></Grid>
                      <Grid item xs={12} sm={3}><Button fullWidth variant="outlined" sx={{ height: '100%' }} onClick={async () => { await staffApi.linkStudentGuardian(profile360.student_code, secNewGuardian); hydrate360Forms(await staffApi.getStudent360(profile360.student_code)); setSecNewGuardian({ fullName: '', phone: '', email: '', relationship: 'Mother' }); }}>Add Guardian</Button></Grid>
                    </Grid>
                  </Box>
                  <Divider />
                  <Typography variant="subtitle2" fontWeight={700}>{t('Emergency Contact')}</Typography>
                  <Grid container spacing={1.5}>
                    <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Contact Name" value={secEmergency.name} onChange={(e) => setSecEmergency({ ...secEmergency, name: e.target.value })} /></Grid>
                    <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Phone" value={secEmergency.phone} onChange={(e) => setSecEmergency({ ...secEmergency, phone: e.target.value })} /></Grid>
                    <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Relation" value={secEmergency.relation} onChange={(e) => setSecEmergency({ ...secEmergency, relation: e.target.value })} /></Grid>
                    <Grid item xs={12}><Button variant="contained" disabled={sectionSaving} onClick={() => save360Section('guardian', { emergencyContact: secEmergency })}>{t('Save Section')}</Button></Grid>
                  </Grid>
                </Stack>
              )}

              {sectionTab === 2 && (
                <Grid container spacing={1.5}>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Class Section ID" value={secAcademic.classSectionId || ''} onChange={(e) => setSecAcademic({ ...secAcademic, classSectionId: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Roll Number" value={secAcademic.rollNumber || ''} onChange={(e) => setSecAcademic({ ...secAcademic, rollNumber: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="House" value={secAcademic.house || ''} onChange={(e) => setSecAcademic({ ...secAcademic, house: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Academic Year" value={secAcademic.academicYear || ''} onChange={(e) => setSecAcademic({ ...secAcademic, academicYear: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Previous School" value={secAcademic.previousSchool || ''} onChange={(e) => setSecAcademic({ ...secAcademic, previousSchool: e.target.value })} /></Grid>
                  <Grid item xs={12}><Button variant="contained" disabled={sectionSaving} onClick={() => save360Section('academic', { classSectionId: secAcademic.classSectionId, rollNumber: secAcademic.rollNumber, house: secAcademic.house, academicYear: secAcademic.academicYear, previousAcademic: { previousSchool: secAcademic.previousSchool } })}>{t('Save Section')}</Button></Grid>
                </Grid>
              )}

              {sectionTab === 3 && (
                <Grid container spacing={1.5}>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Address Line 1" value={secAddress.line1 || ''} onChange={(e) => setSecAddress({ ...secAddress, line1: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Address Line 2" value={secAddress.line2 || ''} onChange={(e) => setSecAddress({ ...secAddress, line2: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="City" value={secAddress.city || ''} onChange={(e) => setSecAddress({ ...secAddress, city: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="State" value={secAddress.state || ''} onChange={(e) => setSecAddress({ ...secAddress, state: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Postal Code" value={secAddress.postalCode || ''} onChange={(e) => setSecAddress({ ...secAddress, postalCode: e.target.value })} /></Grid>
                  <Grid item xs={12}><Button variant="contained" disabled={sectionSaving} onClick={() => save360Section('address', secAddress)}>{t('Save Section')}</Button></Grid>
                </Grid>
              )}

              {sectionTab === 4 && (
                profile360.medical_restricted?.restricted ? (
                  <Alert severity="warning">Medical information is restricted to authorized student admin or school nurse/medical staff.</Alert>
                ) : (
                  <Grid container spacing={1.5}>
                    <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Blood Group" value={secMedical.bloodGroup || ''} onChange={(e) => setSecMedical({ ...secMedical, bloodGroup: e.target.value })} /></Grid>
                    <Grid item xs={12} sm={8}><TextField fullWidth size="small" label="Allergies" value={secMedical.allergies || ''} onChange={(e) => setSecMedical({ ...secMedical, allergies: e.target.value })} /></Grid>
                    <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Conditions" value={secMedical.conditions || ''} onChange={(e) => setSecMedical({ ...secMedical, conditions: e.target.value })} /></Grid>
                    <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Doctor Contact" value={secMedical.doctorContact || ''} onChange={(e) => setSecMedical({ ...secMedical, doctorContact: e.target.value })} /></Grid>
                    <Grid item xs={12}><Button variant="contained" disabled={sectionSaving} onClick={() => save360Section('medical', secMedical)}>{t('Save Section')}</Button></Grid>
                  </Grid>
                )
              )}

              {sectionTab === 5 && (
                <Grid container spacing={1.5}>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Transport Mode" value={secTransport.mode || ''} onChange={(e) => setSecTransport({ ...secTransport, mode: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Route Name" value={secTransport.routeName || ''} onChange={(e) => setSecTransport({ ...secTransport, routeName: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Boarding Stop" value={secTransport.stopName || ''} onChange={(e) => setSecTransport({ ...secTransport, stopName: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Vehicle No." value={secTransport.vehicleNo || ''} onChange={(e) => setSecTransport({ ...secTransport, vehicleNo: e.target.value })} /></Grid>
                  <Grid item xs={12}><Button variant="contained" disabled={sectionSaving} onClick={() => save360Section('transport', secTransport)}>{t('Save Section')}</Button></Grid>
                </Grid>
              )}

              {sectionTab === 6 && (
                <Stack spacing={1.5}>
                  {(profile360.documents || []).map((d: any) => (
                    <Box key={d.id} sx={{ p: 1.25, borderRadius: 1, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="body2" fontWeight={700}>{d.doc_type} — {d.file_name}</Typography>
                        {d.notes && <Typography variant="caption" color="text.secondary">{d.notes}</Typography>}
                      </Box>
                      <Chip size="small" color={d.verified ? 'success' : 'default'} label={d.verified ? 'Verified' : 'Uploaded'} />
                    </Box>
                  ))}
                  <Grid container spacing={1.5}>
                    <Grid item xs={12} sm={4}>
                      <TextField select fullWidth size="small" label="Document Type" value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value })}>
                        {['BIRTH_CERTIFICATE', 'TRANSFER_CERTIFICATE', 'REPORT_CARD', 'PHOTO_ID', 'MEDICAL_RECORD'].map((dt) => (
                          <MenuItem key={dt} value={dt}>{dt.replaceAll('_', ' ')}</MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="File Name" value={docForm.fileName} onChange={(e) => setDocForm({ ...docForm, fileName: e.target.value })} placeholder="e.g. birth_cert.pdf" /></Grid>
                    <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Notes" value={docForm.notes} onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })} /></Grid>
                    <Grid item xs={12}>
                      <Button
                        variant="contained"
                        disabled={!docForm.fileName.trim()}
                        onClick={async () => {
                          await staffApi.addStudentDocument(profile360.student_code, docForm);
                          hydrate360Forms(await staffApi.getStudent360(profile360.student_code));
                          setDocForm({ docType: 'BIRTH_CERTIFICATE', fileName: '', notes: '', verified: false });
                          notify('Document record attached cleanly.', 'success');
                        }}
                      >
                        Add Document Record
                      </Button>
                    </Grid>
                  </Grid>
                </Stack>
              )}

              {sectionTab === 7 && (
                <Grid container spacing={1.5}>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Hobbies / Extracurriculars" value={secAdditional.hobbies || ''} onChange={(e) => setSecAdditional({ ...secAdditional, hobbies: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Languages Known" value={secAdditional.languages || ''} onChange={(e) => setSecAdditional({ ...secAdditional, languages: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Scholarship / Category" value={secAdditional.scholarship || ''} onChange={(e) => setSecAdditional({ ...secAdditional, scholarship: e.target.value })} /></Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label={t('Remarks')} value={secAdditional.remarks || ''} onChange={(e) => setSecAdditional({ ...secAdditional, remarks: e.target.value })} /></Grid>
                  <Grid item xs={12}><Button variant="contained" disabled={sectionSaving} onClick={() => save360Section('additional', secAdditional)}>{t('Save Section')}</Button></Grid>
                </Grid>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setProfile360Open(false)}>{t('Close')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
