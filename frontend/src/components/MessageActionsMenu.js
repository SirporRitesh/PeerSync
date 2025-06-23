// frontend/src/components/MessageActionsMenu.js
import React from 'react';
import { Menu, MenuItem, ListItemIcon, Typography } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import ForwardToInboxIcon from '@mui/icons-material/ForwardToInbox'; // Example for Forward
import PushPinIcon from '@mui/icons-material/PushPin';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';

export default function MessageActionsMenu({
  anchorEl,
  open,
  onClose,
  message, // The full message object
  isStarred,
  isPinned,
  canPin,
  canDelete,
  onToggleStar,
  onTogglePin,
  onDelete,
  onCopy,
  onForward
}) {
  if (!message) return null;

  return (
    <Menu
      anchorEl={anchorEl}
      open={open}
      onClose={onClose}
      PaperProps={{
        elevation: 0,
        sx: {
          overflow: 'visible',
          filter: 'drop-shadow(0px 2px 8px rgba(0,0,0,0.32))',
          mt: 0.5, // Adjust spacing from anchor
          '& .MuiAvatar-root': { width: 32, height: 32, ml: -0.5, mr: 1, },
          '&:before': { /* Optional: Arrow pointing to anchor */ },
        },
      }}
      transformOrigin={{ horizontal: 'right', vertical: 'top' }}
      anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
    >
      <MenuItem onClick={onCopy}>
        <ListItemIcon><ContentCopyIcon fontSize="small" /></ListItemIcon>
        <Typography variant="inherit">Copy Message</Typography>
      </MenuItem>
      <MenuItem onClick={onForward}>
        <ListItemIcon><ForwardToInboxIcon fontSize="small" /></ListItemIcon>
        <Typography variant="inherit">Forward Message</Typography>
      </MenuItem>
      <MenuItem onClick={onToggleStar}>
        <ListItemIcon>
          {isStarred ? <StarIcon fontSize="small" color="warning" /> : <StarBorderIcon fontSize="small" />}
        </ListItemIcon>
        <Typography variant="inherit">{isStarred ? 'Unstar' : 'Star'} Message</Typography>
      </MenuItem>

      {/* Conditional Pin Option */}
      {canPin && (
        <MenuItem onClick={onTogglePin}>
          <ListItemIcon>
            {isPinned ? <PushPinIcon fontSize="small" color="primary" /> : <PushPinOutlinedIcon fontSize="small" />}
          </ListItemIcon>
          <Typography variant="inherit">{isPinned ? 'Unpin' : 'Pin'} Message</Typography>
        </MenuItem>
      )}

      {/* Conditional Delete Option */}
      {canDelete && (
        <MenuItem onClick={onDelete} sx={{ color: 'error.main' }}>
          <ListItemIcon><DeleteOutlineIcon fontSize="small" color="error" /></ListItemIcon>
          <Typography variant="inherit">Delete Message</Typography>
        </MenuItem>
      )}
    </Menu>
  );
}