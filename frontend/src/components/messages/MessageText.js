// components/messages/MessageText.js — message text with @mentions drawn as pills.
import React, { useMemo } from 'react';
import { Box, Typography } from '@mui/material';
import { splitMentions } from './mentions';
import { accent, accentTint, muted, selfMention } from './tokens';

export default function MessageText({ message, usernames, currentUsername }) {
  const parts = useMemo(
    () => (message.deletedAt ? [{ text: message.content }] : splitMentions(message.content, usernames)),
    [message.content, message.deletedAt, usernames]
  );

  return (
    <Typography
      variant="body2"
      sx={{
        lineHeight: 1.5,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
        ...(message.deletedAt && { fontStyle: 'italic', color: muted }),
      }}
    >
      {parts.map((part, i) => {
        if (!part.mention) return <React.Fragment key={i}>{part.text}</React.Fragment>;
        const isMe = part.mention === currentUsername;
        return (
          <Box
            key={i}
            component="span"
            data-mention={part.mention}
            sx={{
              px: '3px',
              mx: '-1px',
              borderRadius: '4px',
              fontWeight: 700,
              bgcolor: isMe ? selfMention.bg : accentTint,
              color: isMe ? selfMention.fg : accent,
            }}
          >
            @{part.mention}
          </Box>
        );
      })}
      {message.editedAt && !message.deletedAt && ' '}
      {message.editedAt && !message.deletedAt && (
        <Box
          component="span"
          title={`Edited ${new Date(message.editedAt).toLocaleString()}`}
          sx={{ fontSize: '0.72rem', color: muted }}
        >
          (edited)
        </Box>
      )}
    </Typography>
  );
}
