// contexts/ProfileContext.js — the latest name, status and avatar of anyone who has changed them,
// so every place that shows a person updates live, however old its own copy of them is.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as api from '../services/api';
import { useAuth } from './AuthContext';
import { useChat } from './ChatContext';

const ProfileContext = createContext({ profiles: {}, putProfile: () => {} });

export const ProfileProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const { socket, isSocketConnected } = useChat();
  const [profiles, setProfiles] = useState({});

  const putProfile = useCallback(
    (profile) => setProfiles((current) => ({ ...current, [profile._id]: profile })),
    []
  );

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('profileUpdated', putProfile);
    return () => socket.off('profileUpdated', putProfile);
  }, [socket, putProfile]);

  // The saved session only holds your name and ID, so fetch the rest (again after a reconnect)
  useEffect(() => {
    if (!isAuthenticated) return;
    api.fetchMyProfile().then(putProfile).catch((err) => console.error('Failed to load your profile:', err.message));
  }, [isAuthenticated, isSocketConnected, putProfile]);

  const value = useMemo(() => ({ profiles, putProfile }), [profiles, putProfile]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
};

export const useProfileStore = () => useContext(ProfileContext);

// `user` with any newer details applied
export const useProfile = (user) => {
  const { profiles } = useContext(ProfileContext);
  const latest = profiles[user?._id || user?.id];
  if (!latest || (user.updatedAt && user.updatedAt > latest.updatedAt)) return user;
  return { ...user, ...latest };
};
