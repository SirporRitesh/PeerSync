// components/messages/ReactionPills.js — one pill per emoji; click to add or take back yours.
import React from 'react';
import { Box, ButtonBase, Tooltip } from '@mui/material';
import AddReactionOutlinedIcon from '@mui/icons-material/AddReactionOutlined';
import { accent, accentTint, accentTintStrong, hairline, muted, reducedMotion } from './tokens';

const pillSx = {
  height: 26,
  px: 1,
  gap: 0.5,
  borderRadius: '999px',
  border: '1px solid',
  fontSize: '0.8rem',
  fontWeight: 700,
  transition: 'background-color 120ms, border-color 120ms',
};

const describe = (names, emoji) => {
  if (names.length <= 3) return `${names.join(', ')} reacted with ${emoji}`;
  return `${names.slice(0, 3).join(', ')} and ${names.length - 3} more reacted with ${emoji}`;
};

export default function ReactionPills({ reactions, currentUserId, nameOf, onToggle, onAdd }) {
  if (!reactions?.length) return null;
  return (
    <Box data-testid="reactions" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
      {reactions.map(({ emoji, userIds }) => {
        const mine = userIds.includes(currentUserId);
        const names = userIds.map((id) => (id === currentUserId ? 'You' : nameOf(id)));
        return (
          <Tooltip key={emoji} title={describe(names, emoji)} placement="top" arrow>
            <ButtonBase
              aria-pressed={mine}
              aria-label={`${emoji} ${userIds.length}`}
              onClick={() => onToggle(emoji)}
              sx={{
                ...pillSx,
                bgcolor: mine ? accentTint : '#fff',
                borderColor: mine ? accent : hairline,
                color: mine ? accent : muted,
                '&:hover': { borderColor: mine ? accent : '#c9c4d1', bgcolor: mine ? accentTintStrong : '#faf9fb' },
              }}
            >
              <Box component="span" sx={{ fontSize: '0.95rem', lineHeight: 1 }}>{emoji}</Box>
              <Box
                component="span"
                key={userIds.length} // replays the bump when the count changes
                sx={{
                  fontVariantNumeric: 'tabular-nums',
                  animation: 'reaction-bump 180ms ease-out',
                  '@keyframes reaction-bump': { from: { transform: 'translateY(-3px)', opacity: 0.4 } },
                  [reducedMotion]: { animation: 'none' },
                }}
              >
                {userIds.length}
              </Box>
            </ButtonBase>
          </Tooltip>
        );
      })}
      <Tooltip title="Add reaction" placement="top" arrow>
        <ButtonBase
          aria-label="Add reaction"
          onClick={(e) => onAdd(e.currentTarget)}
          sx={{ ...pillSx, borderColor: hairline, color: muted, '&:hover': { color: accent, borderColor: '#c9c4d1' } }}
        >
          <AddReactionOutlinedIcon sx={{ fontSize: 16 }} />
        </ButtonBase>
      </Tooltip>
    </Box>
  );
}
