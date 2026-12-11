import React from 'react';
import { Drawer, List, ListItem, ListItemText, IconButton, Typography, Button } from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import { useUserPreferences } from '../contexts/UserPreferencesContext';
import EmptyState from './feedback/EmptyState';
import MessageListSkeleton from './feedback/MessageListSkeleton';
import { previewOf } from '../utils/files';

export default function StarredMessagesPanel({ open, onClose, onGoToMessage }) {
  const { starredMessagesList, isLoadingStarredMessages, unstarMessage } = useUserPreferences();

  return (
    <Drawer anchor="right" open={open} onClose={onClose}>
      <Typography variant="h6" sx={{ p: 2 }}>
        Starred Messages
      </Typography>
      <List sx={{ width: { xs: '100vw', sm: 360 }, px: 1 }}>
        {isLoadingStarredMessages ? (
          <MessageListSkeleton rows={3} />
        ) : starredMessagesList.length === 0 ? (
          <EmptyState compact title="Star messages to find them here" body="Use the star on any message to save it for later." />
        ) : (
          starredMessagesList.map((star) => (
            <ListItem
              key={star.messageId?._id}
              secondaryAction={
                <IconButton edge="end" onClick={() => unstarMessage(star.messageId._id)}>
                  <StarIcon color="warning" />
                </IconButton>
              }
              alignItems="flex-start"
            >
              <ListItemText
                primary={previewOf(star.messageId).slice(0, 60) || '[Deleted]'}
                secondary={
                  <>
                    <Typography variant="caption">
                      {star.channelId?.isDirect ? 'Direct message' : `Channel: ${star.channelId?.name}`}
                    </Typography>
                    <Button
                      size="small"
                      onClick={() =>
                        onGoToMessage &&
                        onGoToMessage(star.workspaceId, star.channelId, star.messageId?._id)
                      }
                      sx={{ ml: 1 }}
                    >
                      Go to message
                    </Button>
                  </>
                }
              />
            </ListItem>
          ))
        )}
      </List>
    </Drawer>
  );
}