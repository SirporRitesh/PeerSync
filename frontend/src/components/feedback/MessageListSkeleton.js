// components/feedback/MessageListSkeleton.js — placeholder rows while a conversation's first page loads
import React from 'react';
import { Box, Skeleton } from '@mui/material';

const WIDTHS = ['72%', '48%', '86%', '38%', '64%', '54%', '78%', '44%'];

export default function MessageListSkeleton({ rows = 6 }) {
  return (
    <Box role="status" aria-label="Loading messages" data-testid="message-skeleton" sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, py: 1 }}>
      {Array.from({ length: rows }, (_, i) => (
        <Box key={i} sx={{ display: 'flex', gap: 1.5 }}>
          <Skeleton variant="rounded" animation="wave" width={36} height={36} sx={{ borderRadius: '10px', flexShrink: 0 }} />
          <Box sx={{ flex: 1 }}>
            <Skeleton animation="wave" width={i % 3 === 0 ? 140 : 110} height={18} />
            <Skeleton animation="wave" width={WIDTHS[i % WIDTHS.length]} height={18} />
            {i % 2 === 0 && <Skeleton animation="wave" width="32%" height={18} />}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
