// Shown in place of the chat when the user doesn't belong to any workspace yet
// (for example after reloading during signup's workspace step)
import React, { useState } from 'react';
import { Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import useWorkspaceSetup from '../hooks/useWorkspaceSetup';
import EmptyState from './feedback/EmptyState';
import { fonts } from '../theme/tokens';

const Option = ({ title, body, children, onSubmit }) => (
  <Paper component="form" onSubmit={onSubmit} variant="outlined" sx={{ p: 2.5, flex: 1, borderRadius: 3, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
    <Box>
      <Typography variant="subtitle1">{title}</Typography>
      <Typography variant="body2" color="text.secondary">{body}</Typography>
    </Box>
    {children}
  </Paper>
);

export default function NoWorkspace() {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const { busy, error, create, join } = useWorkspaceSetup();

  return (
    <Stack alignItems="center" justifyContent="center" sx={{ height: '100%', p: 2, overflowY: 'auto' }}>
      <EmptyState compact title="You’re not in a workspace yet" body="Create one for your team, or join with an invite code." />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ width: '100%', maxWidth: 640 }}>
        <Option
          title="Create a workspace"
          body="You’ll be its admin."
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim() && !busy) create(name);
          }}
        >
          <TextField size="small" label="Workspace name" name="workspaceName" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" variant="contained" disabled={!name.trim() || !!busy}>
            {busy === 'create' ? 'Creating…' : 'Create workspace'}
          </Button>
        </Option>
        <Option
          title="Join with invite code"
          body="Ask a teammate for the code."
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim() && !busy) join(code);
          }}
        >
          <TextField
            size="small"
            label="Invite code"
            name="inviteCode"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputProps={{ style: { fontFamily: fonts.mono, textTransform: 'uppercase', letterSpacing: '0.08em' } }}
          />
          <Button type="submit" variant="outlined" disabled={!code.trim() || !!busy}>
            {busy === 'join' ? 'Joining…' : 'Join workspace'}
          </Button>
        </Option>
      </Stack>
      {error && (
        <Typography role="alert" color="error" variant="body2" sx={{ mt: 2 }}>
          {error}
        </Typography>
      )}
    </Stack>
  );
}
