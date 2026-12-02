import React, { useState } from 'react';
import { useLocation, useNavigate, Outlet } from 'react-router-dom';
import {
  AppBar,
  Avatar,
  Box,
  CircularProgress,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import { LanguageSwitcher, useLanguage } from '@xyratech/shared-ui';
import { SkipToContent, useDocumentTitle } from '@xyratech/shared-ui/a11y';
import { Brand } from '../components/Brand';
import { useAuth } from '../auth/AuthProvider';
import { NAVY, NAVY_LIGHT } from '../theme';

const NAV_ITEMS = [
  { label: 'Overview', path: '/', icon: <DashboardRoundedIcon fontSize="small" /> },
  { label: 'Client Schools', path: '/schools', icon: <SchoolRoundedIcon fontSize="small" /> },
  { label: 'Audit Trail', path: '/audit-logs', icon: <ReceiptLongRoundedIcon fontSize="small" /> },
];

const TITLES: Record<string, string> = {
  '/': 'Platform overview',
  '/schools': 'Client schools',
  '/schools/new': 'Register a school',
  '/audit-logs': 'Audit trail',
};

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { admin } = useAuth();
  const { t } = useLanguage();

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', bgcolor: NAVY }}>
      <Box sx={{ px: 2.5, py: 2.6 }}>
        <Brand light />
      </Box>

      <Typography
        variant="caption"
        sx={{ px: 3, pt: 1.6, pb: 1, color: 'rgba(255,255,255,0.38)', letterSpacing: 1.1, fontWeight: 700 }}
      >
        {t('PLATFORM')}
      </Typography>

      <List sx={{ px: 1.4, flex: 1 }}>
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.path);
          return (
            <ListItemButton
              key={item.path}
              selected={active}
              onClick={() => {
                navigate(item.path);
                onNavigate?.();
              }}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                color: active ? '#fff' : 'rgba(255,255,255,0.66)',
                '&.Mui-selected': { bgcolor: NAVY_LIGHT, color: '#fff' },
                '&.Mui-selected:hover': { bgcolor: NAVY_LIGHT },
                '&:hover': { bgcolor: 'rgba(255,255,255,0.06)' },
              }}
            >
              <ListItemIcon sx={{ minWidth: 38, color: active ? '#60a5fa' : 'rgba(255,255,255,0.48)' }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText
                primary={t(item.label)}
                primaryTypographyProps={{ fontSize: 14, fontWeight: 600, sx: { whiteSpace: 'normal', lineHeight: 1.35 } }}
              />
            </ListItemButton>
          );
        })}
      </List>

      <Box
        sx={{
          m: 1.4,
          p: 1.6,
          borderRadius: 2.5,
          bgcolor: 'rgba(255,255,255,0.045)',
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <Stack direction="row" spacing={1.2} alignItems="center">
          <Avatar sx={{ width: 32, height: 32, bgcolor: '#2563eb', fontSize: 13, fontWeight: 700 }}>
            {(admin?.fullName || 'X').slice(0, 1)}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600, display: 'block' }} noWrap>
              {admin?.fullName}
            </Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', display: 'block' }} noWrap>
              {(admin?.roles[0] || 'SUPER_ADMIN').replaceAll('_', ' ')}
            </Typography>
          </Box>
        </Stack>
      </Box>
    </Box>
  );
}

export function PlatformShell() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { admin, logout } = useAuth();
  const { t } = useLanguage();

  const title = t(
    TITLES[location.pathname] ||
      (location.pathname.startsWith('/schools/') ? 'School profile' : 'Platform Control')
  );

  useDocumentTitle(title, 'XyraTech Platform Control');

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <SkipToContent />
      {!isMobile && (
        <Box sx={{ width: 258, flexShrink: 0, position: 'fixed', inset: '0 auto 0 0', zIndex: 20 }}>
          <SidebarContent />
        </Box>
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        PaperProps={{ sx: { width: 258, border: 0 } }}
      >
        <SidebarContent onNavigate={() => setDrawerOpen(false)} />
      </Drawer>

      <Box sx={{ flex: 1, minWidth: 0, ml: { md: '258px' } }}>
        <AppBar
          position="sticky"
          elevation={0}
          color="inherit"
          sx={{ bgcolor: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(10px)', borderBottom: '1px solid #e5eaf2' }}
        >
          <Toolbar sx={{ minHeight: 66, gap: 1 }}>
            {isMobile && (
              <IconButton onClick={() => setDrawerOpen(true)} edge="start" size="small">
                <MenuRoundedIcon />
              </IconButton>
            )}
            <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }} noWrap>
              {title}
            </Typography>

            <LanguageSwitcher />

            <Tooltip title={t('Signed in as')}>
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                onClick={(event) => setAnchor(event.currentTarget)}
                sx={{ cursor: 'pointer', px: 0.8, py: 0.4, borderRadius: 2, '&:hover': { bgcolor: '#f1f5f9' } }}
              >
                <Avatar sx={{ width: 32, height: 32, bgcolor: '#0b172a', fontSize: 13, fontWeight: 700 }}>
                  {(admin?.fullName || 'X').slice(0, 1)}
                </Avatar>
                {!isMobile && (
                  <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                    <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, lineHeight: 1.2 }}>
                      {admin?.fullName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {admin?.email}
                    </Typography>
                  </Box>
                )}
                <KeyboardArrowDownRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
              </Stack>
            </Tooltip>
          </Toolbar>
        </AppBar>

        <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
          <MenuItem
            onClick={async () => {
              setAnchor(null);
              await logout();
              navigate('/login', { replace: true });
            }}
          >
            <LogoutRoundedIcon fontSize="small" sx={{ mr: 1.2 }} />
            {t('Sign out')}
          </MenuItem>
        </Menu>

        <Box
          component="main"
          id="main-content"
          tabIndex={-1}
          sx={{ p: { xs: 2, sm: 3, lg: 4 }, maxWidth: 1400, mx: 'auto', outline: 'none' }}
        >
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
    </Box>
  );
}
