// ==============================================================================
// XyraTech School ERP — Administrative Operations & Principal Governance Engine
// ==============================================================================

import {
  AcademicYearConfig,
  AdminDashboardBundle,
  AdminManagedAccountSummary,
  ApprovalAuthorityConfig,
  AuditLogEntry,
  ClassSectionDefinition,
  DesignationOperationalLog,
  DisciplineRecommendation,
  DutyStudentLookupRow,
  FeeLedgerRow,
  GovernanceApprovalRequest,
  LibraryBookRecord,
  OperationsPortalBundle,
  OtherStaffCategory,
  OtherStaffDutyTask,
  OtherStaffShiftSchedule,
  OtherStaffWorkReport,
  PrincipalDashboardBundle,
  PrincipalExtendedOverview,
  SchoolCertificateRecord,
  StaffAnnouncementItem,
  StaffLeaveRequest,
  StaffUser,
  TeacherExamAssignment,
  TeacherSelfAttendanceRecord,
  TeacherSubjectAssignment,
  TransportRouteRecord,
} from '@xyratech/shared-types/staff';
import { InternalPortalAccount, InternalStudentRecord } from './portalDataset';
import {
  buildTeacherStudentList,
  CLASS_SECTION_CONFIGS,
  getStudentClassSectionId,
  InternalStaffAccount,
} from './staffDataset';

export function createInitialAcademicYears(): AcademicYearConfig[] {
  return [
    {
      id: 'AY-2026-27',
      schoolId: 'SCH-XYRA-01',
      label: '2026–2027',
      startDate: '2026-04-01',
      endDate: '2027-03-31',
      status: 'Active',
      createdBy: 'Mrs. Kavitha Nair (Admin Office)',
    },
    {
      id: 'AY-2025-26',
      schoolId: 'SCH-XYRA-01',
      label: '2025–2026',
      startDate: '2025-04-01',
      endDate: '2026-03-31',
      status: 'Completed',
      createdBy: 'Mrs. Kavitha Nair (Admin Office)',
    },
    {
      id: 'AY-2027-28',
      schoolId: 'SCH-XYRA-01',
      label: '2027–2028',
      startDate: '2027-04-01',
      endDate: '2028-03-31',
      status: 'Planned',
      createdBy: 'Mrs. Kavitha Nair (Admin Office)',
    },
  ];
}

export function createInitialClassSections(): ClassSectionDefinition[] {
  return CLASS_SECTION_CONFIGS.map((cfg) => ({
    classSectionId: cfg.classSectionId,
    schoolId: 'SCH-XYRA-01',
    className: cfg.className,
    section: cfg.section,
    academicYear: cfg.academicYear,
    roomNumber: cfg.roomNumber,
    classTeacherEmployeeId: cfg.classTeacherEmployeeId,
    classTeacherName: cfg.classTeacherName,
    capacity: 35,
  }));
}

export function createInitialGovernanceApprovals(): GovernanceApprovalRequest[] {
  return [
    {
      id: 'gov-1',
      schoolId: 'SCH-XYRA-01',
      requestType: 'FEE_CONCESSION',
      title: 'Merit & Sibling Fee Concession — Kabir Sinha (STU2026009)',
      description: 'Accountant requested ₹8,000 term fee scholarship concession (exceeds ₹5,000 Principal approval threshold).',
      requestedByEmployeeId: 'EMP-ADM-208',
      requestedByName: 'Mr. Arvind Kulkarni (Accountant)',
      requestedAt: '2026-11-26T11:30:00Z',
      status: 'Pending',
      payload: {
        studentId: 'STU2026009',
        concessionAmount: 8000,
        reason: 'Siblings scholarship + financial assistance documentation verified',
      },
    },
  ];
}

export function createInitialTransportRoutes(): TransportRouteRecord[] {
  return [
    {
      id: 'tr-1',
      schoolId: 'SCH-XYRA-01',
      routeNumber: 'RT-04',
      routeName: 'Indiranagar – Halasuru Express',
      vehicleNumber: 'KA-01-XY-4418',
      driverName: 'Mr. Ramesh Gowda',
      driverPhone: '+91 98450 77881',
      capacity: 36,
      assignedStudents: 28,
    },
    {
      id: 'tr-2',
      schoolId: 'SCH-XYRA-01',
      routeNumber: 'RT-09',
      routeName: 'Koramangala – Domlur Loop',
      vehicleNumber: 'KA-01-XY-5502',
      driverName: 'Mr. Prakash Babu',
      driverPhone: '+91 98450 77892',
      capacity: 32,
      assignedStudents: 24,
    },
    {
      id: 'tr-3',
      schoolId: 'SCH-XYRA-01',
      routeNumber: 'RT-12',
      routeName: 'Whitefield – Marathahalli Shuttle',
      vehicleNumber: 'KA-01-XY-6104',
      driverName: 'Mr. Senthil Nathan',
      driverPhone: '+91 98450 77903',
      capacity: 40,
      assignedStudents: 35,
    },
  ];
}

export function createInitialLibraryCatalog(): LibraryBookRecord[] {
  return [
    {
      id: 'lib-1',
      schoolId: 'SCH-XYRA-01',
      isbn: '978-81-7450-821-4',
      title: 'NCERT Foundation Physics & Optics',
      author: 'Dr. H.C. Verma & Panel',
      category: 'Science Reference',
      totalCopies: 18,
      availableCopies: 14,
      status: 'Available',
    },
    {
      id: 'lib-2',
      schoolId: 'SCH-XYRA-01',
      isbn: '978-93-5280-112-8',
      title: 'Olympiad Problem Solving in Algebra',
      author: 'S.N. De & R. Kulkarni',
      category: 'Mathematics',
      totalCopies: 10,
      availableCopies: 7,
      lastIssuedTo: 'STU2026001 (Aarav Kumar)',
      status: 'Available',
    },
    {
      id: 'lib-3',
      schoolId: 'SCH-XYRA-01',
      isbn: '978-01-4342-901-2',
      title: 'Modern World History & Civic Foundations',
      author: 'R. Thapar',
      category: 'Humanities',
      totalCopies: 6,
      availableCopies: 0,
      lastIssuedTo: 'STU2026008 (Devika Menon)',
      status: 'All Issued',
    },
  ];
}

export function createInitialCertificates(): SchoolCertificateRecord[] {
  return [
    {
      id: 'cert-1',
      schoolId: 'SCH-XYRA-01',
      certificateNumber: 'CERT-2026-0142',
      certificateType: 'Bonafide Certificate',
      studentId: 'STU2026001',
      studentName: 'Aarav Kumar',
      classLabel: 'Grade 8 – A',
      issuedDate: '2026-11-18',
      issuedBy: 'Mrs. Kavitha Nair',
      status: 'Verified',
    },
    {
      id: 'cert-2',
      schoolId: 'SCH-XYRA-01',
      certificateNumber: 'CERT-2026-0149',
      certificateType: 'Study Certificate',
      studentId: 'STU2026007',
      studentName: 'Advait Pillai',
      classLabel: 'Grade 8 – B',
      issuedDate: '2026-11-24',
      issuedBy: 'Mrs. Kavitha Nair',
      status: 'Issued',
    },
  ];
}

export function buildFeeLedgerList(
  students: Record<string, InternalStudentRecord>,
  schoolId: string
): FeeLedgerRow[] {
  return Object.values(students)
    .filter((s) => (s.schoolId || 'SCH-XYRA-01') === schoolId)
    .map((s) => {
      const cs = getStudentClassSectionId(s.profile);
      const status: FeeLedgerRow['status'] =
        s.fees.pendingBalance <= 0
          ? 'Paid'
          : s.fees.paidFees > 0
            ? 'Partial'
            : 'Pending';
      return {
        studentId: s.profile.studentId,
        admissionNumber: s.profile.admissionNumber,
        fullName: s.profile.fullName,
        classSectionId: cs,
        classLabel: `${s.profile.className} – ${s.profile.section}`,
        parentName: s.profile.parents.primaryGuardian || s.profile.parents.fatherName,
        totalFees: s.fees.totalFees,
        paidFees: s.fees.paidFees,
        pendingBalance: s.fees.pendingBalance,
        nextDueDate: s.fees.nextDueDate,
        status,
        recentReceipt: s.fees.payments[0]?.receiptNumber,
      };
    });
}

export function buildManagedAccountsList(
  staffAccounts: InternalStaffAccount[],
  portalAccounts: InternalPortalAccount[],
  students: Record<string, InternalStudentRecord>,
  schoolId: string
): AdminManagedAccountSummary[] {
  const staffRows: AdminManagedAccountSummary[] = staffAccounts
    .filter((a) => a.user.schoolId === schoolId)
    .map((a) => ({
      id: a.user.id,
      accountKind: 'STAFF',
      identifier: a.user.username,
      fullName: a.user.fullName,
      email: a.user.email,
      mobile: a.user.mobile,
      username: a.user.username,
      roleLabel: a.user.role,
      departmentOrClass: a.user.permissions.adminDesignation || a.user.department,
      employeeIdOrStudentId: a.user.employeeId,
      status: a.user.accountStatus,
      adminDesignation: a.user.permissions.adminDesignation,
    }));

  const schoolStudentIds = new Set(
    Object.values(students)
      .filter((s) => (s.schoolId || 'SCH-XYRA-01') === schoolId)
      .map((s) => s.profile.studentId)
  );

  const portalRows: AdminManagedAccountSummary[] = portalAccounts
    .filter((p) => p.user.linkedStudentIds.some((sid) => schoolStudentIds.has(sid)))
    .map((p) => ({
      id: p.user.id,
      accountKind: p.user.role,
      identifier: p.user.username,
      fullName: p.user.fullName,
      email: p.user.email,
      mobile: p.user.mobile,
      username: p.user.username,
      roleLabel: p.user.role,
      departmentOrClass: `Linked: ${p.user.linkedStudentIds.join(', ')}`,
      employeeIdOrStudentId: p.user.linkedStudentIds[0] || p.user.id,
      status: 'ACTIVE',
    }));

  return [...staffRows, ...portalRows];
}

export function buildAdminDashboardBundle(opts: {
  adminUser: StaffUser;
  staffAccounts: InternalStaffAccount[];
  portalAccounts: InternalPortalAccount[];
  students: Record<string, InternalStudentRecord>;
  classSections: ClassSectionDefinition[];
  academicYears: AcademicYearConfig[];
  governanceApprovals: GovernanceApprovalRequest[];
  auditLogs: AuditLogEntry[];
  announcements: StaffAnnouncementItem[];
}): AdminDashboardBundle {
  const schoolId = opts.adminUser.schoolId;
  const schoolStudents = Object.values(opts.students).filter(
    (s) => (s.schoolId || 'SCH-XYRA-01') === schoolId
  );
  const feeRows = buildFeeLedgerList(opts.students, schoolId);
  const totalFeesExpected = feeRows.reduce((sum, f) => sum + f.totalFees, 0);
  const totalFeesCollected = feeRows.reduce((sum, f) => sum + f.paidFees, 0);
  const totalFeesOutstanding = feeRows.reduce((sum, f) => sum + f.pendingBalance, 0);

  const byClassMap = new Map<string, { expected: number; collected: number; pending: number }>();
  for (const row of feeRows) {
    const prev = byClassMap.get(row.classSectionId) || { expected: 0, collected: 0, pending: 0 };
    prev.expected += row.totalFees;
    prev.collected += row.paidFees;
    prev.pending += row.pendingBalance;
    byClassMap.set(row.classSectionId, prev);
  }

  const managed = buildManagedAccountsList(
    opts.staffAccounts,
    opts.portalAccounts,
    opts.students,
    schoolId
  );

  // Use a Principal-equivalent projection temporarily just to list all school students cleanly
  const allSchoolRoster = buildTeacherStudentList(
    { ...opts.adminUser, role: 'PRINCIPAL' },
    opts.students
  );

  return {
    stats: {
      totalActiveAccounts: managed.filter((m) => m.status === 'ACTIVE').length,
      totalStudents: schoolStudents.length,
      totalStaff: opts.staffAccounts.filter((a) => a.user.schoolId === schoolId).length,
      totalAcademicSections: opts.classSections.filter((c) => c.schoolId === schoolId).length,
      totalFeesExpected,
      totalFeesCollected,
      totalFeesOutstanding,
      pendingGovernanceRequests: opts.governanceApprovals.filter(
        (g) => g.schoolId === schoolId && g.status === 'Pending'
      ).length,
    },
    recentStudents: allSchoolRoster.slice(0, 8),
    recentAuditLogs: opts.auditLogs.filter((l) => l.schoolId === schoolId).slice(0, 12),
    pendingGovernanceRequests: opts.governanceApprovals.filter(
      (g) => g.schoolId === schoolId && g.status === 'Pending'
    ),
    academicYears: opts.academicYears.filter((y) => y.schoolId === schoolId),
    feeCollectionByClass: Array.from(byClassMap.entries()).map(([classSectionId, val]) => ({
      classSectionId,
      ...val,
    })),
    announcements: opts.announcements.slice(0, 5),
  };
}

export function buildPrincipalExtendedOverview(opts: {
  principal: StaffUser;
  dashboard: PrincipalDashboardBundle;
  staffAccounts: InternalStaffAccount[];
  portalAccounts: InternalPortalAccount[];
  students: Record<string, InternalStudentRecord>;
  subjects: TeacherSubjectAssignment[];
  exams: TeacherExamAssignment[];
  leaveRequests: StaffLeaveRequest[];
  governanceApprovals: GovernanceApprovalRequest[];
  disciplineRecommendations: DisciplineRecommendation[];
  approvalConfig: ApprovalAuthorityConfig;
  auditLogs: AuditLogEntry[];
  transportRoutes: TransportRouteRecord[];
  libraryCatalog: LibraryBookRecord[];
  certificates: SchoolCertificateRecord[];
}): PrincipalExtendedOverview {
  const schoolId = opts.principal.schoolId;
  const schoolStaff = opts.staffAccounts
    .map((a) => a.user)
    .filter((u) => u.schoolId === schoolId);

  const deptMap = new Map<string, { hodName: string; teacherIds: Set<string> }>();
  for (const u of schoolStaff) {
    if (u.role !== 'HOD' && u.role !== 'TEACHER') continue;
    const dept = u.managedDepartment || u.department;
    const entry = deptMap.get(dept) || { hodName: 'Designated Lead', teacherIds: new Set<string>() };
    if (u.role === 'HOD') entry.hodName = u.fullName;
    entry.teacherIds.add(u.employeeId);
    deptMap.set(dept, entry);
  }

  const departments = Array.from(deptMap.entries()).map(([departmentName, info]) => {
    const deptSubs = opts.subjects.filter(
      (s) => s.department.toLowerCase() === departmentName.toLowerCase()
    );
    const subCodes = new Set(deptSubs.map((s) => s.code));
    const pendingMarksReviews = opts.exams.filter(
      (ex) =>
        subCodes.has(ex.subjectCode) &&
        (ex.status === 'Submitted for Approval' ||
          ex.status === 'Resubmitted' ||
          ex.status === 'Returned for Correction')
    ).length;
    const sylAvg =
      deptSubs.length > 0
        ? Math.round(deptSubs.reduce((s, x) => s + x.syllabusProgress, 0) / deptSubs.length)
        : 78;

    return {
      departmentName,
      hodName: info.hodName,
      teacherCount: info.teacherIds.size,
      subjectCount: deptSubs.length,
      syllabusAvg: sylAvg,
      pendingMarksReviews,
    };
  });

  const feeRows = buildFeeLedgerList(opts.students, schoolId);
  const totalExpected = feeRows.reduce((s, f) => s + f.totalFees, 0);
  const totalCollected = feeRows.reduce((s, f) => s + f.paidFees, 0);
  const totalOutstanding = feeRows.reduce((s, f) => s + f.pendingBalance, 0);

  return {
    dashboard: opts.dashboard,
    departments,
    allStaffRoster: buildManagedAccountsList(
      opts.staffAccounts,
      opts.portalAccounts,
      opts.students,
      schoolId
    ).filter((a) => a.accountKind === 'STAFF'),
    pendingLeaves: opts.leaveRequests.filter(
      (l) => l.schoolId === schoolId && l.status === 'Pending'
    ),
    pendingGovernanceRequests: opts.governanceApprovals.filter(
      (g) => g.schoolId === schoolId && g.status === 'Pending'
    ),
    disciplineRecommendations: opts.disciplineRecommendations.filter(
      (d) => d.schoolId === schoolId
    ),
    feeSummary: {
      totalExpected,
      totalCollected,
      totalOutstanding,
      collectionRate: totalExpected > 0 ? Math.round((totalCollected / totalExpected) * 100) : 100,
    },
    operationsSummary: {
      activeTransportRoutes: opts.transportRoutes.filter((t) => t.schoolId === schoolId).length,
      libraryBooksTotal: opts.libraryCatalog
        .filter((b) => b.schoolId === schoolId)
        .reduce((s, b) => s + b.totalCopies, 0),
      certificatesIssued: opts.certificates.filter((c) => c.schoolId === schoolId).length,
    },
    approvalConfig: opts.approvalConfig,
    recentAuditLogs: opts.auditLogs.filter((l) => l.schoolId === schoolId).slice(0, 25),
  };
}

export const OTHER_STAFF_DESIGNATION_META: Record<
  OtherStaffCategory,
  {
    title: string;
    description: string;
    recordTypes: string[];
    needsStudentRoster: boolean;
    shiftLocation: string;
    shiftTime: string;
  }
> = {
  Librarian: {
    title: 'Library Circulation & Catalogue Workspace',
    description: 'Manage book inventory, issue/return circulation, student borrowing records, and overdue tracking.',
    recordTypes: ['Book Checkout', 'Late Return Follow-Up', 'Catalogue Acquisition'],
    needsStudentRoster: true,
    shiftLocation: 'Central Library Hall (Block A)',
    shiftTime: '08:00 AM – 03:30 PM',
  },
  'Lab Assistant': {
    title: 'Science Laboratory Prep & Equipment Workspace',
    description: 'Prepare practical classes, maintain lab equipment & chemical safety logs, and track glassware stock.',
    recordTypes: ['Practical Class Setup', 'Equipment Calibration', 'Lab Safety Check'],
    needsStudentRoster: false,
    shiftLocation: 'Sci Labs 1 & 2 (2nd Floor)',
    shiftTime: '07:45 AM – 03:15 PM',
  },
  Driver: {
    title: 'Bus Fleet, Route & Daily Trip Workspace',
    description: 'Track assigned vehicle condition, daily route trips, fuel logs, and road incidents.',
    recordTypes: ['Morning Pickup Trip', 'Afternoon Drop Trip', 'Vehicle Inspection & Fuel'],
    needsStudentRoster: false,
    shiftLocation: 'Transport Bay 4 (RT-04)',
    shiftTime: '06:45 AM – 04:00 PM',
  },
  'Transport Attendant': {
    title: 'Student Boarding, Drop-Off & Bus Safety Workspace',
    description: 'Track student boarding/drop-off attendance manifests and route safety compliance.',
    recordTypes: ['Boarding Verification', 'Drop-Off Handover', 'Bus Safety Audit'],
    needsStudentRoster: true,
    shiftLocation: 'Assigned School Bus',
    shiftTime: '06:45 AM – 04:00 PM',
  },
  'School Nurse': {
    title: 'Medical Room, First-Aid & Emergency Wellness Workspace',
    description: 'Log student first-aid visits, manage infirmary stock, and access emergency parent contacts (non-academic only).',
    recordTypes: ['Student First-Aid Visit', 'Parent Infirmary Alert', 'Medical Kit Restock'],
    needsStudentRoster: true,
    shiftLocation: 'Infirmary & Wellness Suite (Ground Floor)',
    shiftTime: '07:30 AM – 03:30 PM',
  },
  'Security Staff': {
    title: 'Campus Gate Control, Visitor & Pickup Verification Workspace',
    description: 'Log visitor check-ins, monitor campus perimeter gates, and verify authorized student early pickups.',
    recordTypes: ['Visitor Gate Pass', 'Early Pickup Verification', 'Night/Perimeter Patrol'],
    needsStudentRoster: true,
    shiftLocation: 'Main Gate Security Post #1',
    shiftTime: '07:00 AM – 03:30 PM',
  },
  'Maintenance Staff': {
    title: 'Facility Maintenance, Repairs & Inspection Workspace',
    description: 'Track repair requests, electrical/plumbing jobs, classroom fixture servicing, and completion reports.',
    recordTypes: ['Repair Completed', 'Preventive Inspection', 'Utility / Asset Check'],
    needsStudentRoster: false,
    shiftLocation: 'Facilities Workshop',
    shiftTime: '07:30 AM – 04:00 PM',
  },
  'Canteen Staff': {
    title: 'School Canteen Meal Prep, Hygiene & Stock Workspace',
    description: 'Record daily kitchen hygiene checks, nutrition meal preparation, serving counts, and dry stock inventory.',
    recordTypes: ['Daily Meal Batch', 'FSSAI Hygiene Check', 'Pantry Stock Log'],
    needsStudentRoster: false,
    shiftLocation: 'Campus Dining Hall & Kitchen',
    shiftTime: '07:00 AM – 02:30 PM',
  },
  'Exam Cell Coordinator': {
    title: 'Examination Cell Logistics Workspace',
    description: 'Coordinate examination hall room seating, stationery distribution, and readiness tracking.',
    recordTypes: ['Hall Readiness Check', 'Paper Bundle Dispatch', 'Seating Plan Check'],
    needsStudentRoster: false,
    shiftLocation: 'Examination Control Room',
    shiftTime: '08:00 AM – 03:30 PM',
  },
  'Hostel Warden': {
    title: 'Hostel Supervision & Residential Support Workspace',
    description: 'Track residential roll call, room upkeep, and wellness requests.',
    recordTypes: ['Evening Roll Call', 'Room Inspection', 'Leave Out-Pass'],
    needsStudentRoster: true,
    shiftLocation: 'Residential Block',
    shiftTime: '06:30 AM – 08:30 PM',
  },
  'Housekeeping Staff': {
    title: 'Campus Sanitation & Housekeeping Workspace',
    description: 'Log classroom, washroom, and corridor sanitation schedules and supplies.',
    recordTypes: ['Floor Sanitization', 'Supply Refill', 'Deep Clean Check'],
    needsStudentRoster: false,
    shiftLocation: 'Academic Blocks A & B',
    shiftTime: '06:30 AM – 02:30 PM',
  },
  Gardener: {
    title: 'Groundskeeping & Landscaping Workspace',
    description: 'Track playground turf maintenance, campus trees, and irrigation checks.',
    recordTypes: ['Turf & Grounds Care', 'Irrigation Check'],
    needsStudentRoster: false,
    shiftLocation: 'Campus Lawns & Sports Field',
    shiftTime: '06:30 AM – 02:30 PM',
  },
  Electrician: {
    title: 'Electrical Maintenance & Power Systems Workspace',
    description: 'Inspect campus panels, backup generators, smart-board wiring, and lighting.',
    recordTypes: ['Panel Inspection', 'Wiring Repair', 'UPS / Generator Check'],
    needsStudentRoster: false,
    shiftLocation: 'Electrical Control Room',
    shiftTime: '07:30 AM – 03:30 PM',
  },
  Plumber: {
    title: 'Water Supply & Plumbing Maintenance Workspace',
    description: 'Monitor drinking water RO stations, restrooms, and pipeline repairs.',
    recordTypes: ['RO Water Check', 'Pipeline Repair', 'Tank Sanitization'],
    needsStudentRoster: false,
    shiftLocation: 'Campus Utilities Wing',
    shiftTime: '07:30 AM – 03:30 PM',
  },
  'Other Support Staff': {
    title: 'Assigned Campus Support Workspace',
    description: 'Track assigned campus duties, shift schedules, attendance, leave, and daily reports.',
    recordTypes: ['Support Task Log', 'Shift Handover Note'],
    needsStudentRoster: false,
    shiftLocation: 'Campus Administration Wing',
    shiftTime: '08:00 AM – 04:00 PM',
  },
};

export function createInitialOtherStaffDuties(): OtherStaffDutyTask[] {
  return [
    {
      id: 'duty-1',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-STF-305',
      title: 'Verify overdue notice list for Grade 8 library books',
      category: 'Librarian',
      location: 'Central Library',
      scheduledTime: '10:30 AM',
      priority: 'Normal',
      status: 'Pending',
      assignedBy: 'Mrs. Kavitha Nair (Admin Office)',
    },
    {
      id: 'duty-2',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-STF-310',
      title: 'Pre-trip brake, tire & first-aid box inspection for KA-01-XY-4418',
      category: 'Driver',
      location: 'Transport Bay 4 (RT-04)',
      scheduledTime: '06:50 AM',
      priority: 'High',
      status: 'Completed',
      assignedBy: 'Transport Coordinator',
    },
    {
      id: 'duty-3',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-STF-315',
      title: 'Replenish sterile dressing & oral rehydration kits across infirmary',
      category: 'School Nurse',
      location: 'Medical Room',
      scheduledTime: '09:15 AM',
      priority: 'High',
      status: 'In Progress',
      assignedBy: 'Mrs. Kavitha Nair (Admin Office)',
    },
    {
      id: 'duty-4',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-STF-320',
      title: 'Inspect afternoon parent pickup RFID & gate visitor register',
      category: 'Security Staff',
      location: 'Main Gate Post #1',
      scheduledTime: '02:45 PM',
      priority: 'High',
      status: 'Pending',
      assignedBy: 'Campus Admin Office',
    },
    {
      id: 'duty-5',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-STF-325',
      title: 'Replace flickering LED tube & projector bracket in Room 204',
      category: 'Maintenance Staff',
      location: 'Room 204 (Grade 8-A)',
      scheduledTime: '01:50 PM',
      priority: 'Normal',
      status: 'In Progress',
      assignedBy: 'Mrs. Kavitha Nair (Admin Office)',
    },
    {
      id: 'duty-6',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-STF-330',
      title: 'Arrange 12 compound microscopes & slides for Grade 8-A Period 3 practical',
      category: 'Lab Assistant',
      location: 'Sci Lab 2',
      scheduledTime: '09:40 AM',
      priority: 'High',
      status: 'Completed',
      assignedBy: 'Dr. Vikram Joshi (Science HOD)',
    },
    {
      id: 'duty-7',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-STF-335',
      title: 'Complete midday kitchen surface sanitization & cold storage temp log',
      category: 'Canteen Staff',
      location: 'Campus Dining Kitchen',
      scheduledTime: '01:00 PM',
      priority: 'Normal',
      status: 'Pending',
      assignedBy: 'Mrs. Kavitha Nair (Admin Office)',
    },
  ];
}

export function createInitialDesignationLogs(): DesignationOperationalLog[] {
  return [
    {
      id: 'dlog-1',
      schoolId: 'SCH-XYRA-01',
      category: 'School Nurse',
      employeeId: 'EMP-STF-315',
      recordedByName: 'Ms. Asha Fernandez',
      recordType: 'Student First-Aid Visit',
      subjectOrAsset: 'Rohan Kulkarni (STU2026004)',
      secondaryMeta: 'Minor playground knee scrape • Parent notified',
      status: 'Completed',
      notes: 'Cleaned with antiseptic, applied sterile dressing, returned to class after 15 mins observation.',
      timestamp: '2026-11-27T11:20:00Z',
    },
    {
      id: 'dlog-2',
      schoolId: 'SCH-XYRA-01',
      category: 'Security Staff',
      employeeId: 'EMP-STF-320',
      recordedByName: 'Mr. Manjunath Reddy',
      recordType: 'Visitor Gate Pass',
      subjectOrAsset: 'Mr. Harish Menon (Parent — Devika Menon STU2026008)',
      secondaryMeta: 'Gate Pass #VP-409 • In: 10:15 AM • Verified ID',
      status: 'Verified',
      notes: 'Purpose: Submitting medical fitness certificate at Administrative Office.',
      timestamp: '2026-11-27T10:15:00Z',
    },
    {
      id: 'dlog-3',
      schoolId: 'SCH-XYRA-01',
      category: 'Driver',
      employeeId: 'EMP-STF-310',
      recordedByName: 'Mr. Ramesh Gowda',
      recordType: 'Morning Pickup Trip',
      subjectOrAsset: 'Bus KA-01-XY-4418 (Route RT-04)',
      secondaryMeta: '28/28 boarded • Zero delays • Odometer 48,120 km',
      status: 'Completed',
      notes: 'Reached campus bay safely at 07:52 AM.',
      timestamp: '2026-11-27T07:55:00Z',
    },
    {
      id: 'dlog-4',
      schoolId: 'SCH-XYRA-01',
      category: 'Lab Assistant',
      employeeId: 'EMP-STF-330',
      recordedByName: 'Ms. Anitha Rao',
      recordType: 'Lab Safety Check',
      subjectOrAsset: 'Sci Lab 2 — Fume Hood & Eye Wash Station',
      secondaryMeta: 'Pressure OK • Zero reagent spills',
      status: 'Verified',
      notes: 'Safety check completed prior to Grade 8-A practical session.',
      timestamp: '2026-11-27T08:10:00Z',
    },
    {
      id: 'dlog-5',
      schoolId: 'SCH-XYRA-01',
      category: 'Maintenance Staff',
      employeeId: 'EMP-STF-325',
      recordedByName: 'Mr. Suresh Babu',
      recordType: 'Utility / Asset Check',
      subjectOrAsset: 'Drinking Water RO Station — Wing B',
      secondaryMeta: 'TDS 68 ppm • Filter Clean',
      status: 'Completed',
      notes: 'Scheduled weekly filter flush completed and logged.',
      timestamp: '2026-11-27T09:00:00Z',
    },
    {
      id: 'dlog-6',
      schoolId: 'SCH-XYRA-01',
      category: 'Canteen Staff',
      employeeId: 'EMP-STF-335',
      recordedByName: 'Mrs. Lakshmi Devi',
      recordType: 'FSSAI Hygiene Check',
      subjectOrAsset: 'Midday Hot Meal Prep (320 portions)',
      secondaryMeta: 'Food temp 74°C • Hygiene audit passed',
      status: 'Verified',
      notes: 'Fresh vegetables verified, hairnets & gloves compliant across kitchen staff.',
      timestamp: '2026-11-27T11:30:00Z',
    },
  ];
}

export function createInitialOtherStaffWorkReports(): OtherStaffWorkReport[] {
  return [
    {
      id: 'wr-1',
      schoolId: 'SCH-XYRA-01',
      employeeId: 'EMP-STF-305',
      staffName: 'Mr. Deepak Hegde',
      designation: 'Librarian & Campus Operations Staff',
      reportDate: '2026-11-27',
      title: 'Daily Circulation & Shelf Audit Summary',
      summary: 'Issued 14 titles and processed 9 returns; shelf stock count matches catalog 100%.',
      status: 'Acknowledged',
      submittedAt: '2026-11-27T15:10:00Z',
    },
  ];
}

function inferOtherStaffCategory(user: StaffUser): OtherStaffCategory {
  if (user.permissions.otherStaffCategory) return user.permissions.otherStaffCategory;
  const hay = `${user.designation} ${user.department}`.toLowerCase();
  if (hay.includes('librar')) return 'Librarian';
  if (hay.includes('nurse') || hay.includes('infirm') || hay.includes('medical')) return 'School Nurse';
  if (hay.includes('driver')) return 'Driver';
  if (hay.includes('attendant')) return 'Transport Attendant';
  if (hay.includes('secur') || hay.includes('gate')) return 'Security Staff';
  if (hay.includes('maint') || hay.includes('plumb') || hay.includes('electr')) return 'Maintenance Staff';
  if (hay.includes('lab')) return 'Lab Assistant';
  if (hay.includes('canteen') || hay.includes('kitchen')) return 'Canteen Staff';
  if (hay.includes('exam')) return 'Exam Cell Coordinator';
  return 'Other Support Staff';
}

export function buildOperationsPortalBundle(opts: {
  user: StaffUser;
  students?: Record<string, InternalStudentRecord>;
  libraryCatalog: LibraryBookRecord[];
  transportRoutes: TransportRouteRecord[];
  exams: TeacherExamAssignment[];
  announcements: StaffAnnouncementItem[];
  leaveRequests: StaffLeaveRequest[];
  selfAttendance?: TeacherSelfAttendanceRecord[];
  dutyTasks?: OtherStaffDutyTask[];
  workReports?: OtherStaffWorkReport[];
  designationLogs?: DesignationOperationalLog[];
}): OperationsPortalBundle {
  const category = inferOtherStaffCategory(opts.user);
  const meta = OTHER_STAFF_DESIGNATION_META[category] || OTHER_STAFF_DESIGNATION_META['Other Support Staff'];
  const isExamCell = category === 'Exam Cell Coordinator';

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dutySchedule: OtherStaffShiftSchedule[] = days.map((day) => ({
    day,
    shiftName: `${category} Primary Shift`,
    startTime: meta.shiftTime.split('–')[0]?.trim() || '08:00 AM',
    endTime: meta.shiftTime.split('–')[1]?.trim() || '03:30 PM',
    postLocation: meta.shiftLocation,
    dutySummary: meta.recordTypes.join(' • '),
  }));

  // Strict privacy guard: student roster exposed ONLY when authorized for duty, NEVER academic marks or fees!
  const allowDutyRoster =
    Boolean(opts.user.permissions.canAccessDutyStudentRoster) || meta.needsStudentRoster;
  const dutyStudents: DutyStudentLookupRow[] =
    allowDutyRoster && opts.students
      ? Object.values(opts.students)
          .filter((s) => (s.schoolId || 'SCH-XYRA-01') === opts.user.schoolId)
          .map((s) => ({
            studentId: s.profile.studentId,
            fullName: s.profile.fullName,
            classLabel: `${s.profile.className} – ${s.profile.section}`,
            emergencyContactPhone: s.profile.parents.emergencyContactPhone,
            bloodGroup: s.profile.bloodGroup,
            transportRoute: s.transport.enrolled ? s.transport.routeNumber : undefined,
          }))
      : [];

  const assignedRoute =
    category === 'Driver' || category === 'Transport Attendant'
      ? opts.transportRoutes.find(
          (r) =>
            r.driverName.toLowerCase().includes(opts.user.fullName.split(' ').slice(-1)[0].toLowerCase()) ||
            r.routeNumber === 'RT-04'
        )
      : undefined;

  return {
    category,
    designationTitle: opts.user.designation,
    scopeTitle: meta.title,
    scopeDescription: meta.description,
    assignedRoute,
    dutyTasks: (opts.dutyTasks || []).filter(
      (d) =>
        d.schoolId === opts.user.schoolId &&
        (d.employeeId === opts.user.employeeId || d.category === category)
    ),
    dutySchedule,
    workReports: (opts.workReports || []).filter(
      (r) => r.schoolId === opts.user.schoolId && r.employeeId === opts.user.employeeId
    ),
    myAttendance: (opts.selfAttendance || []).filter(
      (a) => a.schoolId === opts.user.schoolId && a.employeeId === opts.user.employeeId
    ),
    designationLogs: (opts.designationLogs || []).filter(
      (l) => l.schoolId === opts.user.schoolId && l.category === category
    ),
    dutyStudents,
    libraryCatalog: opts.libraryCatalog.filter((b) => b.schoolId === opts.user.schoolId),
    transportRoutes: opts.transportRoutes.filter((t) => t.schoolId === opts.user.schoolId),
    upcomingExams: isExamCell ? opts.exams : opts.exams.filter((e) => e.status === 'Upcoming'),
    announcements: opts.announcements.slice(0, 6),
    myLeaves: opts.leaveRequests.filter(
      (l) => l.schoolId === opts.user.schoolId && l.employeeId === opts.user.employeeId
    ),
  };
}
