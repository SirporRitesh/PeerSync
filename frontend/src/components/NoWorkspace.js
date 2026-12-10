import React from 'react';
import { Button, Stack, Typography } from '@mui/material';
import { useChat } from '../contexts/ChatContext';

// Shown in place of the chat when the user doesn't belong to any workspace
export default function NoWorkspace() {
  const { setWorkspaceDialog } = useChat();
  return (
    <Stack spacing={2} alignItems="center" justifyContent="center" sx={{ height: '100%', p: 2 }}>
      <Typography variant="h6">You’re not in a workspace yet</Typography>
      <Typography color="text.secondary">
        Create one, or join your team with an invite code.
      </Typography>
      <Stack direction="row" spacing={2}>
        <Button variant="contained" onClick={() => setWorkspaceDialog('create')}>
          Create workspace
        </Button>
        <Button variant="outlined" onClick={() => setWorkspaceDialog('join')}>
          Join workspace
        </Button>
      </Stack>
    </Stack>
  );
}
