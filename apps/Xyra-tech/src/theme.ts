import { createTheme } from '@mui/material/styles';
import { theme as baseTheme } from '@xyratech/shared-ui/theme';

export const NAVY = '#0b172a';
export const NAVY_LIGHT = '#132338';

/**
 * Platform Control extends the shared XyraTech design system so the
 * super-admin console inherits the same typography, focus states, motion
 * preferences and component polish as the staff and parent/student portals.
 */
export const platformTheme = createTheme(baseTheme, {
  palette: {
    mode: 'light',
    primary: { main: '#2563eb', light: '#60a5fa', dark: '#1d4ed8' },
    secondary: { main: '#0ea5e9' },
    success: { main: '#059669' },
    warning: { main: '#d97706' },
    error: { main: '#dc2626' },
    background: { default: '#f5f7fb', paper: '#ffffff' },
    text: { primary: '#0f172a', secondary: '#5b6b82' },
    divider: '#e5eaf2',
  },
  typography: {
    fontFamily: '"Inter", "Noto Sans Tamil", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Latha", "Tamil MN", sans-serif',
    h3: { fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.3 },
    h4: { fontWeight: 800, letterSpacing: '-0.015em', lineHeight: 1.35 },
    h5: { fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.4 },
    h6: { fontWeight: 700, lineHeight: 1.45 },
    subtitle1: { fontWeight: 600, lineHeight: 1.45 },
    subtitle2: { fontWeight: 600, lineHeight: 1.45 },
    body1: { lineHeight: 1.65 },
    body2: { lineHeight: 1.6 },
    caption: { lineHeight: 1.5 },
    button: { textTransform: 'none', fontWeight: 600, lineHeight: 1.45 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          border: '1px solid #e5eaf2',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
        },
      },
    },
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiTextField: { defaultProps: { size: 'small' } },
    MuiSelect: { defaultProps: { size: 'small' } },
    MuiTableCell: {
      styleOverrides: {
        head: { fontWeight: 600, color: '#5b6b82', backgroundColor: '#f8fafc' },
      },
    },
  },
});
