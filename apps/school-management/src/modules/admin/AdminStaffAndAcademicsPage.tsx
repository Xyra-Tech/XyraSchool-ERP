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
import { AddOutlined as AddIcon, AssignmentIndOutlined as AssignIcon, AutorenewOutlined as RolloverIcon } from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { StaffAssignmentRecord, StaffUser } from '@xyratech/shared-types/staff';
import { AccessDeniedState, ErrorState, LoadingState, StatusBadge, useLanguage } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const AdminStaffAndAcademicsPage: React.FC<{ mode: 'staff' | 'academics' }> = ({ mode }) => {
  const { user, notify } = useStaff();
  const { t } = useLanguage();
  const [staffData, setStaffData] = useState<{
    staff: StaffUser[];
    assignments: StaffAssignmentRecord[];
    subjects: any[];
    classSections: any[];
  } | null>(null);
  const [acadData, setAcadData] = useState<{
    academicYears: any[];
    classSections: any[];
    subjects: any[];
    events: any[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Staff Assignment Modal
  const [assignOpen, setAssignOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState('EMP-TCH-119');
  const [assignmentType, setAssignmentType] = useState<'CLASS_TEACHER' | 'SUBJECT_TEACHER' | 'HOD' | 'SUBSTITUTE'>('SUBJECT_TEACHER');
  const [classSectionId, setClassSectionId] = useState('8-B');
  const [subjectCode, setSubjectCode] = useState('ENG-801');
  const [departmentName, setDepartmentName] = useState('Mathematics');

  // Academic Config Modals
  const [ayOpen, setAyOpen] = useState(false);
  const [ayId, setAyId] = useState('AY-2027-28');
  const [ayLabel, setAyLabel] = useState('2027–2028 Academic Year');
  const [ayActivate, setAyActivate] = useState(true);

  const [clsOpen, setClsOpen] = useState(false);
  const [clsName, setClsName] = useState('Grade 9');
  const [clsSec, setClsSec] = useState('A');
  const [clsRoom, setClsRoom] = useState('Rm 301');

  const [subOpen, setSubOpen] = useState(false);
  const [subCode, setSubCode] = useState('CSC-804');
  const [subName, setSubName] = useState('Computer Science & AI');

  // Academic Year Rollover Wizard State
  const [rolloverOpen, setRolloverOpen] = useState(false);
  const [rolloverForm, setRolloverForm] = useState({
    sourceAcademicYear: '2026-2027 Academic Year',
    targetAcademicYear: 'AY-2027-28',
    targetYearLabel: '2027-2028 Academic Year',
    startDate: '2027-06-01',
    endDate: '2028-04-30',
    copyClasses: true,
    copySubjects: true,
    copyTimetableTemplates: true,
  });
  const [rolloverPreview, setRolloverPreview] = useState<any | null>(null);
  const [rolloverPromotions, setRolloverPromotions] = useState<Array<{ studentCode: string; fullName: string; fromClass: string; toClass: string }>>([]);
  const [rolloverBusy, setRolloverBusy] = useState(false);
  const [subDept, setSubDept] = useState('Science');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (mode === 'staff') {
        setStaffData(await staffApi.getAdminStaffData());
      } else {
        setAcadData(await staffApi.getAdminAcademics());
      }
    } catch (err: any) {
      setError(err?.message || 'Permission required');
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  if (mode === 'staff' && !user?.permissions.canManageStaffRecords && user?.role !== 'PRINCIPAL') {
    return (
      <AccessDeniedState
        title="Staff Allocation Restricted"
        message={`Your designation (${user?.permissions.adminDesignation || user?.designation}) lacks Staff Record & Allocation permissions.`}
      />
    );
  }
  if (mode === 'academics' && !user?.permissions.canManageAcademics && user?.role !== 'PRINCIPAL') {
    return (
      <AccessDeniedState
        title="Academic Administration Restricted"
        message={`Your designation (${user?.permissions.adminDesignation || user?.designation}) lacks Academic Configuration permissions.`}
      />
    );
  }

  if (loading && !staffData && !acadData) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await staffApi.createAdminAssignment({
        employeeId,
        assignmentType,
        classSectionId: assignmentType === 'HOD' ? undefined : classSectionId,
        subjectCode: assignmentType === 'SUBJECT_TEACHER' ? subjectCode : undefined,
        departmentName: assignmentType === 'HOD' ? departmentName : undefined,
      });
      notify(
        res?.pendingPrincipalApproval
          ? 'HOD appointment queued for Principal Approval per School Governance Policy.'
          : 'Staff responsibility allocated cleanly and recorded in audit trail.',
        'success'
      );
      setAssignOpen(false);
      await load();
    } catch (err: any) {
      notify(err?.message || 'Allocation failed', 'error');
    }
  };

  if (mode === 'staff' && staffData) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
          <Box>
            <Typography variant="h5">Staff Records & Academic Allocations</Typography>
            <Typography variant="body2" color="text.secondary">
              Assign Teachers, Class Teachers (1 class max per AY), HOD nominations, and Principal teaching duties
            </Typography>
          </Box>
          {(user?.role === 'ADMINISTRATIVE_STAFF' || user?.role === 'PRINCIPAL') && (
            <Button variant="contained" startIcon={<AssignIcon />} onClick={() => setAssignOpen(true)} sx={{ bgcolor: '#0f766e' }}>
              Assign Role / Class / Subject
            </Button>
          )}
        </Box>

        <Alert severity="info" variant="outlined">
          HOD appointments require Principal sign-off when Governance Policy is enabled. Assigning a Class Teacher archives any previous active homeroom assignment to preserve historical records.
        </Alert>

        <Card>
          <Box sx={{ px: 2.5, py: 1.5 }}>
            <Typography variant="subtitle1" fontWeight={700}>School Staff Directory ({staffData.staff.length})</Typography>
          </Box>
          <Divider />
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Employee ID</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Name & Designation</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Role</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Department</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Class Teacher</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Subjects / Classes</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {staffData.staff.map((s) => (
                  <TableRow key={s.id} hover>
                    <TableCell sx={{ fontWeight: 700 }}>{s.employeeId}</TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{s.fullName}</Typography>
                      <Typography variant="caption" color="text.secondary">{s.designation}</Typography>
                    </TableCell>
                    <TableCell><Chip size="small" label={s.role} variant="outlined" /></TableCell>
                    <TableCell>{s.department}</TableCell>
                    <TableCell>{s.classTeacherOf ? <Chip size="small" color="success" label={s.classTeacherOf} /> : '—'}</TableCell>
                    <TableCell>
                      <Typography variant="caption">
                        {s.assignedSubjectCodes.join(', ') || '—'} {s.assignedClassSections.length ? `(${s.assignedClassSections.join(', ')})` : ''}
                      </Typography>
                    </TableCell>
                    <TableCell><StatusBadge status={s.accountStatus} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>

        <Card>
          <Box sx={{ px: 2.5, py: 1.5 }}>
            <Typography variant="subtitle1" fontWeight={700}>Active & Historical Assignment Ledger</Typography>
          </Box>
          <Divider />
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Academic Year</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Staff Member</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Class / Subject</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {staffData.assignments.slice(0, 12).map((a) => (
                  <TableRow key={a.id} hover>
                    <TableCell>{a.academicYearId}</TableCell>
                    <TableCell>{a.staffName} ({a.employeeId})</TableCell>
                    <TableCell><Chip size="small" label={a.assignmentType} variant="outlined" /></TableCell>
                    <TableCell>{a.classSectionId || a.departmentId || 'School'} {a.subjectCode ? `• ${a.subjectCode}` : ''}</TableCell>
                    <TableCell><StatusBadge status={a.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>

        <Dialog open={assignOpen} onClose={() => setAssignOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle fontWeight={700}>Allocate Staff Duty (Principal / HOD / Teacher)</DialogTitle>
          <Box component="form" onSubmit={handleAssign}>
            <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
              <TextField
                select
                label="Staff Employee"
                size="small"
                value={employeeId}
                onChange={(e) => {
                  const newEmpId = e.target.value;
                  setEmployeeId(newEmpId);
                  const isPrn = staffData.staff.find((s) => s.employeeId === newEmpId)?.role === 'PRINCIPAL';
                  if (isPrn && assignmentType === 'CLASS_TEACHER') {
                    setAssignmentType('SUBJECT_TEACHER');
                  }
                }}
              >
                {staffData.staff.map((s) => (
                  <MenuItem
                    key={s.id}
                    value={s.employeeId}
                    disabled={assignmentType === 'CLASS_TEACHER' && s.role === 'PRINCIPAL'}
                  >
                    {s.fullName} ({s.employeeId} • {s.role})
                    {s.role === 'PRINCIPAL' && assignmentType === 'CLASS_TEACHER' ? ' — Subject Teaching Only' : ''}
                  </MenuItem>
                ))}
              </TextField>
              <TextField select label="Assignment Type" size="small" value={assignmentType} onChange={(e) => setAssignmentType(e.target.value as any)}>
                <MenuItem
                  value="CLASS_TEACHER"
                  disabled={staffData.staff.find((s) => s.employeeId === employeeId)?.role === 'PRINCIPAL'}
                >
                  Class Teacher (1 Class / AY){staffData.staff.find((s) => s.employeeId === employeeId)?.role === 'PRINCIPAL' ? ' — Not Applicable for Principal' : ''}
                </MenuItem>
                <MenuItem value="SUBJECT_TEACHER">Subject & Class Teaching (Allowed for Principal & Teachers)</MenuItem>
                <MenuItem value="HOD" disabled={staffData.staff.find((s) => s.employeeId === employeeId)?.role === 'PRINCIPAL'}>
                  HOD Appointment (Principal Approval Required)
                </MenuItem>
                <MenuItem value="SUBSTITUTE">Substitute Assignment</MenuItem>
              </TextField>
              {assignmentType === 'HOD' ? (
                <TextField label="Managed Department" size="small" value={departmentName} onChange={(e) => setDepartmentName(e.target.value)} />
              ) : (
                <TextField select label="Class & Section" size="small" value={classSectionId} onChange={(e) => setClassSectionId(e.target.value)}>
                  {staffData.classSections.map((c) => (
                    <MenuItem key={c.classSectionId} value={c.classSectionId}>
                      {c.className} – {c.section} ({c.classSectionId})
                    </MenuItem>
                  ))}
                </TextField>
              )}
              {assignmentType === 'SUBJECT_TEACHER' && (
                <TextField select label="Subject" size="small" value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)}>
                  {staffData.subjects.map((s) => (
                    <MenuItem key={s.id} value={s.code}>
                      {s.code} — {s.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setAssignOpen(false)}>Cancel</Button>
              <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>Submit Allocation</Button>
            </DialogActions>
          </Box>
        </Dialog>
      </Box>
    );
  }

  // Academic Administration Mode
  if (!acadData) return null;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">Academic Administration</Typography>
          <Typography variant="body2" color="text.secondary">
            Configure Academic Years, Classes & Sections, Subject Catalogs & School Calendar
          </Typography>
        </Box>
        {user?.role === 'ADMINISTRATIVE_STAFF' && (
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button size="small" variant="outlined" startIcon={<RolloverIcon />} onClick={() => { setRolloverPreview(null); setRolloverOpen(true); }}>
              {t('Academic Year Rollover')}
            </Button>
            <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={() => setAyOpen(true)}>Add Academic Year</Button>
            <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={() => setClsOpen(true)}>Add Class Section</Button>
            <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={() => setSubOpen(true)} sx={{ bgcolor: '#0f766e' }}>Add Subject</Button>
          </Box>
        )}
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Academic Years</Typography></Box>
            <Divider />
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>ID</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Term Dates</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {acadData.academicYears.map((y) => (
                    <TableRow key={y.id} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{y.label}</TableCell>
                      <TableCell>{y.startDate} → {y.endDate}</TableCell>
                      <TableCell><StatusBadge status={y.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Configured Classes & Sections</Typography></Box>
            <Divider />
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Section</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Room</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Class Teacher</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {acadData.classSections.map((c) => (
                    <TableRow key={c.classSectionId} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{c.className} – {c.section}</TableCell>
                      <TableCell>{c.roomNumber}</TableCell>
                      <TableCell>{c.classTeacherName || 'Unassigned'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>
      </Grid>

      <Card>
        <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Configured Curriculum Subjects ({acadData.subjects.length})</Typography></Box>
        <Divider />
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Code</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Subject Name</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Department</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Classes</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Lead Faculty</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {acadData.subjects.map((s) => (
                <TableRow key={s.id} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{s.code}</TableCell>
                  <TableCell>{s.name}</TableCell>
                  <TableCell>{s.department}</TableCell>
                  <TableCell>{s.classSections.join(', ')}</TableCell>
                  <TableCell>{s.teacherName}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Modals */}
      <Dialog open={ayOpen} onClose={() => setAyOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Configure Academic Year</DialogTitle>
        <Box
          component="form"
          onSubmit={async (e: React.FormEvent) => {
            e.preventDefault();
            try {
              const res = await staffApi.createAcademicYear({
                id: ayId,
                label: ayLabel,
                startDate: '2027-04-01',
                endDate: '2028-03-31',
                activateImmediately: ayActivate,
              });
              notify(
                res?.status === 'Pending Approval'
                  ? 'Academic Year created and queued for Principal activation approval.'
                  : 'Academic Year configured cleanly.',
                'success'
              );
              setAyOpen(false);
              await load();
            } catch (err: any) {
              notify(err?.message || 'Failed', 'error');
            }
          }}
        >
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <TextField label="Academic Year ID" size="small" required value={ayId} onChange={(e) => setAyId(e.target.value)} />
            <TextField label="Display Label" size="small" required value={ayLabel} onChange={(e) => setAyLabel(e.target.value)} />
            <FormControlLabel
              control={<Checkbox checked={ayActivate} onChange={(e) => setAyActivate(e.target.checked)} />}
              label="Request immediate active campus activation (routes to Principal if required)"
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setAyOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>Create AY</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={clsOpen} onClose={() => setClsOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Create Class & Section</DialogTitle>
        <Box
          component="form"
          onSubmit={async (e: React.FormEvent) => {
            e.preventDefault();
            try {
              await staffApi.createClassSection({ className: clsName, section: clsSec, roomNumber: clsRoom, capacity: 35 });
              notify('Class section added.', 'success');
              setClsOpen(false);
              await load();
            } catch (err: any) {
              notify(err?.message || 'Failed', 'error');
            }
          }}
        >
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <TextField label="Class Name" size="small" required value={clsName} onChange={(e) => setClsName(e.target.value)} />
            <TextField label="Section" size="small" required value={clsSec} onChange={(e) => setClsSec(e.target.value)} />
            <TextField label="Room" size="small" required value={clsRoom} onChange={(e) => setClsRoom(e.target.value)} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setClsOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>Create Class</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={subOpen} onClose={() => setSubOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Configure Subject</DialogTitle>
        <Box
          component="form"
          onSubmit={async (e: React.FormEvent) => {
            e.preventDefault();
            try {
              await staffApi.createAcademicSubject({ code: subCode, name: subName, department: subDept, classSections: ['8-A', '8-B'] });
              notify('Subject configured cleanly.', 'success');
              setSubOpen(false);
              await load();
            } catch (err: any) {
              notify(err?.message || 'Failed', 'error');
            }
          }}
        >
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <TextField label="Subject Code" size="small" required value={subCode} onChange={(e) => setSubCode(e.target.value)} />
            <TextField label="Subject Name" size="small" required value={subName} onChange={(e) => setSubName(e.target.value)} />
            <TextField label="Department" size="small" required value={subDept} onChange={(e) => setSubDept(e.target.value)} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSubOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" sx={{ bgcolor: '#0f766e' }}>Save Subject</Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Academic Year Rollover Wizard Dialog */}
      <Dialog open={rolloverOpen} onClose={() => setRolloverOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={700}>{t('Academic Year Rollover')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert severity="info">
            Copies configured classes/sections, curriculum subjects, and a DRAFT timetable template to the new academic year and promotes eligible students.
            Attendance records, exam marks, and fee transactions are never copied.
          </Alert>
          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Target Academic Year ID"
                value={rolloverForm.targetAcademicYear}
                onChange={(e) => setRolloverForm({ ...rolloverForm, targetAcademicYear: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Target Display Label"
                value={rolloverForm.targetYearLabel}
                onChange={(e) => setRolloverForm({ ...rolloverForm, targetYearLabel: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Start Date"
                InputLabelProps={{ shrink: true }}
                value={rolloverForm.startDate}
                onChange={(e) => setRolloverForm({ ...rolloverForm, startDate: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="End Date"
                InputLabelProps={{ shrink: true }}
                value={rolloverForm.endDate}
                onChange={(e) => setRolloverForm({ ...rolloverForm, endDate: e.target.value })}
              />
            </Grid>
          </Grid>

          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <FormControlLabel
              control={<Checkbox checked={rolloverForm.copyClasses} onChange={(e) => setRolloverForm({ ...rolloverForm, copyClasses: e.target.checked })} />}
              label="Copy classes & sections"
            />
            <FormControlLabel
              control={<Checkbox checked={rolloverForm.copySubjects} onChange={(e) => setRolloverForm({ ...rolloverForm, copySubjects: e.target.checked })} />}
              label="Copy subjects"
            />
            <FormControlLabel
              control={<Checkbox checked={rolloverForm.copyTimetableTemplates} onChange={(e) => setRolloverForm({ ...rolloverForm, copyTimetableTemplates: e.target.checked })} />}
              label="Copy published timetable as DRAFT"
            />
          </Box>

          {rolloverPreview && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Grid container spacing={1.5}>
                <Grid item xs={6} sm={3}>
                  <Chip label={`Classes: ${rolloverPreview.counts?.classesToCopy || 0}`} color="primary" variant="outlined" />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Chip label={`Subjects: ${rolloverPreview.counts?.subjectsToCopy || 0}`} color="primary" variant="outlined" />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Chip label={`DRAFT Timetable Slots: ${rolloverPreview.counts?.timetableSlotsToCopy || 0}`} color="info" variant="outlined" />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Chip label={`Promotions: ${rolloverPromotions.length}`} color="success" variant="outlined" />
                </Grid>
              </Grid>
              <Alert severity="warning" variant="outlined">
                Excluded from copy: {(rolloverPreview.excludedFromCopy || []).join(' • ')}
              </Alert>
              {rolloverPromotions.length > 0 && (
                <TableContainer sx={{ maxHeight: 240, border: '1px solid #e2e8f0', borderRadius: 1 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell>Student</TableCell>
                        <TableCell>From Class</TableCell>
                        <TableCell>Promote To (or GRADUATED)</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rolloverPromotions.slice(0, 50).map((pr, idx) => (
                        <TableRow key={pr.studentCode}>
                          <TableCell>{pr.fullName} ({pr.studentCode})</TableCell>
                          <TableCell>{pr.fromClass}</TableCell>
                          <TableCell>
                            <TextField
                              size="small"
                              value={pr.toClass}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRolloverPromotions((prev) => prev.map((item, i) => (i === idx ? { ...item, toClass: val } : item)));
                              }}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button onClick={() => setRolloverOpen(false)}>{t('Cancel')}</Button>
          <Button
            variant="outlined"
            disabled={rolloverBusy}
            onClick={async () => {
              setRolloverBusy(true);
              try {
                const prev = await staffApi.previewAcademicRollover(rolloverForm);
                setRolloverPreview(prev);
                setRolloverPromotions(prev.promotions || []);
              } catch (err: any) {
                notify(err?.message || 'Rollover preview failed', 'error');
              } finally {
                setRolloverBusy(false);
              }
            }}
          >
            {t('Preview Rollover')}
          </Button>
          <Button
            variant="contained"
            color="success"
            disabled={rolloverBusy || !rolloverPreview}
            onClick={async () => {
              setRolloverBusy(true);
              try {
                const res = await staffApi.confirmAcademicRollover({
                  ...rolloverForm,
                  promotions: rolloverPromotions,
                });
                notify(
                  `Rollover complete: ${res.copiedClasses || 0} classes, ${res.copiedSubjects || 0} subjects, ${res.copiedTimetableSlots || 0} DRAFT timetable slots, ${res.promotedStudents || 0} students promoted.`,
                  'success'
                );
                setRolloverOpen(false);
                await load();
              } catch (err: any) {
                notify(err?.message || 'Rollover confirmation failed', 'error');
              } finally {
                setRolloverBusy(false);
              }
            }}
          >
            {t('Confirm Rollover')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
