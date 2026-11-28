// ==============================================================================
// XyraTech School ERP — HR, Payroll Workflow, Management Approval & Payslips
// ==============================================================================

import { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  buildDepartmentCostSummary,
  buildPayslipsFromApprovedRuns,
  computeCompensationTotals,
  recomputeRunTotals,
} from '@xyratech/shared-utils/payrollEngine';
import {
  ManagementPayrollWorkspaceBundle,
  MonthlyPayrollRun,
  PayrollRunItem,
  RecruitmentOpening,
} from '@xyratech/shared-types/staff';
import type { PortalStateStore } from '../../app';
import { recordAudit } from '../hod/hodRoutes';

const RecruitmentCreateSchema = z.object({
  title: z.string().min(3).max(120),
  department: z.string().min(2).max(80),
  designation: z.string().min(2).max(100),
  openings: z.number().int().min(1).max(20).default(1),
  candidateInProgress: z.string().max(120).optional(),
  stage: z.enum(['Open', 'Interviewing', 'Offer Extended', 'Onboarded']).default('Open'),
  targetJoiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const SalaryPatchSchema = z.object({
  basicSalary: z.number().min(5000),
  hra: z.number().min(0),
  da: z.number().min(0),
  specialAllowance: z.number().min(0),
  pfDeduction: z.number().min(0),
  professionalTax: z.number().min(0),
  tdsDeduction: z.number().min(0),
});

const CreateRunSchema = z.object({
  financialYear: z.string().min(6),
  monthLabel: z.string().min(4),
  monthKey: z.string().regex(/^\d{4}-\d{2}$/),
});

const AdjustmentSchema = z.object({
  employeeId: z.string().min(3),
  bonusAllowance: z.number().min(0),
  otherDeduction: z.number().min(0),
});

export function registerHrAndPayrollRoutes(
  app: Express,
  store: PortalStateStore,
  requireStaffAuth: (req: Request, res: Response, next: NextFunction) => void
): void {
  const canAccessHrOrPayroll = (req: Request, mode: 'hr' | 'payroll' | 'pay' | 'any') => {
    const user = req.staffUser;
    if (!user) return false;
    if (user.role === 'PRINCIPAL' && mode !== 'pay') return true;
    if (user.role !== 'ADMINISTRATIVE_STAFF') return false;
    if (mode === 'hr') return Boolean(user.permissions.canManageHr);
    if (mode === 'payroll') return Boolean(user.permissions.canPreparePayroll);
    if (mode === 'pay') return Boolean(user.permissions.canProcessSalaryPayments);
    return Boolean(
      user.permissions.canManageHr ||
        user.permissions.canPreparePayroll ||
        user.permissions.canProcessSalaryPayments
    );
  };

  // ----------------------------------------------------------------------------
  // Combined HR & Payroll Administrative Workspace
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/admin/hr-payroll/workspace', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    if (!canAccessHrOrPayroll(req, 'any')) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_PERMISSION',
        message: 'Access restricted to authorized HR, Payroll, Finance Personnel, or Principal.',
      });
      return;
    }

    const schoolId = user.schoolId;
    const canSeeComp =
      user.role === 'PRINCIPAL' ||
      Boolean(user.permissions.canPreparePayroll || user.permissions.canProcessSalaryPayments);

    const employees = store.staffAccounts
      .filter((a) => a.user.schoolId === schoolId && a.user.role !== 'MANAGEMENT')
      .map((a) => a.user);

    res.json({
      success: true,
      data: {
        employees,
        recruitments: store.recruitments.filter((r) => r.schoolId === schoolId),
        staffAttendance: store.teacherSelfAttendance.filter((t) => t.schoolId === schoolId),
        leaveRequests: store.staffLeaveRequests.filter((l) => l.schoolId === schoolId),
        salaryStructures: canSeeComp
          ? store.salaryStructures.filter((s) => s.schoolId === schoolId)
          : [],
        payrollRuns: canSeeComp
          ? store.payrollRuns.filter((r) => r.schoolId === schoolId)
          : [],
        payslips: canSeeComp
          ? store.payslips.filter((p) => p.schoolId === schoolId)
          : [],
      },
    });
  });

  // Recruitment & HR Employee Updates
  app.post('/api/v1/staff/admin/hr/recruitments', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    if (!canAccessHrOrPayroll(req, 'hr')) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_PERMISSION', message: 'HR Administrator permission required.' });
      return;
    }
    const parsed = RecruitmentCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid recruitment input' });
      return;
    }
    const item: RecruitmentOpening = {
      id: `rec-${Date.now()}`,
      schoolId: user.schoolId,
      applicantsCount: 1,
      ...parsed.data,
    };
    store.recruitments.unshift(item);
    recordAudit(store, user, {
      category: 'HR',
      action: 'CREATED_RECRUITMENT_OPENING',
      targetType: 'Recruitment',
      targetId: item.id,
      newValue: `${item.title} (${item.stage})`,
    });
    res.status(201).json({ success: true, data: item });
  });

  app.patch('/api/v1/staff/admin/hr/employees/:employeeId', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    if (!canAccessHrOrPayroll(req, 'hr')) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_PERMISSION', message: 'HR Administrator permission required.' });
      return;
    }
    const acc = store.staffAccounts.find(
      (a) => a.user.employeeId === req.params.employeeId && a.user.schoolId === user.schoolId
    );
    if (!acc) {
      res.status(404).json({ success: false, message: 'Employee record not found' });
      return;
    }
    const { designation, department, employmentStatus } = req.body || {};
    if (designation) acc.user.designation = String(designation);
    if (department) acc.user.department = String(department);
    if (employmentStatus === 'Active' || employmentStatus === 'On Leave') {
      acc.user.employmentStatus = employmentStatus;
    }
    recordAudit(store, user, {
      category: 'HR',
      action: 'UPDATED_HR_EMPLOYEE_RECORD',
      targetType: 'StaffEmployee',
      targetId: acc.user.employeeId,
      newValue: `${acc.user.designation} • ${acc.user.department} (${acc.user.employmentStatus})`,
    });
    res.json({ success: true, data: acc.user });
  });

  // Compensation Structure & Monthly Payroll Preparation
  app.patch('/api/v1/staff/admin/hr/salary-structure/:employeeId', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    if (!canAccessHrOrPayroll(req, 'payroll')) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_PERMISSION', message: 'Payroll Administrator permission required.' });
      return;
    }
    const struct = store.salaryStructures.find(
      (s) => s.employeeId === req.params.employeeId && s.schoolId === user.schoolId
    );
    if (!struct) {
      res.status(404).json({ success: false, message: 'Compensation structure not found' });
      return;
    }
    const parsed = SalaryPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: 'Invalid salary structure amounts' });
      return;
    }
    const prevNet = struct.netMonthly;
    Object.assign(struct, parsed.data, computeCompensationTotals(parsed.data));
    struct.updatedAt = new Date().toISOString();

    recordAudit(store, user, {
      category: 'Payroll',
      action: 'UPDATED_SALARY_STRUCTURE',
      targetType: 'EmployeeCompensation',
      targetId: struct.employeeId,
      previousValue: `Net ₹${prevNet}`,
      newValue: `Net ₹${struct.netMonthly}`,
    });
    res.json({ success: true, data: struct });
  });

  app.post('/api/v1/staff/admin/hr/payroll/runs', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    if (user.role !== 'ADMINISTRATIVE_STAFF' || !user.permissions.canPreparePayroll) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_PERMISSION', message: 'Payroll Administrator permission required to prepare payroll runs.' });
      return;
    }
    const parsed = CreateRunSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid payroll run period' });
      return;
    }
    const d = parsed.data;
    if (store.payrollRuns.some((r) => r.schoolId === user.schoolId && r.monthKey === d.monthKey)) {
      res.status(409).json({ success: false, message: `Payroll run for ${d.monthLabel} already exists.` });
      return;
    }

    const items: PayrollRunItem[] = store.salaryStructures
      .filter((s) => s.schoolId === user.schoolId)
      .map((s) => ({
        employeeId: s.employeeId,
        fullName: s.fullName,
        department: s.department,
        designation: s.designation,
        workingDays: 26,
        presentDays: 26,
        leaveDays: 0,
        basicSalary: s.basicSalary,
        allowancesTotal: s.hra + s.da + s.specialAllowance,
        bonusAllowance: 0,
        deductionsTotal: s.pfDeduction + s.professionalTax + s.tdsDeduction,
        otherDeduction: 0,
        grossSalary: s.grossMonthly,
        netSalary: s.netMonthly,
        paymentStatus: 'Pending',
      }));

    const totals = recomputeRunTotals(items);
    const run: MonthlyPayrollRun = {
      id: `payrun-${d.monthKey}-${Date.now()}`,
      schoolId: user.schoolId,
      financialYear: d.financialYear,
      monthLabel: d.monthLabel,
      monthKey: d.monthKey,
      status: 'Draft',
      preparedBy: `${user.fullName} (Payroll Admin)`,
      preparedAt: new Date().toISOString(),
      ...totals,
      items,
      history: [
        {
          timestamp: new Date().toISOString(),
          actorEmployeeId: user.employeeId,
          actorName: user.fullName,
          actorRole: 'ADMINISTRATIVE_STAFF (Payroll Administrator)',
          action: 'Prepared Draft Monthly Payroll',
        },
      ],
    };

    store.payrollRuns.unshift(run);
    recordAudit(store, user, {
      category: 'Payroll',
      action: 'CREATED_MONTHLY_PAYROLL_RUN',
      targetType: 'MonthlyPayrollRun',
      targetId: `${run.monthLabel} (${run.financialYear})`,
      newValue: `Draft • Net ₹${run.totalNet}`,
    });

    res.status(201).json({ success: true, data: run });
  });

  app.patch('/api/v1/staff/admin/hr/payroll/:runId/adjustments', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    if (user.role !== 'ADMINISTRATIVE_STAFF' || !user.permissions.canPreparePayroll) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_PERMISSION', message: 'Payroll Administrator permission required.' });
      return;
    }
    const run = store.payrollRuns.find((r) => r.id === req.params.runId && r.schoolId === user.schoolId);
    if (!run) {
      res.status(404).json({ success: false, message: 'Payroll run not found' });
      return;
    }
    if (run.status !== 'Draft' && run.status !== 'Rejected / Returned') {
      res.status(409).json({
        success: false,
        code: 'PAYROLL_LOCKED',
        message: 'Payroll cannot be modified once submitted or approved unless returned for correction.',
      });
      return;
    }
    const parsed = AdjustmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: 'Invalid allowance/deduction values' });
      return;
    }
    const item = run.items.find((i) => i.employeeId === parsed.data.employeeId);
    if (!item) {
      res.status(404).json({ success: false, message: 'Employee line item not found in payroll run' });
      return;
    }
    item.bonusAllowance = parsed.data.bonusAllowance;
    item.otherDeduction = parsed.data.otherDeduction;
    const totals = recomputeRunTotals(run.items);
    run.totalGross = totals.totalGross;
    run.totalDeductions = totals.totalDeductions;
    run.totalNet = totals.totalNet;

    recordAudit(store, user, {
      category: 'Payroll',
      action: 'ADJUSTED_PAYROLL_LINE_ITEM',
      targetType: 'MonthlyPayrollRun',
      targetId: `${run.id} / ${item.employeeId}`,
      newValue: `Bonus ₹${item.bonusAllowance}, Other Ded ₹${item.otherDeduction}, Net ₹${item.netSalary}`,
    });

    res.json({ success: true, data: run });
  });

  app.post('/api/v1/staff/admin/hr/payroll/:runId/submit-principal', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    if (user.role !== 'ADMINISTRATIVE_STAFF' || !user.permissions.canPreparePayroll) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_PERMISSION', message: 'Payroll Administrator permission required.' });
      return;
    }
    const run = store.payrollRuns.find((r) => r.id === req.params.runId && r.schoolId === user.schoolId);
    if (!run) {
      res.status(404).json({ success: false, message: 'Payroll run not found' });
      return;
    }
    if (run.status !== 'Draft' && run.status !== 'Rejected / Returned') {
      res.status(409).json({ success: false, message: 'Only Draft or Returned runs can be submitted to Principal.' });
      return;
    }
    const prev = run.status;
    run.status = 'Submitted for Principal Review';
    run.rejectionReason = undefined;
    run.history.unshift({
      timestamp: new Date().toISOString(),
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      actorRole: 'ADMINISTRATIVE_STAFF (Payroll Administrator)',
      action: prev === 'Rejected / Returned' ? 'Corrected & Resubmitted for Principal Review' : 'Submitted for Principal Review',
    });

    recordAudit(store, user, {
      category: 'Payroll',
      action: 'SUBMITTED_PAYROLL_FOR_PRINCIPAL_REVIEW',
      targetType: 'MonthlyPayrollRun',
      targetId: run.id,
      previousValue: prev,
      newValue: run.status,
    });
    res.json({ success: true, data: run });
  });

  // ----------------------------------------------------------------------------
  // Step 2: Principal Intermediate Review (Reviews & Forwards to Management OR Returns)
  // ----------------------------------------------------------------------------
  app.post('/api/v1/staff/principal/payroll/:runId/review', requireStaffAuth, (req, res) => {
    const principal = req.staffUser!;
    if (principal.role !== 'PRINCIPAL') {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'Principal access required.' });
      return;
    }
    const run = store.payrollRuns.find((r) => r.id === req.params.runId && r.schoolId === principal.schoolId);
    if (!run) {
      res.status(404).json({ success: false, message: 'Payroll run not found' });
      return;
    }
    if (run.status !== 'Submitted for Principal Review') {
      res.status(409).json({ success: false, message: 'Payroll cycle must be Submitted for Principal Review.' });
      return;
    }

    const decision = req.body?.decision === 'Return' ? 'Return' : 'Forward';
    const remarks = String(req.body?.remarks || '').trim();
    if (decision === 'Return' && remarks.length < 5) {
      res.status(422).json({ success: false, message: 'Provide a clear correction reason (min 5 characters).' });
      return;
    }

    const prev = run.status;
    if (decision === 'Return') {
      run.status = 'Rejected / Returned';
      run.rejectionReason = remarks;
    } else {
      run.status = 'Reviewed by Principal';
      run.principalReviewedBy = `${principal.fullName} (Principal)`;
      run.principalReviewedAt = new Date().toISOString();
      run.principalRemarks = remarks || 'Verified by Principal; forwarded for Management final approval.';
    }

    run.history.unshift({
      timestamp: new Date().toISOString(),
      actorEmployeeId: principal.employeeId,
      actorName: principal.fullName,
      actorRole: 'PRINCIPAL',
      action: decision === 'Forward' ? 'Verified & Forwarded to Management' : 'Returned to Payroll Admin',
      reason: remarks || undefined,
    });

    recordAudit(store, principal, {
      category: 'Payroll',
      action: decision === 'Forward' ? 'PRINCIPAL_VERIFIED_PAYROLL' : 'PRINCIPAL_RETURNED_PAYROLL',
      targetType: 'MonthlyPayrollRun',
      targetId: run.id,
      previousValue: prev,
      newValue: run.status,
      reason: remarks || undefined,
    });
    res.json({ success: true, data: run });
  });

  // ----------------------------------------------------------------------------
  // Step 3: Management / Correspondent Restricted Payroll Approval Workspace
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/management/payroll/workspace', requireStaffAuth, (req, res) => {
    const mgmt = req.staffUser!;
    if (mgmt.role !== 'MANAGEMENT' || !mgmt.permissions.canApproveFinalPayroll) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ROLE',
        message: 'Management / Correspondent role required for final payroll approval workspace.',
      });
      return;
    }
    const allRuns = store.payrollRuns.filter((r) => r.schoolId === mgmt.schoolId);
    const pendingApprovalRuns = allRuns.filter((r) => r.status === 'Reviewed by Principal');
    const summaryTarget = pendingApprovalRuns[0] || allRuns[0];

    const payload: ManagementPayrollWorkspaceBundle = {
      schoolName: mgmt.schoolName,
      pendingApprovalRuns,
      allRuns,
      departmentCostSummary: summaryTarget ? buildDepartmentCostSummary(summaryTarget) : [],
      auditLogs: store.auditLogs
        .filter((l) => l.schoolId === mgmt.schoolId && (l.category === 'Payroll' || l.category === 'HR'))
        .slice(0, 25),
    };
    res.json({ success: true, data: payload });
  });

  app.post('/api/v1/staff/management/payroll/:runId/decide', requireStaffAuth, (req, res) => {
    const mgmt = req.staffUser!;
    if (mgmt.role !== 'MANAGEMENT' || !mgmt.permissions.canApproveFinalPayroll) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ROLE',
        message: 'Only Management / Correspondent holds final monthly payroll approval authority.',
      });
      return;
    }
    const run = store.payrollRuns.find((r) => r.id === req.params.runId && r.schoolId === mgmt.schoolId);
    if (!run) {
      res.status(404).json({ success: false, message: 'Payroll run not found' });
      return;
    }
    if (run.status !== 'Reviewed by Principal') {
      res.status(409).json({
        success: false,
        code: 'PRINCIPAL_REVIEW_REQUIRED',
        message: 'Monthly payroll must complete Principal intermediate review before Management final decision.',
      });
      return;
    }

    const decision = req.body?.decision === 'Reject' ? 'Reject' : 'Approve';
    const reason = String(req.body?.reason || '').trim();
    if (decision === 'Reject' && reason.length < 5) {
      res.status(422).json({ success: false, message: 'Rejection reason (min 5 characters) required when returning payroll.' });
      return;
    }

    const prev = run.status;
    if (decision === 'Reject') {
      run.status = 'Rejected / Returned';
      run.rejectionReason = reason;
    } else {
      run.status = 'Approved for Payment';
      run.managementApprovedBy = `${mgmt.fullName} (Management / Correspondent)`;
      run.managementApprovedAt = new Date().toISOString();
      store.payslips = buildPayslipsFromApprovedRuns(store.payrollRuns);
    }

    run.history.unshift({
      timestamp: new Date().toISOString(),
      actorEmployeeId: mgmt.employeeId,
      actorName: mgmt.fullName,
      actorRole: 'MANAGEMENT',
      action: decision === 'Approve' ? 'Final Management Approval Granted' : 'Rejected & Returned to Payroll Admin',
      reason: reason || undefined,
    });

    recordAudit(store, mgmt, {
      category: 'Approval',
      action: decision === 'Approve' ? 'MANAGEMENT_APPROVED_PAYROLL' : 'MANAGEMENT_REJECTED_PAYROLL',
      targetType: 'MonthlyPayrollRun',
      targetId: run.id,
      previousValue: prev,
      newValue: run.status,
      reason: reason || undefined,
    });

    res.json({ success: true, data: run });
  });

  // ----------------------------------------------------------------------------
  // Step 4: Separately Authorized Finance Payment Disbursement & Payslips
  // ----------------------------------------------------------------------------
  app.post('/api/v1/staff/admin/hr/payroll/:runId/pay', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    if (user.role !== 'ADMINISTRATIVE_STAFF' || !user.permissions.canProcessSalaryPayments) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_PERMISSION',
        message: 'Separate Finance Payment Disbursement authorization (canProcessSalaryPayments) is required.',
      });
      return;
    }
    const run = store.payrollRuns.find((r) => r.id === req.params.runId && r.schoolId === user.schoolId);
    if (!run) {
      res.status(404).json({ success: false, message: 'Payroll run not found' });
      return;
    }
    if (run.status !== 'Approved for Payment') {
      res.status(409).json({
        success: false,
        code: 'PAYROLL_NOT_APPROVED',
        message: `Cannot process salary payment while run status is "${run.status}". Final approval from Management / Correspondent is mandatory.`,
      });
      return;
    }

    const paidAt = new Date().toISOString();
    run.status = 'Paid';
    run.paidBy = `${user.fullName} (Authorized Finance Disbursement)`;
    run.paidAt = paidAt;
    run.items.forEach((item, idx) => {
      item.paymentStatus = 'Paid';
      item.paymentRef = `UTR-${run.monthKey.replace('-', '')}-${200 + idx}`;
      item.paidAt = paidAt;
    });
    run.history.unshift({
      timestamp: paidAt,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      actorRole: 'ADMINISTRATIVE_STAFF (Authorized Finance)',
      action: 'Disbursed Approved Salaries',
    });

    store.payslips = buildPayslipsFromApprovedRuns(store.payrollRuns);

    recordAudit(store, user, {
      category: 'Payroll',
      action: 'DISBURSED_SALARY_PAYMENTS',
      targetType: 'MonthlyPayrollRun',
      targetId: run.id,
      previousValue: 'Approved for Payment',
      newValue: `Paid • ₹${run.totalNet}`,
    });

    res.json({ success: true, data: run });
  });

  app.post('/api/v1/staff/admin/hr/payroll/:runId/generate-payslips', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    if (!canAccessHrOrPayroll(req, 'payroll') && !canAccessHrOrPayroll(req, 'pay')) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_PERMISSION', message: 'Payroll authorization required.' });
      return;
    }
    const run = store.payrollRuns.find((r) => r.id === req.params.runId && r.schoolId === user.schoolId);
    if (!run) {
      res.status(404).json({ success: false, message: 'Payroll run not found' });
      return;
    }
    if (run.status !== 'Approved for Payment' && run.status !== 'Paid') {
      res.status(409).json({
        success: false,
        code: 'PAYSLIP_UNAPPROVED_CYCLE',
        message: 'Payslips can only be generated from Management-approved or Paid payroll cycles.',
      });
      return;
    }
    store.payslips = buildPayslipsFromApprovedRuns(store.payrollRuns);
    const runSlips = store.payslips.filter((p) => p.runId === run.id);
    res.json({ success: true, data: runSlips });
  });

  // ----------------------------------------------------------------------------
  // Step 5: Confidential Staff Self-Service Salary & Payslips
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/payroll/my-payslips', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    const structure = store.salaryStructures.find(
      (s) => s.employeeId === user.employeeId && s.schoolId === user.schoolId
    );
    const payslips = store.payslips.filter(
      (p) => p.employeeId === user.employeeId && p.schoolId === user.schoolId
    );
    res.json({ success: true, data: { salaryStructure: structure || null, payslips } });
  });

  app.get('/api/v1/staff/payroll/employees/:employeeId/payslips', requireStaffAuth, (req, res) => {
    const user = req.staffUser!;
    const targetEmpId = String(req.params.employeeId || '');
    const privileged =
      user.role === 'MANAGEMENT' ||
      user.role === 'PRINCIPAL' ||
      Boolean(user.permissions.canPreparePayroll || user.permissions.canProcessSalaryPayments);

    if (targetEmpId !== user.employeeId && !privileged) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_CONFIDENTIAL_SALARY',
        message: 'Individual salary details and payslips are strictly confidential.',
      });
      return;
    }

    const structure = store.salaryStructures.find(
      (s) => s.employeeId === targetEmpId && s.schoolId === user.schoolId
    );
    const payslips = store.payslips.filter(
      (p) => p.employeeId === targetEmpId && p.schoolId === user.schoolId
    );
    res.json({ success: true, data: { salaryStructure: structure || null, payslips } });
  });
}
