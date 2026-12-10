import { useCallback, useEffect, useState } from 'react';
import * as api from '../services/api';
import { useChat } from '../contexts/ChatContext';

const EMPTY = { unreadCount: 0, mentions: [] };

// Keep mentions that arrived live while the list was loading (IDs sort by creation time)
const merge = (loaded, current) => {
  const newestLoadedId = loaded.mentions[0]?._id || '';
  const newer = current.mentions.filter((mention) => mention._id > newestLoadedId);
  return {
    unreadCount: loaded.unreadCount + newer.filter((mention) => !mention.read).length,
    mentions: [...newer, ...loaded.mentions],
  };
};

// Messages that mention the signed-in user as @username, kept up to date live.
export function useMentions() {
  const { socket, isSocketConnected } = useChat();
  const [state, setState] = useState(EMPTY);

  // Load on connect, and again after reconnecting to pick up whatever we missed
  useEffect(() => {
    if (!isSocketConnected) return undefined;
    let cancelled = false;
    api
      .fetchMentions()
      .then((loaded) => !cancelled && setState((current) => merge(loaded, current)))
      .catch((err) => console.error('Failed to load mentions:', err.message));
    return () => {
      cancelled = true;
    };
  }, [isSocketConnected]);

  const setAllRead = useCallback(() => {
    setState(({ mentions }) => ({
      unreadCount: 0,
      mentions: mentions.map((mention) => ({ ...mention, read: true })),
    }));
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const onMention = (mention) =>
      setState((current) =>
        current.mentions.some(({ _id }) => _id === mention._id)
          ? current
          : {
              unreadCount: current.unreadCount + 1,
              mentions: [mention, ...current.mentions],
            }
      );
    socket.on('mention', onMention);
    socket.on('mentionsRead', setAllRead);
    return () => {
      socket.off('mention', onMention);
      socket.off('mentionsRead', setAllRead);
      setState(EMPTY);
    };
  }, [socket, setAllRead]);

  const markAllRead = useCallback(() => {
    setAllRead();
    api.markMentionsRead().catch((err) => console.error('Failed to mark mentions read:', err.message));
  }, [setAllRead]);

  return { ...state, markAllRead };
}
