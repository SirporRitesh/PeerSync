import React from 'react';
import { Drawer, List, ListItem, ListItemText, IconButton, Typography, Button } from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import { useUserPreferences } from '../contexts/UserPreferencesContext';

export default function StarredMessagesPanel({ open, onClose, onGoToMessage }) {
  const { starredMessagesList, isLoadingStarredMessages, unstarMessage } = useUserPreferences();

  return (
    <Drawer anchor="right" open={open} onClose={onClose}>
      <Typography variant="h6" sx={{ p: 2 }}>
        Starred Messages
      </Typography>
      <List sx={{ width: 350 }}>
        {isLoadingStarredMessages ? (
          <ListItem>
            <ListItemText primary="Loading..." />
          </ListItem>
        ) : starredMessagesList.length === 0 ? (
          <ListItem>
            <ListItemText primary="No starred messages." />
          </ListItem>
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
                primary={star.messageId?.content?.slice(0, 60) || '[Deleted]'}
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