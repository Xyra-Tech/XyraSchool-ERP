import { createTheme } from '@mui/material/styles';

const AZURE = '#0284c7';
const INK = '#0f172a';
const MUTED = '#475569';
const LINE = '#e2e8f0';
const SOFT_SHADOW = '0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.03)';
const RAISED_SHADOW = '0 10px 24px -12px rgba(15, 23, 42, 0.22)';

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: AZURE, // XyraTech Portal Azure
      light: '#38bdf8',
      dark: '#0369a1',
    },
    secondary: {
      main: '#10b981', // Emerald
      light: '#34d399',
      dark: '#059669',
    },
    success: { main: '#059669', light: '#34d399', dark: '#065f46' },
    warning: { main: '#d97706', light: '#fbbf24', dark: '#92400e' },
    error: { main: '#dc2626', light: '#f87171', dark: '#991b1b' },
    info: { main: '#0284c7', light: '#38bdf8', dark: '#0369a1' },
    background: {
      default: '#f8fafc',
      paper: '#ffffff',
    },
    text: {
      primary: INK,
      secondary: MUTED,
    },
    divider: LINE,
    action: {
      hover: 'rgba(2, 132, 199, 0.06)',
      selected: 'rgba(2, 132, 199, 0.1)',
    },
  },
  typography: {
    fontFamily: '"Inter", "Noto Sans Tamil", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Latha", "Tamil MN", sans-serif',
    h1: { fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.25 },
    h2: { fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.28 },
    h3: { fontWeight: 800, letterSpacing: '-0.015em', lineHeight: 1.3 },
    h4: { fontWeight: 700, letterSpacing: '-0.015em', lineHeight: 1.35 },
    h5: { fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.4 },
    h6: { fontWeight: 700, letterSpacing: '-0.005em', lineHeight: 1.45 },
    subtitle1: { fontWeight: 600, lineHeight: 1.45 },
    subtitle2: { fontWeight: 600, lineHeight: 1.45 },
    body1: { lineHeight: 1.65 },
    body2: { lineHeight: 1.6 },
    caption: { lineHeight: 1.5 },
    button: {
      textTransform: 'none',
      fontWeight: 600,
      letterSpacing: 0,
      lineHeight: 1.45,
    },
  },
  shape: {
    borderRadius: 10,
  },
  components: {
    // ------------------------------------------------------------------------
    // Global baseline: typography rendering, scrollbars, focus rings, motion
    // ------------------------------------------------------------------------
    MuiCssBaseline: {
      styleOverrides: {
        html: {
          WebkitTextSizeAdjust: '100%',
          scrollBehavior: 'smooth',
        },
        body: {
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
          textRendering: 'optimizeLegibility',
          backgroundColor: '#f8fafc',
          minHeight: '100%',
        },
        '#root': { minHeight: '100vh' },
        '::selection': { backgroundColor: 'rgba(2, 132, 199, 0.16)', color: INK },
        '*': { scrollbarWidth: 'thin', scrollbarColor: '#cbd5e1 transparent' },
        '*::-webkit-scrollbar': { width: 10, height: 10 },
        '*::-webkit-scrollbar-track': { backgroundColor: 'transparent' },
        '*::-webkit-scrollbar-thumb': {
          backgroundColor: '#cbd5e1',
          borderRadius: 999,
          border: '2px solid transparent',
          backgroundClip: 'content-box',
        },
        '*::-webkit-scrollbar-thumb:hover': { backgroundColor: '#94a3b8' },
        // Keyboard-only focus ring for non-input interactive elements.
        'a, button, [role="button"], summary, [tabindex]:not([tabindex="-1"])': {
          '&:focus-visible': {
            outline: `2px solid ${AZURE}`,
            outlineOffset: 2,
          },
        },
        '@media (prefers-reduced-motion: reduce)': {
          html: { scrollBehavior: 'auto' },
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            animationIterationCount: '1 !important',
            transitionDuration: '0.01ms !important',
            scrollBehavior: 'auto !important',
          },
        },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          border: `1px solid ${LINE}`,
          backgroundColor: '#ffffff',
          boxShadow: SOFT_SHADOW,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: { borderRadius: 12 },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 8,
          lineHeight: 1.45,
          whiteSpace: 'normal',
          textAlign: 'center',
          '&:focus-visible': { outline: `2px solid ${AZURE}`, outlineOffset: 2 },
        },
        containedPrimary: {
          boxShadow: '0 6px 14px -8px rgba(2, 132, 199, 0.75)',
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          transition: 'background-color 0.15s ease, color 0.15s ease',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: 600,
          height: 'auto',
          minHeight: 26,
          maxWidth: '100%',
        },
        sizeSmall: { minHeight: 24, height: 'auto' },
        label: {
          paddingTop: 2,
          paddingBottom: 2,
          lineHeight: 1.4,
          whiteSpace: 'normal',
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: '#ffffff',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: LINE },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#b6c2d2' },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderWidth: 2,
            borderColor: AZURE,
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: LINE, lineHeight: 1.55 },
        head: {
          fontWeight: 600,
          color: MUTED,
          fontSize: '0.74rem',
          letterSpacing: '0.03em',
          textTransform: 'uppercase',
          backgroundColor: '#f8fafc',
          lineHeight: 1.45,
          whiteSpace: 'normal',
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          transition: 'background-color 0.12s ease',
          '&.MuiTableRow-hover:hover': { backgroundColor: 'rgba(2, 132, 199, 0.04)' },
        },
      },
    },
    MuiTooltip: {
      defaultProps: { arrow: true },
      styleOverrides: {
        tooltip: {
          backgroundColor: INK,
          fontSize: '0.74rem',
          fontWeight: 500,
          borderRadius: 8,
          padding: '6px 10px',
        },
        arrow: { color: INK },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 10, alignItems: 'center' },
        standardError: { backgroundColor: '#fef2f2', color: '#991b1b' },
        standardWarning: { backgroundColor: '#fffbeb', color: '#92400e' },
        standardSuccess: { backgroundColor: '#ecfdf5', color: '#065f46' },
        standardInfo: { backgroundColor: '#eff6ff', color: '#1e40af' },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: 14, boxShadow: RAISED_SHADOW },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: { borderRadius: 10, border: `1px solid ${LINE}`, boxShadow: RAISED_SHADOW },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: { fontSize: '1.05rem', fontWeight: 700, paddingBottom: 8 },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { height: 8, borderRadius: 999, backgroundColor: '#e2e8f0' },
        bar: { borderRadius: 999 },
      },
    },
    MuiLink: {
      defaultProps: { underline: 'hover' },
      styleOverrides: {
        root: { fontWeight: 600, textUnderlineOffset: '2px' },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: { transition: 'background-color 0.12s ease, color 0.12s ease' },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: { height: 3, borderRadius: '3px 3px 0 0' },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 600, minHeight: 44, lineHeight: 1.45, whiteSpace: 'normal' },
      },
    },
    MuiSkeleton: {
      styleOverrides: {
        root: { backgroundColor: 'rgba(15, 23, 42, 0.07)' },
      },
    },
  },
});
