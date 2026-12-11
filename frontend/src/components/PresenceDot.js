import React from 'react';
import { Box } from '@mui/material';

export default function PresenceDot({ isOnline, sx }) {
  const label = isOnline ? 'Online' : 'Offline';
  return (
    <Box
      component="span"
      role="img"
      aria-label={label}
      title={label}
      sx={{
        display: 'inline-block',
        flexShrink: 0,
        width: 8,
        height: 8,
        borderRadius: '50%',
        bgcolor: isOnline ? 'success.main' : 'grey.600',
        // A soft ring breathes around people who are online
        animation: isOnline ? 'presence-pulse 2.4s ease-out infinite' : 'none',
        '@keyframes presence-pulse': {
          '0%': { boxShadow: '0 0 0 0 rgba(34, 197, 94, 0.45)' },
          '70%, 100%': { boxShadow: '0 0 0 5px rgba(34, 197, 94, 0)' },
        },
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
        ...sx,
      }}
    />
  );
}
