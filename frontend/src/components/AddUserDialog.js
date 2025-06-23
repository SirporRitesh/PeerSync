// src/components/AddUserDialog.js
import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  DialogActions,
  Button,
} from '@mui/material';

function AddUserDialog({
  openAddUserDialog,
  handleCloseAddUserDialog,
  selectedWorkspace,
  inviteUserIdentifier,
  addUserLoading,
  handleAddUserSubmit,
  setInviteUserIdentifier,
}) {
  return (
    <Dialog open={openAddUserDialog} onClose={handleCloseAddUserDialog}>
      <DialogTitle>Add User to {selectedWorkspace?.name}</DialogTitle>
      <DialogContent>
        <TextField
          id="user-identifier"
          label="Username or Email"
          type="text"
          variant="standard"
          fullWidth
          autoFocus
          margin="dense"
          value={inviteUserIdentifier}
          onChange={(e) => setInviteUserIdentifier(e.target.value)}
          disabled={addUserLoading}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={handleCloseAddUserDialog} disabled={addUserLoading}>
          Cancel
        </Button>
        <Button
          onClick={handleAddUserSubmit}
          disabled={!inviteUserIdentifier?.trim() || addUserLoading}
        >
          {addUserLoading ? 'Adding...' : 'Add User'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default AddUserDialog;