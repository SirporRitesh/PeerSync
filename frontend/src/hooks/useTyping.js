import { useCallback, useEffect, useRef, useState } from 'react';

const RESEND_MS = 2000; // how often we repeat "still typing"
const EXPIRE_MS = 4000; // when we stop believing someone who went quiet

// Returns setTyping(isTyping), to be called as the draft changes.
export function useTypingSender(socket, channelId) {
  const lastSentAt = useRef(0); // 0 = not typing

  const setTyping = useCallback(
    (isTyping) => {
      if (!socket?.connected || !channelId) return;
      const now = Date.now();
      if (isTyping ? now - lastSentAt.current < RESEND_MS : !lastSentAt.current) return;
      lastSentAt.current = isTyping ? now : 0;
      socket.emit('typing', { channelId, isTyping });
    },
    [socket, channelId]
  );

  // Stop typing in the old channel when switching
  useEffect(() => () => setTyping(false), [setTyping]);

  return setTyping;
}

// Returns the usernames of other people typing in the channel.
export function useTypingUsers(socket, channelId) {
  const [typing, setTyping] = useState({}); // userId -> username

  useEffect(() => {
    if (!socket || !channelId) return undefined;
    const timers = {};

    const stop = (userId) => {
      clearTimeout(timers[userId]);
      setTyping(({ [userId]: _, ...others }) => others);
    };
    // Senders say when they stop. Don't infer it from their message arriving: by then they may
    // already be typing the next one.
    const onTyping = (event) => {
      if (event.channelId !== channelId) return;
      stop(event.userId);
      if (!event.isTyping) return;
      setTyping((current) => ({ ...current, [event.userId]: event.username }));
      timers[event.userId] = setTimeout(() => stop(event.userId), EXPIRE_MS);
    };

    socket.on('userTyping', onTyping);
    return () => {
      socket.off('userTyping', onTyping);
      Object.values(timers).forEach(clearTimeout);
      setTyping({});
    };
  }, [socket, channelId]);

  return Object.values(typing);
}
