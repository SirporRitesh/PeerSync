// components/messages/tokens.js — the small visual vocabulary shared by M4's message surfaces.
// Each value is a CSS variable from theme/tokens.js, so light and dark mode both just work.
import { v } from '../../theme/tokens';

export const ink = v('text');
export const muted = v('textMuted');
export const hairline = v('border');
export const accent = v('primary');
export const accentTint = v('tint');
export const accentTintStrong = v('tintStrong');
export const rowHover = v('rowHover');
export const surface = v('surfaceRaised');
export const selfMention = { bg: v('selfMentionBg'), fg: v('selfMentionFg') }; // "you were mentioned" reads warmer than other pills
export const floatingShadow = v('shadow');
export const highlight = v('highlight');

export const REACTION_EMOJIS = ['👍', '❤️', '😂', '🎉', '👀', '🚀']; // must match the server's list

// Motion that answers an action: short, and off for people who ask for less
export const reducedMotion = '@media (prefers-reduced-motion: reduce)';
