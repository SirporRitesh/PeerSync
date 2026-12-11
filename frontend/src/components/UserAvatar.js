// components/UserAvatar.js — initials on a colour picked from the user's id, the same everywhere
import React from 'react';
import { Avatar } from '@mui/material';

const HUES = ['#4A67E0', '#0EA5E9', '#0D9488', '#7C3AED', '#DB2777', '#EA580C', '#16A34A', '#475569'];

export const initialsOf = (user) => {
  const name = (user?.fullName || user?.username || '?').trim();
  const parts = name.split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase() || '?';
};

const hueOf = (id = '') => HUES[[...String(id)].reduce((sum, c) => sum + c.charCodeAt(0), 0) % HUES.length];

export default function UserAvatar({ user, size = 32, sx, ...rest }) {
  return (
    <Avatar
      alt={user?.fullName || user?.username}
      sx={{ width: size, height: size, fontSize: size * 0.4, bgcolor: hueOf(user?._id || user?.id), color: '#FFFFFF', ...sx }}
      {...rest}
    >
      {initialsOf(user)}
    </Avatar>
  );
}
