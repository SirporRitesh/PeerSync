// components/UserMenu.js — your avatar in the top bar: who you are, and Log out
import React, { useState } from 'react';
import { Box, Chip, Divider, IconButton, ListItemIcon, Menu, MenuItem, Tooltip, Typography } from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import { useAuth } from '../contexts/AuthContext';
import UserAvatar from './UserAvatar';

export default function UserMenu() {
  const { user, logoutUser } = useAuth();
  const [anchor, setAnchor] = useState(null);
  if (!user) return null;

  return (
    <>
      <Tooltip title="Account">
        <IconButton size="small" onClick={(e) => setAnchor(e.currentTarget)} data-testid="user-menu-button" aria-label="Account menu">
          <UserAvatar user={user} size={28} />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{ sx: { minWidth: 220, mt: 0.5 } }}
      >
        <Box sx={{ px: 2, py: 1.25, display: 'flex', gap: 1.25, alignItems: 'center' }}>
          <UserAvatar user={user} size={36} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" noWrap>{user.fullName || user.username}</Typography>
            <Typography variant="caption" color="text.secondary" noWrap>@{user.username}</Typography>
          </Box>
        </Box>
        <Divider />
        <MenuItem disabled>
          <ListItemIcon><PersonOutlineIcon fontSize="small" /></ListItemIcon>
          Profile
          <Chip label="Soon" size="small" sx={{ ml: 'auto', height: 18, fontSize: '0.65rem' }} />
        </MenuItem>
        <MenuItem onClick={() => { setAnchor(null); logoutUser(); }}>
          <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>
          Log out
        </MenuItem>
      </Menu>
    </>
  );
}
