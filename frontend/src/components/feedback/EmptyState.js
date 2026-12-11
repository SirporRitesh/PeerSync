// components/feedback/EmptyState.js — a calm, centred message for places with nothing in them yet
import React from 'react';
import { Box, Typography } from '@mui/material';
import { v } from '../../theme/tokens';

// Two overlapping speech bubbles in the brand colours
const Illustration = () => (
  <svg width="88" height="72" viewBox="0 0 88 72" fill="none" aria-hidden="true">
    <rect x="4" y="8" width="52" height="34" rx="12" fill={v('accentSoft')} />
    <path d="M16 42 12 52l14-10" fill={v('accentSoft')} />
    <rect x="30" y="24" width="54" height="34" rx="12" fill={v('surfaceRaised')} stroke={v('brand')} strokeWidth="2" />
    <path d="M72 58l4 10-14-10" fill={v('surfaceRaised')} stroke={v('brand')} strokeWidth="2" strokeLinejoin="round" />
    <circle cx="46" cy="41" r="3" fill={v('brand')} />
    <circle cx="57" cy="41" r="3" fill={v('brand')} opacity=".7" />
    <circle cx="68" cy="41" r="3" fill={v('brand')} opacity=".4" />
  </svg>
);

export default function EmptyState({ icon, title, body, action, compact = false, ...rest }) {
  return (
    <Box
      data-testid="empty-state"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 1,
        height: compact ? 'auto' : '100%',
        py: compact ? 4 : 6,
        px: 3,
      }}
      {...rest}
    >
      {!compact && <Box sx={{ mb: 1 }}>{icon || <Illustration />}</Box>}
      <Typography variant={compact ? 'subtitle1' : 'h6'} sx={{ maxWidth: 420 }}>{title}</Typography>
      {body && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 380 }}>
          {body}
        </Typography>
      )}
      {action && <Box sx={{ mt: 1.5 }}>{action}</Box>}
    </Box>
  );
}
