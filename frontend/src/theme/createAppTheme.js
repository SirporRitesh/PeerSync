// theme/createAppTheme.js — builds the MUI theme for one colour mode from tokens.js
import { alpha, createTheme } from '@mui/material/styles';
import { cssVars, ease, fonts, tokens } from './tokens';

const CHEVRON = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12"><path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="#0B1D3A" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
)}")`;

export const createAppTheme = (mode = 'light') => {
  const t = tokens[mode];

  return createTheme({
    palette: {
      mode,
      primary: { main: t.primary, dark: t.primaryHover, contrastText: mode === 'dark' ? '#070D19' : '#FFFFFF' },
      secondary: { main: t.accent, contrastText: '#0B1D3A' },
      success: { main: t.success },
      error: { main: t.danger },
      background: { default: t.bg, paper: t.surfaceRaised },
      text: { primary: t.text, secondary: t.textMuted },
      divider: t.border,
      sidebar: {
        bg: t.sidebar,
        text: t.sidebarText,
        textMuted: t.sidebarTextMuted,
        active: t.sidebarActive,
        hover: t.sidebarHover,
        border: 'rgba(255, 255, 255, 0.08)',
      },
      brand: { main: t.brand },
      surface: { main: t.surface },
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: fonts.sans,
      mono: fonts.mono,
      h5: { fontWeight: 700, letterSpacing: '-0.02em' },
      h6: { fontSize: '1.05rem', fontWeight: 700, letterSpacing: '-0.01em' },
      subtitle1: { fontSize: '0.95rem', fontWeight: 600 },
      subtitle2: { fontSize: '0.9rem', lineHeight: 1.4 },
      body1: { fontSize: '0.95rem' },
      body2: { fontSize: '0.9rem' },
      caption: { fontSize: '0.75rem' },
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: '-0.005em' },
    },
    transitions: { easing: { easeInOut: ease, easeOut: ease } },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': { ...cssVars(mode), colorScheme: mode },
          body: {
            backgroundColor: t.bg,
            '&::-webkit-scrollbar, & *::-webkit-scrollbar': { width: 8, height: 8 },
            '&::-webkit-scrollbar-thumb, & *::-webkit-scrollbar-thumb': {
              backgroundColor: alpha(mode === 'dark' ? '#8A9BB8' : '#51607A', 0.35),
              borderRadius: 8,
            },
          },
          'code, kbd, pre': { fontFamily: fonts.mono },
        },
      },
      MuiList: { styleOverrides: { root: { paddingTop: 4, paddingBottom: 4 } } },
      MuiListItem: { styleOverrides: { dense: { paddingTop: 2, paddingBottom: 2 } } },
      MuiListItemIcon: { styleOverrides: { root: { minWidth: 30, color: 'inherit' } } },
      MuiBadge: {
        styleOverrides: {
          badge: { height: 18, minWidth: 18, fontSize: '0.7rem', fontWeight: 700, padding: '0 5px' },
        },
      },
      MuiAvatar: { styleOverrides: { root: { width: 32, height: 32, fontSize: '0.85rem', fontWeight: 600 } } },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 10 } } },
      MuiInputBase: { styleOverrides: { root: { fontSize: '0.95rem' } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiMenu: {
        styleOverrides: { paper: { border: `1px solid ${t.border}`, boxShadow: t.shadow } },
      },
      MuiDialog: {
        styleOverrides: { paper: { borderRadius: 16, border: `1px solid ${t.border}` } },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: { backgroundColor: mode === 'dark' ? '#E6EDF7' : '#0B1D3A', color: mode === 'dark' ? '#0B1D3A' : '#FFFFFF', fontSize: '0.75rem', borderRadius: 6 },
        },
      },
      MuiLink: {
        styleOverrides: { root: { color: t.primary, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } } },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 999, paddingInline: 18 },
          outlined: { borderColor: t.border },
          // PeerSync's signature: a glowing dot that grows into an arrow on hover
          containedPrimary: {
            position: 'relative',
            paddingRight: 40,
            '&::after': {
              content: '""',
              position: 'absolute',
              right: 14,
              top: '50%',
              width: 8,
              height: 8,
              marginTop: -4,
              borderRadius: 999,
              backgroundColor: '#2FE0D0',
              backgroundImage: CHEVRON,
              backgroundSize: '0 0',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              boxShadow: '0 0 8px rgba(47, 224, 208, 0.7)',
              transition: `all 400ms ${ease}`,
            },
            '&:hover::after, &.Mui-focusVisible::after': {
              width: 24,
              height: 24,
              marginTop: -12,
              right: 6,
              backgroundSize: '12px 12px',
              boxShadow: 'none',
            },
            '&.Mui-disabled::after': { opacity: 0.4, boxShadow: 'none' },
            '@media (prefers-reduced-motion: reduce)': { '&::after': { transition: 'none' } },
          },
        },
      },
    },
  });
};
