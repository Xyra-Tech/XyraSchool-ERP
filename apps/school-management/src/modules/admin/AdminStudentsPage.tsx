import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  Checkbox,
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
import { PersonAddOutlined as AdmitIcon, EditOutlined as EditIcon } from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { formatCurrencyINR } from '@xyratech/shared-utils/portalDataset';
import { AccessDeniedState, ErrorState, LoadingState, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const AdminStudentsPage: React.FC = () => {
  const { user, notify } = useStaff();
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Admit Dialog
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

  useEffect(() => {
    load();
  }, [load]);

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
          <Typography variant="h5">Admissions & Student Records</Typography>
          <Typography variant="body2" color="text.secondary">
            Enroll new students, allocate classes, auto-generate Student/Parent logins, and handle promotions or transfers
          </Typography>
        </Box>
        {user?.role === 'ADMINISTRATIVE_STAFF' && user.permissions.canManageAdmissions && (
          <Button variant="contained" startIcon={<AdmitIcon />} onClick={() => setAdmitOpen(true)} sx={{ bgcolor: '#0f766e' }}>
            New Student Admission
          </Button>
        )}
      </Box>

      <Card>
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
          <TextField
            size="small"
            placeholder="Search student ID, name, or class (e.g. 8-A)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ width: 340 }}
          />
          <Typography variant="caption" color="text.secondary">
            {filtered.length} students
          </Typography>
        </Box>
        <Divider />
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Student ID</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Student Name</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Class & Section</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Parent Contact</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Fee Balance</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Record Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((s) => (
                <TableRow key={s.studentId} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{s.studentId}</TableCell>
                  <TableCell>{s.fullName}</TableCell>
                  <TableCell>{s.className} – {s.section}</TableCell>
                  <TableCell>
                    <Typography variant="caption" display="block" fontWeight={600}>{s.parents.fatherName}</Typography>
                    <Typography variant="caption" color="text.secondary">{s.parents.fatherPhone}</Typography>
                  </TableCell>
                  <TableCell>{formatCurrencyINR(s.pendingBalance || 0)}</TableCell>
                  <TableCell><StatusBadge status={s.status} /></TableCell>
                  <TableCell align="right">
                    {user?.role === 'ADMINISTRATIVE_STAFF' && user.permissions.canManageStudents && (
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
                        Promote / Transfer
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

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
            <Button onClick={() => setEditStu(null)}>Cancel</Button>
            <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>Save Changes</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
};
