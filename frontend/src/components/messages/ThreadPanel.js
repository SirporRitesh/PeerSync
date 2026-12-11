// components/messages/ThreadPanel.js — a thread, sliding over the right of the conversation:
// the message that started it, its replies (live), and a box to reply.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Box, CircularProgress, IconButton, Slide, Tooltip, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useChat } from '../../contexts/ChatContext';
import * as api from '../../services/api';
import Composer from './Composer';
import MessageItem from './MessageItem';
import DropZone from './DropZone';
import { useAttachments } from '../../hooks/useAttachments';
import { floatingShadow, hairline, muted } from './tokens';

const addUnique = (list, message) => (list.some((m) => m._id === message._id) ? list : [...list, message]);
const replace = (list, message) => list.map((m) => (m._id === message._id ? message : m));

export default function ThreadPanel({ container, members, conversationLabel }) {
  const { threadParentId, closeThread, socket, isSocketConnected, selectedChannelId } = useChat();
  const [thread, setThread] = useState(null); // { parent, replies }
  const [error, setError] = useState(null);
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState(null);
  const listRef = useRef(null);
  const shownId = useRef(null);
  const attachments = useAttachments(threadParentId);

  // Load the thread when it opens, and again after reconnecting
  useEffect(() => {
    if (!threadParentId) return undefined;
    let cancelled = false;
    if (shownId.current !== threadParentId) {
      shownId.current = threadParentId;
      setThread(null);
      setDraft('');
      setSendError(null);
    }
    setError(null);
    api
      .fetchThread(threadParentId)
      .then((data) => !cancelled && setThread(data))
      .catch((err) => !cancelled && setError(err.response?.data?.message || 'Could not load this thread.'));
    return () => {
      cancelled = true;
    };
  }, [threadParentId, isSocketConnected]);

  const applyChange = useCallback((message) => {
    setThread((current) => {
      if (!current) return current;
      if (message._id === current.parent._id) return { ...current, parent: message };
      return { ...current, replies: replace(current.replies, message) };
    });
  }, []);

  const applyReply = useCallback((message) => {
    setThread((current) =>
      current && message.parentMessageId === current.parent._id
        ? { ...current, replies: addUnique(current.replies, message) }
        : current
    );
  }, []);

  const applyRemoval = useCallback((messageId) => {
    setThread((current) => current && { ...current, replies: current.replies.filter((m) => m._id !== messageId) });
  }, []);

  useEffect(() => {
    if (!socket || !threadParentId) return undefined;
    const handlers = {
      message: applyReply,
      messageUpdated: applyChange,
      messageDeleted: ({ messageId }) => applyRemoval(messageId),
    };
    Object.entries(handlers).forEach(([event, handler]) => socket.on(event, handler));
    return () => Object.entries(handlers).forEach(([event, handler]) => socket.off(event, handler));
  }, [socket, threadParentId, applyReply, applyChange, applyRemoval]);

  // Follow new replies
  const replyCount = thread?.replies.length ?? 0;
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [replyCount]);

  useEffect(() => {
    if (!threadParentId) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('.MuiPopover-root, .MuiMenu-root, .MuiDialog-root')) closeThread();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [threadParentId, closeThread]);

  const sendReply = async () => {
    const content = draft.trim();
    const { files } = attachments;
    if ((!content && !files.length) || !thread) return;
    attachments.clear();
    setDraft('');
    setSendError(null);
    try {
      const { message } = await api.postMessage(selectedChannelId, content, thread.parent._id, files);
      applyReply(message);
    } catch (err) {
      setSendError(err.response?.data?.message || 'Could not send your reply.');
      setDraft((current) => (current && content ? `${content}\n${current}` : current || content));
      attachments.restore(files);
    }
  };

  const parentDeleted = Boolean(thread?.parent.deletedAt);

  return (
    <Slide direction="left" in={Boolean(threadParentId)} container={container} mountOnEnter unmountOnExit timeout={{ enter: 220, exit: 160 }}>
      <Box
        data-testid="thread-panel"
        role="complementary"
        aria-label="Thread"
        sx={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          width: 'min(420px, 100%)',
          zIndex: 5,
          display: 'flex',
          flexDirection: 'column',
          bgcolor: 'background.paper',
          borderLeft: `1px solid ${hairline}`,
          boxShadow: floatingShadow,
        }}
      >
        <DropZone onFiles={attachments.add} disabled={!thread || parentDeleted} sx={{ display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.25, borderBottom: `1px solid ${hairline}` }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography component="h2" sx={{ fontWeight: 800, fontSize: '1rem' }}>Thread</Typography>
            <Typography noWrap sx={{ fontSize: '0.78rem', color: muted }}>{conversationLabel}</Typography>
          </Box>
          <Tooltip title="Close thread (Esc)">
            <IconButton aria-label="Close thread" onClick={closeThread} size="small">
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>

        <Box ref={listRef} sx={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', px: 2, pt: 2.5, pb: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {!thread && !error && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
          )}
          {thread && (
            <>
              <MessageItem message={thread.parent} variant="threadParent" onChanged={applyChange} onRemoved={closeThread} />
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, my: 1.5 }}>
                <Typography sx={{ fontSize: '0.78rem', color: muted, fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {replyCount === 0 ? 'No replies yet' : `${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}`}
                </Typography>
                <Box sx={{ flexGrow: 1, height: '1px', bgcolor: hairline }} />
              </Box>
              <Box data-testid="thread-replies">
                {thread.replies.map((reply) => (
                  <MessageItem key={reply._id} message={reply} variant="reply" onChanged={applyChange} onRemoved={applyRemoval} />
                ))}
              </Box>
            </>
          )}
        </Box>

        <Box sx={{ p: 2, pt: 1 }}>
          {sendError && (
            <Alert severity="error" sx={{ mb: 1 }} onClose={() => setSendError(null)}>{sendError}</Alert>
          )}
          {parentDeleted ? (
            <Typography sx={{ fontSize: '0.82rem', color: muted, textAlign: 'center', py: 1 }}>
              This message was deleted, so the thread is closed to new replies.
            </Typography>
          ) : (
            <Composer
              value={draft}
              onChange={(text) => {
                setDraft(text);
                setSendError(null);
              }}
              onSubmit={sendReply}
              members={members}
              placeholder="Reply…"
              ariaLabel="Reply in thread"
              disabled={!thread}
              hasError={Boolean(sendError)}
              autoFocus
              attachments={attachments}
            />
          )}
        </Box>
        </DropZone>
      </Box>
    </Slide>
  );
}
