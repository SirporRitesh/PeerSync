// components/UserAvatar.js — a user's picture or preset, falling back to initials on a colour
// picked from their id. The same everywhere, and updated live.
import React from 'react';
import { Avatar } from '@mui/material';
import { useProfile } from '../contexts/ProfileContext';
import { fileUrl } from '../utils/files';
import { AVATAR_PRESETS } from './avatarPresets';

const HUES = ['#4A67E0', '#0EA5E9', '#0D9488', '#7C3AED', '#DB2777', '#EA580C', '#16A34A', '#475569'];

export const initialsOf = (user) => {
  const name = (user?.fullName || user?.username || '?').trim();
  const parts = name.split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase() || '?';
};

const hueOf = (id = '') => HUES[[...String(id)].reduce((sum, c) => sum + c.charCodeAt(0), 0) % HUES.length];

export default function UserAvatar({ user, size = 32, sx, ...rest }) {
  const profile = useProfile(user);
  const id = profile?._id || profile?.id;
  const avatar = profile?.avatar || '';
  const preset = AVATAR_PRESETS[avatar.replace('preset:', '')];
  return (
    <Avatar
      alt={profile?.fullName || profile?.username}
      src={avatar.startsWith('/uploads/') ? fileUrl(avatar) : undefined}
      data-user={id}
      data-avatar={avatar}
      sx={{
        width: size,
        height: size,
        fontSize: size * (preset ? 0.55 : 0.4),
        bgcolor: preset ? preset.color : hueOf(id),
        color: '#FFFFFF',
        ...sx,
      }}
      {...rest}
    >
      {preset ? preset.emoji : initialsOf(profile)}
    </Avatar>
  );
}
