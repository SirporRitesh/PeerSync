import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, CircularProgress, Typography } from '@mui/material';

import { useChat } from '../contexts/ChatContext';
import { useAuth } from '../contexts/AuthContext';
import * as api from '../services/api';
import { useUserPreferences } from '../contexts/UserPreferencesContext';
import { useNotifier } from '../contexts/NotificationContext';

import PinnedMessagesBar from './PinnedMessagesBar';
import PinLimitModal from './PinLimitModal';
import NoWorkspace from './NoWorkspace';
import EmptyState from './feedback/EmptyState';
import MessageListSkeleton from './feedback/MessageListSkeleton';
import TypingIndicator from './TypingIndicator';
import Composer from './messages/Composer';
import MessageItem from './messages/MessageItem';
import DropZone from './messages/DropZone';
import { useAttachments } from '../hooks/useAttachments';
import ThreadPanel from './messages/ThreadPanel';
import { MessageActionsProvider } from './messages/MessageActionsContext';
import { hairline, floatingShadow, muted } from './messages/tokens';
import { useTypingSender } from '../hooks/useTyping';

const HIGHLIGHT_MS = 2000;
const HIGHLIGHT_GIVE_UP_MS = 10000;
const LOAD_OLDER_WITHIN_PX = 200; // start loading before the top is reached
const NEAR_BOTTOM_PX = 120;

export default function ChatWindow() {
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState(null);
  const [pinLimitModalOpen, setPinLimitModalOpen] = useState(false);
  const [pendingPinMessage, setPendingPinMessage] = useState(null);

  const {
    messages,
    selectedChannelId,
    isLoadingMessages,
    error: chatError,
    selectedWorkspace,
    currentChannelPinnedMessages,
    addMessage,
    removeMessageFromState,
    updateMessageInState,
    socket,
    conversation,
    workspaces,
    isLoadingWorkspaces,
    highlightedMessageId,
    setHighlightedMessageId,
    hasOlderMessages,
    isLoadingOlder,
    loadOlderMessages,
    openThread,
  } = useChat();
  const setTyping = useTypingSender(socket, selectedChannelId);
  const attachments = useAttachments(selectedChannelId);
  const { user: authUser } = useAuth();
  const { isMessageStarred, starMessage, unstarMessage } = useUserPreferences();
  const showNotification = useNotifier();

  // --- Members, for mention pills, suggestions and reaction names ---
  const workspaceMembers = useMemo(
    () =>
      (selectedWorkspace?.members || [])
        .map((m) => m.userId)
        .filter((u) => u?._id && u.username)
        .map((u) => ({ ...u, fullName: u.fullName || '' })),
    [selectedWorkspace]
  );
  const usernames = useMemo(() => workspaceMembers.map((m) => m.username), [workspaceMembers]);
  // Suggest only people who can see the conversation: in a direct message, the other person
  const suggestable = useMemo(
    () =>
      workspaceMembers.filter((m) =>
        conversation?.user ? m._id === conversation.user._id : m._id !== authUser?.id
      ),
    [workspaceMembers, conversation, authUser]
  );

  // --- Permissions ---
  const isWorkspaceAdmin = useMemo(() => {
    const me = selectedWorkspace?.members?.find((m) => m?.userId?._id === authUser?.id);
    return me?.role === 'Admin';
  }, [selectedWorkspace, authUser]);
  const isDirect = Boolean(conversation?.user);

  // --- Pins ---
  const isMessagePinned = useCallback(
    (msgId) => currentChannelPinnedMessages.some((pin) => pin.messageId?._id === msgId),
    [currentChannelPinnedMessages]
  );

  const handleTogglePin = useCallback(async (message) => {
    if (!selectedChannelId) return;
    try {
      const pinEntry = currentChannelPinnedMessages.find((pm) => pm.messageId?._id === message._id);
      if (pinEntry) await api.unpinMessage(selectedChannelId, pinEntry._id);
      else await api.pinMessage(selectedChannelId, message._id);
    } catch (err) {
      if (err.response?.data?.requiresConfirmation) {
        setPendingPinMessage(message);
        setPinLimitModalOpen(true);
        return;
      }
      showNotification(err.response?.data?.message || 'Could not update the pin.', 'error');
    }
  }, [selectedChannelId, currentChannelPinnedMessages, showNotification]);

  const handleConfirmReplaceOldestPin = async () => {
    if (pendingPinMessage && selectedChannelId) {
      try {
        await api.pinMessage(selectedChannelId, pendingPinMessage._id, true);
      } catch (err) {
        showNotification(err.response?.data?.message || 'Could not replace the pin.', 'error');
      }
    }
    setPinLimitModalOpen(false);
    setPendingPinMessage(null);
  };

  // --- Stars ---
  const handleToggleStar = useCallback((message) => {
    if (!selectedWorkspace) return;
    if (isMessageStarred(message._id)) unstarMessage(message._id);
    else starMessage({ messageId: message._id, workspaceId: selectedWorkspace._id, channelId: selectedChannelId });
  }, [selectedWorkspace, selectedChannelId, isMessageStarred, starMessage, unstarMessage]);

  const handleCopy = useCallback((text) => {
    navigator.clipboard.writeText(text)
      .then(() => showNotification('Message copied to clipboard!', 'success'))
      .catch(() => showNotification('Could not copy the message.', 'error'));
  }, [showNotification]);

  const nameOf = useCallback(
    (userId) => workspaceMembers.find((m) => m._id === userId)?.username || 'Someone',
    [workspaceMembers]
  );

  const messageActions = useMemo(() => ({
    currentUserId: authUser?.id,
    currentUsername: authUser?.username?.toLowerCase(),
    usernames,
    nameOf,
    canPin: isDirect || isWorkspaceAdmin, // in a direct message, either person can pin
    canDelete: (message) => message.sender?._id === authUser?.id || (!isDirect && isWorkspaceAdmin),
    isPinned: isMessagePinned,
    isStarred: isMessageStarred,
    togglePin: handleTogglePin,
    toggleStar: handleToggleStar,
    copy: handleCopy,
    openThread,
    notify: showNotification,
  }), [authUser, usernames, nameOf, isDirect, isWorkspaceAdmin, isMessagePinned, isMessageStarred,
    handleTogglePin, handleToggleStar, handleCopy, openThread, showNotification]);

  // --- Sending ---
  // The input stays enabled (and focused) while sending, so send one at a time to keep the order
  const sendQueue = useRef(Promise.resolve());
  const latestAddMessage = useRef(addMessage); // it changes with the open channel
  latestAddMessage.current = addMessage;
  const sentByMe = useRef(false);

  const handleSendMessage = () => {
    const content = draft.trim();
    const { files } = attachments;
    if ((!content && !files.length) || !selectedChannelId) return;
    const channelId = selectedChannelId;

    setDraft('');
    setSendError(null);
    setTyping(false);
    attachments.clear();

    sendQueue.current = sendQueue.current.then(async () => {
      try {
        const { message } = await api.postMessage(channelId, content, undefined, files);
        sentByMe.current = true;
        latestAddMessage.current(message); // shows it even if the socket is down; duplicates are ignored
      } catch (err) {
        console.error('Error sending message:', err);
        setSendError(err.response?.data?.message || 'Failed to send message.');
        // don't lose the text or the files
        setDraft((current) => (current && content ? `${content}\n${current}` : current || content));
        attachments.restore(files);
      }
    });
  };

  // --- Scrolling: stay at the bottom for new messages, hold still while older ones load above ---
  const listRef = useRef(null);
  const nearBottom = useRef(true);
  const lastLayout = useRef({ firstId: null, lastId: null, scrollHeight: 0 });

  const maybeLoadOlder = useCallback(() => {
    const el = listRef.current;
    if (el && hasOlderMessages && !isLoadingOlder && el.scrollTop < LOAD_OLDER_WITHIN_PX) loadOlderMessages();
  }, [hasOlderMessages, isLoadingOlder, loadOlderMessages]);

  const handleScroll = () => {
    const el = listRef.current;
    nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    maybeLoadOlder();
  };

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const firstId = messages[0]?._id ?? null;
    const lastId = messages[messages.length - 1]?._id ?? null;
    const previous = lastLayout.current;

    if (!previous.lastId) {
      el.scrollTop = el.scrollHeight; // a channel just loaded
      nearBottom.current = true;
    } else if (firstId !== previous.firstId && lastId === previous.lastId) {
      el.scrollTop += el.scrollHeight - previous.scrollHeight; // older page added above
    } else if (nearBottom.current || (lastId !== previous.lastId && sentByMe.current)) {
      el.scrollTop = el.scrollHeight;
    }
    sentByMe.current = false;
    lastLayout.current = { firstId, lastId, scrollHeight: el.scrollHeight };
  }, [messages]);

  // A short channel may not fill the screen, so there's nothing to scroll: keep loading
  useEffect(() => {
    const el = listRef.current;
    if (el && messages.length && el.scrollHeight <= el.clientHeight) maybeLoadOlder();
  }, [messages, maybeLoadOlder]);

  // Scroll to a message and highlight it briefly (from pins and mentions), loading older pages to find it
  useEffect(() => {
    if (!highlightedMessageId || messages.length === 0) return undefined;
    const element = document.getElementById(`message-${highlightedMessageId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      nearBottom.current = false;
    } else if (hasOlderMessages && !isLoadingOlder) {
      loadOlderMessages();
    }
    // If it isn't there yet, its channel may still be loading
    const timer = setTimeout(
      () => setHighlightedMessageId(null),
      element ? HIGHLIGHT_MS : HIGHLIGHT_GIVE_UP_MS
    );
    return () => clearTimeout(timer);
  }, [messages, highlightedMessageId, setHighlightedMessageId, hasOlderMessages, isLoadingOlder, loadOlderMessages]);

  const hasNoWorkspace = !isLoadingWorkspaces && !chatError && workspaces.length === 0;
  const rootRef = useRef(null);
  const conversationLabel = conversation ? (isDirect ? `with ${conversation.name}` : `#${conversation.name}`) : '';

  return (
    <MessageActionsProvider value={messageActions}>
      <DropZone onFiles={attachments.add} disabled={!selectedChannelId} sx={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <Box
        ref={rootRef}
        sx={{
          position: 'relative',
          flex: '1 1 0',
          minHeight: 0,
          bgcolor: 'background.paper',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {selectedChannelId && <PinnedMessagesBar />}

        <Box sx={{ flex: '1 1 0', minHeight: 0, position: 'relative' }}>
          {isLoadingOlder && (
            <Box
              role="status"
              data-testid="loading-older"
              sx={{
                position: 'absolute',
                top: 10,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 3,
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                px: 1.5,
                py: 0.5,
                bgcolor: 'background.paper',
                border: `1px solid ${hairline}`,
                borderRadius: '999px',
                boxShadow: floatingShadow,
                fontSize: '0.78rem',
                color: muted,
              }}
            >
              <CircularProgress size={12} thickness={5} /> Loading earlier messages
            </Box>
          )}

          <Box
            ref={listRef}
            onScroll={handleScroll}
            data-testid="message-list"
            sx={{ height: '100%', overflowY: 'auto', px: 2.5, pt: 3, pb: 1, overflowAnchor: 'none' }}
          >
            {isLoadingMessages && <MessageListSkeleton rows={6} />}

            {chatError && !isLoadingMessages && (
              <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', p: 2 }}>
                <Alert severity="error">{chatError}</Alert>
              </Box>
            )}

            {hasNoWorkspace && <NoWorkspace />}

            {!hasNoWorkspace && !isLoadingMessages && !chatError && messages.length === 0 && (
              conversation && (isDirect ? (
                <EmptyState
                  title={`Start a conversation with ${conversation.user?.fullName || conversation.name}`}
                  body="Direct messages are private to the two of you."
                />
              ) : (
                <EmptyState
                  title={`This is the very beginning of #${conversation.name}`}
                  body="Say hi — messages show up here instantly."
                />
              ))
            )}

            {!isLoadingMessages && !chatError && messages.length > 0 && (
              <>
                {!hasOlderMessages && (
                  <Box data-testid="history-start" sx={{ pb: 2, mb: 1, borderBottom: `1px solid ${hairline}` }}>
                    <Typography component="div" sx={{ fontWeight: 800, fontSize: '1.05rem' }}>
                      {isDirect ? conversation.name : `#${conversation?.name ?? ''}`}
                    </Typography>
                    <Typography component="div" sx={{ fontSize: '0.85rem', color: muted }}>
                      {isDirect
                        ? `This is the beginning of your conversation with ${conversation.name}.`
                        : `This is the very beginning of #${conversation?.name ?? 'this channel'}.`}
                    </Typography>
                  </Box>
                )}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  {messages.map((msg) => (
                    <MessageItem
                      key={msg._id}
                      message={msg}
                      highlighted={msg._id === highlightedMessageId}
                      onChanged={updateMessageInState}
                      onRemoved={removeMessageFromState}
                    />
                  ))}
                </Box>
              </>
            )}
          </Box>
        </Box>

        <TypingIndicator />
        <Box sx={{ p: 2, pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
          {sendError && (
            <Alert severity="error" sx={{ mb: 1 }} onClose={() => setSendError(null)}>
              {sendError}
            </Alert>
          )}
          <Composer
            value={draft}
            onChange={(text) => {
              setDraft(text);
              setSendError(null);
              setTyping(Boolean(text.trim()));
            }}
            onSubmit={handleSendMessage}
            members={suggestable}
            placeholder={conversation ? `Message ${isDirect ? '' : '#'}${conversation.name}` : 'Select a channel to send messages'}
            disabled={!selectedChannelId}
            hasError={Boolean(sendError)}
            attachments={attachments}
          />
        </Box>

        <ThreadPanel container={rootRef.current} members={suggestable} conversationLabel={conversationLabel} />

        <PinLimitModal
          open={pinLimitModalOpen}
          onClose={() => { setPinLimitModalOpen(false); setPendingPinMessage(null); }}
          onConfirm={handleConfirmReplaceOldestPin}
        />
      </Box>
      </DropZone>
    </MessageActionsProvider>
  );
}
