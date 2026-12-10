import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material';
import * as api from '../services/api';
import { useChat } from '../contexts/ChatContext';
import { useNotifier } from '../contexts/NotificationContext';

const MODES = {
  create: {
    title: 'Create a workspace',
    label: 'Workspace name',
    submit: 'Create',
    request: api.createWorkspace,
    otherMode: 'join',
    otherLabel: 'Join with a code instead',
  },
  join: {
    title: 'Join a workspace',
    label: 'Invite code',
    submit: 'Join',
    request: api.joinWorkspace,
    otherMode: 'create',
    otherLabel: 'Create one instead',
  },
};

// Opened from anywhere with setWorkspaceDialog('create' | 'join')
export default function WorkspaceDialog() {
  const { workspaceDialog, setWorkspaceDialog, enterWorkspace } = useChat();
  const showNotification = useNotifier();
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setValue('');
    setError(null);
  }, [workspaceDialog]);

  if (!workspaceDialog) return null;
  const mode = MODES[workspaceDialog];

  const close = () => {
    if (!submitting) setWorkspaceDialog(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!value.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const { workspace } = await mode.request(value.trim());
      await enterWorkspace(workspace._id);
      setWorkspaceDialog(null);
      showNotification(`Welcome to ${workspace.name}!`, 'success');
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onClose={close} fullWidth maxWidth="xs">
      <form onSubmit={handleSubmit}>
        <DialogTitle>{mode.title}</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
          <TextField
            key={workspaceDialog} // focuses again when switching between create and join
            id="workspace-dialog-input"
            label={mode.label}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
            fullWidth
            margin="dense"
            autoComplete="off"
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setWorkspaceDialog(mode.otherMode)}
            disabled={submitting}
            sx={{ mr: 'auto', textTransform: 'none' }}
          >
            {mode.otherLabel}
          </Button>
          <Button onClick={close} disabled={submitting}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!value.trim() || submitting}>
            {mode.submit}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
