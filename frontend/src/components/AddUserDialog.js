// src/components/AddUserDialog.js — add someone by username or email, or share the invite code
import React from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import { fonts } from '../theme/tokens';

function AddUserDialog({ open, onClose, onSubmit, loading, value, onChange, workspaceName, inviteCode, onCopyInviteCode }) {
  const handleSubmit = (e) => {
    e.preventDefault();
    if (value?.trim() && !loading) onSubmit();
  };

  return (
    <Dialog open={Boolean(open)} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ pb: 0.5 }}>Invite people to {workspaceName}</DialogTitle>
      <Box component="form" onSubmit={handleSubmit}>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Add an existing PeerSync user right away, or share the invite code so they can join.
          </Typography>
          <TextField
            id="user-identifier"
            label="Username or email"
            fullWidth
            autoFocus
            size="small"
            value={value || ''}
            onChange={onChange}
            disabled={loading}
          />
          {inviteCode && (
            <>
              <Divider sx={{ my: 2.5, fontSize: '0.75rem', color: 'text.secondary' }}>or share</Divider>
              <TextField
                label="Invite code"
                value={inviteCode}
                fullWidth
                size="small"
                InputProps={{
                  readOnly: true,
                  sx: { fontFamily: fonts.mono, letterSpacing: '0.08em' },
                  endAdornment: (
                    <InputAdornment position="end">
                      <Tooltip title="Copy invite code">
                        <IconButton edge="end" size="small" onClick={() => onCopyInviteCode(inviteCode)} aria-label="Copy invite code">
                          <ContentCopyRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </InputAdornment>
                  ),
                }}
              />
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={loading} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={!value?.trim() || loading}>
            {loading ? 'Adding…' : 'Add to workspace'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export default AddUserDialog;
