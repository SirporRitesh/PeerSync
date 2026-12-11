// theme/tokens.js — PeerSync's palette, the single source of truth for both modes.
// Contrast-checked: primary text/buttons pass WCAG AA; brand #5B7CF0 is for large type and glows only.
export const tokens = {
  light: {
    bg: '#FFFFFF',
    surface: '#F8FAFC',
    surfaceRaised: '#FFFFFF',
    sidebar: '#0B1D3A',
    sidebarText: '#C9D4E8',
    sidebarTextMuted: '#8A9BB8',
    sidebarActive: 'rgba(91, 124, 240, 0.28)',
    sidebarHover: 'rgba(255, 255, 255, 0.06)',
    text: '#0B1D3A',
    textMuted: '#51607A',
    brand: '#5B7CF0',
    primary: '#4A67E0',
    primaryHover: '#3F5BD6',
    accent: '#38BDF8',
    accentSoft: '#E0F2FE',
    border: '#E2E8F0',
    success: '#16A34A',
    danger: '#DC2626',
    mentionBg: '#E0F2FE',
    rowHover: '#F8FAFC',
    tint: 'rgba(74, 103, 224, 0.08)',
    tintStrong: 'rgba(74, 103, 224, 0.16)',
    selfMentionBg: '#FEF3C7',
    selfMentionFg: '#854D0E',
    highlight: 'rgba(56, 189, 248, 0.28)',
    shadow: '0 1px 2px rgba(11, 29, 58, 0.06), 0 8px 20px -8px rgba(11, 29, 58, 0.22)',
  },
  dark: {
    bg: '#070D19',
    surface: '#0E172A',
    surfaceRaised: '#15213A',
    sidebar: '#070D19',
    sidebarText: '#C9D4E8',
    sidebarTextMuted: '#8A9BB8',
    sidebarActive: 'rgba(124, 150, 245, 0.22)',
    sidebarHover: 'rgba(255, 255, 255, 0.05)',
    text: '#E6EDF7',
    textMuted: '#8A9BB8',
    brand: '#7C96F5',
    primary: '#7C96F5',
    primaryHover: '#93A9F8',
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.12)',
    border: 'rgba(148, 163, 184, 0.14)',
    success: '#22C55E',
    danger: '#F87171',
    mentionBg: 'rgba(56, 189, 248, 0.14)',
    rowHover: 'rgba(148, 163, 184, 0.06)',
    tint: 'rgba(124, 150, 245, 0.14)',
    tintStrong: 'rgba(124, 150, 245, 0.26)',
    selfMentionBg: 'rgba(250, 204, 21, 0.16)',
    selfMentionFg: '#FDE68A',
    highlight: 'rgba(56, 189, 248, 0.22)',
    shadow: '0 1px 2px rgba(0, 0, 0, 0.4), 0 10px 24px -10px rgba(0, 0, 0, 0.7)',
  },
  landing: {
    bowlCore: '#8FD5F1',
    bowlRim: '#D2DAFF',
    dot: '#2FE0D0',
    panel: '#0B1D3A',
    ink: '#0B1D3A',
    revealAccent: '#3F7CFF',
  },
};

export const fonts = {
  sans: '"Plus Jakarta Sans Variable", system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: '"JetBrains Mono Variable", ui-monospace, "Cascadia Code", Menlo, monospace',
};

export const ease = 'cubic-bezier(.22,.7,.2,1)';

// CSS custom properties: `--ps-<kebab-key>` for every token of the active mode
const kebab = (key) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
export const cssVars = (mode) =>
  Object.fromEntries(Object.entries(tokens[mode]).map(([key, value]) => [`--ps-${kebab(key)}`, value]));
export const v = (key) => `var(--ps-${kebab(key)})`;
