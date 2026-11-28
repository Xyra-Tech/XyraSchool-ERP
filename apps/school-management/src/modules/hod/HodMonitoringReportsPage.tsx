import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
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
import { DownloadOutlined as DownloadIcon, SendOutlined as SendIcon } from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import {
  AuditLogEntry,
  DepartmentStudentRecordView,
  HodDashboardBundle,
  StaffAnnouncementItem,
} from '@xyratech/shared-types/staff';
import { formatDateTime, formatShortDate } from '@xyratech/shared-utils/portalDataset';
import {
  ErrorState,
  LoadingState,
  PortalDataTable,
  StatusBadge,
  TableColumn,
} from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const HodStudentMonitoringPage: React.FC = () => {
  const [rows, setRows] = useState<DepartmentStudentRecordView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await staffApi.getHodDepartmentStudents());
    } catch (err: any) {
      setError(err?.message || 'Unable to load department students');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading && rows.length === 0) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns: TableColumn<DepartmentStudentRecordView>[] = [
    {
      id: 'student',
      label: 'Student',
      sortValue: (r) => r.fullName,
      render: (r) => (
        <Box>
          <Typography variant="body2" fontWeight={700}>{r.fullName}</Typography>
          <Typography variant="caption" color="text.secondary">{r.admissionNumber} • Roll #{r.rollNumber}</Typography>
        </Box>
      ),
    },
    { id: 'class', label: 'Class', sortValue: (r) => r.classSectionId, render: (r) => r.classLabel },
    { id: 'subject', label: 'Dept Subject', sortValue: (r) => r.subjectCode, render: (r) => `${r.subjectName} (${r.subjectCode})` },
    { id: 'teacher', label: 'Teacher', render: (r) => r.subjectTeacher },
    { id: 'att', label: 'Attendance', align: 'right', sortValue: (r) => r.attendancePercentage, render: (r) => `${r.attendancePercentage}%` },
    { id: 'score', label: 'Subject Score', align: 'right', sortValue: (r) => r.subjectScorePercentage, render: (r) => <Typography variant="body2" fontWeight={700}>{r.subjectScorePercentage}%</Typography> },
    {
      id: 'support',
      label: 'Support Flag',
      render: (r) => (
        <Chip size="small" label={r.requiresSupport ? 'Support Needed' : 'On Track'} color={r.requiresSupport ? 'warning' : 'success'} variant="outlined" />
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">Department Student Monitoring (All Classes)</Typography>
        <Typography variant="body2" color="text.secondary">
          Cross-class monitoring of all students enrolled in your department's subjects
        </Typography>
      </Box>

      <Alert severity="info">
        Department monitoring covers all sections taking your department's subjects without granting unrestricted edits across unrelated subjects or full student personal records.
      </Alert>

      <PortalDataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => `${r.studentId}-${r.subjectCode}`}
        searchPlaceholder="Search student, subject, teacher, or class..."
        searchText={(r) => `${r.fullName} ${r.admissionNumber} ${r.subjectName} ${r.classLabel} ${r.subjectTeacher}`}
      />
    </Box>
  );
};

export const HodAttendanceMonitoringPage: React.FC = () => {
  const { notify } = useStaff();
  const [data, setData] = useState<HodDashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await staffApi.getHodDashboard());
    } catch (err: any) {
      setError(err?.message || 'Unable to load attendance monitoring');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">Department Attendance & Approvals</Typography>
        <Typography variant="body2" color="text.secondary">
          Department teacher daily attendance monitoring alongside authorized leave and correction request approvals
        </Typography>
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>Department Staff Leave Requests ({data.pendingLeaveRequests.length})</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {data.pendingLeaveRequests.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No pending department leave applications.</Typography>
              ) : (
                data.pendingLeaveRequests.map((l) => (
                  <Box key={l.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                    <Typography variant="subtitle2" fontWeight={700}>
                      {l.staffName} — {l.leaveType} ({l.daysCount} day)
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {formatShortDate(l.startDate)} to {formatShortDate(l.endDate)}
                    </Typography>
                    <Typography variant="body2" sx={{ mb: 1 }}>{l.reason}</Typography>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Button
                        size="small"
                        variant="contained"
                        onClick={async () => {
                          try {
                            await staffApi.resolveDepartmentLeave(l.id, 'Approved', 'Approved by HOD');
                            notify('Department leave request approved.', 'success');
                            await load();
                          } catch (err: any) {
                            notify(err?.message || 'Approval failed', 'error');
                          }
                        }}
                        sx={{ bgcolor: '#10b981' }}
                      >
                        Approve
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={async () => {
                          try {
                            await staffApi.resolveDepartmentLeave(l.id, 'Rejected', 'Declined by HOD');
                            notify('Department leave request declined.', 'info');
                            await load();
                          } catch (err: any) {
                            notify(err?.message || 'Action failed', 'error');
                          }
                        }}
                      >
                        Reject
                      </Button>
                    </Box>
                  </Box>
                ))
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>Attendance Correction Approvals ({data.pendingCorrectionRequests.length})</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {data.pendingCorrectionRequests.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No pending student attendance correction requests.</Typography>
              ) : (
                data.pendingCorrectionRequests.map((c) => (
                  <Box key={c.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                    <Typography variant="subtitle2" fontWeight={700}>
                      {c.studentName} ({c.classLabel} • {c.date})
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {c.previousStatus} → {c.requestedStatus} • By {c.requestedBy}
                    </Typography>
                    <Typography variant="body2" sx={{ mb: 1 }}>{c.reason}</Typography>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Button
                        size="small"
                        variant="contained"
                        onClick={async () => {
                          try {
                            await staffApi.resolveDepartmentCorrection(c.id, 'Approved');
                            notify('Attendance correction approved.', 'success');
                            await load();
                          } catch (err: any) {
                            notify(err?.message || 'Approval blocked', 'error');
                          }
                        }}
                        sx={{ bgcolor: '#0284c7' }}
                      >
                        Approve Correction
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={async () => {
                          await staffApi.resolveDepartmentCorrection(c.id, 'Rejected');
                          notify('Correction declined.', 'info');
                          await load();
                        }}
                      >
                        Reject
                      </Button>
                    </Box>
                  </Box>
                ))
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export const HodReportsCommunicationPage: React.FC<{ mode: 'reports' | 'communication' }> = ({ mode }) => {
  const { notify } = useStaff();
  const [data, setData] = useState<HodDashboardBundle | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<StaffAnnouncementItem['priority']>('Important');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await staffApi.getHodDashboard());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const exportCsv = (reportName: string) => {
    if (!data) return;
    const rows = [
      ['EmployeeID', 'FullName', 'AssignedClasses', 'Subjects', 'WeeklyPeriods', 'Syllabus%', 'AttendanceToday'],
      ...data.departmentTeachers.map((t) => [
        t.employeeId,
        t.fullName,
        t.assignedClasses.join(' '),
        t.assignedSubjects.join(' '),
        String(t.weeklyPeriods),
        String(t.syllabusProgressAvg),
        t.todayAttendanceStatus,
      ]),
    ]
      .map((r) => r.join(','))
      .join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${data.departmentName}_${reportName.replace(/\s+/g, '_')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify(`${reportName} exported cleanly.`, 'success');
  };

  if (loading && !data) return <LoadingState lines={3} />;
  if (!data) return null;

  if (mode === 'reports') {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Box>
          <Typography variant="h5">{data.departmentName} Department Reports</Typography>
          <Typography variant="body2" color="text.secondary">
            Exportable teacher workload, attendance, syllabus completion, and examination summaries
          </Typography>
        </Box>
        <Grid container spacing={2.5}>
          {[
            'Teacher Attendance Report',
            'Teacher Workload Report',
            'Subject Performance Report',
            'Syllabus Completion Report',
          ].map((titleItem) => (
            <Grid item xs={12} md={6} key={titleItem}>
              <Card>
                <CardContent sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={700}>{titleItem}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Scoped to {data.departmentName} Department • {data.departmentTeachers.length} faculty
                    </Typography>
                  </Box>
                  <Button size="small" variant="outlined" startIcon={<DownloadIcon />} onClick={() => exportCsv(titleItem)}>
                    Export CSV
                  </Button>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">{data.departmentName} Department Communication</Typography>
        <Typography variant="body2" color="text.secondary">
          Send academic circulars and directives strictly within {data.departmentName} Department faculty & students
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Box
            component="form"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await staffApi.sendDepartmentAnnouncement({ title: title.trim(), content: content.trim(), priority });
                notify('Department announcement broadcast cleanly.', 'success');
                setTitle('');
                setContent('');
                await load();
              } catch (err: any) {
                notify(err?.message || 'Unable to send notice', 'error');
              }
            }}
            sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
          >
            <Grid container spacing={2}>
              <Grid item xs={12} sm={8}>
                <TextField fullWidth size="small" label="Department Directive / Announcement Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField select fullWidth size="small" label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as StaffAnnouncementItem['priority'])}>
                  <MenuItem value="Normal">Normal</MenuItem>
                  <MenuItem value="Important">Important</MenuItem>
                  <MenuItem value="Urgent">Urgent</MenuItem>
                </TextField>
              </Grid>
            </Grid>
            <TextField fullWidth multiline rows={3} label="Academic Instructions" value={content} onChange={(e) => setContent(e.target.value)} required />
            <Button type="submit" variant="contained" startIcon={<SendIcon />} sx={{ bgcolor: '#1e40af', alignSelf: 'flex-start' }}>
              Publish Department Notice
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};

export const HodAuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setLogs(await staffApi.getAuditLogs());
    } catch (err: any) {
      setError(err?.message || 'Unable to load audit logs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading && logs.length === 0) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">Immutable School Audit Logs</Typography>
        <Typography variant="body2" color="text.secondary">
          Read-only security & academic change trail covering logins, marks, attendance, leave approvals, and assignments
        </Typography>
      </Box>

      <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
        <Table size="small">
          <TableHead sx={{ bgcolor: '#f8fafc' }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Timestamp</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Category</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Actor</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Action</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Target</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Previous → New / Reason</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {logs.map((l) => (
              <TableRow key={l.id} hover>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(l.timestamp)}</TableCell>
                <TableCell><StatusBadge status={l.category} /></TableCell>
                <TableCell>{l.actorName} ({l.actorRole})</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>{l.action}</TableCell>
                <TableCell>{l.targetId}</TableCell>
                <TableCell>
                  {l.previousValue ? `${l.previousValue} → ` : ''}
                  {l.newValue || ''}
                  {l.reason ? ` (${l.reason})` : ''}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};
