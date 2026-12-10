// src/services/api.js
import axios from 'axios';
import { API_BASE_URL } from '../config';
import { getToken } from './session';

// Create an Axios instance
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attaches the JWT token to requests
apiClient.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// --- Authentication ---
export const login = async (email, password) => {
  const sanitizedEmail = email.trim().toLowerCase(); // Sanitize email
  const response = await apiClient.post('/auth/login', { email: sanitizedEmail, password });
  return response.data; // { message: '...', token: '...' }
};

export const signup = async (userData) => {
  try {
    // Prepare the payload based on signup action
    const payload = {
      firstName: userData.firstName,
      lastName: userData.lastName,
      username: userData.username,
      email: String(userData.email).trim().toLowerCase(),
      password: userData.password,
    };

    // Add workspace-specific data based on the action
    if (userData.inviteCode) {
      payload.inviteCode = userData.inviteCode.toUpperCase();
      payload.action = 'join';
    } else if (userData.workspaceName) {
      payload.workspaceName = userData.workspaceName.trim();
      payload.action = 'create';
    }

    console.log('Attempting signup with payload:', {
      ...payload,
      password: '[REDACTED]'
    });

    const response = await apiClient.post('/auth/signup', payload);
    console.log('Signup success response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Signup API error:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      headers: error.response?.headers
    });
    throw error;
  }
};

export const getUserInfo = async (token) => {
  const response = await apiClient.get('/auth/user', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data; // Ensure your backend has an endpoint to return user info
};

// --- Workspaces ---
export const fetchWorkspaces = async () => {
  const response = await apiClient.get('/workspace');
  return response.data; // Array of workspaces
};

export const fetchWorkspaceDetails = async (workspaceId) => {
  const response = await apiClient.get(`/workspace/${workspaceId}`);
  return response.data; // Single workspace object with channels populated
};

export const createWorkspace = async (name) => {
  const response = await apiClient.post('/workspace', { name });
  return response.data; // { message, workspace }
};

export const addUserToWorkspace = async (workspaceId, identifier) => {
  const response = await apiClient.post(`/workspace/${workspaceId}/members/add`, { identifier });
  return response.data;
};

// --- Workspace Membership ---
export const leaveWorkspace = async (workspaceId) => {
  const response = await apiClient.delete(`/workspace/${workspaceId}/members/me`);
  return response.data;
};

export const joinWorkspace = async (inviteCode) => {
  const response = await apiClient.post(`/workspace/join`, { inviteCode });
  return response.data;
};

// --- Channels ---
export const fetchChannelDetails = async (channelId) => {
  const response = await apiClient.get(`/channels/${channelId}`);
  return response.data; // Channel object potentially with messages
};

export const fetchUnreadCounts = async () => {
  const response = await apiClient.get('/channels/unread');
  return response.data; // { [channelId]: count }
};

export const createChannel = async (workspaceId, name) => {
  const response = await apiClient.post('/channels', { workspaceId, name });
  return response.data;
};

// --- Messages ---
// parentMessageId makes it a reply in that message's thread
export const postMessage = async (channelId, content, parentMessageId) => {
  const response = await apiClient.post('/messages', { channelId, content, parentMessageId });
  return response.data; // { message }
};

// A page of top-level messages, oldest first. `before` is the oldest message ID already loaded.
export const fetchMessagesForChannel = async (channelId, before) => {
  const response = await apiClient.get(`/messages/${channelId}/messages`, { params: before ? { before } : {} });
  return response.data; // { messages, hasMore }
};

export const fetchThread = async (messageId) => {
  const response = await apiClient.get(`/messages/${messageId}/thread`);
  return response.data; // { parent, replies }
};

export const editMessage = async (messageId, content) => {
  const response = await apiClient.patch(`/messages/${messageId}`, { content });
  return response.data; // { message }
};

export const deleteMessage = async (messageId) => {
  const response = await apiClient.delete(`/messages/${messageId}`);
  return response.data;
};

// Adds the reaction, or removes it if you already reacted with that emoji
export const toggleReaction = async (messageId, emoji) => {
  const response = await apiClient.post(`/messages/${messageId}/reactions`, { emoji });
  return response.data; // { message }
};

// --- Direct Messages ---
export const fetchDirectMessages = async () => {
  const response = await apiClient.get('/dms');
  return response.data; // [{ _id, workspaceId, user }]; _id works as a channel ID everywhere
};

export const openDirectMessage = async (workspaceId, userId) => {
  const response = await apiClient.post('/dms', { workspaceId, userId });
  return response.data;
};

// --- Mentions ---
export const fetchMentions = async () => {
  const response = await apiClient.get('/mentions');
  return response.data; // { unreadCount, mentions }
};

export const markMentionsRead = async () => {
  const response = await apiClient.post('/mentions/read');
  return response.data;
};

// --- Starred Messages ---
export const starMessage = async ({ messageId, workspaceId, channelId }) => {
  const response = await apiClient.post('/user/messages/star', { messageId, workspaceId, channelId });
  return response.data;
};

export const unstarMessage = async (messageId) => {
  const response = await apiClient.delete(`/user/messages/unstar/${messageId}`);
  return response.data;
};

export const getStarredMessages = async () => {
  const response = await apiClient.get('/user/messages/starred');
  return response.data.starred; // Array of starred message entries
};

// --- Pinned Messages ---
export const pinMessage = async (channelId, messageId, replaceOldest = false) => {
  const response = await apiClient.post(`/channels/${channelId}/pins`, { messageId, replaceOldest });
  return response.data;
};

// Robust unpinMessage: takes channelId and pinEntryId (the _id of the pin entry in pinnedMessages array)
export const unpinMessage = async (channelId, pinEntryId) => {
  const response = await apiClient.delete(`/channels/${channelId}/pins/${pinEntryId}`);
  return response.data;
};

// Add other API calls as needed (create workspace, create channel, invite user, etc.)

export default apiClient; // Export the configured instance if needed elsewhere

