// hooks/useWorkspaceSetup.js — create or join a first workspace, then open it.
// Shared by the landing page's workspace step and the in-app NoWorkspace screen.
import { useState } from 'react';
import * as api from '../services/api';
import { useChat } from '../contexts/ChatContext';

export default function useWorkspaceSetup(onDone) {
  const { fetchInitialWorkspaces } = useChat();
  const [busy, setBusy] = useState(null); // 'create' | 'join' | null
  const [error, setError] = useState(null);

  const run = async (kind, request) => {
    setBusy(kind);
    setError(null);
    try {
      await request();
      await fetchInitialWorkspaces();
      onDone?.();
    } catch (err) {
      setError(err.response?.data?.message || `Could not ${kind} the workspace. Please try again.`);
    } finally {
      setBusy(null);
    }
  };

  return {
    busy,
    error,
    create: (name) => run('create', () => api.createWorkspace(name.trim())),
    join: (code) => run('join', () => api.joinWorkspace(code.trim().toUpperCase())),
  };
}
