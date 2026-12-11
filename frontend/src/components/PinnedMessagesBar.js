import React, { useState } from 'react';
import { Box, ButtonBase, Typography, IconButton, Collapse, Fade } from '@mui/material';
import PushPinIcon from '@mui/icons-material/PushPin';
import CloseIcon from '@mui/icons-material/Close';
import { useChat } from '../contexts/ChatContext';
import { previewOf } from '../utils/files';

export default function PinnedMessagesBar() {
  const { currentChannelPinnedMessages, setHighlightedMessageId } = useChat();
  const [hiddenPinIds, setHiddenPinIds] = useState([]);

  const visiblePins = currentChannelPinnedMessages.filter(
    (pin) => !hiddenPinIds.includes(pin._id)
  );

  if (visiblePins.length === 0) return null;

  return (
    <Collapse in={visiblePins.length > 0}>
      <Box sx={{
        bgcolor: 'background.paper',
        borderBottom: '1px solid',
        borderColor: 'divider',
        px: 2, py: 1, display: 'flex', gap: 2, alignItems: 'center', position: 'sticky', top: 0, zIndex: 2
      }}>
        {visiblePins.map((pin) => (
          <Fade in key={pin._id}>
            <Box sx={{ display: 'flex', alignItems: 'center', mr: 2 }}>
              <ButtonBase
                onClick={() => setHighlightedMessageId(pin.messageId?._id)}
                disabled={!pin.messageId}
                title="Go to message"
                sx={{ borderRadius: 1, px: 0.5, py: 0.25, '&:hover': { bgcolor: 'action.hover' } }}
              >
                <PushPinIcon fontSize="small" color="primary" sx={{ mr: 0.5 }} />
                <Typography variant="body2" sx={{ maxWidth: 180, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {previewOf(pin.messageId) || '[Deleted]'}
                </Typography>
              </ButtonBase>
              <IconButton size="small" onClick={() => setHiddenPinIds(ids => [...ids, pin._id])}>
                <CloseIcon fontSize="small" />
              </IconButton>
              {/* Add "Unpin" as needed */}
            </Box>
          </Fade>
        ))}
      </Box>
    </Collapse>
  );
}