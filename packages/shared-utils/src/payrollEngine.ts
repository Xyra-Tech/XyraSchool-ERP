// ==============================================================================
// XyraTech School ERP — HR, Compensation & Monthly Payroll Approval Engine
// ==============================================================================

import {
  EmployeeCompensationStructure,
  EmployeePayslipRecord,
  MonthlyPayrollRun,
  PayrollRunItem,
  RecruitmentOpening,
} from '@xyratech/shared-types/staff';
import { InternalStaffAccount } from './staffDataset';

export function computeCompensationTotals(params: {
  basicSalary: number;
  hra: number;
  da: number;
  specialAllowance: number;
  pfDeduction: number;
  professionalTax: number;
  tdsDeduction: number;
}) {
  const grossMonthly =
    params.basicSalary + params.hra + params.da + params.specialAllowance;
  const totalDed =
    params.pfDeduction + params.professionalTax + params.tdsDeduction;
  return {
    grossMonthly,
    netMonthly: Math.max(0, grossMonthly - totalDed),
  };
}

export function createInitialSalaryStructures(
  staffAccounts: InternalStaffAccount[]
): EmployeeCompensationStructure[] {
  const seenEmp = new Set<string>();
  const list: EmployeeCompensationStructure[] = [];

  for (const acc of staffAccounts) {
    const u = acc.user;
    if (u.schoolId !== 'SCH-XYRA-01' || u.role === 'MANAGEMENT') continue;
    if (seenEmp.has(u.employeeId)) continue;
    seenEmp.add(u.employeeId);

    const basicSalary =
      u.role === 'PRINCIPAL'
        ? 78000
        : u.role === 'HOD'
          ? 56000
          : u.role === 'TEACHER'
            ? 42000
            : u.role === 'ADMINISTRATIVE_STAFF'
              ? 36000
              : 24000;
    const hra = Math.round(basicSalary * 0.3);
    const da = Math.round(basicSalary * 0.15);
    const specialAllowance = u.classTeacherOf ? 4500 : 2500;
    const pfDeduction = Math.round(basicSalary * 0.12);
    const professionalTax = 200;
    const tdsDeduction = basicSalary >= 50000 ? 4200 : 1200;

    const totals = computeCompensationTotals({
      basicSalary,
      hra,
      da,
      specialAllowance,
      pfDeduction,
      professionalTax,
      tdsDeduction,
    });

    list.push({
      employeeId: u.employeeId,
      schoolId: u.schoolId,
      fullName: u.fullName,
      department: u.department,
      designation: u.designation,
      bankAccountMasked: `XXXX-${u.employeeId.slice(-3)}9`,
      basicSalary,
      hra,
      da,
      specialAllowance,
      pfDeduction,
      professionalTax,
      tdsDeduction,
      ...totals,
      updatedAt: '2026-11-01T10:00:00Z',
    });
  }

  return list;
}

export function createInitialRecruitments(): RecruitmentOpening[] {
  return [
    {
      id: 'rec-1',
      schoolId: 'SCH-XYRA-01',
      title: 'High School Mathematics Faculty',
      department: 'Mathematics',
      designation: 'Senior Mathematics Teacher',
      openings: 1,
      applicantsCount: 14,
      candidateInProgress: 'Mr. Karthik Subramanian (M.Sc., B.Ed.)',
      stage: 'Offer Extended',
      targetJoiningDate: '2026-12-15',
    },
    {
      id: 'rec-2',
      schoolId: 'SCH-XYRA-01',
      title: 'Physics & Robotics Lab Assistant',
      department: 'Science',
      designation: 'Laboratory & Science Support Staff',
      openings: 1,
      applicantsCount: 9,
      candidateInProgress: 'Ms.Sneha Kulkarni',
      stage: 'Interviewing',
      targetJoiningDate: '2027-01-04',
    },
  ];
}

export function recomputeRunTotals(items: PayrollRunItem[]): {
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
} {
  let totalGross = 0;
  let totalDeductions = 0;
  let totalNet = 0;
  for (const item of items) {
    item.grossSalary = item.basicSalary + item.allowancesTotal + item.bonusAllowance;
    const allDed = item.deductionsTotal + item.otherDeduction;
    item.netSalary = Math.max(0, item.grossSalary - allDed);
    totalGross += item.grossSalary;
    totalDeductions += allDed;
    totalNet += item.netSalary;
  }
  return { totalGross, totalDeductions, totalNet };
}

function buildItemsFromStructures(
  structures: EmployeeCompensationStructure[],
  paid: boolean,
  paymentPrefix?: string
): PayrollRunItem[] {
  return structures.map((s, idx) => ({
    employeeId: s.employeeId,
    fullName: s.fullName,
    department: s.department,
    designation: s.designation,
    workingDays: 26,
    presentDays: 25,
    leaveDays: 1,
    basicSalary: s.basicSalary,
    allowancesTotal: s.hra + s.da + s.specialAllowance,
    bonusAllowance: 0,
    deductionsTotal: s.pfDeduction + s.professionalTax + s.tdsDeduction,
    otherDeduction: 0,
    grossSalary: s.grossMonthly,
    netSalary: s.netMonthly,
    paymentStatus: paid ? 'Paid' : 'Pending',
    paymentRef: paid ? `${paymentPrefix || 'UTR-2026'}-${100 + idx}` : undefined,
    paidAt: paid ? '2026-10-31T16:30:00Z' : undefined,
  }));
}

export function createInitialPayrollRuns(
  structures: EmployeeCompensationStructure[]
): MonthlyPayrollRun[] {
  const fy25Items = buildItemsFromStructures(structures, true, 'UTR-MAR26');
  const fy25Totals = recomputeRunTotals(fy25Items);

  const octItems = buildItemsFromStructures(structures, true, 'UTR-OCT26');
  const octTotals = recomputeRunTotals(octItems);

  const novItems = buildItemsFromStructures(structures, false);
  const novTotals = recomputeRunTotals(novItems);

  return [
    // Current Cycle awaiting Final Management / Correspondent Decision (Principal already reviewed!)
    {
      id: 'payrun-2026-11',
      schoolId: 'SCH-XYRA-01',
      financialYear: 'FY 2026-27',
      monthLabel: 'November 2026',
      monthKey: '2026-11',
      status: 'Reviewed by Principal',
      preparedBy: 'Ms. Deepa Venkataraman (HR & Payroll Admin)',
      preparedAt: '2026-11-26T10:15:00Z',
      principalReviewedBy: 'Dr. Rajeshwar Rao (Principal)',
      principalReviewedAt: '2026-11-27T11:40:00Z',
      principalRemarks: 'Attendance deductions and class teacher allowances verified across all departments.',
      ...novTotals,
      items: novItems,
      history: [
        {
          timestamp: '2026-11-26T10:15:00Z',
          actorEmployeeId: 'EMP-ADM-212',
          actorName: 'Ms. Deepa Venkataraman',
          actorRole: 'ADMINISTRATIVE_STAFF (Payroll Administrator)',
          action: 'Prepared & Submitted for Principal Review',
        },
        {
          timestamp: '2026-11-27T11:40:00Z',
          actorEmployeeId: 'EMP-PRN-001',
          actorName: 'Dr. Rajeshwar Rao',
          actorRole: 'PRINCIPAL',
          action: 'Reviewed & Verified — Forwarded to Management / Correspondent',
        },
      ],
    },
    // Completed Paid Run (FY 2026-27)
    {
      id: 'payrun-2026-10',
      schoolId: 'SCH-XYRA-01',
      financialYear: 'FY 2026-27',
      monthLabel: 'October 2026',
      monthKey: '2026-10',
      status: 'Paid',
      preparedBy: 'Ms. Deepa Venkataraman (HR & Payroll Admin)',
      preparedAt: '2026-10-27T09:30:00Z',
      principalReviewedBy: 'Dr. Rajeshwar Rao (Principal)',
      principalReviewedAt: '2026-10-28T10:45:00Z',
      managementApprovedBy: 'Mr. Suryaprakash Shetty (Management / Correspondent)',
      managementApprovedAt: '2026-10-29T14:20:00Z',
      paidBy: 'Mr. Arvind Kulkarni (Accountant & Finance Officer)',
      paidAt: '2026-10-31T16:30:00Z',
      ...octTotals,
      items: octItems,
      history: [
        {
          timestamp: '2026-10-27T09:30:00Z',
          actorEmployeeId: 'EMP-ADM-212',
          actorName: 'Ms. Deepa Venkataraman',
          actorRole: 'ADMINISTRATIVE_STAFF (Payroll Administrator)',
          action: 'Submitted Monthly Payroll',
        },
        {
          timestamp: '2026-10-28T10:45:00Z',
          actorEmployeeId: 'EMP-PRN-001',
          actorName: 'Dr. Rajeshwar Rao',
          actorRole: 'PRINCIPAL',
          action: 'Verified & Forwarded',
        },
        {
          timestamp: '2026-10-29T14:20:00Z',
          actorEmployeeId: 'EMP-MGT-001',
          actorName: 'Mr. Suryaprakash Shetty',
          actorRole: 'MANAGEMENT',
          action: 'Final Management Approval Granted',
        },
        {
          timestamp: '2026-10-31T16:30:00Z',
          actorEmployeeId: 'EMP-ADM-208',
          actorName: 'Mr. Arvind Kulkarni',
          actorRole: 'ADMINISTRATIVE_STAFF (Finance Disbursement)',
          action: 'Salary Disbursement Completed',
        },
      ],
    },
    // Historical Archive Run from Previous Financial Year (FY 2025-26)
    {
      id: 'payrun-2026-03',
      schoolId: 'SCH-XYRA-01',
      financialYear: 'FY 2025-26',
      monthLabel: 'March 2026',
      monthKey: '2026-03',
      status: 'Paid',
      preparedBy: 'Ms. Deepa Venkataraman (HR & Payroll Admin)',
      preparedAt: '2026-03-26T09:30:00Z',
      principalReviewedBy: 'Dr. Rajeshwar Rao (Principal)',
      principalReviewedAt: '2026-03-27T11:00:00Z',
      managementApprovedBy: 'Mr. Suryaprakash Shetty (Management / Correspondent)',
      managementApprovedAt: '2026-03-28T15:00:00Z',
      paidBy: 'Mr. Arvind Kulkarni (Accountant & Finance Officer)',
      paidAt: '2026-03-31T17:00:00Z',
      ...fy25Totals,
      items: fy25Items,
      history: [
        {
          timestamp: '2026-03-28T15:00:00Z',
          actorEmployeeId: 'EMP-MGT-001',
          actorName: 'Mr. Suryaprakash Shetty',
          actorRole: 'MANAGEMENT',
          action: 'FY 2025-26 Year-End Final Payroll Approved',
        },
      ],
    },
  ];
}

/**
 * Generates official payslips STRICTLY from Approved or Paid payroll runs.
 */
export function buildPayslipsFromApprovedRuns(
  runs: MonthlyPayrollRun[]
): EmployeePayslipRecord[] {
  const payslips: EmployeePayslipRecord[] = [];
  for (const run of runs) {
    if (run.status !== 'Approved for Payment' && run.status !== 'Paid') continue;
    for (const item of run.items) {
      payslips.push({
        id: `slip-${run.id}-${item.employeeId}`,
        runId: run.id,
        schoolId: run.schoolId,
        financialYear: run.financialYear,
        monthLabel: run.monthLabel,
        employeeId: item.employeeId,
        fullName: item.fullName,
        department: item.department,
        designation: item.designation,
        basicSalary: item.basicSalary,
        allowancesTotal: item.allowancesTotal,
        bonusAllowance: item.bonusAllowance,
        deductionsTotal: item.deductionsTotal,
        otherDeduction: item.otherDeduction,
        grossSalary: item.grossSalary,
        netSalary: item.netSalary,
        status: run.status,
        paymentRef: item.paymentRef,
        paidAt: item.paidAt,
        generatedAt: run.managementApprovedAt || run.preparedAt,
      });
    }
  }
  return payslips;
}

export function buildDepartmentCostSummary(run: MonthlyPayrollRun) {
  const map = new Map<
    string,
    { headcount: number; grossTotal: number; deductionsTotal: number; netTotal: number }
  >();
  for (const item of run.items) {
    const prev = map.get(item.department) || {
      headcount: 0,
      grossTotal: 0,
      deductionsTotal: 0,
      netTotal: 0,
    };
    prev.headcount += 1;
    prev.grossTotal += item.grossSalary;
    prev.deductionsTotal += item.deductionsTotal + item.otherDeduction;
    prev.netTotal += item.netSalary;
    map.set(item.department, prev);
  }
  return Array.from(map.entries()).map(([department, vals]) => ({
    department,
    ...vals,
  }));
}
