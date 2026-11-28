import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControlLabel,
  Grid,
  LinearProgress,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import {
  CheckCircleOutline as ApproveIcon,
  CurrencyRupeeOutlined as FeeIcon,
  LocalShippingOutlined as BusIcon,
  MenuBookOutlined as BookIcon,
  WorkspacePremiumOutlined as CertIcon,
} from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { MonthlyPayrollRun, PrincipalExtendedOverview } from '@xyratech/shared-types/staff';
import { formatCurrencyINR, formatDateTime, formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { ErrorState, LoadingState, MetricCard, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const PrincipalApprovalsPage: React.FC = () => {
  const { notify } = useStaff();
  const [data, setData] = useState<PrincipalExtendedOverview | null>(null);
  const [payrollRuns, setPayrollRuns] = useState<MonthlyPayrollRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ext, hr] = await Promise.all([
        staffApi.getPrincipalExtendedOverview(),
        staffApi.getHrPayrollWorkspace(),
      ]);
      setData(ext);
      setPayrollRuns(hr.payrollRuns.filter((r) => r.status === 'Submitted for Principal Review'));
    } catch (err: any) {
      setError(err?.message || 'Unable to load Approvals Hub');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const togglePolicy = async (key: string, val: boolean) => {
    try {
      await staffApi.updateApprovalConfig({ [key]: val });
      notify('Governance policy updated and logged.', 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Policy update failed', 'error');
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography variant="h5">Principal Approvals Hub & Governance Policy</Typography>
        <Typography variant="body2" color="text.secondary">
          Review and authorize examination publications, sensitive administrative actions, staff leave, and attendance corrections
        </Typography>
      </Box>

      {/* Monthly Payroll Intermediate Verification (Forwards to Management Final Authority) */}
      <Card sx={{ borderTop: '3px solid #0284c7' }}>
        <Box sx={{ px: 2.5, py: 1.75 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            Monthly Payroll Review Queue ({payrollRuns.length})
          </Typography>
        </Box>
        <Divider />
        <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          {payrollRuns.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No monthly payroll batches awaiting Principal verification.
            </Typography>
          ) : (
            payrollRuns.map((run) => (
              <Box key={run.id} sx={{ p: 1.75, borderRadius: 1.5, border: '1px solid #bae6fd', bgcolor: '#f0f9ff', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
                <Box>
                  <Typography variant="subtitle2" fontWeight={700}>
                    {run.monthLabel} ({run.financialYear}) — Net {formatCurrencyINR(run.totalNet)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Prepared by {run.preparedBy} • {run.items.length} staff • Final approval rests with Management / Correspondent
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    size="small"
                    variant="contained"
                    onClick={async () => {
                      await staffApi.reviewPayrollAsPrincipal(run.id, 'Forward', 'Verified attendance & net totals.');
                      notify('Payroll verified and forwarded to Management / Correspondent for Final Approval.', 'success');
                      await load();
                    }}
                  >
                    Verify & Forward to Management
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="warning"
                    onClick={async () => {
                      await staffApi.reviewPayrollAsPrincipal(run.id, 'Return', 'Please re-verify allowance calculations before forwarding.');
                      notify('Payroll returned to Payroll Administrator for correction.', 'warning');
                      await load();
                    }}
                  >
                    Return to Payroll Admin
                  </Button>
                </Box>
              </Box>
            ))
          )}
        </CardContent>
      </Card>

      {/* Sensitive Admin Governance Requests */}
      <Card sx={{ borderTop: '3px solid #f59e0b' }}>
        <Box sx={{ px: 2.5, py: 1.75 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            Sensitive Administrative Governance Approvals ({data.pendingGovernanceRequests.length})
          </Typography>
        </Box>
        <Divider />
        <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {data.pendingGovernanceRequests.length === 0 ? (
            <Typography variant="body2" color="text.secondary">No pending Admin governance approvals.</Typography>
          ) : (
            data.pendingGovernanceRequests.map((g) => (
              <Box key={g.id} sx={{ p: 2, borderRadius: 1.5, border: '1px solid #fde68a', bgcolor: '#fffbeb' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                  <Box>
                    <Chip size="small" label={g.requestType.replace(/_/g, ' ')} color="warning" sx={{ mr: 1 }} />
                    <Typography variant="subtitle2" fontWeight={700} component="span">{g.title}</Typography>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                      Requested by {g.requestedByName} • {formatDateTime(g.requestedAt)}
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 0.75 }}>{g.description}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      size="small"
                      variant="contained"
                      color="success"
                      onClick={async () => {
                        await staffApi.resolveGovernanceRequest(g.id, 'Approved');
                        notify(`Approved ${g.title}.`, 'success');
                        await load();
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="inherit"
                      onClick={async () => {
                        await staffApi.resolveGovernanceRequest(g.id, 'Rejected');
                        notify(`Rejected ${g.title}.`, 'info');
                        await load();
                      }}
                    >
                      Reject
                    </Button>
                  </Box>
                </Box>
              </Box>
            ))
          )}
        </CardContent>
      </Card>

      {/* Marks Publication & Attendance Corrections */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Examination Marks Publication Queue ({data.dashboard.pendingMarksApprovals.length})
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {data.dashboard.pendingMarksApprovals.length === 0 ? (
                <Typography variant="body2" color="text.secondary">All submitted examination marks reviewed.</Typography>
              ) : (
                data.dashboard.pendingMarksApprovals.map((ex) => (
                  <Box key={ex.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700}>{ex.examName} — {ex.subjectName}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {ex.classLabel} • {ex.assignedTeacherName} ({formatShortDate(ex.submittedAt)})
                      </Typography>
                    </Box>
                    <Button
                      size="small"
                      variant="contained"
                      color="success"
                      startIcon={<ApproveIcon />}
                      onClick={async () => {
                        await staffApi.approveExamMarks(ex.id);
                        notify('Examination marks approved and published.', 'success');
                        await load();
                      }}
                    >
                      Approve & Publish
                    </Button>
                  </Box>
                ))
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Attendance Corrections & Staff Leave ({data.dashboard.pendingCorrectionRequests.length + data.pendingLeaves.length})
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {data.dashboard.pendingCorrectionRequests.map((c) => (
                <Box key={c.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0' }}>
                  <Typography variant="subtitle2" fontWeight={700}>Attendance Correction: {c.studentName} ({c.classLabel})</Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                    {c.previousStatus} → {c.requestedStatus} • {c.reason}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button size="small" variant="contained" onClick={async () => { await staffApi.resolveCorrectionRequest(c.id, 'Approved'); await load(); }}>Approve</Button>
                    <Button size="small" variant="outlined" color="inherit" onClick={async () => { await staffApi.resolveCorrectionRequest(c.id, 'Rejected'); await load(); }}>Reject</Button>
                  </Box>
                </Box>
              ))}
              {data.pendingLeaves.map((l) => (
                <Box key={l.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0' }}>
                  <Typography variant="subtitle2" fontWeight={700}>Staff Leave: {l.staffName} ({l.leaveType})</Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                    {l.startDate} to {l.endDate} • {l.reason}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button size="small" variant="contained" onClick={async () => { await staffApi.resolvePrincipalLeave(l.id, 'Approved'); await load(); }}>Approve</Button>
                    <Button size="small" variant="outlined" color="inherit" onClick={async () => { await staffApi.resolvePrincipalLeave(l.id, 'Rejected'); await load(); }}>Reject</Button>
                  </Box>
                </Box>
              ))}
              {data.dashboard.pendingCorrectionRequests.length === 0 && data.pendingLeaves.length === 0 && (
                <Typography variant="body2" color="text.secondary">No pending attendance corrections or leave requests.</Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Governance Rule Toggles */}
      <Card>
        <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Configured School Governance Rules</Typography></Box>
        <Divider />
        <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <FormControlLabel
            control={<Switch checked={Boolean(data.approvalConfig.requirePrincipalApprovalForHodAssignment)} onChange={(e) => togglePolicy('requirePrincipalApprovalForHodAssignment', e.target.checked)} />}
            label="Require Principal approval when Administrative Staff proposes an HOD appointment"
          />
          <FormControlLabel
            control={<Switch checked={Boolean(data.approvalConfig.requirePrincipalApprovalForAcademicYear)} onChange={(e) => togglePolicy('requirePrincipalApprovalForAcademicYear', e.target.checked)} />}
            label="Require Principal approval before activating a new Academic Year"
          />
          <FormControlLabel
            control={<Switch checked={Boolean(data.approvalConfig.requirePrincipalApprovalForSensitiveAccount)} onChange={(e) => togglePolicy('requirePrincipalApprovalForSensitiveAccount', e.target.checked)} />}
            label="Hold newly created Principal accounts in SUSPENDED until Principal authorizes activation"
          />
        </CardContent>
      </Card>
    </Box>
  );
};

export const PrincipalOversightPage: React.FC<{
  tab: 'departments' | 'staff' | 'academics' | 'oversight' | 'audit-logs';
}> = ({ tab }) => {
  const { notify } = useStaff();
  const [data, setData] = useState<PrincipalExtendedOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await staffApi.getPrincipalExtendedOverview());
    } catch (err: any) {
      setError(err?.message || 'Unable to load oversight view');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  if (tab === 'departments') {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Typography variant="h5">Department & HOD Supervision</Typography>
        <Grid container spacing={2.5}>
          {data.departments.map((d) => (
            <Grid item xs={12} md={6} key={d.departmentName}>
              <Card>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="h6" fontWeight={700}>{d.departmentName}</Typography>
                    <Chip size="small" label={`Lead: ${d.hodName}`} color="primary" variant="outlined" />
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    {d.teacherCount} Faculty • {d.subjectCount} Subjects • {d.pendingMarksReviews} Pending Exam Reviews
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="caption" fontWeight={700}>Syllabus: {d.syllabusAvg}%</Typography>
                    <LinearProgress variant="determinate" value={d.syllabusAvg} sx={{ flex: 1, height: 7, borderRadius: 4 }} />
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  if (tab === 'staff') {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Typography variant="h5">School-Wide Staff Oversight</Typography>
        <Alert severity="info" variant="outlined">Read-only Principal oversight roster. Routine account provisioning and employee onboarding are managed by Administrative Staff.</Alert>
        <Card>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Employee ID</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Name & Email</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Login Role</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Department / Designation</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.allStaffRoster.map((s) => (
                  <TableRow key={s.id} hover>
                    <TableCell sx={{ fontWeight: 700 }}>{s.employeeIdOrStudentId}</TableCell>
                    <TableCell>{s.fullName} ({s.email})</TableCell>
                    <TableCell><Chip size="small" label={s.roleLabel} variant="outlined" /></TableCell>
                    <TableCell>{s.departmentOrClass}</TableCell>
                    <TableCell><StatusBadge status={s.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Box>
    );
  }

  if (tab === 'academics') {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Typography variant="h5">Student Performance & Discipline Oversight</Typography>
        <Card>
          <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Class-Wise Attendance & Academic Health</Typography></Box>
          <Divider />
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Section</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Students</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Today Present</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Academic Average</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.dashboard.classesOverview.map((c) => (
                  <TableRow key={c.classSectionId} hover>
                    <TableCell sx={{ fontWeight: 700 }}>{c.className} – {c.section}</TableCell>
                    <TableCell>{c.totalStudents}</TableCell>
                    <TableCell>{c.attendanceMarkedToday ? `${c.presentToday}/${c.totalStudents}` : 'Pending'}</TableCell>
                    <TableCell>{c.averagePercentage}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>

        <Card>
          <Box sx={{ px: 2.5, py: 1.5 }}><Typography variant="subtitle1" fontWeight={700}>Class Teacher Discipline Recommendations ({data.disciplineRecommendations.length})</Typography></Box>
          <Divider />
          <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {data.disciplineRecommendations.map((d) => (
              <Box key={d.id} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                <Box>
                  <Typography variant="subtitle2" fontWeight={700}>{d.studentName} ({d.classSectionId}) — {d.severity}</Typography>
                  <Typography variant="caption" color="text.secondary" display="block">Recommended by {d.recommendedByName}: {d.actionRequested}</Typography>
                  <Typography variant="body2">{d.summary}</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <StatusBadge status={d.status} />
                  {d.status === 'Pending' && (
                    <Button
                      size="small"
                      variant="contained"
                      onClick={async () => {
                        await staffApi.resolveDisciplineRecommendation(d.id, 'Approved');
                        notify('Disciplinary action endorsed cleanly.', 'success');
                        await load();
                      }}
                    >
                      Approve
                    </Button>
                  )}
                </Box>
              </Box>
            ))}
          </CardContent>
        </Card>
      </Box>
    );
  }

  if (tab === 'oversight') {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Typography variant="h5">Financial & Operational Oversight</Typography>
        <Alert severity="info" variant="outlined">Executive overview of fee collection, fleet routes, library holdings, and issued certificates operated by Administrative Staff.</Alert>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={4}><MetricCard label="Expected Fees" value={formatCurrencyINR(data.feeSummary.totalExpected)} subtext="Academic year total" icon={<FeeIcon />} tone="azure" /></Grid>
          <Grid item xs={12} sm={4}><MetricCard label="Collected Revenue" value={formatCurrencyINR(data.feeSummary.totalCollected)} subtext={`${data.feeSummary.collectionRate}% collection rate`} icon={<FeeIcon />} tone="emerald" /></Grid>
          <Grid item xs={12} sm={4}><MetricCard label="Outstanding Dues" value={formatCurrencyINR(data.feeSummary.totalOutstanding)} subtext="Receivable balance" icon={<FeeIcon />} tone={data.feeSummary.totalOutstanding > 0 ? 'amber' : 'emerald'} /></Grid>
          <Grid item xs={12} sm={4}><MetricCard label="Active Bus Routes" value={data.operationsSummary.activeTransportRoutes} subtext="Campus fleet" icon={<BusIcon />} tone="neutral" /></Grid>
          <Grid item xs={12} sm={4}><MetricCard label="Library Book Copies" value={data.operationsSummary.libraryBooksTotal} subtext="Total catalog holdings" icon={<BookIcon />} tone="neutral" /></Grid>
          <Grid item xs={12} sm={4}><MetricCard label="Issued Certificates" value={data.operationsSummary.certificatesIssued} subtext="Bonafide & study certs" icon={<CertIcon />} tone="emerald" /></Grid>
        </Grid>
      </Box>
    );
  }

  // audit-logs
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Typography variant="h5">School Governance & Audit Trail</Typography>
      <Card>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Timestamp</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Category</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Actor</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Action & Target</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Change</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.recentAuditLogs.map((l) => (
                <TableRow key={l.id} hover>
                  <TableCell>{formatDateTime(l.timestamp)}</TableCell>
                  <TableCell><Chip size="small" label={l.category} variant="outlined" /></TableCell>
                  <TableCell>{l.actorName} ({l.actorRole})</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{l.action} • {l.targetId}</TableCell>
                  <TableCell>{l.newValue || l.reason || '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
};
