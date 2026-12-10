import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Avatar,
  Typography,
  IconButton,
  CircularProgress,
  Alert,
  Paper,
  InputBase
} from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';

import { useChat } from '../contexts/ChatContext';
import { useAuth } from '../contexts/AuthContext';
import * as api from '../services/api';
import { useUserPreferences } from '../contexts/UserPreferencesContext';
import { useNotifier } from '../contexts/NotificationContext'; // Import

import PinnedMessagesBar from './PinnedMessagesBar';
import PinLimitModal from './PinLimitModal';
import MessageActionsMenu from './MessageActionsMenu';
import NoWorkspace from './NoWorkspace';
import TypingIndicator from './TypingIndicator';
import { useTypingSender } from '../hooks/useTyping';

const HIGHLIGHT_MS = 2000;
const HIGHLIGHT_GIVE_UP_MS = 10000;

export default function ChatWindow() {
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState(null);

  const [menuAnchorEl, setMenuAnchorEl] = useState(null);
  const [selectedMessageForMenu, setSelectedMessageForMenu] = useState(null);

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
    socket,
    conversation,
    workspaces,
    isLoadingWorkspaces,
    highlightedMessageId,
    setHighlightedMessageId,
  } = useChat();
  const setTyping = useTypingSender(socket, selectedChannelId);

  const { user: authUser } = useAuth();
  const { isMessageStarred, starMessage, unstarMessage } = useUserPreferences();

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // The input stays enabled (and focused) while sending, so send one at a time to keep the order
  const sendQueue = useRef(Promise.resolve());
  const latestAddMessage = useRef(addMessage); // it changes with the open channel
  latestAddMessage.current = addMessage;

  const handleSendMessage = () => {
    const content = draft.trim();
    if (!content || !selectedChannelId) return;
    const channelId = selectedChannelId;

    setDraft('');
    setSendError(null);
    setTyping(false);

    sendQueue.current = sendQueue.current.then(async () => {
      try {
        const { message } = await api.postMessage(channelId, content);
        latestAddMessage.current(message); // shows it even if the socket is down; duplicates are ignored
      } catch (err) {
        console.error("Error sending message:", err);
        setSendError(err.response?.data?.message || "Failed to send message.");
        setDraft((current) => (current ? `${content}\n${current}` : content)); // don't lose the text
      }
    });
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    try {
      return new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    } catch (e) {
      console.error("Error formatting timestamp:", timestamp, e);
      return 'Invalid Date';
    }
  };

  const getAvatar = (userName) => {
    return <Avatar sx={{ width: 36, height: 36, mr: 1.5 }}>{userName?.[0]?.toUpperCase() || '?'}</Avatar>;
  };

  // --- Kebab Menu Handlers ---
  const handleMenuOpen = (event, message) => {
    setMenuAnchorEl(event.currentTarget);
    setSelectedMessageForMenu(message);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
    setSelectedMessageForMenu(null);
  };

  // --- Permission Checks ---
  const isWorkspaceAdmin = () => {
    if (!authUser || !selectedWorkspace || !selectedWorkspace.members) return false;
    const currentUserMember = selectedWorkspace.members.find(m => m?.userId?._id === authUser.id);
    return currentUserMember?.role === 'Admin';
  };

  // In a direct message, either person can pin
  const canPinMessages = () => Boolean(conversation?.user) || isWorkspaceAdmin();

  const canDeleteMessage = (messageSenderId) => {
    if (!authUser) return false;
    return messageSenderId === authUser.id || (!conversation?.user && isWorkspaceAdmin());
  };

  // --- Pin/Unpin Logic ---
  const isMessagePinned = (msgId) =>
    currentChannelPinnedMessages.some((pin) => pin.messageId?._id === msgId);

  const handleTogglePin = async (messageToToggle) => {
    handleMenuClose();
    if (!selectedChannelId || !messageToToggle) return;

    if (isMessagePinned(messageToToggle._id)) {
      try {
        const pinEntry = currentChannelPinnedMessages.find(pm => pm.messageId?._id === messageToToggle._id);
        if (pinEntry && pinEntry._id) {
          await api.unpinMessage(selectedChannelId, pinEntry._id);
        } else {
          console.error("Could not find pin entry _id to unpin message:", messageToToggle._id, currentChannelPinnedMessages);
          alert("Error: Could not identify the message to unpin.");
        }
      } catch (err) {
        console.error("Error unpinning message:", err);
        alert(err.response?.data?.message || "Failed to unpin message.");
      }
    } else {
      try {
        await api.pinMessage(selectedChannelId, messageToToggle._id);
      } catch (err) {
        if (err.response?.data?.requiresConfirmation) {
          setPendingPinMessage(messageToToggle);
          setPinLimitModalOpen(true);
          return;
        }
        console.error("Error pinning message:", err);
        alert(err.response?.data?.message || "Failed to pin message.");
      }
    }
  };

  const handleConfirmReplaceOldestPin = async () => {
    if (pendingPinMessage && selectedChannelId) {
      try {
        await api.pinMessage(selectedChannelId, pendingPinMessage._id, true);
      } catch (err) {
        console.error("Error replacing oldest pin:", err);
        alert(err.response?.data?.message || "Failed to replace pin.");
      }
    }
    setPinLimitModalOpen(false);
    setPendingPinMessage(null);
  };

  // --- Star/Unstar Logic ---
  const handleToggleStar = (messageToToggle) => {
    handleMenuClose();
    if (!messageToToggle || !selectedWorkspace) return;
    if (isMessageStarred(messageToToggle._id)) {
      unstarMessage(messageToToggle._id);
    } else {
      starMessage({
        messageId: messageToToggle._id,
        workspaceId: selectedWorkspace._id,
        channelId: selectedChannelId,
      });
    }
  };

  // --- Delete Message Logic ---
  const handleDeleteMessage = async (messageToDelete) => {
    handleMenuClose();
    if (!messageToDelete || !selectedChannelId) return;

    if (window.confirm("Are you sure you want to delete this message? This action cannot be undone.")) {
      try {
        await api.deleteMessage(messageToDelete._id);
        // Optionally: removeMessageFromState(selectedChannelId, messageToDelete._id);
      } catch (err) {
        console.error("Error deleting message:", err);
        alert(err.response?.data?.message || "Failed to delete message.");
      }
    }
  };

  // Copy message to clipboard
  const handleCopyMessage = (messageContent) => {
    handleMenuClose();
    navigator.clipboard.writeText(messageContent)
      .then(() => {
        showNotification("Message copied to clipboard!", "success");
      })
      .catch(err => {
        console.error("Failed to copy message: ", err);
        showNotification("Failed to copy message.", "error");
      });
  };

  // Forward message (placeholder)
  const handleForwardMessage = (message) => {
    handleMenuClose();
    console.log("Forward message:", message);
    alert("Forward message functionality not yet implemented.");
  };

  // Scroll to a message and highlight it briefly (from pinned messages and "go to message")
  useEffect(() => {
    if (!highlightedMessageId || messages.length === 0) return undefined;
    const element = document.getElementById(`message-${highlightedMessageId}`);
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // If it isn't there yet, its channel may still be loading
    const timer = setTimeout(
      () => setHighlightedMessageId(null),
      element ? HIGHLIGHT_MS : HIGHLIGHT_GIVE_UP_MS
    );
    return () => clearTimeout(timer);
  }, [messages, highlightedMessageId, setHighlightedMessageId]);

  const showNotification = useNotifier();

  const hasNoWorkspace = !isLoadingWorkspaces && !chatError && workspaces.length === 0;

  return (
    <Box
      sx={{
        position: 'absolute',
        left: 280,
        top: 50,
        width: 'calc(100% - 280px)',
        height: 'calc(100vh - 50px)',
        bgcolor: 'background.paper',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {selectedChannelId && <PinnedMessagesBar />}

      <Box sx={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', p: 2, position: 'relative' }}>
        {isLoadingMessages && (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
            <CircularProgress />
          </Box>
        )}

        {chatError && !isLoadingMessages && (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', p: 2 }}>
            <Alert severity="error">{chatError}</Alert>
          </Box>
        )}

        {hasNoWorkspace && <NoWorkspace />}

        {!hasNoWorkspace && !isLoadingMessages && !chatError && messages.length === 0 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
            <Typography color="text.secondary">
              {conversation?.user
                ? `This is the start of your conversation with ${conversation.name}. Say hi!`
                : 'No messages yet. Start the conversation!'}
            </Typography>
          </Box>
        )}

        {!isLoadingMessages && !chatError && messages.length > 0 && messages.map((msg) => (
          <Box
            key={msg._id}
            id={`message-${msg._id}`}
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              mb: 1.5,
              py: 0.5,
              position: 'relative',
              borderRadius: 1,
              transition: 'background-color 0.4s',
              bgcolor: msg._id === highlightedMessageId ? 'rgba(255, 214, 0, 0.35)' : 'transparent',
              '&:hover .message-actions-button': {
                opacity: 1,
              },
            }}
          >
            {getAvatar(msg.sender?.username)}
            <Box sx={{ flexGrow: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.2 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 'bold', mr: 0.5 }}>
                  {msg.sender?.username || 'Unknown User'}
                </Typography>
                <Typography variant="caption" component="span" color="text.secondary">
                  {formatTimestamp(msg.createdAt || msg.timestamp)}
                </Typography>
              </Box>
              <Typography variant="body2" sx={{ lineHeight: 1.45, pr: '40px' }}>
                {msg.content}
              </Typography>
            </Box>

            {/* Kebab Menu Button */}
            <IconButton
              className="message-actions-button"
              size="small"
              onClick={(event) => handleMenuOpen(event, msg)}
              sx={{
                position: 'absolute',
                top: 4,
                right: 4,
                opacity: 0,
                transition: 'opacity 0.2s ease-in-out',
              }}
            >
              <MoreVertIcon fontSize="small" />
            </IconButton>
          </Box>
        ))}
        <div ref={messagesEndRef} />
      </Box>

      {/* MessageActionsMenu */}
      {selectedMessageForMenu && (
        <MessageActionsMenu
          anchorEl={menuAnchorEl}
          open={Boolean(menuAnchorEl && selectedMessageForMenu)}
          onClose={handleMenuClose}
          message={selectedMessageForMenu}
          isStarred={isMessageStarred(selectedMessageForMenu._id)}
          isPinned={isMessagePinned(selectedMessageForMenu._id)}
          canPin={canPinMessages()}
          canDelete={canDeleteMessage(selectedMessageForMenu.sender?._id)}
          onToggleStar={() => handleToggleStar(selectedMessageForMenu)}
          onTogglePin={() => handleTogglePin(selectedMessageForMenu)}
          onDelete={() => handleDeleteMessage(selectedMessageForMenu)}
          onCopy={() => handleCopyMessage(selectedMessageForMenu.content)}
          onForward={() => handleForwardMessage(selectedMessageForMenu)}
        />
      )}

      <TypingIndicator />
      <Box sx={{ p: 2, pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
        {sendError && (
          <Alert severity="error" sx={{ mb: 1 }} onClose={() => setSendError(null)}>
            {sendError}
          </Alert>
        )}
        <Paper
          elevation={0}
          sx={{
            border: '1px solid',
            borderColor: sendError ? 'error.main' : '#bababa',
            borderRadius: '8px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            '&:focus-within': {
              borderColor: sendError ? 'error.main' : 'primary.main',
              boxShadow: sendError ? '0 0 0 1px #d32f2f' : '0 0 0 1px #511281'
            }
          }}
        >
          <InputBase
            multiline
            fullWidth
            minRows={1}
            maxRows={10}
            placeholder={
              conversation
                ? `Message ${conversation.user ? '' : '#'}${conversation.name}`
                : 'Select a channel to send messages'
            }
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setSendError(null);
              setTyping(Boolean(e.target.value.trim()));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            disabled={!selectedChannelId}
            sx={{ p: 1.5, fontSize: '0.95rem', lineHeight: 1.45, flexGrow: 1 }}
          />
        </Paper>
      </Box>

      <PinLimitModal
        open={pinLimitModalOpen}
        onClose={() => { setPinLimitModalOpen(false); setPendingPinMessage(null); }}
        onConfirm={handleConfirmReplaceOldestPin}
      />
    </Box>
  );
}