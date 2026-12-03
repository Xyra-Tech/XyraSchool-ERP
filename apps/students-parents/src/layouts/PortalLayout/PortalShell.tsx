import React, { useState } from 'react';
import {
  Alert,
  AppBar,
  Avatar,
  Badge,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Button,
  Chip,
  CircularProgress,
  CssBaseline,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Snackbar,
  Toolbar,
  Typography,
} from '@mui/material';
import {
  Menu as MenuIcon,
  DashboardOutlined as DashboardIcon,
  FamilyRestroomOutlined as ChildrenIcon,
  PersonOutline as ProfileIcon,
  FactCheckOutlined as AttendanceIcon,
  GradingOutlined as ExamsIcon,
  CalendarViewWeekOutlined as TimetableIcon,
  AssignmentOutlined as HomeworkIcon,
  MenuBookOutlined as ResourcesIcon,
  AccountBalanceWalletOutlined as FeesIcon,
  ReceiptLongOutlined as PaymentHistoryIcon,
  DirectionsBusOutlined as TransportIcon,
  EventOutlined as EventsIcon,
  CampaignOutlined as AnnouncementsIcon,
  ForumOutlined as CommunicationIcon,
  ManageAccountsOutlined as AccountIcon,
  SettingsOutlined as SettingsIcon,
  HelpOutline as HelpIcon,
  NotificationsNone as BellIcon,
  ExitToApp as LogoutIcon,
  School as SchoolIcon,
  LibraryBooksOutlined as SubjectsIcon,
  TrendingUpOutlined as ProgressIcon,
  DescriptionOutlined as ReportCardIcon,
  DoneAll as MarkAllReadIcon,
  ChevronLeft as CollapseIcon,
} from '@mui/icons-material';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { usePortal } from '../../app/providers/PortalProvider';
import { NotificationCategory } from '@xyratech/shared-types/portal';
import { formatDateTime } from '@xyratech/shared-utils/portalDataset';
import { LanguageSwitcher, SkipToContent, useDocumentTitle, useLanguage } from '@xyratech/shared-ui';

interface NavGroup {
  heading: string;
  items: Array<{
    label: string;
    path: string;
    icon: React.ReactElement;
    featureKey?: string;
  }>;
}

const PARENT_NAV: NavGroup[] = [
  {
    heading: 'DASHBOARD',
    items: [{ label: 'Dashboard', path: '/portal/parent/dashboard', icon: <DashboardIcon fontSize="small" /> }],
  },
  {
    heading: 'MY CHILDREN',
    items: [
      { label: 'My Children', path: '/portal/parent/children', icon: <ChildrenIcon fontSize="small" /> },
      { label: 'Student Profile', path: '/portal/parent/student-profile', icon: <ProfileIcon fontSize="small" /> },
    ],
  },
  {
    heading: 'ACADEMICS',
    items: [
      { label: 'Attendance', path: '/portal/parent/attendance', icon: <AttendanceIcon fontSize="small" />, featureKey: 'attendance.manage' },
      { label: 'Examinations & Results', path: '/portal/parent/examinations', icon: <ExamsIcon fontSize="small" />, featureKey: 'exams.manage' },
      { label: 'Timetable', path: '/portal/parent/timetable', icon: <TimetableIcon fontSize="small" />, featureKey: 'timetable.manage' },
      { label: 'Homework & Assignments', path: '/portal/parent/homework', icon: <HomeworkIcon fontSize="small" />, featureKey: 'homework.manage' },
      { label: 'Learning Resources', path: '/portal/parent/resources', icon: <ResourcesIcon fontSize="small" />, featureKey: 'academics.manage' },
    ],
  },
  {
    heading: 'FINANCIAL',
    items: [
      { label: 'Fees & Payments', path: '/portal/parent/fees', icon: <FeesIcon fontSize="small" />, featureKey: 'finance.fees' },
      { label: 'Payment History', path: '/portal/parent/payment-history', icon: <PaymentHistoryIcon fontSize="small" />, featureKey: 'finance.fees' },
    ],
  },
  {
    heading: 'SCHOOL',
    items: [
      { label: 'Transport Information', path: '/portal/parent/transport', icon: <TransportIcon fontSize="small" />, featureKey: 'transport.manage' },
      { label: 'School Events', path: '/portal/parent/events', icon: <EventsIcon fontSize="small" /> },
      { label: 'Announcements', path: '/portal/parent/announcements', icon: <AnnouncementsIcon fontSize="small" />, featureKey: 'communication.manage' },
      { label: 'Communication', path: '/portal/parent/communication', icon: <CommunicationIcon fontSize="small" />, featureKey: 'communication.manage' },
    ],
  },
  {
    heading: 'ACCOUNT',
    items: [
      { label: 'My Account', path: '/portal/parent/account', icon: <AccountIcon fontSize="small" /> },
      { label: 'Settings', path: '/portal/parent/settings', icon: <SettingsIcon fontSize="small" /> },
      { label: 'Help & Support', path: '/portal/parent/support', icon: <HelpIcon fontSize="small" /> },
    ],
  },
];

const STUDENT_NAV: NavGroup[] = [
  {
    heading: 'DASHBOARD',
    items: [{ label: 'Dashboard', path: '/portal/student/dashboard', icon: <DashboardIcon fontSize="small" /> }],
  },
  {
    heading: 'MY LEARNING',
    items: [
      { label: 'My Timetable', path: '/portal/student/timetable', icon: <TimetableIcon fontSize="small" />, featureKey: 'timetable.manage' },
      { label: 'My Subjects', path: '/portal/student/subjects', icon: <SubjectsIcon fontSize="small" />, featureKey: 'academics.manage' },
      { label: 'Homework & Assignments', path: '/portal/student/homework', icon: <HomeworkIcon fontSize="small" />, featureKey: 'homework.manage' },
      { label: 'Learning Materials', path: '/portal/student/materials', icon: <ResourcesIcon fontSize="small" />, featureKey: 'academics.manage' },
    ],
  },
  {
    heading: 'MY PERFORMANCE',
    items: [
      { label: 'My Attendance', path: '/portal/student/attendance', icon: <AttendanceIcon fontSize="small" />, featureKey: 'attendance.manage' },
      { label: 'Examination Results', path: '/portal/student/results', icon: <ExamsIcon fontSize="small" />, featureKey: 'exams.manage' },
      { label: 'Academic Progress', path: '/portal/student/progress', icon: <ProgressIcon fontSize="small" />, featureKey: 'exams.manage' },
      { label: 'Report Cards', path: '/portal/student/report-cards', icon: <ReportCardIcon fontSize="small" />, featureKey: 'exams.manage' },
    ],
  },
  {
    heading: 'SCHOOL',
    items: [
      { label: 'Announcements', path: '/portal/student/announcements', icon: <AnnouncementsIcon fontSize="small" />, featureKey: 'communication.manage' },
      { label: 'School Events', path: '/portal/student/events', icon: <EventsIcon fontSize="small" /> },
      { label: 'Transport Information', path: '/portal/student/transport', icon: <TransportIcon fontSize="small" />, featureKey: 'transport.manage' },
    ],
  },
  {
    heading: 'ACCOUNT',
    items: [
      { label: 'My Profile', path: '/portal/student/profile', icon: <ProfileIcon fontSize="small" /> },
      { label: 'Settings', path: '/portal/student/settings', icon: <SettingsIcon fontSize="small" /> },
      { label: 'Help & Support', path: '/portal/student/support', icon: <HelpIcon fontSize="small" /> },
    ],
  },
];

const DRAWER_WIDTH = 264;

export const PortalShell: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user,
    linkedChildren,
    selectedStudentId,
    selectChild,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    signOut,
    toast,
    closeToast,
    schoolContext,
    hasFeature,
  } = usePortal();
  const { t } = useLanguage();

  const brandName = schoolContext?.branding?.displayName || user?.schoolName || 'School Portal';
  const brandLogo = schoolContext?.branding?.logoUrl || null;
  const brandColor = schoolContext?.branding?.primaryColor || '#0284c7';

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<NotificationCategory | 'ALL'>('ALL');
  const [userMenuAnchor, setUserMenuAnchor] = useState<null | HTMLElement>(null);

  const isParent = user?.role === 'PARENT';
  const rawNavGroups = isParent ? PARENT_NAV : STUDENT_NAV;
  const navGroups = rawNavGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.featureKey || hasFeature(item.featureKey)),
    }))
    .filter((group) => group.items.length > 0);
  const activeNavItem = navGroups
    .flatMap((group) => group.items)
    .filter((item) => location.pathname.startsWith(item.path))
    .sort((a, b) => b.path.length - a.path.length)[0];

  useDocumentTitle(
    activeNavItem ? t(activeNavItem.label) : undefined,
    `${brandName} · ${t(isParent ? 'Parent Portal' : 'Student Portal')}`
  );

  if (!user) return null;

  const activeWidth = desktopCollapsed ? 74 : DRAWER_WIDTH;

  const handleLogout = async () => {
    setUserMenuAnchor(null);
    await signOut();
    navigate('/portal/login', { replace: true });
  };

  const mapNotifRoute = (target: string): string => {
    const prefix = isParent ? '/portal/parent' : '/portal/student';
    if (!isParent && target === 'examinations') return '/portal/student/results';
    if (!isParent && target === 'fees') return '/portal/student/dashboard';
    return `${prefix}/${target}`;
  };

  const filteredNotifs = notifications.filter(
    (n) => notifFilter === 'ALL' || n.category === notifFilter
  );

  const notifCategories: Array<NotificationCategory | 'ALL'> = isParent
    ? ['ALL', 'Attendance', 'Homework', 'Fees', 'Examinations', 'Results', 'Announcements', 'Events']
    : ['ALL', 'Attendance', 'Homework', 'Examinations', 'Results', 'Announcements', 'Events'];

  const bottomNavItems = (isParent
    ? [
        { label: 'Home', path: '/portal/parent/dashboard', icon: <DashboardIcon /> },
        { label: 'Children', path: '/portal/parent/children', icon: <ChildrenIcon /> },
        { label: 'Attendance', path: '/portal/parent/attendance', icon: <AttendanceIcon />, featureKey: 'attendance.manage' },
        { label: 'Fees', path: '/portal/parent/fees', icon: <FeesIcon />, featureKey: 'finance.fees' },
        { label: 'Notices', path: '/portal/parent/announcements', icon: <AnnouncementsIcon />, featureKey: 'communication.manage' },
      ]
    : [
        { label: 'Home', path: '/portal/student/dashboard', icon: <DashboardIcon /> },
        { label: 'Timetable', path: '/portal/student/timetable', icon: <TimetableIcon />, featureKey: 'timetable.manage' },
        { label: 'Homework', path: '/portal/student/homework', icon: <HomeworkIcon />, featureKey: 'homework.manage' },
        { label: 'Results', path: '/portal/student/results', icon: <ExamsIcon />, featureKey: 'exams.manage' },
        { label: 'Profile', path: '/portal/student/profile', icon: <ProfileIcon /> },
      ]
  ).filter((item) => !item.featureKey || hasFeature(item.featureKey));

  const renderSidebarContent = (collapsed: boolean) => (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar
        sx={{
          px: collapsed ? 1.5 : 2,
          justifyContent: collapsed ? 'center' : 'space-between',
          borderBottom: '1px solid #f1f5f9',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2,
              bgcolor: brandLogo ? 'transparent' : brandColor,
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
              <SchoolIcon sx={{ fontSize: 20 }} />
            )}
          </Box>
          {!collapsed && (
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" fontWeight={700} color="#0f172a" lineHeight={1.15} noWrap>
                {brandName}
              </Typography>
              <Typography variant="caption" color="#64748b">
                {isParent ? t('Parent Workspace') : t('Student Workspace')}
              </Typography>
            </Box>
          )}
        </Box>
        {!collapsed && (
          <IconButton
            size="small"
            aria-label="Collapse sidebar"
            onClick={() => setDesktopCollapsed(true)}
            sx={{ display: { xs: 'none', md: 'inline-flex' } }}
          >
            <CollapseIcon fontSize="small" />
          </IconButton>
        )}
      </Toolbar>

      <Box sx={{ flex: 1, overflowY: 'auto', py: 1.5 }}>
        {navGroups.map((group) => (
          <Box key={group.heading} sx={{ mb: 1.5 }}>
            {!collapsed && (
              <Typography
                variant="caption"
                sx={{
                  px: 2.25,
                  py: 0.5,
                  display: 'block',
                  fontWeight: 700,
                  color: '#94a3b8',
                  fontSize: '0.68rem',
                  letterSpacing: '0.06em',
                }}
              >
                {t(group.heading)}
              </Typography>
            )}
            <List dense sx={{ px: 1 }}>
              {group.items.map((item) => {
                const selected = location.pathname === item.path;
                return (
                  <ListItem key={item.path} disablePadding sx={{ mb: 0.25 }}>
                    <ListItemButton
                      selected={selected}
                      onClick={() => {
                        navigate(item.path);
                        setMobileDrawerOpen(false);
                      }}
                      title={collapsed ? t(item.label) : undefined}
                      sx={{
                        borderRadius: 1.75,
                        px: collapsed ? 1.5 : 1.75,
                        justifyContent: collapsed ? 'center' : 'flex-start',
                        '&.Mui-selected': {
                          bgcolor: '#e0f2fe',
                          color: '#0369a1',
                          '& .MuiListItemIcon-root': { color: '#0284c7' },
                        },
                      }}
                    >
                      <ListItemIcon
                        sx={{
                          minWidth: collapsed ? 0 : 34,
                          color: selected ? '#0284c7' : '#64748b',
                        }}
                      >
                        {item.icon}
                      </ListItemIcon>
                      {!collapsed && (
                        <ListItemText
                          primary={t(item.label)}
                          primaryTypographyProps={{
                            fontSize: '0.84rem',
                            fontWeight: selected ? 700 : 500,
                            sx: { whiteSpace: 'normal', lineHeight: 1.35 },
                          }}
                        />
                      )}
                    </ListItemButton>
                  </ListItem>
                );
              })}
            </List>
          </Box>
        ))}
      </Box>

      {!collapsed && (
        <Box sx={{ px: 2, py: 1.25, borderTop: '1px solid #f1f5f9', textAlign: 'center' }}>
          <Typography variant="caption" color="#94a3b8" sx={{ fontSize: '0.68rem' }}>
            {schoolContext?.branding?.platformAttribution || 'Powered by XyraTech School ERP'}
          </Typography>
        </Box>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#f8fafc' }}>
      <CssBaseline />
      <SkipToContent />

      {/* Top Navigation Bar */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${activeWidth}px)` },
          ml: { md: `${activeWidth}px` },
          bgcolor: '#ffffff',
          color: '#0f172a',
          borderBottom: '1px solid #e2e8f0',
          transition: 'width 0.15s ease, margin 0.15s ease',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
            <IconButton
              aria-label="Open navigation menu"
              edge="start"
              onClick={() => setMobileDrawerOpen(true)}
              sx={{ display: { md: 'none' } }}
            >
              <MenuIcon />
            </IconButton>

            {desktopCollapsed && (
              <IconButton
                aria-label="Expand sidebar"
                onClick={() => setDesktopCollapsed(false)}
                sx={{ display: { xs: 'none', md: 'inline-flex' } }}
              >
                <MenuIcon />
              </IconButton>
            )}

            <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
              <Typography variant="subtitle2" fontWeight={700} color="#0f172a" noWrap>
                {brandName}
              </Typography>
              <Typography variant="caption" color="#64748b" noWrap>
                {isParent ? t('Parent Portal') : t('Student Portal')} • AY {schoolContext?.branding?.academicYearLabel || '2026–2027'}
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            {/* Multi-Child Selector in Header (Parent Only) */}
            {isParent && linkedChildren.length > 0 && (
              <Box
                component="label"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.75,
                  bgcolor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 2,
                  px: 1.25,
                  py: 0.4,
                }}
              >
                <Typography
                  variant="caption"
                  color="#64748b"
                  fontWeight={600}
                  sx={{ display: { xs: 'none', sm: 'inline' } }}
                >
                  {t('Child:')}
                </Typography>
                <select
                  aria-label="Select active child"
                  value={selectedStudentId}
                  onChange={(e) => selectChild(e.target.value)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    fontFamily: 'inherit',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    color: '#0f172a',
                    outlineColor: '#0284c7',
                    cursor: 'pointer',
                  }}
                >
                  {linkedChildren.map((child) => (
                    <option key={child.studentId} value={child.studentId}>
                      {child.fullName} ({child.className} {child.section})
                    </option>
                  ))}
                </select>
              </Box>
            )}

            <LanguageSwitcher />

            {/* Notification Centre Trigger */}
            <IconButton
              aria-label="Open notification centre"
              onClick={() => setNotifDrawerOpen(true)}
              sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}
            >
              <Badge badgeContent={unreadNotificationCount} color="error">
                <BellIcon fontSize="small" />
              </Badge>
            </IconButton>

            {/* User Avatar Menu */}
            <IconButton
              aria-label="Account menu"
              onClick={(e) => setUserMenuAnchor(e.currentTarget)}
              sx={{ p: 0.25 }}
            >
              <Avatar
                sx={{
                  width: 36,
                  height: 36,
                  bgcolor: isParent ? '#0284c7' : '#10b981',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                }}
              >
                {user.fullName
                  .split(' ')
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join('')}
              </Avatar>
            </IconButton>

            <Menu
              anchorEl={userMenuAnchor}
              open={Boolean(userMenuAnchor)}
              onClose={() => setUserMenuAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              <Box sx={{ px: 2, py: 1 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  {user.fullName}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {user.role} • {user.email}
                </Typography>
              </Box>
              <Divider />
              <MenuItem
                onClick={() => {
                  setUserMenuAnchor(null);
                  navigate(isParent ? '/portal/parent/account' : '/portal/student/profile');
                }}
              >
                <ListItemIcon>
                  <AccountIcon fontSize="small" />
                </ListItemIcon>
                {isParent ? t('My Account') : t('My Profile')}
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setUserMenuAnchor(null);
                  navigate(isParent ? '/portal/parent/settings' : '/portal/student/settings');
                }}
              >
                <ListItemIcon>
                  <SettingsIcon fontSize="small" />
                </ListItemIcon>
                {t('Settings')}
              </MenuItem>
              <Divider />
              <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
                <ListItemIcon>
                  <LogoutIcon fontSize="small" color="error" />
                </ListItemIcon>
                {t('Sign Out')}
              </MenuItem>
            </Menu>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Navigation Drawers (Mobile Temporary + Desktop/Tablet Permanent) */}
      <Box component="nav" sx={{ width: { md: activeWidth }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH },
          }}
        >
          {renderSidebarContent(false)}
        </Drawer>

        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': {
              width: activeWidth,
              borderRight: '1px solid #e2e8f0',
              transition: 'width 0.15s ease',
              overflowX: 'hidden',
            },
          }}
        >
          {renderSidebarContent(desktopCollapsed)}
        </Drawer>
      </Box>

      {/* Main Workspace */}
      <Box
        component="main"
        id="main-content"
        tabIndex={-1}
        sx={{
          flexGrow: 1,
          minWidth: 0,
          width: { md: `calc(100% - ${activeWidth}px)` },
          mt: 8,
          mb: { xs: 8, md: 2 },
          p: { xs: 2, sm: 3 },
          outline: 'none',
        }}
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

      {/* Mobile Bottom Navigation */}
      <Paper
        elevation={3}
        sx={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          display: { xs: 'block', md: 'none' },
          borderTop: '1px solid #e2e8f0',
          zIndex: 1200,
        }}
      >
        <BottomNavigation
          showLabels
          value={bottomNavItems.findIndex((i) => location.pathname === i.path)}
          onChange={(_, idx) => {
            const target = bottomNavItems[idx];
            if (target) navigate(target.path);
          }}
        >
          {bottomNavItems.map((item) => (
            <BottomNavigationAction key={item.path} label={t(item.label)} icon={item.icon} />
          ))}
        </BottomNavigation>
      </Paper>

      {/* Shared Notification Centre Drawer */}
      <Drawer
        anchor="right"
        open={notifDrawerOpen}
        onClose={() => setNotifDrawerOpen(false)}
        sx={{ '& .MuiDrawer-paper': { width: { xs: '100%', sm: 400 } } }}
      >
        <Box sx={{ p: 2.25, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="subtitle1" fontWeight={700}>
              {t('Notification Centre')}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {unreadNotificationCount} {t('unread updates')}
            </Typography>
          </Box>
          <Button
            size="small"
            startIcon={<MarkAllReadIcon fontSize="small" />}
            onClick={markAllNotificationsRead}
            disabled={unreadNotificationCount === 0}
          >
            {t('Mark All Read')}
          </Button>
        </Box>
        <Divider />

        <Box sx={{ px: 2, py: 1.5, display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
          {notifCategories.map((cat) => (
            <Chip
              key={cat}
              size="small"
              label={cat === 'ALL' ? t('All') : cat}
              clickable
              onClick={() => setNotifFilter(cat)}
              sx={{
                fontWeight: 600,
                bgcolor: notifFilter === cat ? '#0284c7' : '#f1f5f9',
                color: notifFilter === cat ? '#ffffff' : '#334155',
              }}
            />
          ))}
        </Box>
        <Divider />

        <Box sx={{ flex: 1, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          {filteredNotifs.length === 0 ? (
            <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 4 }}>
              {t('No notifications in this category.')}
            </Typography>
          ) : (
            filteredNotifs.map((n) => (
              <Box
                key={n.id}
                onClick={async () => {
                  if (!n.isRead) await markNotificationRead(n.id);
                  if (n.studentId && isParent && n.studentId !== selectedStudentId) {
                    selectChild(n.studentId);
                  }
                  setNotifDrawerOpen(false);
                  navigate(mapNotifRoute(n.targetRoute));
                }}
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: n.isRead ? '#e2e8f0' : '#7dd3fc',
                  bgcolor: n.isRead ? '#ffffff' : '#f0f9ff',
                  cursor: 'pointer',
                  '&:hover': { borderColor: '#0284c7' },
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                  <Chip
                    size="small"
                    label={n.category}
                    sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600 }}
                  />
                  <Typography variant="caption" color="#64748b">
                    {formatDateTime(n.createdAt)}
                  </Typography>
                </Box>
                <Typography variant="body2" fontWeight={n.isRead ? 600 : 700} color="#0f172a">
                  {n.title}
                </Typography>
                <Typography variant="caption" color="#475569">
                  {n.message}
                </Typography>
              </Box>
            ))
          )}
        </Box>
      </Drawer>

      {/* Global Toast */}
      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={closeToast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity={toast.severity} variant="filled" onClose={closeToast}>
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};
