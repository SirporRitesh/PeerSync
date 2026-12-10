// components/messages/EmojiPicker.js — the six quick reactions, one tap each.
import React from 'react';
import { Box, ButtonBase, Popover } from '@mui/material';
import { floatingShadow, hairline, reducedMotion, REACTION_EMOJIS, accentTint } from './tokens';

export default function EmojiPicker({ anchorEl, onClose, onPick, mine = [] }) {
  return (
    <Popover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transitionDuration={{ enter: 140, exit: 90 }}
      PaperProps={{
        'data-testid': 'emoji-picker',
        sx: { mt: -0.75, borderRadius: '999px', border: `1px solid ${hairline}`, boxShadow: floatingShadow },
      }}
    >
      <Box role="menu" aria-label="Add a reaction" sx={{ display: 'flex', gap: 0.25, p: 0.5 }}>
        {REACTION_EMOJIS.map((emoji) => (
          <ButtonBase
            key={emoji}
            role="menuitem"
            aria-label={`React with ${emoji}`}
            onClick={() => {
              onPick(emoji);
              onClose();
            }}
            sx={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              fontSize: '1.3rem',
              bgcolor: mine.includes(emoji) ? accentTint : 'transparent',
              transition: 'transform 120ms cubic-bezier(.2,.8,.2,1.4), background-color 120ms',
              '&:hover, &.Mui-focusVisible': { transform: 'scale(1.22)', bgcolor: accentTint },
              '&:active': { transform: 'scale(1.05)' },
              [reducedMotion]: { transition: 'none', '&:hover, &.Mui-focusVisible': { transform: 'none' } },
            }}
          >
            {emoji}
          </ButtonBase>
        ))}
      </Box>
    </Popover>
  );
}
