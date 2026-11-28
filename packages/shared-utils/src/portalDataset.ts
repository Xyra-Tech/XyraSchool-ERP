// ==============================================================================
// XyraTech School ERP — Central Parent & Student Portal Development Dataset
// ==============================================================================
// NOTICE: This module holds illustrative development records used by the local
// Express server and offline fallback when live ERP backend APIs are not wired.
// Do NOT treat these records as real student, examination, or financial data.
// ==============================================================================

import {
  AttendanceEntry,
  AttendanceDayStatus,
  CommunicationMessage,
  DailyTimetable,
  ExamResultRecord,
  HomeworkAssignment,
  LearningResourceItem,
  LinkedChildSummary,
  PermittedStudentProfile,
  PortalActivityItem,
  PortalDashboardBundle,
  PortalNotificationItem,
  PortalRole,
  PortalUser,
  SchoolAnnouncementItem,
  SchoolEventItem,
  StudentFeeSummary,
  TransportDetails,
} from '@xyratech/shared-types/portal';

export interface InternalPortalAccount {
  user: PortalUser;
  password: string; // Illustrative dev password (never returned to client)
}

export interface InternalStudentRecord {
  schoolId?: string;
  profile: PermittedStudentProfile;
  attendance: AttendanceEntry[];
  examinations: ExamResultRecord[];
  timetable: DailyTimetable[];
  homework: HomeworkAssignment[];
  resources: LearningResourceItem[];
  fees: StudentFeeSummary;
  transport: TransportDetails;
  communications: CommunicationMessage[];
  recentActivities: PortalActivityItem[];
  // Restricted internal ERP fields — NEVER serialized to Parent or Student responses
  restrictedInternal: {
    medicalConfidentialNotes: string;
    internalDisciplinaryRemarks: string;
    adminAuditNotes: string;
  };
}

function buildMonthlyAttendance(
  prefix: string,
  teacher: string,
  overrides: Record<string, { status: AttendanceDayStatus; checkInTime?: string; remarks?: string }>
): AttendanceEntry[] {
  const entries: AttendanceEntry[] = [];
  const holidays = new Set([
    '2026-08-15',
    '2026-10-02',
    '2026-10-20',
    '2026-11-08',
    '2026-11-09',
    '2026-11-25',
  ]);

  // Generate Apr 1 2026 - Nov 27 2026 weekdays (excluding May 18-31 break)
  const start = new Date(2026, 3, 1);
  const end = new Date(2026, 10, 27);
  let seq = 1;

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay();
    if (dow === 0 || dow === 6) continue;

    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const iso = `${yyyy}-${mm}-${dd}`;

    if (mm === '05' && d.getDate() >= 18) continue;

    if (holidays.has(iso)) {
      entries.push({
        id: `${prefix}-att-${seq++}`,
        date: iso,
        academicYear: '2026–2027',
        status: 'HOLIDAY',
        remarks: 'Declared School Holiday',
        recordedBy: 'Academic Calendar',
      });
      continue;
    }

    const custom = overrides[iso];
    if (custom) {
      entries.push({
        id: `${prefix}-att-${seq++}`,
        date: iso,
        academicYear: '2026–2027',
        status: custom.status,
        checkInTime: custom.checkInTime,
        remarks: custom.remarks,
        recordedBy: teacher,
      });
    } else {
      entries.push({
        id: `${prefix}-att-${seq++}`,
        date: iso,
        academicYear: '2026–2027',
        status: 'PRESENT',
        checkInTime: '07:55 AM',
        recordedBy: teacher,
      });
    }
  }

  // Previous academic year sample (2025-2026)
  for (let day = 2; day <= 24; day++) {
    const dt = new Date(2026, 2, day);
    if (dt.getDay() === 0 || dt.getDay() === 6) continue;
    const iso = `2026-03-${String(day).padStart(2, '0')}`;
    const isLeave = day === 12;
    entries.push({
      id: `${prefix}-prev-${day}`,
      date: iso,
      academicYear: '2025–2026',
      status: isLeave ? 'LEAVE' : 'PRESENT',
      checkInTime: isLeave ? undefined : '07:58 AM',
      remarks: isLeave ? 'Approved family leave' : undefined,
      recordedBy: teacher,
    });
  }

  return entries.sort((a, b) => b.date.localeCompare(a.date));
}

export function computeAttendanceStats(entries: AttendanceEntry[], academicYear?: string) {
  const scoped = academicYear ? entries.filter((e) => e.academicYear === academicYear) : entries;
  let presentDays = 0;
  let absentDays = 0;
  let leaveDays = 0;
  let lateDays = 0;
  let halfDays = 0;

  for (const e of scoped) {
    if (e.status === 'PRESENT') presentDays++;
    else if (e.status === 'ABSENT') absentDays++;
    else if (e.status === 'LEAVE') leaveDays++;
    else if (e.status === 'LATE') lateDays++;
    else if (e.status === 'HALF_DAY') halfDays++;
  }

  const workingDays = scoped.filter((e) => e.status !== 'HOLIDAY').length;
  const effectivePresent = presentDays + lateDays + halfDays * 0.5;
  const percentage = workingDays > 0 ? Math.round((effectivePresent / workingDays) * 100) : 0;

  return {
    workingDays,
    presentDays: presentDays + lateDays,
    absentDays,
    leaveDays,
    lateDays,
    halfDays,
    percentage,
  };
}

export function formatCurrencyINR(amount: number, symbol = '₹'): string {
  return `${symbol}${amount.toLocaleString('en-IN')}`;
}

export function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDisplayDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function createInitialPortalAccounts(): InternalPortalAccount[] {
  return [
    {
      password: 'Parent@2026',
      user: {
        id: 'PAR-001',
        role: 'PARENT',
        fullName: 'Lakshmi Kumar',
        email: 'parent@xyraschool.edu',
        mobile: '9845032110',
        username: 'lakshmi.kumar',
        linkedStudentIds: ['STU2026001', 'STU2026014'],
        address: 'Flat 402, Emerald Residency, 12th Main, Indiranagar, Bengaluru 560038',
        occupation: 'Chartered Accountant',
        relationship: 'Mother & Primary Portal Guardian',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        preferences: {
          emailNotifications: true,
          smsAlerts: true,
          assignmentReminders: true,
          feeReminders: true,
        },
      },
    },
    {
      password: 'Student@2026',
      user: {
        id: 'USR-STU-001',
        role: 'STUDENT',
        fullName: 'Aarav Kumar',
        email: 'aarav.kumar@student.xyraschool.edu',
        mobile: '9876511220',
        username: 'STU2026001',
        linkedStudentIds: ['STU2026001'],
        address: 'Flat 402, Emerald Residency, 12th Main, Indiranagar, Bengaluru 560038',
        schoolName: 'XyraTech Public Academy',
        schoolCode: 'XYRA-BLR-01',
        preferences: {
          emailNotifications: true,
          smsAlerts: false,
          assignmentReminders: true,
          feeReminders: false,
        },
      },
    },
  ];
}

export function createInitialEvents(): SchoolEventItem[] {
  return [
    {
      id: 'evt-1',
      title: 'Term 2 Parent-Teacher Meeting (PTM)',
      date: '2026-12-05',
      timeRange: '09:30 AM – 12:30 PM',
      category: 'PTM',
      location: 'Academic Block A – Classrooms 204 & 108',
      description: 'Individual progress review covering Term 1 results, attendance, and Term 2 goals.',
      instructions: 'Parents are requested to carry the student diary and adhere to allocated 15-minute slots.',
    },
    {
      id: 'evt-2',
      title: 'Periodic Assessment – II (Mathematics & Science)',
      date: '2026-12-18',
      timeRange: '08:30 AM – 11:00 AM',
      category: 'Examination',
      location: 'Main Examination Hall',
      description: 'Second unit assessment for Grades 5 to 10.',
      instructions: 'Students must report 15 minutes early in full school uniform with geometry box and ID card.',
    },
    {
      id: 'evt-3',
      title: 'Annual Sports & Athletics Meet',
      date: '2026-12-22',
      timeRange: '08:00 AM – 02:30 PM',
      category: 'Sports',
      location: 'XyraTech Main Stadium Ground',
      description: 'Inter-house track & field finals, march-past, and prize distribution.',
      instructions: 'Students participating in track events must wear house jerseys and sports shoes.',
    },
    {
      id: 'evt-4',
      title: 'Winter Vacation Begins',
      date: '2026-12-24',
      timeRange: 'All Day',
      category: 'Holiday',
      location: 'School Closed',
      description: 'Winter recess from 24 Dec 2026 through 03 Jan 2027. Classes resume 04 Jan 2027.',
      instructions: 'Holiday practice worksheets are posted in Learning Resources.',
    },
    {
      id: 'evt-5',
      title: 'Annual Science & Robotics Exhibition',
      date: '2027-01-22',
      timeRange: '10:00 AM – 04:00 PM',
      category: 'Academic',
      location: 'Innovation Hub & Main Auditorium',
      description: 'Student working models, AI demonstrations, and environmental projects showcase.',
      instructions: 'Parents and family guests are welcome between 11:00 AM and 03:30 PM.',
    },
  ];
}

export function createInitialAnnouncements(): SchoolAnnouncementItem[] {
  return [
    {
      id: 'ann-1',
      title: 'Term 2 Parent-Teacher Meeting Slots Published',
      category: 'School Notice',
      publishedAt: '2026-11-24T09:30:00Z',
      publishedBy: 'Principal’s Office',
      priority: 'Important',
      isRead: false,
      targetAudience: 'ALL',
      content:
        'Term 2 PTM for Grades 1–10 will be conducted on Saturday, 05 Dec 2026. Please review your slot timing in School Events and confirm attendance with your respective class teacher.',
    },
    {
      id: 'ann-2',
      title: 'Periodic Assessment – II Timetable & Syllabus Released',
      category: 'Examination',
      publishedAt: '2026-11-21T11:15:00Z',
      publishedBy: 'Examination Cell',
      priority: 'Urgent',
      isRead: false,
      targetAudience: 'ALL',
      content:
        'Periodic Assessment – II commences on 18 Dec 2026. Revised chapter-wise syllabus sheets and practice question banks have been uploaded under Learning Resources.',
    },
    {
      id: 'ann-3',
      title: 'Winter Uniform Advisory Effective 01 December',
      category: 'School Notice',
      publishedAt: '2026-11-18T08:45:00Z',
      publishedBy: 'Campus Administration',
      priority: 'Normal',
      isRead: true,
      targetAudience: 'ALL',
      content:
        'Students are advised to wear the navy school sweater or blazer during morning assembly due to cooler morning temperatures across Bengaluru.',
    },
    {
      id: 'ann-4',
      title: 'Science & Robotics Exhibition Registration Open',
      category: 'Event',
      publishedAt: '2026-11-15T14:20:00Z',
      publishedBy: 'STEM Department',
      priority: 'Normal',
      isRead: true,
      targetAudience: 'ALL',
      content:
        'Teams of 2–3 students from Grades 5–9 may submit project abstracts to their Science or Computer Science teacher by 10 Dec 2026.',
    },
  ];
}

export function createInitialNotifications(): PortalNotificationItem[] {
  return [
    {
      id: 'notif-1',
      category: 'Homework',
      title: 'New Assignment: Linear Equations Problem Set',
      message: 'Mrs. Priya Sharma assigned Mathematics Homework due 30 Nov 2026.',
      createdAt: '2026-11-26T15:10:00Z',
      isRead: false,
      studentId: 'STU2026001',
      targetRoute: 'homework',
    },
    {
      id: 'notif-2',
      category: 'Fees',
      title: 'Q4 Transport & Lab Balance Reminder',
      message: '₹4,500 installment for Aarav Kumar (STU2026001) is due on 15 Dec 2026.',
      createdAt: '2026-11-25T10:00:00Z',
      isRead: false,
      studentId: 'STU2026001',
      targetRoute: 'fees',
    },
    {
      id: 'notif-3',
      category: 'Announcements',
      title: 'Term 2 PTM Schedule Announced',
      message: 'Parent-Teacher Meeting scheduled for Saturday, 05 Dec 2026.',
      createdAt: '2026-11-24T09:35:00Z',
      isRead: false,
      targetRoute: 'announcements',
    },
    {
      id: 'notif-4',
      category: 'Examinations',
      title: 'Periodic Assessment – II Schedule Published',
      message: 'Exam syllabus and dates starting 18 Dec 2026 are now live.',
      createdAt: '2026-11-21T11:20:00Z',
      isRead: true,
      targetRoute: 'examinations',
    },
    {
      id: 'notif-5',
      category: 'Attendance',
      title: 'Attendance Marked: Present Today',
      message: 'Aarav Kumar checked in at 07:55 AM (Grade 8A).',
      createdAt: '2026-11-27T08:05:00Z',
      isRead: true,
      studentId: 'STU2026001',
      targetRoute: 'attendance',
    },
    {
      id: 'notif-6',
      category: 'Results',
      title: 'Diya Kumar — Term 1 Result Distinction',
      message: 'Diya Kumar achieved 91% (Grade A+) in Mid-Term Examination.',
      createdAt: '2026-10-01T14:00:00Z',
      isRead: true,
      studentId: 'STU2026014',
      targetRoute: 'examinations',
    },
    {
      id: 'notif-7',
      category: 'Events',
      title: 'Annual Sports & Athletics Meet',
      message: 'Scheduled for 22 Dec 2026 at Main Stadium Ground.',
      createdAt: '2026-11-19T12:00:00Z',
      isRead: true,
      targetRoute: 'events',
    },
  ];
}

export function createInitialStudentRecords(): Record<string, InternalStudentRecord> {
  // Child 1: Aarav Kumar (Grade 8A)
  const aaravAttendance = buildMonthlyAttendance('aarav', 'Mrs. Priya Sharma', {
    '2026-04-22': { status: 'ABSENT', remarks: 'Mild viral fever (parent informed)' },
    '2026-05-14': { status: 'LATE', checkInTime: '08:22 AM', remarks: 'Traffic delay' },
    '2026-06-18': { status: 'ABSENT', remarks: 'Family travel' },
    '2026-07-09': { status: 'LEAVE', remarks: 'Approved dental appointment' },
    '2026-07-24': { status: 'HALF_DAY', checkInTime: '08:05 AM', remarks: 'Afternoon eye checkup' },
    '2026-08-11': { status: 'ABSENT', remarks: 'Seasonal cold' },
    '2026-08-27': { status: 'LATE', checkInTime: '08:18 AM', remarks: 'Bus diversion' },
    '2026-09-16': { status: 'ABSENT', remarks: 'Family function' },
    '2026-09-17': { status: 'LEAVE', remarks: 'Approved family leave' },
    '2026-10-09': { status: 'ABSENT', remarks: 'Stomach upset' },
    '2026-10-28': { status: 'LATE', checkInTime: '08:20 AM', remarks: 'Heavy morning rain' },
    '2026-11-04': { status: 'HALF_DAY', checkInTime: '08:00 AM', remarks: 'Science Olympiad' },
    '2026-11-12': { status: 'ABSENT', remarks: 'Fever & rest' },
    '2026-11-13': { status: 'LEAVE', remarks: 'Medical recovery leave' },
    '2026-11-19': { status: 'LATE', checkInTime: '08:16 AM', remarks: 'Morning bus delay' },
  });

  // Child 2: Diya Kumar (Grade 5B)
  const diyaAttendance = buildMonthlyAttendance('diya', 'Mrs. Sunita Verma', {
    '2026-05-06': { status: 'ABSENT', remarks: 'Cold and fever' },
    '2026-07-15': { status: 'LEAVE', remarks: 'Family wedding leave' },
    '2026-08-21': { status: 'ABSENT', remarks: 'Mild headache' },
    '2026-09-29': { status: 'LATE', checkInTime: '08:14 AM', remarks: 'Rain traffic' },
    '2026-10-14': { status: 'LEAVE', remarks: 'Approved leave' },
    '2026-11-06': { status: 'ABSENT', remarks: 'Seasonal fever' },
  });

  // Unrelated Student: Kabir Mehta (MUST NEVER be accessible to PAR-001 or USR-STU-001)
  const kabirAttendance = buildMonthlyAttendance('kabir', 'Mr. Arvind Nair', {});

  return {
    STU2026001: {
      profile: {
        studentId: 'STU2026001',
        admissionNumber: 'STU2026001',
        rollNumber: '18',
        fullName: 'Aarav Kumar',
        firstName: 'Aarav',
        lastName: 'Kumar',
        gender: 'Male',
        dateOfBirth: '2013-03-15',
        bloodGroup: 'O+',
        nationality: 'Indian',
        primaryLanguage: 'English',
        house: 'Sapphire House',
        className: 'Grade 8',
        section: 'A',
        stream: 'CBSE Middle School',
        academicYear: '2026–2027',
        admissionDate: '2021-04-12',
        classTeacher: 'Mrs. Priya Sharma',
        previousSchool: 'Little Flower Primary Academy',
        status: 'ACTIVE',
        email: 'aarav.kumar@student.xyraschool.edu',
        mobile: '+91 98765 11220',
        address: {
          line1: 'Flat 402, Emerald Residency, 12th Main, Indiranagar',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560038',
          country: 'India',
        },
        parents: {
          fatherName: 'Rajesh Kumar',
          fatherPhone: '+91 98450 32109',
          motherName: 'Lakshmi Kumar',
          motherPhone: '+91 98450 32110',
          primaryGuardian: 'Lakshmi Kumar (Mother)',
          emergencyContactName: 'Lakshmi Kumar',
          emergencyContactPhone: '+91 98450 32110',
        },
        subjects: [
          { id: 's1', code: 'ENG-801', name: 'English Language & Literature', teacherName: 'Ms. Ananya Sen', teacherEmail: 'ananya.sen@xyraschool.edu', type: 'Core', weeklyPeriods: 6, syllabusProgress: 74, description: 'Grammar, prose comprehension, literature & creative composition.' },
          { id: 's2', code: 'MAT-802', name: 'Mathematics', teacherName: 'Mrs. Priya Sharma', teacherEmail: 'priya.sharma@xyraschool.edu', type: 'Core', weeklyPeriods: 7, syllabusProgress: 78, description: 'Algebraic identities, linear equations, mensuration & geometry.' },
          { id: 's3', code: 'SCI-803', name: 'Integrated Science', teacherName: 'Dr. Vikram Joshi', teacherEmail: 'vikram.joshi@xyraschool.edu', type: 'Core', weeklyPeriods: 6, syllabusProgress: 72, description: 'Force & pressure, chemical reactions, cell biology & practical lab.' },
          { id: 's4', code: 'SST-804', name: 'Social Studies', teacherName: 'Mr. Raghavendra Kulkarni', teacherEmail: 'raghavendra@xyraschool.edu', type: 'Core', weeklyPeriods: 5, syllabusProgress: 70, description: 'Modern Indian history, civics, constitution & resource geography.' },
          { id: 's5', code: 'HIN-805', name: 'Hindi (Second Language)', teacherName: 'Mrs. Meera Tiwari', teacherEmail: 'meera.tiwari@xyraschool.edu', type: 'Language', weeklyPeriods: 4, syllabusProgress: 68, description: 'Vyakaran, comprehension & Hindi literature.' },
          { id: 's6', code: 'CSC-807', name: 'Computer Science & AI', teacherName: 'Mr. Rohan Deshmukh', teacherEmail: 'rohan.d@xyraschool.edu', type: 'Elective', weeklyPeriods: 4, syllabusProgress: 84, description: 'Python algorithms, data structures & introductory AI concepts.' },
        ],
        achievements: [
          {
            id: 'ach-1',
            title: '1st Place — Inter-House Robotics Challenge',
            category: 'Co-Curricular',
            date: '2026-10-14',
            awardedBy: 'STEM Club & Principal',
            description: 'Designed autonomous line-following rover representing Sapphire House.',
          },
          {
            id: 'ach-2',
            title: 'Certificate of Merit — Mathematics Olympiad Level 1',
            category: 'Academic',
            date: '2026-08-29',
            awardedBy: 'National Science Foundation',
            description: 'Ranked in top 5% among Grade 8 regional participants.',
          },
        ],
        schoolRecords: [
          {
            id: 'rec-1',
            title: 'Grade 7 Annual Promotion Certificate',
            academicYear: '2025–2026',
            date: '2026-03-28',
            summary: 'Promoted to Grade 8 Section A with 88.3% aggregate (Distinction).',
          },
          {
            id: 'rec-2',
            title: 'House Captaincy Nominee — Robotics Squad',
            academicYear: '2026–2027',
            date: '2026-06-10',
            summary: 'Appointed Junior Robotics Coordinator for Sapphire House.',
          },
        ],
        isIllustrativeMock: true,
      },
      attendance: aaravAttendance,
      examinations: [
        {
          id: 'ex-1',
          examName: 'Mid-Term Examination (Term 1)',
          term: 'Term 1',
          academicYear: '2026–2027',
          examDate: '2026-09-25',
          totalMarks: 600,
          obtainedMarks: 516,
          percentage: 86,
          grade: 'A',
          resultStatus: 'Distinction',
          classRank: 4,
          classTeacherRemarks: 'Very strong performance in Mathematics and Computer Science.',
          subjects: [
            { subjectCode: 'ENG-801', subjectName: 'English Literature', theoryMax: 80, theoryObtained: 65, practicalMax: 20, practicalObtained: 17, totalMax: 100, totalObtained: 82, grade: 'A', remarks: 'Good comprehension and essay structure.' },
            { subjectCode: 'MAT-802', subjectName: 'Mathematics', theoryMax: 80, theoryObtained: 75, practicalMax: 20, practicalObtained: 19, totalMax: 100, totalObtained: 94, grade: 'A+', remarks: 'Excellent analytical speed and accuracy.' },
            { subjectCode: 'SCI-803', subjectName: 'Integrated Science', theoryMax: 70, theoryObtained: 60, practicalMax: 30, practicalObtained: 27, totalMax: 100, totalObtained: 87, grade: 'A', remarks: 'Thorough lab records and concepts.' },
            { subjectCode: 'SST-804', subjectName: 'Social Studies', theoryMax: 80, theoryObtained: 64, practicalMax: 20, practicalObtained: 17, totalMax: 100, totalObtained: 81, grade: 'A', remarks: 'Well-presented map & project work.' },
            { subjectCode: 'HIN-805', subjectName: 'Hindi', theoryMax: 80, theoryObtained: 62, practicalMax: 20, practicalObtained: 17, totalMax: 100, totalObtained: 79, grade: 'B+', remarks: 'Steady improvement in grammar.' },
            { subjectCode: 'CSC-807', subjectName: 'Computer Science & AI', theoryMax: 60, theoryObtained: 55, practicalMax: 40, practicalObtained: 38, totalMax: 100, totalObtained: 93, grade: 'A+', remarks: 'Top practical coding score in class.' },
          ],
        },
        {
          id: 'ex-2',
          examName: 'Periodic Assessment – I',
          term: 'Term 1',
          academicYear: '2026–2027',
          examDate: '2026-07-18',
          totalMarks: 300,
          obtainedMarks: 258,
          percentage: 86,
          grade: 'A',
          resultStatus: 'Pass',
          classRank: 5,
          classTeacherRemarks: 'Consistent start to Grade 8.',
          subjects: [
            { subjectCode: 'ENG-801', subjectName: 'English Literature', theoryMax: 40, theoryObtained: 33, practicalMax: 10, practicalObtained: 8, totalMax: 50, totalObtained: 41, grade: 'A', remarks: 'Attentive in class.' },
            { subjectCode: 'MAT-802', subjectName: 'Mathematics', theoryMax: 40, theoryObtained: 37, practicalMax: 10, practicalObtained: 10, totalMax: 50, totalObtained: 47, grade: 'A+', remarks: 'Outstanding accuracy.' },
            { subjectCode: 'SCI-803', subjectName: 'Integrated Science', theoryMax: 35, theoryObtained: 30, practicalMax: 15, practicalObtained: 13, totalMax: 50, totalObtained: 43, grade: 'A', remarks: 'Good conceptual grip.' },
            { subjectCode: 'SST-804', subjectName: 'Social Studies', theoryMax: 40, theoryObtained: 32, practicalMax: 10, practicalObtained: 8, totalMax: 50, totalObtained: 40, grade: 'A', remarks: 'Active participation.' },
            { subjectCode: 'HIN-805', subjectName: 'Hindi', theoryMax: 40, theoryObtained: 32, practicalMax: 10, practicalObtained: 8, totalMax: 50, totalObtained: 40, grade: 'A', remarks: 'Neat handwriting.' },
            { subjectCode: 'CSC-807', subjectName: 'Computer Science & AI', theoryMax: 30, theoryObtained: 28, practicalMax: 20, practicalObtained: 19, totalMax: 50, totalObtained: 47, grade: 'A+', remarks: 'Strong logic.' },
          ],
        },
        {
          id: 'ex-3',
          examName: 'Annual Final Examination (Grade 7)',
          term: 'Annual',
          academicYear: '2025–2026',
          examDate: '2026-03-14',
          totalMarks: 600,
          obtainedMarks: 530,
          percentage: 88.3,
          grade: 'A+',
          resultStatus: 'Distinction',
          classRank: 3,
          classTeacherRemarks: 'Promoted to Grade 8 with Academic Excellence.',
          subjects: [
            { subjectCode: 'ENG-701', subjectName: 'English', theoryMax: 80, theoryObtained: 68, practicalMax: 20, practicalObtained: 17, totalMax: 100, totalObtained: 85, grade: 'A', remarks: 'Consistent effort.' },
            { subjectCode: 'MAT-702', subjectName: 'Mathematics', theoryMax: 80, theoryObtained: 76, practicalMax: 20, practicalObtained: 19, totalMax: 100, totalObtained: 95, grade: 'A+', remarks: 'Top scorer.' },
            { subjectCode: 'SCI-703', subjectName: 'Science', theoryMax: 70, theoryObtained: 62, practicalMax: 30, practicalObtained: 28, totalMax: 100, totalObtained: 90, grade: 'A+', remarks: 'Strong project.' },
            { subjectCode: 'SST-704', subjectName: 'Social Studies', theoryMax: 80, theoryObtained: 67, practicalMax: 20, practicalObtained: 17, totalMax: 100, totalObtained: 84, grade: 'A', remarks: 'Well prepared.' },
            { subjectCode: 'HIN-705', subjectName: 'Hindi', theoryMax: 80, theoryObtained: 65, practicalMax: 20, practicalObtained: 17, totalMax: 100, totalObtained: 82, grade: 'A', remarks: 'Good fluency.' },
            { subjectCode: 'CSC-707', subjectName: 'Computer Science', theoryMax: 60, theoryObtained: 56, practicalMax: 40, practicalObtained: 38, totalMax: 100, totalObtained: 94, grade: 'A+', remarks: 'Exemplary coding.' },
          ],
        },
      ],
      timetable: [
        {
          day: 'Monday',
          periods: [
            { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', subjectName: 'Mathematics', subjectCode: 'MAT-802', teacherName: 'Mrs. Priya Sharma', room: 'Rm 204' },
            { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', subjectName: 'English Literature', subjectCode: 'ENG-801', teacherName: 'Ms. Ananya Sen', room: 'Rm 204' },
            { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', subjectName: 'Integrated Science', subjectCode: 'SCI-803', teacherName: 'Dr. Vikram Joshi', room: 'Sci Lab 2' },
            { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', subjectName: 'Social Studies', subjectCode: 'SST-804', teacherName: 'Mr. R. Kulkarni', room: 'Rm 204' },
            { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', subjectName: 'Hindi', subjectCode: 'HIN-805', teacherName: 'Mrs. Meera Tiwari', room: 'Rm 204' },
            { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', subjectName: 'Computer Science & AI', subjectCode: 'CSC-807', teacherName: 'Mr. Rohan Deshmukh', room: 'CS Lab 1' },
          ],
        },
        {
          day: 'Tuesday',
          periods: [
            { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', subjectName: 'Integrated Science', subjectCode: 'SCI-803', teacherName: 'Dr. Vikram Joshi', room: 'Rm 204' },
            { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', subjectName: 'Mathematics', subjectCode: 'MAT-802', teacherName: 'Mrs. Priya Sharma', room: 'Rm 204' },
            { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', subjectName: 'Hindi', subjectCode: 'HIN-805', teacherName: 'Mrs. Meera Tiwari', room: 'Rm 204' },
            { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', subjectName: 'English Literature', subjectCode: 'ENG-801', teacherName: 'Ms. Ananya Sen', room: 'Rm 204' },
            { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', subjectName: 'Social Studies', subjectCode: 'SST-804', teacherName: 'Mr. R. Kulkarni', room: 'Rm 204' },
            { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', subjectName: 'Physical Education', subjectCode: 'PE-808', teacherName: 'Coach Deepak', room: 'Ground' },
          ],
        },
        {
          day: 'Wednesday',
          periods: [
            { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', subjectName: 'English Literature', subjectCode: 'ENG-801', teacherName: 'Ms. Ananya Sen', room: 'Rm 204' },
            { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', subjectName: 'Computer Science & AI', subjectCode: 'CSC-807', teacherName: 'Mr. Rohan Deshmukh', room: 'CS Lab 1' },
            { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', subjectName: 'Mathematics', subjectCode: 'MAT-802', teacherName: 'Mrs. Priya Sharma', room: 'Rm 204' },
            { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', subjectName: 'Integrated Science', subjectCode: 'SCI-803', teacherName: 'Dr. Vikram Joshi', room: 'Sci Lab 2' },
            { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', subjectName: 'Social Studies', subjectCode: 'SST-804', teacherName: 'Mr. R. Kulkarni', room: 'Rm 204' },
            { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', subjectName: 'Library & Reading', subjectCode: 'LIB-809', teacherName: 'Ms. Ananya Sen', room: 'Library' },
          ],
        },
        {
          day: 'Thursday',
          periods: [
            { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', subjectName: 'Mathematics', subjectCode: 'MAT-802', teacherName: 'Mrs. Priya Sharma', room: 'Rm 204' },
            { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', subjectName: 'Social Studies', subjectCode: 'SST-804', teacherName: 'Mr. R. Kulkarni', room: 'Rm 204' },
            { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', subjectName: 'English Literature', subjectCode: 'ENG-801', teacherName: 'Ms. Ananya Sen', room: 'Rm 204' },
            { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', subjectName: 'Hindi', subjectCode: 'HIN-805', teacherName: 'Mrs. Meera Tiwari', room: 'Rm 204' },
            { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', subjectName: 'Integrated Science', subjectCode: 'SCI-803', teacherName: 'Dr. Vikram Joshi', room: 'Rm 204' },
            { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', subjectName: 'Robotics Club', subjectCode: 'ROB-810', teacherName: 'Mr. Rohan Deshmukh', room: 'STEM Lab' },
          ],
        },
        {
          day: 'Friday',
          periods: [
            { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', subjectName: 'Computer Science & AI', subjectCode: 'CSC-807', teacherName: 'Mr. Rohan Deshmukh', room: 'CS Lab 1' },
            { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', subjectName: 'Mathematics', subjectCode: 'MAT-802', teacherName: 'Mrs. Priya Sharma', room: 'Rm 204' },
            { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', subjectName: 'Integrated Science', subjectCode: 'SCI-803', teacherName: 'Dr. Vikram Joshi', room: 'Rm 204' },
            { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', subjectName: 'English Literature', subjectCode: 'ENG-801', teacherName: 'Ms. Ananya Sen', room: 'Rm 204' },
            { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', subjectName: 'Hindi', subjectCode: 'HIN-805', teacherName: 'Mrs. Meera Tiwari', room: 'Rm 204' },
            { periodNumber: 6, startTime: '12:55 PM', endTime: '01:40 PM', subjectName: 'Physical Education', subjectCode: 'PE-808', teacherName: 'Coach Deepak', room: 'Ground' },
          ],
        },
        {
          day: 'Saturday',
          periods: [
            { periodNumber: 1, startTime: '08:30 AM', endTime: '09:30 AM', subjectName: 'Olympiad Math Practice', subjectCode: 'MAT-802', teacherName: 'Mrs. Priya Sharma', room: 'Rm 204' },
            { periodNumber: 2, startTime: '09:30 AM', endTime: '10:30 AM', subjectName: 'Science Lab Practical', subjectCode: 'SCI-803', teacherName: 'Dr. Vikram Joshi', room: 'Sci Lab 2' },
            { periodNumber: 3, startTime: '10:45 AM', endTime: '11:45 AM', subjectName: 'Co-Curricular Mentoring', subjectCode: 'COC-811', teacherName: 'Mrs. Priya Sharma', room: 'Rm 204' },
          ],
        },
      ],
      homework: [
        {
          id: 'hw-1',
          title: 'Linear Equations in One Variable — Problem Set 4.2',
          subjectName: 'Mathematics',
          subjectCode: 'MAT-802',
          teacherName: 'Mrs. Priya Sharma',
          instructions: 'Solve exercises 1 to 15 in your notebook showing all algebraic steps and verification.',
          assignedDate: '2026-11-26',
          dueDate: '2026-11-30',
          status: 'Pending',
          attachments: [
            { id: 'att-hw-1', fileName: 'Chapter4_Linear_Equations_Worksheet.pdf', fileType: 'PDF', fileSize: '340 KB' },
          ],
        },
        {
          id: 'hw-2',
          title: 'Python Functions & List Comprehensions Lab',
          subjectName: 'Computer Science & AI',
          subjectCode: 'CSC-807',
          teacherName: 'Mr. Rohan Deshmukh',
          instructions: 'Write 5 modular Python functions for sorting and filtering student grades. Submit .py script or PDF.',
          assignedDate: '2026-11-24',
          dueDate: '2026-12-02',
          status: 'Pending',
          attachments: [
            { id: 'att-hw-2', fileName: 'Lab6_Python_Starter_Guide.pdf', fileType: 'PDF', fileSize: '215 KB' },
          ],
        },
        {
          id: 'hw-3',
          title: 'Chemical Effects of Electric Current — Lab Diagram',
          subjectName: 'Integrated Science',
          subjectCode: 'SCI-803',
          teacherName: 'Dr. Vikram Joshi',
          instructions: 'Draw and label the electroplating setup diagram and write 3 real-world applications.',
          assignedDate: '2026-11-18',
          dueDate: '2026-11-23',
          status: 'Submitted',
          submittedAt: '2026-11-22T17:40:00Z',
          submissionNote: 'Uploaded clean scanned diagram and observation table.',
          submittedFileName: 'Aarav_Electroplating_Lab.pdf',
          attachments: [],
        },
        {
          id: 'hw-4',
          title: 'Book Review: The Blue Umbrella',
          subjectName: 'English Language & Literature',
          subjectCode: 'ENG-801',
          teacherName: 'Ms. Ananya Sen',
          instructions: 'Write a 400-word analytical summary covering theme, character arc, and moral takeaway.',
          assignedDate: '2026-11-10',
          dueDate: '2026-11-16',
          status: 'Graded',
          submittedAt: '2026-11-15T19:00:00Z',
          submittedFileName: 'Aarav_BookReview_BlueUmbrella.pdf',
          gradeFeedback: '18/20 (Grade A) — Insightful character analysis and clear prose.',
          attachments: [],
        },
      ],
      resources: [
        {
          id: 'res-1',
          title: 'Grade 8 Mathematics Formula Handbook (Term 2)',
          subjectName: 'Mathematics',
          subjectCode: 'MAT-802',
          resourceType: 'Study Guide',
          uploadedBy: 'Mrs. Priya Sharma',
          uploadedAt: '2026-11-20',
          fileSize: '1.4 MB',
          description: 'Complete reference sheet for algebraic identities, exponents, and mensuration.',
        },
        {
          id: 'res-2',
          title: 'Integrated Science — PA-II Revision Question Bank',
          subjectName: 'Integrated Science',
          subjectCode: 'SCI-803',
          resourceType: 'Worksheet',
          uploadedBy: 'Dr. Vikram Joshi',
          uploadedAt: '2026-11-21',
          fileSize: '820 KB',
          description: '40 conceptual & numerical practice questions ahead of Periodic Assessment II.',
        },
        {
          id: 'res-3',
          title: 'Python Algorithms & Logic Flowcharts Slides',
          subjectName: 'Computer Science & AI',
          subjectCode: 'CSC-807',
          resourceType: 'Reference Slides',
          uploadedBy: 'Mr. Rohan Deshmukh',
          uploadedAt: '2026-11-18',
          fileSize: '2.1 MB',
          description: 'Visual walkthrough of loops, recursion basics, and nested data structures.',
        },
        {
          id: 'res-4',
          title: 'Modern Indian History Timeline Notes (1857–1947)',
          subjectName: 'Social Studies',
          subjectCode: 'SST-804',
          resourceType: 'PDF Notes',
          uploadedBy: 'Mr. Raghavendra Kulkarni',
          uploadedAt: '2026-11-14',
          fileSize: '960 KB',
          description: 'Chronological revision guide with key constitutional milestones.',
        },
      ],
      fees: {
        currencySymbol: '₹',
        totalFees: 78500,
        paidFees: 74000,
        pendingBalance: 4500,
        nextDueDate: '2026-12-15',
        paymentGatewayConfigured: false,
        paymentGatewayNotice:
          'Online payment checkout is disabled in this environment because no approved payment gateway is configured. Please pay via School Accounts Desk or Bank NEFT and verify receipt below.',
        feeStructure: [
          { id: 'fs-1', category: 'Tuition Fees', annualAmount: 48000, paidAmount: 48000, pendingAmount: 0, status: 'Paid' },
          { id: 'fs-2', category: 'Transport Fees (Route RT-04)', annualAmount: 18000, paidAmount: 13500, pendingAmount: 4500, dueDate: '2026-12-15', status: 'Partial' },
          { id: 'fs-3', category: 'Laboratory & STEM Fees', annualAmount: 5000, paidAmount: 5000, pendingAmount: 0, status: 'Paid' },
          { id: 'fs-4', category: 'Examination Fees', annualAmount: 4500, paidAmount: 4500, pendingAmount: 0, status: 'Paid' },
          { id: 'fs-5', category: 'Library & Activity Fees', annualAmount: 3000, paidAmount: 3000, pendingAmount: 0, status: 'Paid' },
        ],
        installments: [
          { id: 'in-1', title: 'Term 1 (Apr – Jun 2026)', dueDate: '2026-04-10', amount: 24500, paidAmount: 24500, status: 'Paid' },
          { id: 'in-2', title: 'Term 2 (Jul – Sep 2026)', dueDate: '2026-07-10', amount: 24500, paidAmount: 24500, status: 'Paid' },
          { id: 'in-3', title: 'Term 3 (Oct – Dec 2026)', dueDate: '2026-10-10', amount: 25000, paidAmount: 25000, status: 'Paid' },
          { id: 'in-4', title: 'Q4 Transport Balance', dueDate: '2026-12-15', amount: 4500, paidAmount: 0, status: 'Due' },
        ],
        payments: [
          { id: 'pay-1', transactionId: 'TXN-2026-10094', receiptNumber: 'RCP-2026-8841', paymentDate: '2026-10-08', feeType: 'Term 3 Tuition & Exam Fees', amount: 25000, method: 'Bank Transfer (NEFT)', status: 'Paid', verifiedBy: 'Accounts Desk (Ms. Nidhi Patel)' },
          { id: 'pay-2', transactionId: 'TXN-2026-07112', receiptNumber: 'RCP-2026-5412', paymentDate: '2026-07-06', feeType: 'Term 2 Tuition, Lab & Transport', amount: 24500, method: 'Net Banking', status: 'Paid', verifiedBy: 'Accounts Desk (Ms. Nidhi Patel)' },
          { id: 'pay-3', transactionId: 'TXN-2026-04038', receiptNumber: 'RCP-2026-1904', paymentDate: '2026-04-07', feeType: 'Term 1 Tuition & Activity Fees', amount: 24500, method: 'Bank Transfer (NEFT)', status: 'Paid', verifiedBy: 'Accounts Desk (Ms. Nidhi Patel)' },
        ],
      },
      transport: {
        enrolled: true,
        routeName: 'Indiranagar – Domlur Express',
        routeNumber: 'RT-04',
        pickupPoint: '12th Main Indiranagar Metro Junction',
        pickupTime: '07:20 AM',
        dropPoint: '12th Main Indiranagar Metro Junction',
        dropTime: '03:45 PM',
        vehicleNumber: 'KA-01-AB-4829',
        driverName: 'Mr. Manjunath Gowda',
        driverPhone: '+91 98801 77412',
        attendantName: 'Mrs. Savitha Devi',
        feeStatus: 'Pending',
      },
      communications: [
        {
          id: 'comm-1',
          studentId: 'STU2026001',
          date: '2026-11-22T10:15:00Z',
          senderName: 'Mrs. Priya Sharma',
          senderRole: 'Class Teacher (Grade 8A)',
          recipientName: 'Lakshmi Kumar',
          channel: 'Portal Message',
          subject: 'Term 2 PTM Slot Confirmation — 05 Dec 2026',
          body: 'Dear Mrs. Kumar, your PTM slot for Aarav is confirmed for 10:15 AM in Room 204. We will review his Mathematics progress and Robotics Exhibition participation.',
          deliveryStatus: 'Read',
        },
        {
          id: 'comm-2',
          studentId: 'STU2026001',
          date: '2026-11-12T09:05:00Z',
          senderName: 'Attendance Desk',
          senderRole: 'School Administration',
          recipientName: 'Rajesh Kumar',
          channel: 'SMS',
          subject: 'Absence Notification — 12 Nov 2026',
          body: 'Aarav Kumar (Grade 8A) was marked Absent on 12 Nov 2026. Medical leave note received and updated.',
          deliveryStatus: 'Delivered',
        },
        {
          id: 'comm-3',
          studentId: 'STU2026001',
          date: '2026-10-08T14:45:00Z',
          senderName: 'Accounts Office',
          senderRole: 'Finance Department',
          recipientName: 'Lakshmi Kumar',
          channel: 'Email',
          subject: 'Fee Receipt RCP-2026-8841 Issued',
          body: 'Thank you for settling ₹25,000 towards Term 3 Tuition & Exam Fees for Aarav Kumar.',
          deliveryStatus: 'Delivered',
        },
      ],
      recentActivities: [
        { id: 'ra-1', category: 'Attendance', title: 'Attendance Marked Present', description: 'Checked in at 07:55 AM (Grade 8A)', timestamp: '2026-11-27T08:05:00Z' },
        { id: 'ra-2', category: 'Homework', title: 'New Mathematics Homework Assigned', description: 'Linear Equations Problem Set 4.2 due 30 Nov 2026', timestamp: '2026-11-26T15:10:00Z' },
        { id: 'ra-3', category: 'Announcement', title: 'Term 2 PTM Schedule Released', description: 'Saturday, 05 Dec 2026 in Room 204', timestamp: '2026-11-24T09:30:00Z' },
        { id: 'ra-4', category: 'Fees', title: 'Term 3 Payment Verified (₹25,000)', description: 'Receipt RCP-2026-8841 recorded', timestamp: '2026-10-08T14:40:00Z' },
        { id: 'ra-5', category: 'Results', title: 'Mid-Term Results Published (86%)', description: 'Grade A • Class Rank #4', timestamp: '2026-09-30T15:45:00Z' },
      ],
      restrictedInternal: {
        medicalConfidentialNotes: 'CONFIDENTIAL: Mild exercise-induced asthma inhaler stored in infirmary.',
        internalDisciplinaryRemarks: 'INTERNAL STAFF ONLY: No disciplinary incidents recorded.',
        adminAuditNotes: 'Verified Aadhaar ref XXXX-XXXX-4821 during admission audit.',
      },
    },

    // Child 2: Diya Kumar (Grade 5B — linked to same parent PAR-001!)
    STU2026014: {
      profile: {
        studentId: 'STU2026014',
        admissionNumber: 'STU2026014',
        rollNumber: '07',
        fullName: 'Diya Kumar',
        firstName: 'Diya',
        lastName: 'Kumar',
        gender: 'Female',
        dateOfBirth: '2016-07-19',
        bloodGroup: 'O+',
        nationality: 'Indian',
        primaryLanguage: 'English',
        house: 'Emerald House',
        className: 'Grade 5',
        section: 'B',
        stream: 'CBSE Primary Wing',
        academicYear: '2026–2027',
        admissionDate: '2022-04-08',
        classTeacher: 'Mrs. Sunita Verma',
        status: 'ACTIVE',
        email: 'diya.kumar@student.xyraschool.edu',
        address: {
          line1: 'Flat 402, Emerald Residency, 12th Main, Indiranagar',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560038',
          country: 'India',
        },
        parents: {
          fatherName: 'Rajesh Kumar',
          fatherPhone: '+91 98450 32109',
          motherName: 'Lakshmi Kumar',
          motherPhone: '+91 98450 32110',
          primaryGuardian: 'Lakshmi Kumar (Mother)',
          emergencyContactName: 'Lakshmi Kumar',
          emergencyContactPhone: '+91 98450 32110',
        },
        subjects: [
          { id: 'ds1', code: 'ENG-501', name: 'English', teacherName: 'Mrs. Sunita Verma', teacherEmail: 'sunita.verma@xyraschool.edu', type: 'Core', weeklyPeriods: 7, syllabusProgress: 80, description: 'Reading comprehension, grammar & story writing.' },
          { id: 'ds2', code: 'MAT-502', name: 'Mathematics', teacherName: 'Mrs. Sunita Verma', teacherEmail: 'sunita.verma@xyraschool.edu', type: 'Core', weeklyPeriods: 7, syllabusProgress: 76, description: 'Fractions, decimals, geometry & word problems.' },
          { id: 'ds3', code: 'EVS-503', name: 'Environmental Science', teacherName: 'Ms. Kavitha Rao', teacherEmail: 'kavitha.rao@xyraschool.edu', type: 'Core', weeklyPeriods: 6, syllabusProgress: 79, description: 'Ecosystems, water conservation, human body & earth science.' },
          { id: 'ds4', code: 'HIN-504', name: 'Hindi', teacherName: 'Mrs. Meera Tiwari', teacherEmail: 'meera.tiwari@xyraschool.edu', type: 'Language', weeklyPeriods: 5, syllabusProgress: 74, description: 'Vocabulary, comprehension & short essays.' },
          { id: 'ds5', code: 'ART-505', name: 'Visual Arts & Craft', teacherName: 'Ms. Ritu Menon', teacherEmail: 'ritu.menon@xyraschool.edu', type: 'Co-Curricular', weeklyPeriods: 3, syllabusProgress: 88, description: 'Watercolor painting, sketching & origami.' },
        ],
        achievements: [
          {
            id: 'dach-1',
            title: 'Best Storyteller — Primary Literary Week',
            category: 'Co-Curricular',
            date: '2026-09-12',
            awardedBy: 'Primary Wing Coordinator',
            description: 'Awarded 1st Prize in Grade 5 English Recitation & Storytelling.',
          },
        ],
        schoolRecords: [
          {
            id: 'drec-1',
            title: 'Grade 4 Annual Promotion Certificate',
            academicYear: '2025–2026',
            date: '2026-03-28',
            summary: 'Promoted to Grade 5 Section B with 92% aggregate.',
          },
        ],
        isIllustrativeMock: true,
      },
      attendance: diyaAttendance,
      examinations: [
        {
          id: 'dex-1',
          examName: 'Mid-Term Examination (Term 1)',
          term: 'Term 1',
          academicYear: '2026–2027',
          examDate: '2026-09-25',
          totalMarks: 400,
          obtainedMarks: 364,
          percentage: 91,
          grade: 'A+',
          resultStatus: 'Distinction',
          classRank: 2,
          classTeacherRemarks: 'Bright, enthusiastic learner with excellent reading skills.',
          subjects: [
            { subjectCode: 'ENG-501', subjectName: 'English', theoryMax: 80, theoryObtained: 75, practicalMax: 20, practicalObtained: 19, totalMax: 100, totalObtained: 94, grade: 'A+', remarks: 'Expressive writing.' },
            { subjectCode: 'MAT-502', subjectName: 'Mathematics', theoryMax: 80, theoryObtained: 72, practicalMax: 20, practicalObtained: 18, totalMax: 100, totalObtained: 90, grade: 'A+', remarks: 'Very neat step work.' },
            { subjectCode: 'EVS-503', subjectName: 'Environmental Science', theoryMax: 70, theoryObtained: 65, practicalMax: 30, practicalObtained: 28, totalMax: 100, totalObtained: 93, grade: 'A+', remarks: 'Great nature journal.' },
            { subjectCode: 'HIN-504', subjectName: 'Hindi', theoryMax: 80, theoryObtained: 69, practicalMax: 20, practicalObtained: 18, totalMax: 100, totalObtained: 87, grade: 'A', remarks: 'Good fluency.' },
          ],
        },
      ],
      timetable: [
        {
          day: 'Monday',
          periods: [
            { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', subjectName: 'English', subjectCode: 'ENG-501', teacherName: 'Mrs. Sunita Verma', room: 'Rm 108' },
            { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', subjectName: 'Mathematics', subjectCode: 'MAT-502', teacherName: 'Mrs. Sunita Verma', room: 'Rm 108' },
            { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', subjectName: 'Environmental Science', subjectCode: 'EVS-503', teacherName: 'Ms. Kavitha Rao', room: 'Rm 108' },
            { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', subjectName: 'Hindi', subjectCode: 'HIN-504', teacherName: 'Mrs. Meera Tiwari', room: 'Rm 108' },
            { periodNumber: 5, startTime: '12:10 PM', endTime: '12:55 PM', subjectName: 'Visual Arts & Craft', subjectCode: 'ART-505', teacherName: 'Ms. Ritu Menon', room: 'Art Studio' },
          ],
        },
        {
          day: 'Tuesday',
          periods: [
            { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', subjectName: 'Mathematics', subjectCode: 'MAT-502', teacherName: 'Mrs. Sunita Verma', room: 'Rm 108' },
            { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', subjectName: 'Environmental Science', subjectCode: 'EVS-503', teacherName: 'Ms. Kavitha Rao', room: 'Rm 108' },
            { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', subjectName: 'English', subjectCode: 'ENG-501', teacherName: 'Mrs. Sunita Verma', room: 'Rm 108' },
            { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', subjectName: 'Hindi', subjectCode: 'HIN-504', teacherName: 'Mrs. Meera Tiwari', room: 'Rm 108' },
          ],
        },
        {
          day: 'Wednesday',
          periods: [
            { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', subjectName: 'Environmental Science', subjectCode: 'EVS-503', teacherName: 'Ms. Kavitha Rao', room: 'Rm 108' },
            { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', subjectName: 'English', subjectCode: 'ENG-501', teacherName: 'Mrs. Sunita Verma', room: 'Rm 108' },
            { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', subjectName: 'Mathematics', subjectCode: 'MAT-502', teacherName: 'Mrs. Sunita Verma', room: 'Rm 108' },
            { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', subjectName: 'Visual Arts & Craft', subjectCode: 'ART-505', teacherName: 'Ms. Ritu Menon', room: 'Art Studio' },
          ],
        },
        {
          day: 'Thursday',
          periods: [
            { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', subjectName: 'Hindi', subjectCode: 'HIN-504', teacherName: 'Mrs. Meera Tiwari', room: 'Rm 108' },
            { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', subjectName: 'Mathematics', subjectCode: 'MAT-502', teacherName: 'Mrs. Sunita Verma', room: 'Rm 108' },
            { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', subjectName: 'English', subjectCode: 'ENG-501', teacherName: 'Mrs. Sunita Verma', room: 'Rm 108' },
            { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', subjectName: 'Environmental Science', subjectCode: 'EVS-503', teacherName: 'Ms. Kavitha Rao', room: 'Rm 108' },
          ],
        },
        {
          day: 'Friday',
          periods: [
            { periodNumber: 1, startTime: '08:15 AM', endTime: '09:00 AM', subjectName: 'English', subjectCode: 'ENG-501', teacherName: 'Mrs. Sunita Verma', room: 'Rm 108' },
            { periodNumber: 2, startTime: '09:00 AM', endTime: '09:45 AM', subjectName: 'Mathematics', subjectCode: 'MAT-502', teacherName: 'Mrs. Sunita Verma', room: 'Rm 108' },
            { periodNumber: 3, startTime: '10:05 AM', endTime: '10:50 AM', subjectName: 'Environmental Science', subjectCode: 'EVS-503', teacherName: 'Ms. Kavitha Rao', room: 'Rm 108' },
            { periodNumber: 4, startTime: '10:50 AM', endTime: '11:35 AM', subjectName: 'Storytelling & Reading', subjectCode: 'ENG-501', teacherName: 'Mrs. Sunita Verma', room: 'Library' },
          ],
        },
        {
          day: 'Saturday',
          periods: [
            { periodNumber: 1, startTime: '08:30 AM', endTime: '09:30 AM', subjectName: 'Creative Art Workshop', subjectCode: 'ART-505', teacherName: 'Ms. Ritu Menon', room: 'Art Studio' },
            { periodNumber: 2, startTime: '09:30 AM', endTime: '10:30 AM', subjectName: 'Games & Fitness', subjectCode: 'PE-506', teacherName: 'Coach Deepak', room: 'Ground' },
          ],
        },
      ],
      homework: [
        {
          id: 'dhw-1',
          title: 'Fractions & Decimals Practice Sheet',
          subjectName: 'Mathematics',
          subjectCode: 'MAT-502',
          teacherName: 'Mrs. Sunita Verma',
          instructions: 'Complete questions 1–10 on converting mixed fractions into decimals.',
          assignedDate: '2026-11-25',
          dueDate: '2026-11-29',
          status: 'Pending',
          attachments: [
            { id: 'datt-1', fileName: 'Grade5_Fractions_Practice.pdf', fileType: 'PDF', fileSize: '210 KB' },
          ],
        },
        {
          id: 'dhw-2',
          title: 'Water Conservation Poster',
          subjectName: 'Environmental Science',
          subjectCode: 'EVS-503',
          teacherName: 'Ms. Kavitha Rao',
          instructions: 'Create an illustrated A4 poster listing 5 daily water-saving habits.',
          assignedDate: '2026-11-16',
          dueDate: '2026-11-22',
          status: 'Graded',
          submittedAt: '2026-11-21T16:00:00Z',
          submittedFileName: 'Diya_WaterPoster.jpg',
          gradeFeedback: '10/10 (Excellent creativity and neat captions!)',
          attachments: [],
        },
      ],
      resources: [
        {
          id: 'dres-1',
          title: 'Grade 5 English Grammar & Vocabulary Workbook',
          subjectName: 'English',
          subjectCode: 'ENG-501',
          resourceType: 'PDF Notes',
          uploadedBy: 'Mrs. Sunita Verma',
          uploadedAt: '2026-11-12',
          fileSize: '780 KB',
          description: 'Tenses, prepositions, and creative paragraph prompts.',
        },
        {
          id: 'dres-2',
          title: 'EVS Water Cycle & Habitats Illustrated Guide',
          subjectName: 'Environmental Science',
          subjectCode: 'EVS-503',
          resourceType: 'Study Guide',
          uploadedBy: 'Ms. Kavitha Rao',
          uploadedAt: '2026-11-15',
          fileSize: '1.1 MB',
          description: 'Labeled diagrams for Term 2 chapters.',
        },
      ],
      fees: {
        currencySymbol: '₹',
        totalFees: 56000,
        paidFees: 56000,
        pendingBalance: 0,
        paymentGatewayConfigured: false,
        paymentGatewayNotice:
          'Online payment checkout is disabled because no approved payment gateway is configured.',
        feeStructure: [
          { id: 'dfs-1', category: 'Tuition Fees', annualAmount: 48000, paidAmount: 48000, pendingAmount: 0, status: 'Paid' },
          { id: 'dfs-2', category: 'Activity & Art Supplies', annualAmount: 5000, paidAmount: 5000, pendingAmount: 0, status: 'Paid' },
          { id: 'dfs-3', category: 'Examination Fees', annualAmount: 3000, paidAmount: 3000, pendingAmount: 0, status: 'Paid' },
        ],
        installments: [
          { id: 'din-1', title: 'Annual Composite Fee (2026–27)', dueDate: '2026-04-15', amount: 56000, paidAmount: 56000, status: 'Paid' },
        ],
        payments: [
          { id: 'dpay-1', transactionId: 'TXN-2026-04099', receiptNumber: 'RCP-2026-1755', paymentDate: '2026-04-09', feeType: 'Annual Composite Fee (Grade 5)', amount: 56000, method: 'Bank Transfer (NEFT)', status: 'Paid', verifiedBy: 'Accounts Desk (Ms. Nidhi Patel)' },
        ],
      },
      transport: {
        enrolled: false,
      },
      communications: [
        {
          id: 'dcomm-1',
          studentId: 'STU2026014',
          date: '2026-11-23T11:30:00Z',
          senderName: 'Mrs. Sunita Verma',
          senderRole: 'Class Teacher (Grade 5B)',
          recipientName: 'Lakshmi Kumar',
          channel: 'Portal Message',
          subject: 'Diya’s Grade 5B PTM Timing — 05 Dec 2026',
          body: 'Dear Mrs. Kumar, your slot for Diya is 10:45 AM in Room 108 right after Aarav’s slot so both reviews are convenient.',
          deliveryStatus: 'Read',
        },
      ],
      recentActivities: [
        { id: 'dra-1', category: 'Attendance', title: 'Attendance Marked Present', description: 'Checked in at 07:55 AM (Grade 5B)', timestamp: '2026-11-27T08:05:00Z' },
        { id: 'dra-2', category: 'Homework', title: 'EVS Poster Graded (10/10)', description: 'Water Conservation Poster awarded full marks', timestamp: '2026-11-22T17:15:00Z' },
        { id: 'dra-3', category: 'Results', title: 'Mid-Term Results Published (91%)', description: 'Grade A+ • Class Rank #2', timestamp: '2026-10-01T14:00:00Z' },
      ],
      restrictedInternal: {
        medicalConfidentialNotes: 'CONFIDENTIAL: No chronic health flags.',
        internalDisciplinaryRemarks: 'INTERNAL STAFF ONLY: Commended for helpfulness.',
        adminAuditNotes: 'Primary wing admission file verified.',
      },
    },

    // Unrelated Student (Kabir Mehta) — used to prove strict Parent-Child & Student ownership isolation
    STU2026999: {
      profile: {
        studentId: 'STU2026999',
        admissionNumber: 'STU2026999',
        rollNumber: '22',
        fullName: 'Kabir Mehta',
        firstName: 'Kabir',
        lastName: 'Mehta',
        gender: 'Male',
        dateOfBirth: '2014-07-21',
        bloodGroup: 'B+',
        nationality: 'Indian',
        primaryLanguage: 'English',
        className: 'Grade 7',
        section: 'C',
        academicYear: '2026–2027',
        admissionDate: '2022-04-10',
        classTeacher: 'Mr. Arvind Nair',
        status: 'ACTIVE',
        email: 'kabir.mehta@student.xyraschool.edu',
        address: {
          line1: '14 Residency Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560025',
          country: 'India',
        },
        parents: {
          fatherName: 'Siddharth Mehta',
          fatherPhone: '+91 98200 11882',
          motherName: 'Neha Mehta',
          motherPhone: '+91 98200 11883',
          primaryGuardian: 'Siddharth Mehta (Father)',
          emergencyContactName: 'Neha Mehta',
          emergencyContactPhone: '+91 98200 11883',
        },
        subjects: [],
        achievements: [],
        schoolRecords: [],
        isIllustrativeMock: true,
      },
      attendance: kabirAttendance,
      examinations: [],
      timetable: [],
      homework: [],
      resources: [],
      fees: {
        currencySymbol: '₹',
        totalFees: 65000,
        paidFees: 65000,
        pendingBalance: 0,
        paymentGatewayConfigured: false,
        paymentGatewayNotice: 'Not configured',
        feeStructure: [],
        installments: [],
        payments: [],
      },
      transport: { enrolled: false },
      communications: [],
      recentActivities: [],
      restrictedInternal: {
        medicalConfidentialNotes: 'CONFIDENTIAL',
        internalDisciplinaryRemarks: 'CONFIDENTIAL',
        adminAuditNotes: 'CONFIDENTIAL',
      },
    },
  };
}

export function buildChildSummary(rec: InternalStudentRecord, role: PortalRole): LinkedChildSummary {
  const att = computeAttendanceStats(rec.attendance, rec.profile.academicYear);
  const latestExam = rec.examinations[0];
  return {
    studentId: rec.profile.studentId,
    admissionNumber: rec.profile.admissionNumber,
    fullName: rec.profile.fullName,
    className: rec.profile.className,
    section: rec.profile.section,
    rollNumber: rec.profile.rollNumber,
    academicYear: rec.profile.academicYear,
    classTeacher: rec.profile.classTeacher,
    status: rec.profile.status,
    house: rec.profile.house,
    attendancePercentage: att.percentage,
    academicAverage: latestExam ? latestExam.percentage : 0,
    ...(role === 'PARENT' ? { pendingFees: rec.fees.pendingBalance } : {}),
  };
}

/**
 * Strips all restricted internal records and ensures STUDENT role never receives
 * parent-only financial or parent-teacher communication payloads.
 */
export function projectDashboardBundle(
  rec: InternalStudentRecord,
  role: PortalRole,
  events: SchoolEventItem[],
  announcements: SchoolAnnouncementItem[]
): PortalDashboardBundle {
  const activities =
    role === 'STUDENT'
      ? rec.recentActivities.filter((a) => a.category !== 'Fees')
      : rec.recentActivities;

  return {
    student: rec.profile,
    summary: buildChildSummary(rec, role),
    attendance: rec.attendance,
    examinations: rec.examinations,
    timetable: rec.timetable,
    homework: rec.homework,
    resources: rec.resources,
    transport: rec.transport,
    events,
    announcements,
    recentActivities: activities,
    ...(role === 'PARENT'
      ? {
          fees: rec.fees,
          communications: rec.communications,
        }
      : {}),
  };
}
