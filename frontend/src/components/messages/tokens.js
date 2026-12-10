// components/messages/tokens.js — the small visual vocabulary shared by M4's message surfaces.
// Built on the app's current palette; the full rebrand is M5's job.
export const ink = '#1d1c1d';
export const muted = '#6b6870';
export const hairline = '#e6e3ea';
export const accent = '#511281';
export const accentTint = 'rgba(81, 18, 129, 0.08)';
export const accentTintStrong = 'rgba(81, 18, 129, 0.16)';
export const rowHover = '#f7f5f9';
export const selfMention = { bg: '#fff1c7', fg: '#7a4d00' }; // "you were mentioned" reads warmer than other pills
export const floatingShadow = '0 1px 2px rgba(29, 28, 29, 0.08), 0 6px 16px -6px rgba(29, 28, 29, 0.22)';
export const highlight = 'rgba(255, 214, 0, 0.35)';

export const REACTION_EMOJIS = ['👍', '❤️', '😂', '🎉', '👀', '🚀']; // must match the server's list

// Motion that answers an action: short, and off for people who ask for less
export const reducedMotion = '@media (prefers-reduced-motion: reduce)';
