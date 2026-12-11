// An avatar with the person's online dot in its corner, for the sidebar
import React from 'react';
import { Box } from '@mui/material';
import PresenceDot from './PresenceDot';
import UserAvatar from './UserAvatar';

export default function PresenceAvatar({ user, isOnline, size = 22 }) {
  return (
    <Box component="span" sx={{ position: 'relative', display: 'inline-flex', flexShrink: 0, mr: 1 }}>
      <UserAvatar user={user} size={size} />
      <PresenceDot isOnline={isOnline} sx={{ position: 'absolute', right: -2, bottom: -1 }} />
    </Box>
  );
}
