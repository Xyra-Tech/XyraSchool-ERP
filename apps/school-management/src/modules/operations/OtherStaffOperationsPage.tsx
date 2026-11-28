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
  AddOutlined as AddIcon,
  AssignmentTurnedInOutlined as DutyIcon,
  DirectionsBusOutlined as BusIcon,
  EventAvailableOutlined as CheckInIcon,
  FactCheckOutlined as LogIcon,
  LocalLibraryOutlined as LibraryIcon,
  MedicalServicesOutlined as NurseIcon,
  SecurityOutlined as GateIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { staffApi } from '@xyratech/api-client/staff';
import { OTHER_STAFF_DESIGNATION_META } from '@xyratech/shared-utils/adminEngine';
import { OperationsPortalBundle, OtherStaffCategory, OtherStaffDutyTask } from '@xyratech/shared-types/staff';
import { formatDateTime } from '@xyratech/shared-utils/portalDataset';
import { ErrorState, LoadingState, MetricCard, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const OtherStaffOperationsPage: React.FC<{
  view?: 'dashboard' | 'duties' | 'attendance' | 'schedule' | 'reports' | 'designation';
}> = ({ view = 'dashboard' }) => {
  const navigate = useNavigate();
  const { user, notify } = useStaff();
  const [data, setData] = useState<OperationsPortalBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Submit Work Report Modal
  const [repOpen, setRepOpen] = useState(false);
  const [repTitle, setRepTitle] = useState('');
  const [repSummary, setRepSummary] = useState('');
  const [repIssues, setRepIssues] = useState('');

  // Designation Log Modal
  const [logOpen, setLogOpen] = useState(false);
  const [logType, setLogType] = useState('');
  const [logSubject, setLogSubject] = useState('');
  const [logMeta, setLogMeta] = useState('');
  const [logNotes, setLogNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffApi.getOperationsDashboard();
      setData(res);
      const meta = OTHER_STAFF_DESIGNATION_META[res.category as OtherStaffCategory];
      if (!logType && meta?.recordTypes[0]) {
        setLogType(meta.recordTypes[0]);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load Operations Portal');
    } finally {
      setLoading(false);
    }
  }, [logType]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!user || !data) return null;

  const meta =
    OTHER_STAFF_DESIGNATION_META[data.category as OtherStaffCategory] ||
    OTHER_STAFF_DESIGNATION_META['Other Support Staff'];

  const pendingDuties = data.dutyTasks.filter((t) => t.status !== 'Completed');
  const todayCheckedIn = data.myAttendance.some((a) => a.date === '2026-11-27');

  const handleSelfCheckIn = async () => {
    try {
      await staffApi.checkInSelfAttendance();
      notify('Shift attendance check-in recorded cleanly.', 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Already checked in today', 'info');
    }
  };

  const handleDutyStatus = async (duty: OtherStaffDutyTask, status: OtherStaffDutyTask['status']) => {
    try {
      await staffApi.updateOtherStaffDuty(duty.id, { status });
      notify(`Duty "${duty.title}" marked ${status}.`, 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to update duty', 'error');
    }
  };

  const handleCirculation = async (bookId: string, action: 'issue' | 'return') => {
    try {
      await staffApi.toggleLibraryCirculation(bookId, action, 'Student Borrower');
      notify(`Library book ${action === 'issue' ? 'issued' : 'returned'} cleanly.`, 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Update failed', 'error');
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await staffApi.submitOtherStaffWorkReport({
        title: repTitle,
        summary: repSummary,
        issuesNoted: repIssues || undefined,
      });
      notify('Shift work report submitted cleanly.', 'success');
      setRepOpen(false);
      setRepTitle('');
      setRepSummary('');
      setRepIssues('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Report submission failed', 'error');
    }
  };

  const handleAddDesignationLog = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await staffApi.createDesignationOperationalLog({
        category: data.category,
        recordType: logType || meta.recordTypes[0] || 'Operational Log',
        subjectOrAsset: logSubject,
        secondaryMeta: logMeta || undefined,
        notes: logNotes,
        status: 'Completed',
      });
      notify(`Recorded ${data.category} log entry.`, 'success');
      setLogOpen(false);
      setLogSubject('');
      setLogMeta('');
      setLogNotes('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Failed to log entry', 'error');
    }
  };

  const categoryIcon =
    data.category === 'School Nurse' ? (
      <NurseIcon />
    ) : data.category === 'Security Staff' ? (
      <GateIcon />
    ) : data.category === 'Driver' || data.category === 'Transport Attendant' ? (
      <BusIcon />
    ) : data.category === 'Librarian' ? (
      <LibraryIcon />
    ) : (
      <LogIcon />
    );

  // Common Header used across Other Staff views
  const renderBanner = () => (
    <Card sx={{ borderTop: '4px solid #475569' }}>
      <CardContent sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="h5">{data.scopeTitle}</Typography>
            <Chip size="small" label={`Designation: ${data.category}`} sx={{ bgcolor: '#e2e8f0', fontWeight: 700 }} />
          </Box>
          <Typography variant="body2" color="text.secondary">
            {user.fullName} ({user.employeeId}) • {data.designationTitle} • {data.scopeDescription}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button size="small" variant="contained" disabled={todayCheckedIn} startIcon={<CheckInIcon />} onClick={handleSelfCheckIn} sx={{ bgcolor: '#475569' }}>
            {todayCheckedIn ? 'Checked In Today' : 'Shift Check-In'}
          </Button>
          <Button size="small" variant="outlined" onClick={() => navigate('/staff/operations/designation')}>
            Open {data.category} Module
          </Button>
        </Box>
      </CardContent>
    </Card>
  );

  // ---------------------------------------------------------------------------
  // View: Assigned Duties
  // ---------------------------------------------------------------------------
  if (view === 'duties') {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Typography variant="h5">My Assigned Duties ({data.category})</Typography>
        <Card>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Duty / Task</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Location & Time</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Priority</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} align="right">Update Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.dutyTasks.map((d) => (
                  <TableRow key={d.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>{d.title}</Typography>
                      <Typography variant="caption" color="text.secondary">Assigned by {d.assignedBy}</Typography>
                    </TableCell>
                    <TableCell>{d.location} • {d.scheduledTime}</TableCell>
                    <TableCell><Chip size="small" label={d.priority} color={d.priority === 'High' ? 'warning' : 'default'} variant="outlined" /></TableCell>
                    <TableCell><StatusBadge status={d.status} /></TableCell>
                    <TableCell align="right">
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.75 }}>
                        {d.status === 'Pending' && (
                          <Button size="small" onClick={() => handleDutyStatus(d, 'In Progress')}>Start</Button>
                        )}
                        {d.status !== 'Completed' && (
                          <Button size="small" color="success" variant="contained" onClick={() => handleDutyStatus(d, 'Completed')}>Complete</Button>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Box>
    );
  }

  // ---------------------------------------------------------------------------
  // View: My Attendance
  // ---------------------------------------------------------------------------
  if (view === 'attendance') {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h5">My Shift Attendance</Typography>
          <Button variant="contained" disabled={todayCheckedIn} startIcon={<CheckInIcon />} onClick={handleSelfCheckIn} sx={{ bgcolor: '#475569' }}>
            {todayCheckedIn ? 'Already Checked In Today' : 'Record Today Check-In'}
          </Button>
        </Box>
        <Card>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Check-In</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Check-Out</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.myAttendance.map((a) => (
                  <TableRow key={a.id} hover>
                    <TableCell sx={{ fontWeight: 600 }}>{a.date}</TableCell>
                    <TableCell>{a.checkInTime || '—'}</TableCell>
                    <TableCell>{a.checkOutTime || 'Active Shift'}</TableCell>
                    <TableCell><StatusBadge status={a.status} /></TableCell>
                  </TableRow>
                ))}
                {data.myAttendance.length === 0 && (
                  <TableRow><TableCell colSpan={4}>No check-in logged yet. Click &ldquo;Record Today Check-In&rdquo; above.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Box>
    );
  }

  // ---------------------------------------------------------------------------
  // View: Weekly Duty Schedule
  // ---------------------------------------------------------------------------
  if (view === 'schedule') {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Typography variant="h5">My Weekly Duty Schedule ({data.category})</Typography>
        <Card>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Day</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Shift Window</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Post / Location</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Assigned Responsibilities</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.dutySchedule.map((s) => (
                  <TableRow key={s.day} hover>
                    <TableCell sx={{ fontWeight: 700 }}>{s.day}</TableCell>
                    <TableCell>{s.startTime} – {s.endTime}</TableCell>
                    <TableCell>{s.postLocation}</TableCell>
                    <TableCell>{s.dutySummary}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Box>
    );
  }

  // ---------------------------------------------------------------------------
  // View: Work Reports
  // ---------------------------------------------------------------------------
  if (view === 'reports') {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h5">My Work Reports</Typography>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setRepOpen(true)} sx={{ bgcolor: '#475569' }}>
            Submit Work Report
          </Button>
        </Box>
        <Card>
          <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {data.workReports.map((r) => (
              <Box key={r.id} sx={{ p: 1.75, borderRadius: 1.5, border: '1px solid #e2e8f0' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                  <Typography variant="subtitle2" fontWeight={700}>{r.title} ({r.reportDate})</Typography>
                  <StatusBadge status={r.status} />
                </Box>
                <Typography variant="body2">{r.summary}</Typography>
                {r.issuesNoted && (
                  <Typography variant="caption" color="warning.main" display="block" sx={{ mt: 0.5 }}>
                    Issues Noted: {r.issuesNoted}
                  </Typography>
                )}
              </Box>
            ))}
            {data.workReports.length === 0 && (
              <Typography variant="body2" color="text.secondary">No work reports submitted yet.</Typography>
            )}
          </CardContent>
        </Card>

        <Dialog open={repOpen} onClose={() => setRepOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle fontWeight={700}>Submit Shift Work Report</DialogTitle>
          <Box component="form" onSubmit={handleSubmitReport}>
            <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <TextField label="Report Title" size="small" required value={repTitle} onChange={(e) => setRepTitle(e.target.value)} />
              <TextField label="Work Completed Summary" size="small" multiline rows={3} required value={repSummary} onChange={(e) => setRepSummary(e.target.value)} />
              <TextField label="Escalations / Issues Noted (Optional)" size="small" value={repIssues} onChange={(e) => setRepIssues(e.target.value)} />
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setRepOpen(false)}>Cancel</Button>
              <Button type="submit" variant="contained" sx={{ bgcolor: '#475569' }}>Submit Report</Button>
            </DialogActions>
          </Box>
        </Dialog>
      </Box>
    );
  }

  // ---------------------------------------------------------------------------
  // View: Designation-Specific Operational Module + Shared Dashboard View
  // ---------------------------------------------------------------------------
  const showDesignationModule = view === 'designation' || view === 'dashboard';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {renderBanner()}

      <Alert severity="info" variant="outlined">
        <strong>Role & Data Confidentiality Guard:</strong> Signed in via the single <strong>Other Staff</strong> login role tailored dynamically to <strong>{data.category}</strong>. Academic marks, fee ledgers, and staff payroll administration remain strictly restricted.
      </Alert>

      {view === 'dashboard' && (
        <Grid container spacing={2}>
          <Grid item xs={12} sm={3}>
            <MetricCard label="Pending Duties" value={pendingDuties.length} subtext="Assigned tasks" icon={<DutyIcon />} tone="amber" onClick={() => navigate('/staff/operations/duties')} />
          </Grid>
          <Grid item xs={12} sm={3}>
            <MetricCard label="Designation Logs" value={data.designationLogs.length} subtext={data.category} icon={categoryIcon} tone="azure" onClick={() => navigate('/staff/operations/designation')} />
          </Grid>
          <Grid item xs={12} sm={3}>
            <MetricCard label="Shift Status" value={todayCheckedIn ? 'Checked In' : 'Not Logged'} subtext={meta.shiftTime} icon={<CheckInIcon />} tone={todayCheckedIn ? 'emerald' : 'neutral'} onClick={() => navigate('/staff/operations/attendance')} />
          </Grid>
          <Grid item xs={12} sm={3}>
            <MetricCard label="Leave Requests" value={data.myLeaves.length} subtext="Configurable workflow" icon={<LogIcon />} tone="neutral" onClick={() => navigate('/staff/operations/leave')} />
          </Grid>
        </Grid>
      )}

      {showDesignationModule && (
        <>
          {/* Specialized Sub-Modules by Designation */}
          {data.category === 'Librarian' && (
            <Card>
              <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle1" fontWeight={700}>Library Catalogue, Borrowing & Late Return Tracker</Typography>
                <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={() => setLogOpen(true)} sx={{ bgcolor: '#475569' }}>Log Circulation Note</Button>
              </Box>
              <Divider />
              <TableContainer>
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Book & ISBN</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Borrower</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Copies</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Issue / Return</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.libraryCatalog.map((b) => (
                      <TableRow key={b.id} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700}>{b.title}</Typography>
                          <Typography variant="caption" color="text.secondary">{b.isbn} • {b.category}</Typography>
                        </TableCell>
                        <TableCell>{b.lastIssuedTo || '—'}</TableCell>
                        <TableCell>{b.availableCopies} / {b.totalCopies}</TableCell>
                        <TableCell><StatusBadge status={b.status === 'Available' ? 'ACTIVE' : 'PENDING'} /></TableCell>
                        <TableCell align="right">
                          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.75 }}>
                            <Button size="small" variant="outlined" disabled={b.availableCopies <= 0} onClick={() => handleCirculation(b.id, 'issue')}>Issue</Button>
                            <Button size="small" variant="outlined" color="success" disabled={b.availableCopies >= b.totalCopies} onClick={() => handleCirculation(b.id, 'return')}>Return</Button>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
          )}

          {data.category === 'Exam Cell Coordinator' && (
            <Card>
              <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Examination Schedule & Hall Readiness (No Marks Modification)</Typography></Box>
              <Divider />
              <TableContainer>
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Exam & Subject</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Class & Room</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Stage</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.upcomingExams.map((ex) => (
                      <TableRow key={ex.id} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{ex.examName} ({ex.subjectName})</TableCell>
                        <TableCell>{ex.classLabel} • {ex.room}</TableCell>
                        <TableCell>{ex.examDate}</TableCell>
                        <TableCell><StatusBadge status={ex.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
          )}

          {data.assignedRoute && (
            <Card sx={{ borderLeft: '4px solid #0284c7' }}>
              <CardContent sx={{ p: 2.25 }}>
                <Typography variant="subtitle1" fontWeight={700} color="#0369a1">
                  Assigned Bus & Route: {data.assignedRoute.routeNumber} — {data.assignedRoute.routeName}
                </Typography>
                <Typography variant="body2">
                  Vehicle: <strong>{data.assignedRoute.vehicleNumber}</strong> • Driver: {data.assignedRoute.driverName} ({data.assignedRoute.driverPhone}) • Capacity: {data.assignedRoute.assignedStudents}/{data.assignedRoute.capacity} students
                </Typography>
              </CardContent>
            </Card>
          )}

          {/* Designation Operational Logbook (Driver Trips, Nurse First-Aid, Security Gate, Lab Safety, Maintenance, Canteen) */}
          <Card>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                {data.category} Operational Logbook ({data.designationLogs.length})
              </Typography>
              <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={() => setLogOpen(true)} sx={{ bgcolor: '#475569' }}>
                Add {data.category} Log
              </Button>
            </Box>
            <Divider />
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Record Type</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Subject / Asset / Visitor</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Details & Notes</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Recorded</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.designationLogs.map((l) => (
                    <TableRow key={l.id} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{l.recordType}</TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>{l.subjectOrAsset}</Typography>
                        {l.secondaryMeta && <Typography variant="caption" color="text.secondary">{l.secondaryMeta}</Typography>}
                      </TableCell>
                      <TableCell>{l.notes}</TableCell>
                      <TableCell>{formatDateTime(l.timestamp)}</TableCell>
                      <TableCell><StatusBadge status={l.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>

          {/* Scoped Non-Academic Student Directory (Strictly when required by Nurse / Security / Attendant / Librarian) */}
          {data.dutyStudents.length > 0 && (
            <Card>
              <Box sx={{ px: 2.5, py: 1.5 }}>
                <Typography variant="subtitle1" fontWeight={700}>
                  Duty-Scoped Student Lookup (Emergency Contact & Class Only — Marks & Fees Hidden)
                </Typography>
              </Box>
              <Divider />
              <TableContainer>
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Student ID</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Full Name</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Class</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Blood Group</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Emergency Contact</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.dutyStudents.slice(0, 8).map((s) => (
                      <TableRow key={s.studentId} hover>
                        <TableCell sx={{ fontWeight: 700 }}>{s.studentId}</TableCell>
                        <TableCell>{s.fullName}</TableCell>
                        <TableCell>{s.classLabel}</TableCell>
                        <TableCell>{s.bloodGroup || '—'}</TableCell>
                        <TableCell>{s.emergencyContactPhone || '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
          )}
        </>
      )}

      {/* Add Designation Operational Entry Dialog */}
      <Dialog open={logOpen} onClose={() => setLogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Log {data.category} Entry</DialogTitle>
        <Box component="form" onSubmit={handleAddDesignationLog}>
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <TextField select label="Entry Type" size="small" value={logType} onChange={(e) => setLogType(e.target.value)}>
              {meta.recordTypes.map((rt) => (
                <MenuItem key={rt} value={rt}>{rt}</MenuItem>
              ))}
            </TextField>
            <TextField label="Student / Vehicle / Visitor / Asset" size="small" required value={logSubject} onChange={(e) => setLogSubject(e.target.value)} />
            <TextField label="Secondary Info (Route / Pass # / Qty)" size="small" value={logMeta} onChange={(e) => setLogMeta(e.target.value)} />
            <TextField label="Action Taken / Remarks" size="small" multiline rows={2} required value={logNotes} onChange={(e) => setLogNotes(e.target.value)} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setLogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" sx={{ bgcolor: '#475569' }}>Save Log</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
};
