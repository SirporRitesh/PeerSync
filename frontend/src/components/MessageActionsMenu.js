// frontend/src/components/MessageActionsMenu.js — the "More actions" menu on a message.
import React from 'react';
import { Menu, MenuItem, ListItemIcon, Typography, Divider } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PushPinIcon from '@mui/icons-material/PushPin';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { floatingShadow, hairline } from './messages/tokens';

export default function MessageActionsMenu({
  anchorEl,
  open,
  onClose,
  message,
  isStarred,
  isPinned,
  canPin,
  canEdit,
  canDelete,
  onToggleStar,
  onTogglePin,
  onEdit,
  onDelete,
  onCopy,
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
          minWidth: 200,
          borderRadius: '8px',
          border: `1px solid ${hairline}`,
          boxShadow: floatingShadow,
          mt: 0.5,
          '& .MuiMenuItem-root': { fontSize: '0.88rem', py: 0.75 },
        },
      }}
      transformOrigin={{ horizontal: 'right', vertical: 'top' }}
      anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
    >
      <MenuItem onClick={onCopy}>
        <ListItemIcon><ContentCopyIcon fontSize="small" /></ListItemIcon>
        <Typography variant="inherit">Copy text</Typography>
      </MenuItem>
      {canEdit && (
        <MenuItem onClick={onEdit}>
          <ListItemIcon><EditOutlinedIcon fontSize="small" /></ListItemIcon>
          <Typography variant="inherit">Edit message</Typography>
        </MenuItem>
      )}
      <MenuItem onClick={onToggleStar}>
        <ListItemIcon>
          {isStarred ? <StarIcon fontSize="small" color="warning" /> : <StarBorderIcon fontSize="small" />}
        </ListItemIcon>
        <Typography variant="inherit">{isStarred ? 'Unstar' : 'Star'} message</Typography>
      </MenuItem>
      {canPin && (
        <MenuItem onClick={onTogglePin}>
          <ListItemIcon>
            {isPinned ? <PushPinIcon fontSize="small" color="primary" /> : <PushPinOutlinedIcon fontSize="small" />}
          </ListItemIcon>
          <Typography variant="inherit">{isPinned ? 'Unpin' : 'Pin'} message</Typography>
        </MenuItem>
      )}
      {canDelete && <Divider sx={{ my: 0.5 }} />}
      {canDelete && (
        <MenuItem onClick={onDelete} sx={{ color: 'error.main' }}>
          <ListItemIcon><DeleteOutlineIcon fontSize="small" color="error" /></ListItemIcon>
          <Typography variant="inherit">Delete message</Typography>
        </MenuItem>
      )}
    </Menu>
  );
}
