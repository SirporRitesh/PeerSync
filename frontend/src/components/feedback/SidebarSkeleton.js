// components/feedback/SidebarSkeleton.js — placeholder rows for the sidebar's lists while they load
import React from 'react';
import { Box, Skeleton } from '@mui/material';

export default function SidebarSkeleton({ rows = 4 }) {
  return (
    <Box role="status" aria-label="Loading" sx={{ px: 3, py: 0.5 }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton
          key={i}
          animation="wave"
          height={22}
          width={`${[70, 55, 80, 62][i % 4]}%`}
          sx={{ bgcolor: 'rgba(255, 255, 255, 0.08)' }}
        />
      ))}
    </Box>
  );
}
