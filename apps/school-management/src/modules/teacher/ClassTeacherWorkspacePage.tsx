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
  Paper,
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
  EditOutlined as EditIcon,
  ReportProblemOutlined as DisciplineIcon,
  VisibilityOutlined as ViewIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { staffApi } from '@xyratech/api-client/staff';
import { ClassTeacherWorkspaceBundle, DisciplineRecommendation } from '@xyratech/shared-types/staff';
import { formatDateTime } from '@xyratech/shared-utils/portalDataset';
import {
  AccessDeniedState,
  ErrorState,
  LoadingState,
  MetricCard,
  StatusBadge,
} from '@xyratech/shared-ui';
import { useStaff, useTeacherBasePath } from '../../shared/hooks/useStaff';

export const ClassTeacherWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const basePath = useTeacherBasePath();
  const { user, notify } = useStaff();

  const [data, setData] = useState<ClassTeacherWorkspaceBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Permitted Basic Info Edit Modal
  const [editStudentId, setEditStudentId] = useState<string | null>(null);
  const [house, setHouse] = useState('');
  const [language, setLanguage] = useState('');
  const [addressLine1, setAddressLine1] = useState('');

  // Discipline Recommendation Modal
  const [discOpen, setDiscOpen] = useState(false);
  const [discStudentId, setDiscStudentId] = useState('');
  const [severity, setSeverity] = useState<DisciplineRecommendation['severity']>('Observation');
  const [summary, setSummary] = useState('');
  const [actionRequested, setActionRequested] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ws = await staffApi.getClassTeacherWorkspace();
      setData(ws);
      if (!discStudentId && ws.students[0]) setDiscStudentId(ws.students[0].studentId);
    } catch (err: any) {
      setError(err?.message || 'Class Teacher access restricted');
    } finally {
      setLoading(false);
    }
  }, [discStudentId]);

  useEffect(() => {
    load();
  }, [load]);

  const openEditStudent = async (studentId: string) => {
    try {
      const p = await staffApi.getStudentProfile(studentId);
      setEditStudentId(studentId);
      setHouse(p.profile.house || '');
      setLanguage(p.profile.primaryLanguage || '');
      setAddressLine1(p.profile.address.line1 || '');
    } catch (err: any) {
      notify(err?.message || 'Unable to load student', 'error');
    }
  };

  const handleSaveBasicInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStudentId) return;
    try {
      await staffApi.updateBasicStudentInfoAsClassTeacher(editStudentId, {
        house: house.trim() || undefined,
        primaryLanguage: language.trim() || undefined,
        addressLine1: addressLine1.trim() || undefined,
      });
      notify('Permitted basic student info updated with audit log.', 'success');
      setEditStudentId(null);
      await load();
    } catch (err: any) {
      notify(err?.message || 'Update failed', 'error');
    }
  };

  const handleRecommendDiscipline = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await staffApi.submitDisciplineRecommendation({
        studentId: discStudentId,
        severity,
        summary: summary.trim(),
        actionRequested: actionRequested.trim(),
      });
      notify('Disciplinary recommendation submitted cleanly for Principal review.', 'success');
      setDiscOpen(false);
      setSummary('');
      setActionRequested('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Failed to file recommendation', 'error');
    }
  };

  if (loading && !data) return <LoadingState lines={4} />;
  if (error) return <AccessDeniedState title="Class Teacher Workspace Restricted" message={error} />;
  if (!data) return <ErrorState message="No workspace data" onRetry={load} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="h5">Class Teacher Workspace — {data.classLabel}</Typography>
            <Chip size="small" label={`Single Designated Class • ${data.roomNumber}`} color="primary" />
          </Box>
          <Typography variant="body2" color="text.secondary">
            Holistic homeroom roster, all subject-teacher remarks, academic support tracking, basic profile updates, and discipline recommendations
          </Typography>
        </Box>
        {user?.permissions.canRecommendDiscipline && (
          <Button variant="outlined" color="warning" startIcon={<DisciplineIcon />} onClick={() => setDiscOpen(true)}>
            Recommend Discipline Action
          </Button>
        )}
      </Box>

      <Alert severity="info">
        As Class Teacher, you may edit permitted basic info and view all subject-teacher remarks for{' '}
        <strong>{data.classLabel}</strong>. Subject examination marks remain locked to their respective subject teachers.
      </Alert>

      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard label="Class Strength" value={data.students.length} subtext={data.classLabel} icon={<ViewIcon />} tone="azure" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard label="Attendance Avg" value={`${data.attendanceRateAvg}%`} subtext="AY 2026–2027" icon={<ViewIcon />} tone="emerald" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard label="Class Academic Avg" value={`${data.classAcademicAvg}%`} subtext="Across subjects" icon={<ViewIcon />} tone="neutral" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label="Support Attention"
            value={data.studentsRequiringSupport.length}
            subtext="Students flagged"
            icon={<DisciplineIcon />}
            tone={data.studentsRequiringSupport.length > 0 ? 'amber' : 'emerald'}
          />
        </Grid>
      </Grid>

      {/* Class Roster Table with Permitted Edit + View Profile */}
      <Card>
        <Box sx={{ px: 2.5, py: 1.75 }}>
          <Typography variant="subtitle1" fontWeight={700}>Homeroom Student Roster ({data.students.length})</Typography>
        </Box>
        <Divider />
        <TableContainer component={Paper} elevation={0}>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Roll #</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Student</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600 }}>Attendance</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600 }}>Academic Avg</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>House</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600 }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.students.map((s) => (
                <TableRow key={s.studentId} hover>
                  <TableCell sx={{ fontWeight: 700 }}>#{s.rollNumber}</TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={700}>{s.fullName}</Typography>
                    <Typography variant="caption" color="text.secondary">{s.admissionNumber}</Typography>
                  </TableCell>
                  <TableCell align="right">{s.attendancePercentage}%</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>{s.academicAverage}%</TableCell>
                  <TableCell>{s.house || '—'}</TableCell>
                  <TableCell align="right">
                    <Box sx={{ display: 'flex', gap: 0.75, justifyContent: 'flex-end' }}>
                      <Button size="small" onClick={() => navigate(`${basePath}/students/${s.studentId}`)}>Profile</Button>
                      {user?.permissions.canEditBasicStudentInfoAsClassTeacher && (
                        <Button size="small" variant="outlined" startIcon={<EditIcon />} onClick={() => openEditStudent(s.studentId)}>
                          Edit Basic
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

      {/* All Subject Teachers' Remarks + Students Requiring Support + Discipline */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>Subject Teacher Remarks (All Subjects)</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {data.subjectTeacherRemarks.map((r) => (
                <Box key={r.id} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="subtitle2" fontWeight={700}>
                      {r.studentName} — {r.subjectName}
                    </Typography>
                    <Chip size="small" label={r.category} color={r.requiresAttention ? 'warning' : 'success'} variant="outlined" />
                  </Box>
                  <Typography variant="body2">{r.note}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    By {r.authorName} • {formatDateTime(r.createdAt)}
                  </Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>Discipline Recommendations & Academic Support</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {data.studentsRequiringSupport.map((st) => (
                <Alert key={st.studentId} severity="warning">
                  <strong>{st.fullName}</strong>: {st.reasons.join(' • ')}
                </Alert>
              ))}
              {data.disciplineRecommendations.map((d) => (
                <Box key={d.id} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#fffbeb', border: '1px solid #fde68a' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                    <Typography variant="subtitle2" fontWeight={700}>
                      {d.studentName} ({d.severity})
                    </Typography>
                    <StatusBadge status={d.status} />
                  </Box>
                  <Typography variant="body2">{d.summary}</Typography>
                  <Typography variant="caption" color="text.secondary">Requested: {d.actionRequested}</Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Edit Basic Student Info Dialog */}
      <Dialog open={Boolean(editStudentId)} onClose={() => setEditStudentId(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Edit Permitted Basic Student Info</DialogTitle>
        <DialogContent dividers>
          <Box component="form" id="ct-edit-student" onSubmit={handleSaveBasicInfo} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField size="small" label="House / Group" value={house} onChange={(e) => setHouse(e.target.value)} />
            <TextField size="small" label="Primary Language" value={language} onChange={(e) => setLanguage(e.target.value)} />
            <TextField size="small" label="Address Line 1" value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditStudentId(null)} color="inherit">Cancel</Button>
          <Button type="submit" form="ct-edit-student" variant="contained" sx={{ bgcolor: '#0284c7' }}>Save (Audited)</Button>
        </DialogActions>
      </Dialog>

      {/* Discipline Recommendation Dialog */}
      <Dialog open={discOpen} onClose={() => setDiscOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Recommend Disciplinary / Support Action</DialogTitle>
        <DialogContent dividers>
          <Box component="form" id="ct-disc-form" onSubmit={handleRecommendDiscipline} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField select size="small" label="Student" value={discStudentId} onChange={(e) => setDiscStudentId(e.target.value)}>
              {data.students.map((s) => (
                <MenuItem key={s.studentId} value={s.studentId}>{s.fullName} (#{s.rollNumber})</MenuItem>
              ))}
            </TextField>
            <TextField select size="small" label="Severity" value={severity} onChange={(e) => setSeverity(e.target.value as DisciplineRecommendation['severity'])}>
              <MenuItem value="Observation">Observation</MenuItem>
              <MenuItem value="Warning">Formal Warning</MenuItem>
              <MenuItem value="Counseling Referral">Counseling Referral</MenuItem>
            </TextField>
            <TextField size="small" multiline rows={2} label="Observation Summary" value={summary} onChange={(e) => setSummary(e.target.value)} required />
            <TextField size="small" label="Requested Action" value={actionRequested} onChange={(e) => setActionRequested(e.target.value)} required />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDiscOpen(false)} color="inherit">Cancel</Button>
          <Button type="submit" form="ct-disc-form" variant="contained" color="warning">Submit Recommendation</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
