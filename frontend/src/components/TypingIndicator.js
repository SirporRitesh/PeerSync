import React from 'react';
import { Typography } from '@mui/material';
import { useChat } from '../contexts/ChatContext';
import { useTypingUsers } from '../hooks/useTyping';

const describe = (names) => {
  if (names.length === 0) return '';
  if (names.length === 1) return `${names[0]} is typing…`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
  return 'Several people are typing…';
};

// Its own component so that typing events don't re-render the message list.
export default function TypingIndicator() {
  const { socket, selectedChannelId } = useChat();
  const names = useTypingUsers(socket, selectedChannelId);

  return (
    <Typography
      variant="caption"
      component="div"
      aria-live="polite"
      data-testid="typing-indicator"
      noWrap
      // Fixed height, so the layout doesn't jump. Without flexShrink: 0, a long message list squeezes
      // this row until the text can't be seen.
      sx={{ height: 20, flexShrink: 0, px: 2, fontStyle: 'italic' }}
    >
      {describe(names)}
    </Typography>
  );
}
