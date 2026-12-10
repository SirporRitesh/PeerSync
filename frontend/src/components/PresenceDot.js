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
        bgcolor: isOnline ? '#2ee59d' : 'grey.600',
        ...sx,
      }}
    />
  );
}
