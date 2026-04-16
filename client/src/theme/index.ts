import { createTheme, type ThemeOptions } from '@mui/material/styles';

const sharedTypography: ThemeOptions['typography'] = {
  fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
  h1: { fontWeight: 700, fontSize: '2.25rem', lineHeight: 1.2 },
  h2: { fontWeight: 700, fontSize: '1.875rem', lineHeight: 1.25 },
  h3: { fontWeight: 600, fontSize: '1.5rem', lineHeight: 1.3 },
  h4: { fontWeight: 600, fontSize: '1.25rem', lineHeight: 1.35 },
  h5: { fontWeight: 600, fontSize: '1.125rem', lineHeight: 1.4 },
  h6: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.5 },
  subtitle1: { fontWeight: 500, fontSize: '1rem' },
  subtitle2: { fontWeight: 500, fontSize: '0.875rem' },
  body1: { fontSize: '0.9375rem', lineHeight: 1.6 },
  body2: { fontSize: '0.875rem', lineHeight: 1.6 },
  button: { textTransform: 'none', fontWeight: 600 },
};

const sharedComponents: ThemeOptions['components'] = {
  MuiButton: {
    styleOverrides: {
      root: {
        borderRadius: 8,
        padding: '8px 20px',
        boxShadow: 'none',
        '&:hover': { boxShadow: 'none' },
      },
      sizeSmall: { padding: '6px 14px', fontSize: '0.8125rem' },
      sizeLarge: { padding: '10px 28px', fontSize: '1rem' },
    },
    defaultProps: {
      disableElevation: true,
    },
  },
  MuiCard: {
    styleOverrides: {
      root: {
        borderRadius: 12,
        boxShadow: '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.06)',
      },
    },
  },
  MuiCardHeader: {
    styleOverrides: {
      title: { fontWeight: 600, fontSize: '1rem' },
    },
  },
  MuiPaper: {
    styleOverrides: {
      root: { borderRadius: 12 },
      elevation1: { boxShadow: '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.06)' },
    },
  },
  MuiTextField: {
    defaultProps: { size: 'small' },
    styleOverrides: {
      root: {
        '& .MuiOutlinedInput-root': { borderRadius: 8 },
      },
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: { borderRadius: 8 },
    },
  },
  MuiSelect: {
    styleOverrides: {
      root: { borderRadius: 8 },
    },
  },
  MuiChip: {
    styleOverrides: {
      root: { borderRadius: 6, fontWeight: 500 },
    },
  },
  MuiTableHead: {
    styleOverrides: {
      root: {
        '& .MuiTableCell-head': {
          fontWeight: 600,
          fontSize: '0.8125rem',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        },
      },
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: { borderBottomColor: 'rgba(0,0,0,0.06)' },
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: { borderRadius: 16 },
    },
  },
  MuiTab: {
    styleOverrides: {
      root: { textTransform: 'none', fontWeight: 500, minHeight: 44 },
    },
  },
  MuiAvatar: {
    styleOverrides: {
      root: { fontWeight: 600 },
    },
  },
  MuiTooltip: {
    styleOverrides: {
      tooltip: { borderRadius: 6, fontSize: '0.75rem' },
    },
  },
};

const lightPalette: ThemeOptions['palette'] = {
  mode: 'light',
  primary: { main: '#2563eb', light: '#60a5fa', dark: '#1d4ed8', contrastText: '#fff' },
  secondary: { main: '#7c3aed', light: '#a78bfa', dark: '#5b21b6', contrastText: '#fff' },
  success: { main: '#16a34a', light: '#4ade80', dark: '#15803d' },
  warning: { main: '#d97706', light: '#fbbf24', dark: '#b45309' },
  error: { main: '#dc2626', light: '#f87171', dark: '#b91c1c' },
  info: { main: '#0891b2', light: '#22d3ee', dark: '#0e7490' },
  background: { default: '#f8fafc', paper: '#ffffff' },
  text: { primary: '#0f172a', secondary: '#475569' },
  divider: 'rgba(0,0,0,0.08)',
};

const darkPalette: ThemeOptions['palette'] = {
  mode: 'dark',
  primary: { main: '#3b82f6', light: '#60a5fa', dark: '#2563eb', contrastText: '#fff' },
  secondary: { main: '#8b5cf6', light: '#a78bfa', dark: '#7c3aed', contrastText: '#fff' },
  success: { main: '#22c55e', light: '#4ade80', dark: '#16a34a' },
  warning: { main: '#f59e0b', light: '#fbbf24', dark: '#d97706' },
  error: { main: '#ef4444', light: '#f87171', dark: '#dc2626' },
  info: { main: '#06b6d4', light: '#22d3ee', dark: '#0891b2' },
  background: { default: '#0f172a', paper: '#1e293b' },
  text: { primary: '#f1f5f9', secondary: '#94a3b8' },
  divider: 'rgba(255,255,255,0.08)',
};

export const lightTheme = createTheme({
  palette: lightPalette,
  typography: sharedTypography,
  components: sharedComponents,
  shape: { borderRadius: 8 },
});

export const darkTheme = createTheme({
  palette: darkPalette,
  typography: sharedTypography,
  components: {
    ...sharedComponents,
    MuiTableCell: {
      styleOverrides: {
        root: { borderBottomColor: 'rgba(255,255,255,0.06)' },
      },
    },
  },
  shape: { borderRadius: 8 },
});

export function createAppTheme(mode: 'light' | 'dark') {
  return mode === 'dark' ? darkTheme : lightTheme;
}

export default lightTheme;
