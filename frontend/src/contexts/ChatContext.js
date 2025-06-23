import React, { createContext, useState, useEffect, useContext, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import * as api from '../services/api';
import { useSocket } from '../hooks/useSocket';

const ChatContext = createContext(null);

export const ChatProvider = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const { socket, on, emit, isConnected } = useSocket();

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

  const hasManuallySelectedWorkspace = useRef(false);

  // Select a channel
  const selectChannel = useCallback(async (channelId) => {
    setSelectedChannelId(channelId);
    setMessages([]);
    setCurrentChannelPinnedMessages([]);
    if (channelId) {
      try {
        const channelData = await api.fetchChannelDetails(channelId);
        setCurrentChannelPinnedMessages(channelData.pinnedMessages || []);
      } catch (err) {
        setCurrentChannelPinnedMessages([]);
      }
    }
  }, []);

  // Select a workspace and fetch its details
  const selectWorkspace = useCallback(async (workspaceId, isAutoSelect = false) => {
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

    setIsLoadingChannels(true);
    // Reset channel/messages if it's a different workspace or forced auto-select
    if (selectedWorkspace?._id !== workspaceId || isAutoSelect) {
      setSelectedChannelId(null);
      setMessages([]);
    }
    setError(null);

    try {
      const workspaceDetails = await api.fetchWorkspaceDetails(workspaceId);
      setSelectedWorkspace(workspaceDetails);
      const channelsFromApi = workspaceDetails?.channels || [];
      setChannels(channelsFromApi);

      if (channelsFromApi.length > 0 && (isAutoSelect || !selectedChannelId)) {
        selectChannel(channelsFromApi[0]._id);
      } else if (channelsFromApi.length === 0) {
        setSelectedChannelId(null);
        setMessages([]);
      }
      // If already selected and it's still in the new list, keep it
    } catch (err) {
      setError("Failed to load workspace details.");
      setSelectedWorkspace(null);
      setChannels([]);
      setSelectedChannelId(null);
      setMessages([]);
    } finally {
      setIsLoadingChannels(false);
    }
  }, [selectedWorkspace, selectChannel, selectedChannelId]);

  // Fetch workspaces when user authenticates (initial load)
  const fetchInitialWorkspaces = useCallback(async () => {
    if (isAuthenticated) {
      setIsLoadingWorkspaces(true);
      setError(null);
      hasManuallySelectedWorkspace.current = false;

      try {
        const data = await api.fetchWorkspaces();
        setWorkspaces(data || []);

        if (data && data.length > 0) {
          // Auto-select first workspace ONLY IF no workspace is selected yet OR selected one is not in the fetched list.
          if (!selectedWorkspace || !data.find(ws => ws._id === selectedWorkspace._id)) {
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
        setError("Failed to load workspaces.");
        setWorkspaces([]);
        setSelectedWorkspace(null);
        setChannels([]);
        setSelectedChannelId(null);
        setMessages([]);
      } finally {
        setIsLoadingWorkspaces(false);
      }
    } else {
      setWorkspaces([]);
      setSelectedWorkspace(null);
      setChannels([]);
      setSelectedChannelId(null);
      setMessages([]);
      setError(null);
      hasManuallySelectedWorkspace.current = false;
    }
    // Note: selectedWorkspace is removed from deps to break the loop.
  }, [isAuthenticated, selectWorkspace]);

  // Fetch workspaces on auth change
  useEffect(() => {
    fetchInitialWorkspaces();
  }, [fetchInitialWorkspaces]);

  // Fetch messages when selectedChannelId changes
  useEffect(() => {
    if (selectedChannelId && isAuthenticated) {
      setIsLoadingMessages(true);
      setError(null);
      api.fetchMessagesForChannel(selectedChannelId)
        .then(data => {
          const messagesToSet = Array.isArray(data) ? data : (data?.messages || []);
          setMessages(messagesToSet);
        })
        .catch(err => {
          if (err.response?.status !== 401) {
            setError("Failed to load messages for the channel.");
          }
          setMessages([]);
        })
        .finally(() => {
          setIsLoadingMessages(false);
        });
    } else if (!selectedChannelId) {
      setMessages([]);
    }
  }, [selectedChannelId, isAuthenticated]);

  // --- Socket event handlers ---
  const addMessage = useCallback((newMessage) => {
    if (newMessage && newMessage.channel === selectedChannelId) {
      setMessages((prevMessages) => {
        const exists = prevMessages.some(msg => msg._id === newMessage._id);
        if (exists) return prevMessages;
        return [...prevMessages, newMessage];
      });
    }
  }, [selectedChannelId]);

  const removeMessageFromState = useCallback((messageIdToRemove) => {
    console.log(`[ChatContext] Removing message ${messageIdToRemove} from state.`);
    setMessages(prevMessages => prevMessages.filter(msg => msg._id !== messageIdToRemove));
  }, []);

  const updateChannelPins = useCallback((data) => {
    if (data && data.channelId === selectedChannelId) {
      console.log("[ChatContext] Received 'channelPinsUpdated'", data.pinnedMessages);
      setCurrentChannelPinnedMessages(data.pinnedMessages || []);
    }
  }, [selectedChannelId]);

  const updateOnlineUsers = useCallback((userIdsArray) => {
    console.log("[ChatContext] Received 'onlineUsersUpdate' event with user IDs:", userIdsArray);
    setOnlineUserIds(new Set(userIdsArray));
  }, []);

  useEffect(() => {
    const cleanupFunctions = [];

    if (isConnected && isAuthenticated) {
      console.log("[ChatContext] Socket connected and user authenticated, setting up app-specific listeners.");

      cleanupFunctions.push(on('message', addMessage));
      cleanupFunctions.push(on('messageDeleted', ({ channelId: deletedInChannelId, messageId: deletedMessageId }) => {
        if (deletedInChannelId === selectedChannelId) {
          removeMessageFromState(deletedMessageId);
        }
      }));
      cleanupFunctions.push(on('channelPinsUpdated', updateChannelPins));
      cleanupFunctions.push(on('onlineUsersUpdate', updateOnlineUsers));
    } else {
      console.log("[ChatContext] Socket not connected or user not authenticated. Listeners not set up.");
    }

    return () => {
      console.log("[ChatContext] Cleaning up all app-specific socket listeners.");
      cleanupFunctions.forEach(cleanup => cleanup());
    };
  }, [isConnected, isAuthenticated, on, addMessage, removeMessageFromState, updateChannelPins, updateOnlineUsers, selectedChannelId]);

  // --- Go to message logic ---
  const handleGoToMessage = useCallback(
    async (targetWorkspaceId, targetChannelId, targetMessageId) => {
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
        setHighlightedMessageId(targetMessageId);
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
    selectWorkspace,
    selectChannel,
    fetchInitialWorkspaces,
    isSocketConnected: isConnected,
    highlightedMessageId,
    setHighlightedMessageId,
    handleGoToMessage,
    removeMessageFromState,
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