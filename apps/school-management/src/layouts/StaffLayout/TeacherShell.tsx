import React, { useState } from 'react';
import {
  Alert,
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Snackbar,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Menu as MenuIcon,
  ChevronLeft as CollapseIcon,
  DashboardOutlined as DashboardIcon,
  ClassOutlined as ClassesIcon,
  LibraryBooksOutlined as SubjectsIcon,
  CalendarViewWeekOutlined as TimetableIcon,
  GroupsOutlined as DirectoryIcon,
  BadgeOutlined as ProfilesIcon,
  FactCheckOutlined as AttendanceIcon,
  AssignmentOutlined as AssignmentsIcon,
  RateReviewOutlined as EvaluateIcon,
  GradingOutlined as ExamsIcon,
  InsightsOutlined as PerformanceIcon,
  CampaignOutlined as AnnouncementsIcon,
  ForumOutlined as CommunicationIcon,
  NotificationsNone as BellIcon,
  EventOutlined as EventsIcon,
  MenuBookOutlined as ResourcesIcon,
  PersonOutline as MyProfileIcon,
  SettingsOutlined as SettingsIcon,
  HelpOutline as SupportIcon,
  ExitToApp as LogoutIcon,
  Search as SearchIcon,
  School as SchoolIcon,
  DoneAll as MarkAllReadIcon,
  MenuBookTwoTone as LessonPlanIcon,
  WorkHistoryOutlined as WorkloadIcon,
  TimeToLeaveOutlined as LeaveIcon,
  SupervisorAccountOutlined as ClassTeacherIcon,
  AccountTreeOutlined as DeptIcon,
  AssessmentOutlined as ReportsIcon,
  HistoryOutlined as AuditIcon,
  ManageAccountsOutlined as AccountsIcon,
  ApprovalOutlined as ApprovalIcon,
  CurrencyRupeeOutlined as FeesIcon,
  AccountBalanceOutlined as AcademicsIcon,
  LocalShippingOutlined as OpsIcon,
} from '@mui/icons-material';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { StaffUser } from '@xyratech/shared-types/staff';
import { formatDateTime } from '@xyratech/shared-utils/portalDataset';
import { LanguageSwitcher, SkipToContent, useDocumentTitle, useLanguage } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

interface NavGroup {
  heading: string;
  items: Array<{
    label: string;
    path: string;
    icon: React.ReactElement;
    matchPrefix?: string;
    featureKey?: string;
  }>;
}

function buildTeacherNavGroups(base: string, classTeacherOf?: string): NavGroup[] {
  const groups: NavGroup[] = [
    {
      heading: 'DASHBOARD',
      items: [{ label: 'Dashboard', path: `${base}/dashboard`, icon: <DashboardIcon fontSize="small" /> }],
    },
    {
      heading: 'MY TEACHING',
      items: [
        { label: 'My Timetable', path: `${base}/timetable`, icon: <TimetableIcon fontSize="small" />, featureKey: 'timetable.manage' },
        { label: 'My Classes', path: `${base}/classes`, icon: <ClassesIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'My Subjects', path: `${base}/subjects`, icon: <SubjectsIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'My Workload & History', path: `${base}/workload`, icon: <WorkloadIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'Teaching Calendar', path: `${base}/events`, icon: <EventsIcon fontSize="small" /> },
      ],
    },
    {
      heading: 'CLASS & SUBJECTS',
      items: [
        { label: 'Student Directory', path: `${base}/students`, icon: <DirectoryIcon fontSize="small" />, featureKey: 'students.manage' },
        {
          label: 'Student Profiles',
          path: `${base}/student-profiles`,
          matchPrefix: `${base}/students/`,
          icon: <ProfilesIcon fontSize="small" />,
          featureKey: 'students.manage',
        },
        { label: 'Lesson Planning', path: `${base}/lesson-planning`, icon: <LessonPlanIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'Teaching Resources', path: `${base}/resources`, icon: <ResourcesIcon fontSize="small" />, featureKey: 'academics.manage' },
      ],
    },
  ];

  if (classTeacherOf) {
    groups.push({
      heading: `CLASS TEACHER (${classTeacherOf})`,
      items: [
        {
          label: `Class ${classTeacherOf} Workspace`,
          path: `${base}/class-teacher`,
          icon: <ClassTeacherIcon fontSize="small" />,
          featureKey: 'academics.manage',
        },
        {
          label: `Class ${classTeacherOf} Students`,
          path: `${base}/students?class=${encodeURIComponent(classTeacherOf)}`,
          icon: <DirectoryIcon fontSize="small" />,
          featureKey: 'students.manage',
        },
      ],
    });
  }

  groups.push(
    {
      heading: 'ATTENDANCE & EXAMS',
      items: [
        { label: 'Attendance Management', path: `${base}/attendance`, icon: <AttendanceIcon fontSize="small" />, featureKey: 'attendance.manage' },
        { label: 'Homework & Assignments', path: `${base}/assignments`, icon: <AssignmentsIcon fontSize="small" />, featureKey: 'homework.manage' },
        { label: 'Assignment Evaluation', path: `${base}/assignment-evaluation`, icon: <EvaluateIcon fontSize="small" />, featureKey: 'homework.manage' },
        { label: 'Examinations & Marks', path: `${base}/examinations`, icon: <ExamsIcon fontSize="small" />, featureKey: 'exams.manage' },
        { label: 'Student Performance', path: `${base}/performance`, icon: <PerformanceIcon fontSize="small" />, featureKey: 'analytics.view' },
      ],
    },
    {
      heading: 'COMMUNICATION & LEAVE',
      items: [
        { label: 'Announcements', path: `${base}/announcements`, icon: <AnnouncementsIcon fontSize="small" />, featureKey: 'communication.manage' },
        { label: 'Parent Communication', path: `${base}/communication`, icon: <CommunicationIcon fontSize="small" />, featureKey: 'communication.manage' },
        { label: 'Notifications', path: `${base}/notifications`, icon: <BellIcon fontSize="small" /> },
        { label: 'Leave & My Attendance', path: `${base}/leave`, icon: <LeaveIcon fontSize="small" />, featureKey: 'hr.manage' },
      ],
    },
    {
      heading: 'MY PROFILE',
      items: [
        { label: 'My Profile', path: `${base}/profile`, icon: <MyProfileIcon fontSize="small" /> },
        { label: 'My Salary & Payslips', path: `${base}/payslips`, icon: <FeesIcon fontSize="small" />, featureKey: 'hr.payroll' },
        { label: 'Settings', path: `${base}/settings`, icon: <SettingsIcon fontSize="small" /> },
        { label: 'Help & Support', path: `${base}/support`, icon: <SupportIcon fontSize="small" /> },
      ],
    }
  );

  return groups;
}

function buildHodNavGroups(classTeacherOf?: string): NavGroup[] {
  const teachBase = '/staff/hod/teaching';
  return [
    {
      heading: 'HOD OVERVIEW',
      items: [{ label: 'HOD Dashboard', path: '/staff/hod/dashboard', icon: <DashboardIcon fontSize="small" /> }],
    },
    ...(classTeacherOf
      ? [
          {
            heading: `MY CLASS TEACHER (${classTeacherOf})`,
            items: [
              {
                label: `Class ${classTeacherOf} Workspace`,
                path: `${teachBase}/class-teacher`,
                icon: <ClassTeacherIcon fontSize="small" />,
                featureKey: 'academics.manage',
              },
              {
                label: `Class ${classTeacherOf} Students`,
                path: `${teachBase}/students?class=${encodeURIComponent(classTeacherOf)}`,
                icon: <DirectoryIcon fontSize="small" />,
                featureKey: 'students.manage',
              },
            ],
          },
        ]
      : []),
    {
      heading: 'DEPARTMENT MANAGEMENT',
      items: [
        { label: 'Department Overview', path: '/staff/hod/department/overview', icon: <DeptIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'Department Teachers', path: '/staff/hod/department/teachers', icon: <DirectoryIcon fontSize="small" />, featureKey: 'staff.manage' },
        { label: 'Department Students', path: '/staff/hod/department/students', icon: <ProfilesIcon fontSize="small" />, featureKey: 'students.manage' },
        { label: 'Dept Attendance & Leave', path: '/staff/hod/department/attendance', icon: <AttendanceIcon fontSize="small" />, featureKey: 'attendance.manage' },
        { label: 'Examination Marks Review', path: '/staff/hod/department/examinations', icon: <EvaluateIcon fontSize="small" />, featureKey: 'exams.manage' },
        { label: 'Department Timetable', path: '/staff/hod/department/timetable', icon: <TimetableIcon fontSize="small" />, featureKey: 'timetable.manage' },
        { label: 'Department Reports', path: '/staff/hod/department/reports', icon: <ReportsIcon fontSize="small" />, featureKey: 'analytics.view' },
        { label: 'Department Communication', path: '/staff/hod/department/communication', icon: <CommunicationIcon fontSize="small" />, featureKey: 'communication.manage' },
        { label: 'Audit Logs', path: '/staff/hod/department/audit-logs', icon: <AuditIcon fontSize="small" /> },
        { label: 'My Work & Approvals', path: '/staff/hod/my-work', icon: <ApprovalIcon fontSize="small" /> },
      ],
    },
    {
      heading: 'MY TEACHING WORKSPACE',
      items: [
        { label: 'My Timetable', path: `${teachBase}/timetable`, icon: <TimetableIcon fontSize="small" />, featureKey: 'timetable.manage' },
        { label: 'My Classes', path: `${teachBase}/classes`, icon: <ClassesIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'My Subjects', path: `${teachBase}/subjects`, icon: <SubjectsIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'My Workload & History', path: `${teachBase}/workload`, icon: <WorkloadIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'Lesson Planning', path: `${teachBase}/lesson-planning`, icon: <LessonPlanIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'My Students', path: `${teachBase}/students`, icon: <DirectoryIcon fontSize="small" />, featureKey: 'students.manage' },
        { label: 'Mark Class Attendance', path: `${teachBase}/attendance`, icon: <AttendanceIcon fontSize="small" />, featureKey: 'attendance.manage' },
        { label: 'Homework & Assignments', path: `${teachBase}/assignments`, icon: <AssignmentsIcon fontSize="small" />, featureKey: 'homework.manage' },
        { label: 'Marks Entry', path: `${teachBase}/examinations`, icon: <ExamsIcon fontSize="small" />, featureKey: 'exams.manage' },
        { label: 'Student Performance', path: `${teachBase}/performance`, icon: <PerformanceIcon fontSize="small" />, featureKey: 'analytics.view' },
        { label: 'Parent Communication', path: `${teachBase}/communication`, icon: <CommunicationIcon fontSize="small" />, featureKey: 'communication.manage' },
        { label: 'Leave & My Attendance', path: `${teachBase}/leave`, icon: <LeaveIcon fontSize="small" />, featureKey: 'hr.manage' },
        { label: 'My Work & Approvals', path: `${teachBase}/my-work`, icon: <ApprovalIcon fontSize="small" /> },
        { label: 'Teaching Resources', path: `${teachBase}/resources`, icon: <ResourcesIcon fontSize="small" />, featureKey: 'academics.manage' },
      ],
    },
    {
      heading: 'ACCOUNT',
      items: [
        { label: 'My Profile', path: `${teachBase}/profile`, icon: <MyProfileIcon fontSize="small" /> },
        { label: 'My Salary & Payslips', path: `${teachBase}/payslips`, icon: <FeesIcon fontSize="small" />, featureKey: 'hr.payroll' },
        { label: 'Settings', path: `${teachBase}/settings`, icon: <SettingsIcon fontSize="small" /> },
        { label: 'Help & Support', path: `${teachBase}/support`, icon: <SupportIcon fontSize="small" /> },
      ],
    },
  ];
}

function buildAdminNavGroups(user: StaffUser): NavGroup[] {
  const p = user.permissions;
  const groups: NavGroup[] = [
    {
      heading: 'CENTRAL OPERATIONS',
      items: [
        { label: 'Operations Dashboard', path: '/staff/admin/dashboard', icon: <DashboardIcon fontSize="small" /> },
        { label: 'My Work & Approvals', path: '/staff/admin/my-work', icon: <ApprovalIcon fontSize="small" /> },
      ],
    },
  ];
  const opsItems: NavGroup['items'] = [];
  if (p.canManageAccounts || p.canResetPasswords) {
    opsItems.push({ label: 'Accounts & Logins', path: '/staff/admin/accounts', icon: <AccountsIcon fontSize="small" /> });
  }
  if (p.canManageAccounts) {
    opsItems.push({ label: 'Modules & Workspaces', path: '/staff/admin/feature-management', icon: <SettingsIcon fontSize="small" /> });
  }
  if (p.canManageAdmissions || p.canManageStudents) {
    opsItems.push({ label: 'Admissions CRM', path: '/staff/admin/admissions', icon: <DirectoryIcon fontSize="small" />, featureKey: 'admissions.manage' });
    opsItems.push({ label: 'Admissions & Students', path: '/staff/admin/students', icon: <DirectoryIcon fontSize="small" />, featureKey: 'students.manage' });
  }
  if (p.canManageStaffRecords) {
    opsItems.push({ label: 'Staff & Role Allocations', path: '/staff/admin/staff', icon: <ClassTeacherIcon fontSize="small" />, featureKey: 'staff.manage' });
  }
  if (p.canManageAcademics || p.canManageTimetable) {
    opsItems.push({ label: 'Academic Administration', path: '/staff/admin/academics', icon: <AcademicsIcon fontSize="small" />, featureKey: 'academics.manage' });
    opsItems.push({ label: 'Timetable Management', path: '/staff/admin/timetable', icon: <TimetableIcon fontSize="small" />, featureKey: 'timetable.manage' });
  }
  if (p.canManageFees || p.canApplyFeeDiscounts) {
    opsItems.push({ label: 'Fees & Finance', path: '/staff/admin/fees', icon: <FeesIcon fontSize="small" />, featureKey: 'finance.fees' });
  }
  if (p.canManageHr) {
    opsItems.push({ label: 'HR & Employee Records', path: '/staff/admin/hr', icon: <ClassTeacherIcon fontSize="small" />, featureKey: 'hr.manage' });
  }
  if (p.canPreparePayroll || p.canProcessSalaryPayments) {
    opsItems.push({ label: 'Payroll, Payslips & Reports', path: '/staff/admin/payroll', icon: <ReportsIcon fontSize="small" />, featureKey: 'hr.payroll' });
  }
  if (p.canManageOperations) {
    opsItems.push({ label: 'Transport & Certificates', path: '/staff/admin/operations', icon: <OpsIcon fontSize="small" />, featureKey: 'certificates.manage' });
  }
  if (opsItems.length > 0) {
    groups.push({ heading: `${p.adminDesignation || 'OPERATIONAL MODULES'}`.toUpperCase(), items: opsItems });
  }
  groups.push({
    heading: 'ACCOUNT',
    items: [
      { label: 'My Profile', path: '/staff/admin/profile', icon: <MyProfileIcon fontSize="small" /> },
      { label: 'My Salary & Payslips', path: '/staff/admin/payslips', icon: <FeesIcon fontSize="small" />, featureKey: 'hr.payroll' },
      { label: 'Settings', path: '/staff/admin/settings', icon: <SettingsIcon fontSize="small" /> },
      { label: 'Help & Support', path: '/staff/admin/support', icon: <SupportIcon fontSize="small" /> },
    ],
  });
  return groups;
}

function buildPrincipalNavGroups(user: StaffUser): NavGroup[] {
  const teachBase = '/staff/principal/teaching';
  const hasTeaching = user.assignedSubjectCodes.length > 0 || Boolean(user.classTeacherOf);
  const groups: NavGroup[] = [
    {
      heading: 'SCHOOL MANAGEMENT',
      items: [
        { label: 'School Overview', path: '/staff/principal/dashboard', icon: <DashboardIcon fontSize="small" /> },
        { label: 'Modules & Workspaces', path: '/staff/principal/feature-management', icon: <SettingsIcon fontSize="small" /> },
        { label: 'Department Management', path: '/staff/principal/departments', icon: <DeptIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'Staff Management', path: '/staff/principal/staff', icon: <ClassTeacherIcon fontSize="small" />, featureKey: 'staff.manage' },
        { label: 'Student Management', path: '/staff/principal/students', icon: <DirectoryIcon fontSize="small" />, featureKey: 'students.manage' },
        { label: 'Academic Management', path: '/staff/principal/academics', icon: <AcademicsIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'Attendance Management', path: '/staff/principal/attendance', icon: <AttendanceIcon fontSize="small" />, featureKey: 'attendance.manage' },
        { label: 'Examination Management', path: '/staff/principal/examinations', icon: <ExamsIcon fontSize="small" />, featureKey: 'exams.manage' },
        { label: 'Timetable Management', path: '/staff/principal/timetable', icon: <TimetableIcon fontSize="small" />, featureKey: 'timetable.manage' },
        { label: 'Fee & Admin Reports', path: '/staff/principal/oversight', icon: <FeesIcon fontSize="small" />, featureKey: 'finance.fees' },
        { label: 'Communication', path: '/staff/principal/announcements', icon: <AnnouncementsIcon fontSize="small" />, featureKey: 'communication.manage' },
        { label: 'Approvals', path: '/staff/principal/approvals', icon: <ApprovalIcon fontSize="small" /> },
        { label: 'My Work & Inbox', path: '/staff/principal/my-work', icon: <ApprovalIcon fontSize="small" /> },
        { label: 'Reports & Analytics', path: '/staff/principal/reports', icon: <ReportsIcon fontSize="small" />, featureKey: 'analytics.view' },
        { label: 'Audit Trail', path: '/staff/principal/audit-logs', icon: <AuditIcon fontSize="small" /> },
        { label: 'Settings', path: '/staff/principal/settings', icon: <SettingsIcon fontSize="small" /> },
      ],
    },
  ];

  if (hasTeaching) {
    groups.push({
      heading: user.classTeacherOf
        ? `MY TEACHING & CLASS TEACHER (${user.classTeacherOf})`
        : 'MY TEACHING WORKSPACE',
      items: [
        { label: 'My Teaching Dashboard', path: `${teachBase}/dashboard`, icon: <SubjectsIcon fontSize="small" /> },
        ...(user.classTeacherOf
          ? [{ label: `Class ${user.classTeacherOf} Workspace`, path: `${teachBase}/class-teacher`, icon: <ClassTeacherIcon fontSize="small" />, featureKey: 'academics.manage' }]
          : []),
        { label: 'My Classes', path: `${teachBase}/classes`, icon: <ClassesIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'My Subjects', path: `${teachBase}/subjects`, icon: <SubjectsIcon fontSize="small" />, featureKey: 'academics.manage' },
        { label: 'My Timetable', path: `${teachBase}/timetable`, icon: <TimetableIcon fontSize="small" />, featureKey: 'timetable.manage' },
        { label: 'Mark Class Attendance', path: `${teachBase}/attendance`, icon: <AttendanceIcon fontSize="small" />, featureKey: 'attendance.manage' },
        { label: 'Homework & Assignments', path: `${teachBase}/assignments`, icon: <AssignmentsIcon fontSize="small" />, featureKey: 'homework.manage' },
        { label: 'Marks Entry', path: `${teachBase}/examinations`, icon: <EvaluateIcon fontSize="small" />, featureKey: 'exams.manage' },
        { label: 'Parent Communication', path: `${teachBase}/communication`, icon: <CommunicationIcon fontSize="small" />, featureKey: 'communication.manage' },
      ],
    });
  }

  groups.push({
    heading: 'ACCOUNT',
    items: [
      { label: 'My Profile', path: '/staff/principal/profile', icon: <MyProfileIcon fontSize="small" /> },
      { label: 'My Salary & Payslips', path: '/staff/principal/payslips', icon: <FeesIcon fontSize="small" />, featureKey: 'hr.payroll' },
      { label: 'Help & Support', path: '/staff/principal/support', icon: <SupportIcon fontSize="small" /> },
    ],
  });
  return groups;
}

function buildOtherStaffNavGroups(user: StaffUser): NavGroup[] {
  const cat = user.permissions.otherStaffCategory || user.designation || 'Support Operations';
  return [
    {
      heading: 'OTHER STAFF PORTAL',
      items: [
        { label: 'Dashboard', path: '/staff/operations/dashboard', icon: <DashboardIcon fontSize="small" /> },
        { label: 'Assigned Duties', path: '/staff/operations/duties', icon: <EvaluateIcon fontSize="small" /> },
        { label: 'Attendance', path: '/staff/operations/attendance', icon: <AttendanceIcon fontSize="small" />, featureKey: 'attendance.manage' },
        { label: 'Duty Schedule', path: '/staff/operations/schedule', icon: <TimetableIcon fontSize="small" /> },
        { label: 'Leave Management', path: '/staff/operations/leave', icon: <LeaveIcon fontSize="small" />, featureKey: 'hr.manage' },
        { label: 'Work Reports', path: '/staff/operations/reports', icon: <ReportsIcon fontSize="small" /> },
        { label: 'Notifications', path: '/staff/operations/notifications', icon: <BellIcon fontSize="small" /> },
      ],
    },
    {
      heading: `${cat}`.toUpperCase(),
      items: [
        { label: `${cat} Workspace`, path: '/staff/operations/designation', icon: <OpsIcon fontSize="small" /> },
      ],
    },
    {
      heading: 'ACCOUNT',
      items: [
        { label: 'My Payslips', path: '/staff/operations/payslips', icon: <FeesIcon fontSize="small" />, featureKey: 'hr.payroll' },
        { label: 'My Profile', path: '/staff/operations/profile', icon: <MyProfileIcon fontSize="small" /> },
        { label: 'Settings', path: '/staff/operations/settings', icon: <SettingsIcon fontSize="small" /> },
        { label: 'Help & Support', path: '/staff/operations/support', icon: <SupportIcon fontSize="small" /> },
      ],
    },
  ];
}

const EXPANDED_WIDTH = 272;
const COLLAPSED_WIDTH = 72;

export const TeacherShell: React.FC<{
  mode?: 'TEACHER' | 'HOD' | 'PRINCIPAL' | 'ADMIN' | 'OTHER_STAFF';
}> = ({
  mode = 'TEACHER',
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user,
    notifications,
    unreadCount,
    searchQuery,
    setSearchQuery,
    signOut,
    markNotificationRead,
    markAllNotificationsRead,
    toast,
    closeToast,
    schoolContext,
    hasFeature,
  } = useStaff();
  const { t } = useLanguage();

  const brandName = schoolContext?.branding?.displayName || user?.schoolName || 'School Portal';
  const brandLogo = schoolContext?.branding?.logoUrl || null;
  const brandColor = schoolContext?.branding?.primaryColor || null;

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  const isHod = mode === 'HOD';
  const isPrincipal = mode === 'PRINCIPAL';
  const isAdmin = mode === 'ADMIN';
  const isOtherStaff = mode === 'OTHER_STAFF';
  const accentColor = isPrincipal ? '#0f172a' : isAdmin ? '#0f766e' : isOtherStaff ? '#475569' : isHod ? '#1e40af' : '#0284c7';
  const accentBg = isPrincipal ? '#e2e8f0' : isAdmin ? '#ccfbf1' : isOtherStaff ? '#e2e8f0' : isHod ? '#dbeafe' : '#e0f2fe';
  const accentText = isPrincipal ? '#0f172a' : isAdmin ? '#115e59' : isOtherStaff ? '#334155' : isHod ? '#1e3a8a' : '#0369a1';
  const basePath = isPrincipal
    ? '/staff/principal/teaching'
    : isAdmin
      ? '/staff/admin'
      : isOtherStaff
        ? '/staff/operations'
        : isHod
          ? '/staff/hod/teaching'
          : '/staff/teacher';
  const accountBase = isPrincipal ? '/staff/principal' : isAdmin ? '/staff/admin' : basePath;
  const rawNavGroups = user
    ? isPrincipal
      ? buildPrincipalNavGroups(user)
      : isAdmin
        ? buildAdminNavGroups(user)
        : isOtherStaff
          ? buildOtherStaffNavGroups(user)
          : isHod
            ? buildHodNavGroups(user.classTeacherOf)
            : buildTeacherNavGroups('/staff/teacher', user.classTeacherOf)
    : [];
  const navGroups = rawNavGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.featureKey || hasFeature(item.featureKey)),
    }))
    .filter((group) => group.items.length > 0);

  const activeNavItem = navGroups
    .flatMap((group) => group.items)
    .filter((item) => !item.path.includes('?') && location.pathname.startsWith(item.path))
    .sort((a, b) => b.path.length - a.path.length)[0];

  const portalName = `${brandName} · ${t(
    isPrincipal
      ? 'Principal Portal'
      : isAdmin
        ? 'Admin Portal'
        : isOtherStaff
          ? 'Staff Portal'
          : isHod
            ? 'HOD Portal'
            : 'Teacher Portal'
  )}`;

  useDocumentTitle(activeNavItem ? t(activeNavItem.label) : undefined, portalName);

  if (!user) return null;

  const drawerWidth = collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH;
  const initials = user.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (isAdmin) {
      if (user.permissions.canManageStudents) {
        navigate('/staff/admin/students');
      }
      return;
    }
    navigate(`${basePath}/students?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  const renderSidebar = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;
    return (
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#ffffff' }}>
        <Box
          sx={{
            px: isCompact ? 1.5 : 2.25,
            py: 1.75,
            display: 'flex',
            alignItems: 'center',
            justifyContent: isCompact ? 'center' : 'space-between',
            borderBottom: '1px solid #e2e8f0',
            minHeight: 64,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: 2,
                bgcolor: brandLogo ? 'transparent' : (brandColor || accentColor),
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                overflow: 'hidden',
              }}
            >
              {brandLogo ? (
                <img src={brandLogo} alt={brandName} style={{ width: 34, height: 34, objectFit: 'contain' }} />
              ) : (
                <SchoolIcon sx={{ fontSize: 19 }} />
              )}
            </Box>
            {!isCompact && (
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle2" fontWeight={700} noWrap>
                  {brandName}
                </Typography>
                <Typography variant="caption" color={brandColor || accentColor} fontWeight={700} display="block" noWrap>
                  {isPrincipal
                    ? t('Principal Leadership')
                    : isAdmin
                      ? user.permissions.adminDesignation || t('School Operations')
                      : isOtherStaff
                        ? `${user.permissions.otherStaffCategory || t('Other Staff')} ${t('Portal')}`
                        : isHod
                          ? `HOD Portal (${user.department})`
                          : t('Teacher Portal')}
                </Typography>
              </Box>
            )}
          </Box>
          {!isMobileDrawer && (
            <IconButton size="small" onClick={() => setCollapsed((c) => !c)} aria-label="Collapse sidebar">
              <CollapseIcon
                fontSize="small"
                sx={{ transform: collapsed ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
              />
            </IconButton>
          )}
        </Box>

        <Box sx={{ flex: 1, overflowY: 'auto', py: 1.25, px: isCompact ? 1 : 1.5 }}>
          {navGroups.map((group) => (
            <Box key={group.heading} sx={{ mb: 1.5 }}>
              {!isCompact && (
                <Typography
                  variant="caption"
                  sx={{
                    px: 1.25,
                    py: 0.5,
                    display: 'block',
                    color: '#64748b',
                    fontWeight: 700,
                    fontSize: '0.67rem',
                    letterSpacing: '0.06em',
                  }}
                >
                  {t(group.heading)}
                </Typography>
              )}
              <List dense disablePadding>
                {group.items.map((item) => {
                  const hasQuery = item.path.includes('?');
                  const active = hasQuery
                    ? `${location.pathname}${location.search}` === item.path
                    : (location.pathname === item.path && !location.search) ||
                      (item.matchPrefix ? location.pathname.startsWith(item.matchPrefix) : false);
                  const btn = (
                    <ListItemButton
                      selected={active}
                      onClick={() => {
                        navigate(item.path);
                        setMobileOpen(false);
                      }}
                      sx={{
                        borderRadius: 1.75,
                        py: 0.7,
                        px: isCompact ? 1 : 1.25,
                        justifyContent: isCompact ? 'center' : 'flex-start',
                        mb: 0.25,
                        '&.Mui-selected': {
                          bgcolor: accentBg,
                          color: accentText,
                          '& .MuiListItemIcon-root': { color: accentColor },
                          '& .MuiTypography-root': { fontWeight: 700 },
                        },
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: isCompact ? 'auto' : 32, color: '#475569' }}>
                        {item.icon}
                      </ListItemIcon>
                      {!isCompact && (
                        <ListItemText
                          primary={t(item.label)}
                          primaryTypographyProps={{
                            fontSize: '0.83rem',
                            fontWeight: 500,
                            sx: { whiteSpace: 'normal', lineHeight: 1.35 },
                          }}
                        />
                      )}
                    </ListItemButton>
                  );
                  return (
                    <ListItem key={item.path} disablePadding>
                      {isCompact ? (
                        <Tooltip title={t(item.label)} placement="right">
                          {btn}
                        </Tooltip>
                      ) : (
                        btn
                      )}
                    </ListItem>
                  );
                })}
              </List>
            </Box>
          ))}
        </Box>
        {!isCompact && (
          <Box sx={{ px: 2, py: 1.25, borderTop: '1px solid #f1f5f9', textAlign: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
              {schoolContext?.branding?.platformAttribution || 'Powered by XyraTech School ERP'}
            </Typography>
          </Box>
        )}
      </Box>
    );
  };

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#f8fafc' }}>
      <SkipToContent />
      <Box
        component="nav"
        sx={{
          width: { md: drawerWidth },
          flexShrink: { md: 0 },
          display: { xs: 'none', md: 'block' },
          borderRight: '1px solid #e2e8f0',
          transition: 'width 0.2s ease',
        }}
      >
        <Box
          sx={{
            position: 'fixed',
            top: 0,
            left: 0,
            bottom: 0,
            width: drawerWidth,
            borderRight: '1px solid #e2e8f0',
            bgcolor: '#ffffff',
            transition: 'width 0.2s ease',
            zIndex: 1100,
          }}
        >
          {renderSidebar(false)}
        </Box>
      </Box>

      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { width: EXPANDED_WIDTH },
        }}
      >
        {renderSidebar(true)}
      </Drawer>

      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <AppBar
          position="sticky"
          elevation={0}
          sx={{
            bgcolor: '#ffffff',
            color: '#0f172a',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <Toolbar sx={{ gap: 1.5, minHeight: { xs: 60, sm: 68 }, justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
              <IconButton
                onClick={() => setMobileOpen(true)}
                sx={{ display: { md: 'none' } }}
                aria-label="Open menu"
              >
                <MenuIcon />
              </IconButton>

              <Box sx={{ minWidth: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography variant="subtitle1" fontWeight={700} noWrap>
                    {user.fullName}
                  </Typography>
                  <Chip
                    size="small"
                    label={
                      isPrincipal
                        ? `PRINCIPAL • ${user.employeeId}`
                        : isAdmin
                          ? `${user.permissions.adminDesignation || 'Admin'} • ${user.employeeId}`
                          : isOtherStaff
                            ? `${user.permissions.otherStaffCategory || 'Support'} • ${user.employeeId}`
                            : isHod
                              ? `HOD • ${user.employeeId}`
                              : user.employeeId
                    }
                    sx={{ height: 22, fontSize: '0.72rem', fontWeight: 700, bgcolor: accentBg, color: accentText }}
                  />
                  {user.classTeacherOf && (
                    <Chip
                      size="small"
                      clickable
                      onClick={() => navigate(`${basePath}/class-teacher`)}
                      label={`${t('Class Teacher')} ${user.classTeacherOf}`}
                      sx={{ height: 22, fontSize: '0.72rem', fontWeight: 700, bgcolor: '#ecfdf5', color: '#065f46' }}
                    />
                  )}
                  <Chip
                    size="small"
                    label={`AY ${schoolContext?.branding?.academicYearLabel || user.academicYear}`}
                    sx={{ height: 22, fontSize: '0.72rem', fontWeight: 600, display: { xs: 'none', sm: 'inline-flex' } }}
                  />
                </Box>
                <Typography variant="caption" color="text.secondary" noWrap display="block">
                  {user.designation} • {user.department} {t('Department')} • {brandName}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <Box
                component="form"
                onSubmit={handleGlobalSearchSubmit}
                sx={{ display: { xs: 'none', lg: 'block' } }}
              >
                <TextField
                  size="small"
                  placeholder={t('Search students or admission #...')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon sx={{ fontSize: 18, color: '#64748b' }} />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ width: 245, bgcolor: '#f8fafc' }}
                />
              </Box>

              <LanguageSwitcher />

              <IconButton onClick={() => setNotifOpen(true)} aria-label={t('Notifications')}>
                <Badge badgeContent={unreadCount} color="error">
                  <BellIcon />
                </Badge>
              </IconButton>

              <Button
                onClick={(e) => setMenuAnchor(e.currentTarget)}
                sx={{ textTransform: 'none', color: '#0f172a', gap: 1, px: 1, borderRadius: 2 }}
              >
                <Avatar
                  sx={{
                    width: 34,
                    height: 34,
                    bgcolor: accentColor,
                    color: '#ffffff',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                  }}
                >
                  {initials}
                </Avatar>
              </Button>
            </Box>
          </Toolbar>
        </AppBar>

        <Box
          component="main"
          id="main-content"
          tabIndex={-1}
          sx={{ flex: 1, p: { xs: 2, sm: 3 }, maxWidth: 1440, width: '100%', mx: 'auto', outline: 'none' }}
        >
          {schoolContext?.warning && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {schoolContext.warning}
            </Alert>
          )}
          <React.Suspense
            fallback={
              <Box sx={{ display: 'grid', placeItems: 'center', py: 12 }}>
                <CircularProgress size={28} />
              </Box>
            }
          >
            <Outlet />
          </React.Suspense>
        </Box>
      </Box>

      {/* Profile Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="subtitle2" fontWeight={700}>{user.fullName}</Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            {user.employeeId} • Role: {user.role}
          </Typography>
        </Box>
        <Divider />
        <MenuItem onClick={() => { setMenuAnchor(null); navigate(`${accountBase}/profile`); }}>
          {t('My Profile')}
        </MenuItem>
        <MenuItem onClick={() => { setMenuAnchor(null); navigate(`${accountBase}/settings`); }}>
          {t('Settings & Password')}
        </MenuItem>
        <MenuItem onClick={() => { setMenuAnchor(null); navigate(`${accountBase}/support`); }}>
          {t('Help & Support')}
        </MenuItem>
        <Divider />
        <MenuItem
          onClick={async () => {
            setMenuAnchor(null);
            await signOut();
            navigate('/staff/login', { replace: true });
          }}
          sx={{ color: '#dc2626' }}
        >
          <LogoutIcon fontSize="small" sx={{ mr: 1 }} /> {t('Sign Out')}
        </MenuItem>
      </Menu>

      {/* Notifications Drawer */}
      <Drawer
        anchor="right"
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 380 } } }}
      >
        <Box sx={{ p: 2.25, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle1" fontWeight={700}>
            {t('Notifications')} ({unreadCount} {t('unread')})
          </Typography>
          <Button size="small" startIcon={<MarkAllReadIcon />} onClick={markAllNotificationsRead}>
            {t('Mark All Read')}
          </Button>
        </Box>
        <Divider />
        <List sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {notifications.map((n) => {
            const target = isHod && n.targetRoute.startsWith('/staff/teacher/')
              ? n.targetRoute.replace('/staff/teacher/', '/staff/hod/teaching/')
              : isPrincipal && n.targetRoute.startsWith('/staff/teacher/')
                ? n.targetRoute.replace('/staff/teacher/', '/staff/principal/teaching/')
                : isAdmin
                  ? '/staff/admin/dashboard'
                  : n.targetRoute;
            return (
              <ListItemButton
                key={n.id}
                onClick={async () => {
                  await markNotificationRead(n.id);
                  setNotifOpen(false);
                  navigate(target);
                }}
                sx={{
                  borderRadius: 1.5,
                  border: '1px solid #e2e8f0',
                  bgcolor: n.isRead ? '#ffffff' : '#f0f9ff',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  p: 1.5,
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', mb: 0.5 }}>
                  <Chip size="small" label={n.category} sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600 }} />
                  {!n.isRead && <Chip size="small" color="primary" label={t('New')} sx={{ height: 20, fontSize: '0.68rem' }} />}
                </Box>
                <Typography variant="subtitle2" fontWeight={700}>{n.title}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5 }}>{n.message}</Typography>
                <Typography variant="caption" color="#94a3b8">{formatDateTime(n.createdAt)}</Typography>
              </ListItemButton>
            );
          })}
        </List>
      </Drawer>

      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={closeToast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert onClose={closeToast} severity={toast.severity} variant="filled">
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};
