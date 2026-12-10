import React, { createContext, useState, useEffect, useContext, useCallback, useMemo, useRef } from 'react';
import { useAuth } from './AuthContext';
import * as api from '../services/api';
import { getToken } from '../services/session';
import { useSocket } from '../hooks/useSocket';
import { useNotifier } from './NotificationContext';
import { useChannelActivity } from '../hooks/useChannelActivity';

const JOIN_TIMEOUT_MS = 5000;

// Combine freshly loaded history with what's already on screen: older pages loaded earlier,
// and newer messages that arrived live while it was loading. Loaded copies win.
const mergeMessages = (loaded, current, channelId) => {
  const loadedIds = new Set(loaded.map((msg) => msg._id));
  const kept = current.filter((msg) => msg.channel === channelId && !loadedIds.has(msg._id));
  const firstLoadedAt = loaded[0]?.createdAt;
  const lastLoadedAt = loaded[loaded.length - 1]?.createdAt || '';
  const older = firstLoadedAt ? kept.filter((msg) => msg.createdAt < firstLoadedAt) : [];
  const newer = kept.filter((msg) => msg.createdAt >= lastLoadedAt);
  return [...older, ...loaded, ...newer];
};

const ChatContext = createContext(null);

export const ChatProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const { socket, isConnected } = useSocket();
  const showNotification = useNotifier();

  const [workspaces, setWorkspaces] = useState([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState(null);
  const [channels, setChannels] = useState([]);
  const [selectedChannelId, setSelectedChannelId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [currentChannelPinnedMessages, setCurrentChannelPinnedMessages] = useState([]);
  const [isLoadingWorkspaces, setIsLoadingWorkspaces] = useState(false);
  const [isLoadingChannels, setIsLoadingChannels] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [error, setError] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState(new Set());
  const [highlightedMessageId, setHighlightedMessageId] = useState(null);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  // The thread open in the side panel. It belongs to a channel, and closes when you leave it.
  const [thread, setThread] = useState(null); // { channelId, messageId }
  const threadParentId = thread && thread.channelId === selectedChannelId ? thread.messageId : null;

  const [directMessages, setDirectMessages] = useState([]); // in all workspaces
  const [workspaceDialog, setWorkspaceDialog] = useState(null); // 'create' | 'join' | null

  const hasManuallySelectedWorkspace = useRef(false);
  // Current selection, readable from callbacks without re-creating (and re-running) them on each change
  const selection = useRef({});
  selection.current = { workspaceId: selectedWorkspace?._id, channelId: selectedChannelId };
  // Number the requests, so a slow old response can't overwrite a newer one
  const listRequest = useRef(0);
  const selectRequest = useRef(0);
  const loadedChannelId = useRef(null); // the channel that `messages` belongs to
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const olderRequest = useRef(null); // the channel whose older page is loading

  // Select a channel (the effect below loads it)
  const selectChannel = useCallback((channelId) => setSelectedChannelId(channelId), []);

  // Select a workspace and fetch its details
  const selectWorkspace = useCallback(async (workspaceId, isAutoSelect = false) => {
    const request = ++selectRequest.current;
    if (!workspaceId) {
      setSelectedWorkspace(null);
      setChannels([]);
      setSelectedChannelId(null);
      setMessages([]);
      return;
    }
    // If not an auto-selection, mark that user has interacted
    if (!isAutoSelect) {
      hasManuallySelectedWorkspace.current = true;
    }

    const { workspaceId: previousWorkspaceId, channelId: previousChannelId } = selection.current;
    setIsLoadingChannels(true);
    // Reset channel/messages if it's a different workspace or forced auto-select
    if (previousWorkspaceId !== workspaceId || isAutoSelect) {
      setSelectedChannelId(null);
      setMessages([]);
    }
    setError(null);

    try {
      const workspaceDetails = await api.fetchWorkspaceDetails(workspaceId);
      if (request !== selectRequest.current) return;
      setSelectedWorkspace(workspaceDetails);
      const channelsFromApi = workspaceDetails?.channels || [];
      setChannels(channelsFromApi);

      if (channelsFromApi.length > 0 && (isAutoSelect || !previousChannelId)) {
        selectChannel(channelsFromApi[0]._id);
      } else if (channelsFromApi.length === 0) {
        setSelectedChannelId(null);
        setMessages([]);
      }
      // If already selected and it's still in the new list, keep it
    } catch (err) {
      if (request !== selectRequest.current) return;
      setError("Failed to load workspace details.");
      setSelectedWorkspace(null);
      setChannels([]);
      setSelectedChannelId(null);
      setMessages([]);
    } finally {
      if (request === selectRequest.current) setIsLoadingChannels(false);
    }
  }, [selectChannel]);

  // Fetch workspaces when user authenticates (initial load)
  const fetchInitialWorkspaces = useCallback(async () => {
    const request = ++listRequest.current;
    // Not `isAuthenticated`: right after signing up, callers still hold a copy from before
    if (getToken()) {
      setIsLoadingWorkspaces(true);
      setError(null);
      hasManuallySelectedWorkspace.current = false;

      try {
        const data = await api.fetchWorkspaces();
        if (request !== listRequest.current) return;
        setWorkspaces(data || []);

        if (data && data.length > 0) {
          // Auto-select first workspace ONLY IF no workspace is selected yet OR selected one is not in the fetched list.
          if (!data.some(ws => ws._id === selection.current.workspaceId)) {
            await selectWorkspace(data[0]._id, true);
          }
          // If already selected and valid, do nothing here
        } else {
          setSelectedWorkspace(null);
          setChannels([]);
          setSelectedChannelId(null);
          setMessages([]);
        }
      } catch (err) {
        // A failed background refresh must not wipe what's already on screen
        if (request !== listRequest.current || selection.current.workspaceId) return;
        setError("Failed to load workspaces.");
        setWorkspaces([]);
        setSelectedWorkspace(null);
        setChannels([]);
        setSelectedChannelId(null);
        setMessages([]);
      } finally {
        if (request === listRequest.current) setIsLoadingWorkspaces(false);
      }
    } else {
      selectRequest.current += 1; // ignore whatever is still loading for the old session
      setIsLoadingWorkspaces(false);
      setIsLoadingChannels(false);
      setWorkspaceDialog(null);
      setDirectMessages([]);
      setOnlineUserIds(new Set());
      setWorkspaces([]);
      setSelectedWorkspace(null);
      setChannels([]);
      setSelectedChannelId(null);
      setMessages([]);
      setError(null);
      hasManuallySelectedWorkspace.current = false;
    }
  }, [selectWorkspace]);

  // Fetch workspaces on auth change
  useEffect(() => {
    fetchInitialWorkspaces();
  }, [isAuthenticated, fetchInitialWorkspaces]);

  // Switch to a workspace that was just created or joined
  const enterWorkspace = useCallback(async (workspaceId) => {
    await fetchInitialWorkspaces();
    await selectWorkspace(workspaceId, true);
  }, [fetchInitialWorkspaces, selectWorkspace]);

  // Join and load the selected channel. Runs again after a reconnect, because the server forgets
  // rooms when a connection drops and we may have missed messages.
  useEffect(() => {
    if (loadedChannelId.current !== selectedChannelId) {
      loadedChannelId.current = null;
      olderRequest.current = null;
      setMessages([]);
      setCurrentChannelPinnedMessages([]);
      setHasOlderMessages(false);
      setIsLoadingOlder(false);
      setThread((open) => (open && open.channelId !== selectedChannelId ? null : open));
    }
    if (!selectedChannelId || !isAuthenticated) {
      setIsLoadingMessages(false);
      return undefined;
    }

    let cancelled = false;
    const isFirstLoad = loadedChannelId.current === null;

    const load = async () => {
      if (isFirstLoad) {
        setIsLoadingMessages(true);
        setError(null);
      }
      try {
        // Join before fetching, so nothing sent in between is lost
        if (isConnected) {
          await socket
            .timeout(JOIN_TIMEOUT_MS)
            .emitWithAck('joinChannel', selectedChannelId)
            .catch(() => {}); // history still loads without live updates
        }
        if (cancelled) return;
        const [history, channel] = await Promise.all([
          api.fetchMessagesForChannel(selectedChannelId),
          api.fetchChannelDetails(selectedChannelId),
        ]);
        if (cancelled) return;
        loadedChannelId.current = selectedChannelId;
        setMessages((current) => mergeMessages(history.messages, current, selectedChannelId));
        if (isFirstLoad) setHasOlderMessages(history.hasMore); // after a reconnect, older pages are still there
        setCurrentChannelPinnedMessages(channel.pinnedMessages || []);
      } catch (err) {
        // After a reconnect, keep showing what we already have
        if (!cancelled && isFirstLoad) setError("Failed to load messages for the channel.");
      } finally {
        if (!cancelled) setIsLoadingMessages(false);
      }
    };
    load();

    return () => {
      cancelled = true;
      if (socket?.connected) socket.emit('leaveChannel', selectedChannelId);
    };
  }, [selectedChannelId, isAuthenticated, socket, isConnected]);

  // Load the page of messages before the oldest one on screen
  const loadOlderMessages = useCallback(async () => {
    const channelId = loadedChannelId.current;
    const oldest = messagesRef.current[0];
    if (!channelId || !oldest || olderRequest.current) return;
    olderRequest.current = channelId;
    setIsLoadingOlder(true);
    try {
      const page = await api.fetchMessagesForChannel(channelId, oldest._id);
      if (loadedChannelId.current !== channelId) return; // switched channel meanwhile
      setMessages((current) => {
        const ids = new Set(current.map((msg) => msg._id));
        return [...page.messages.filter((msg) => !ids.has(msg._id)), ...current];
      });
      setHasOlderMessages(page.hasMore);
    } catch (err) {
      console.error('Failed to load older messages:', err.message);
    } finally {
      if (olderRequest.current === channelId) {
        olderRequest.current = null;
        setIsLoadingOlder(false);
      }
    }
  }, []);

  const openThread = useCallback(
    (messageId) => setThread({ channelId: selection.current.channelId, messageId }),
    []
  );
  const closeThread = useCallback(() => setThread(null), []);

  // --- Socket event handlers ---
  const addMessage = useCallback((newMessage) => {
    // Thread replies belong to the thread panel, not the channel feed
    if (newMessage && newMessage.channel === selectedChannelId && !newMessage.parentMessageId) {
      setMessages((prevMessages) => {
        const exists = prevMessages.some(msg => msg._id === newMessage._id);
        if (exists) return prevMessages;
        return [...prevMessages, newMessage];
      });
    }
  }, [selectedChannelId]);

  const removeMessageFromState = useCallback((messageIdToRemove) => {
    setMessages(prevMessages => prevMessages.filter(msg => msg._id !== messageIdToRemove));
  }, []);

  // An edit, reaction, deletion placeholder or new thread reply count
  const updateMessageInState = useCallback((updated) => {
    setMessages((current) => {
      const index = current.findIndex((msg) => msg._id === updated._id);
      if (index === -1) return current;
      const next = [...current];
      next[index] = updated;
      return next;
    });
  }, []);

  const updateChannelPins = useCallback((data) => {
    if (data && data.channelId === selectedChannelId) {
      setCurrentChannelPinnedMessages(data.pinnedMessages || []);
    }
  }, [selectedChannelId]);

  const updateOnlineUsers = useCallback((userIdsArray) => {
    setOnlineUserIds(new Set(userIdsArray));
  }, []);

  // --- Direct messages ---
  const loadDirectMessages = useCallback(async () => {
    try {
      setDirectMessages(await api.fetchDirectMessages());
    } catch (err) {
      console.error('Failed to load direct messages:', err.message);
    }
  }, []);

  useEffect(() => {
    if (isConnected) loadDirectMessages();
  }, [isConnected, loadDirectMessages]);

  // Open the conversation with a member of the current workspace, starting one if needed
  const openDirectMessage = useCallback(async (userId) => {
    const { workspaceId } = selection.current;
    try {
      const direct = await api.openDirectMessage(workspaceId, userId);
      setDirectMessages((current) => [...current.filter((dm) => dm._id !== direct._id), direct]);
      if (selection.current.workspaceId === workspaceId) selectChannel(direct._id);
    } catch (err) {
      showNotification(err.response?.data?.message || 'Could not open the conversation.', 'error');
    }
  }, [selectChannel, showNotification]);

  // What's open right now: { name, user } where `user` is only set for direct messages
  const conversation = useMemo(() => {
    const direct = directMessages.find((dm) => dm._id === selectedChannelId);
    if (direct) return { name: direct.user.username, user: direct.user };
    const channel = channels.find((ch) => ch._id === selectedChannelId);
    return channel ? { name: channel.name, user: null } : null;
  }, [directMessages, channels, selectedChannelId]);

  // Reload channels and members after they changed on the server
  const refreshWorkspaces = useCallback(async () => {
    await fetchInitialWorkspaces(); // also switches away from a workspace we no longer belong to
    const { workspaceId } = selection.current;
    if (!workspaceId) return;
    try {
      const details = await api.fetchWorkspaceDetails(workspaceId);
      if (selection.current.workspaceId !== workspaceId) return; // switched while loading
      setSelectedWorkspace(details);
      setChannels(details.channels || []);
    } catch (err) {
      console.error('Failed to refresh workspace:', err.message);
    }
  }, [fetchInitialWorkspaces]);

  // Catch up on changes missed while disconnected
  const wasDisconnected = useRef(false);
  useEffect(() => {
    if (!socket) {
      wasDisconnected.current = false;
      return undefined;
    }
    if (isConnected && wasDisconnected.current) {
      wasDisconnected.current = false;
      refreshWorkspaces();
    }
    const onDisconnect = () => {
      wasDisconnected.current = true;
    };
    socket.on('disconnect', onDisconnect);
    return () => socket.off('disconnect', onDisconnect);
  }, [socket, isConnected, refreshWorkspaces]);

  // Attached as soon as the socket exists, so the first presence update isn't missed
  useEffect(() => {
    if (!socket) return undefined;
    const handlers = {
      message: addMessage,
      messageUpdated: (updated) => {
        if (updated?.channel === selectedChannelId) updateMessageInState(updated);
      },
      messageDeleted: ({ channelId, messageId }) => {
        if (channelId !== selectedChannelId) return;
        removeMessageFromState(messageId);
        setThread((open) => (open?.messageId === messageId ? null : open));
      },
      channelPinsUpdated: updateChannelPins,
      onlineUsersUpdate: updateOnlineUsers,
      workspaceUpdated: () => {
        refreshWorkspaces();
        loadDirectMessages();
      },
      channelActivity: ({ isDirect, channelId }) => {
        // Someone messaged us for the first time
        if (isDirect && !directMessages.some((dm) => dm._id === channelId)) loadDirectMessages();
      },
    };
    Object.entries(handlers).forEach(([event, handler]) => socket.on(event, handler));
    return () => {
      Object.entries(handlers).forEach(([event, handler]) => socket.off(event, handler));
    };
  }, [socket, addMessage, removeMessageFromState, updateMessageInState, updateChannelPins, updateOnlineUsers, refreshWorkspaces, loadDirectMessages, directMessages, selectedChannelId]);

  const openChannel = useCallback(async (workspaceId, channelId) => {
    if (selection.current.workspaceId !== workspaceId) await selectWorkspace(workspaceId);
    selectChannel(channelId);
  }, [selectWorkspace, selectChannel]);

  const unreadCounts = useChannelActivity({ socket, isConnected, selectedChannelId, openChannel });

  // --- Go to message logic ---
  const handleGoToMessage = useCallback(
    // A thread reply (parentMessageId set) is shown by opening its thread
    async (targetWorkspaceId, targetChannelId, targetMessageId, parentMessageId = null) => {
      console.log(`[ChatContext] handleGoToMessage called: ws=${targetWorkspaceId}, ch=${targetChannelId}, msg=${targetMessageId}`);
      setError(null);

      try {
        if (selectedWorkspace?._id !== targetWorkspaceId) {
          console.log(`[ChatContext] Switching workspace to ${targetWorkspaceId}`);
          await selectWorkspace(targetWorkspaceId);
        }
        if (selectedChannelId !== targetChannelId) {
          console.log(`[ChatContext] Switching channel to ${targetChannelId}`);
          await selectChannel(targetChannelId);
        }
        console.log(`[ChatContext] Setting highlightedMessageId to ${targetMessageId}`);
        setHighlightedMessageId(parentMessageId || targetMessageId);
        if (parentMessageId) setThread({ channelId: targetChannelId, messageId: parentMessageId });
      } catch (err) {
        console.error("[ChatContext] Error in handleGoToMessage:", err);
        setError("Could not navigate to the message.");
        setHighlightedMessageId(null);
      }
    },
    [selectedWorkspace, selectedChannelId, selectWorkspace, selectChannel]
  );

  const value = {
    workspaces,
    selectedWorkspace,
    channels,
    selectedChannelId,
    messages,
    currentChannelPinnedMessages,
    isLoadingWorkspaces,
    isLoadingChannels,
    isLoadingMessages,
    error,
    onlineUserIds,
    unreadCounts,
    directMessages,
    openDirectMessage,
    conversation,
    socket,
    addMessage,
    workspaceDialog,
    setWorkspaceDialog,
    enterWorkspace,
    selectWorkspace,
    selectChannel,
    fetchInitialWorkspaces,
    isSocketConnected: isConnected,
    highlightedMessageId,
    setHighlightedMessageId,
    handleGoToMessage,
    removeMessageFromState,
    updateMessageInState,
    hasOlderMessages,
    isLoadingOlder,
    loadOlderMessages,
    threadParentId,
    openThread,
    closeThread,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};