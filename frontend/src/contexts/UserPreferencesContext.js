import React, { createContext, useContext, useState, useCallback } from 'react';
import * as api from '../services/api';

const UserPreferencesContext = createContext();

export function UserPreferencesProvider({ children }) {
  const [starredMessagesList, setStarredMessagesList] = useState([]);
  const [isLoadingStarredMessages, setIsLoadingStarredMessages] = useState(false);

  const fetchStarredMessages = useCallback(async () => {
    setIsLoadingStarredMessages(true);
    try {
      const starred = await api.getStarredMessages();
      setStarredMessagesList(starred || []);
    } catch (err) {
      setStarredMessagesList([]);
    } finally {
      setIsLoadingStarredMessages(false);
    }
  }, []);

  const starMessage = async (data) => {
    await api.starMessage(data);
    fetchStarredMessages();
  };

  const unstarMessage = async (messageId) => {
    await api.unstarMessage(messageId);
    fetchStarredMessages();
  };

  const isMessageStarred = (messageId) =>
    starredMessagesList.some((m) => m.messageId?._id === messageId);

  return (
    <UserPreferencesContext.Provider
      value={{
        starredMessagesList,
        isLoadingStarredMessages,
        fetchStarredMessages,
        starMessage,
        unstarMessage,
        isMessageStarred,
      }}
    >
      {children}
    </UserPreferencesContext.Provider>
  );
}

export const useUserPreferences = () => useContext(UserPreferencesContext);