// src/components/DirectMessagesSection.js
import React from 'react';
import {
  Badge,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Collapse,
  Divider,
} from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import PresenceDot from './PresenceDot';

function DirectMessagesSection({
  selectedWorkspace,
  directMessages,
  selectedChannelId,
  selectChannel,
  onlineUserIds,
  unreadCounts,
  dmsOpen,
  toggleDmsOpen,
}) {
  if (!selectedWorkspace) return null;

  const conversations = directMessages
    .filter((dm) => dm.workspaceId === selectedWorkspace._id)
    .sort((a, b) => a.user.username.localeCompare(b.user.username));

  return (
    <>
      <Divider sx={{ bgcolor: 'rgba(255, 255, 255, 0.1)', my: 1 }} />
      <List dense data-testid="direct-messages">
        <ListItemButton onClick={toggleDmsOpen} sx={{ '&:hover': { bgcolor: 'transparent' } }}>
          <ListItemIcon sx={{ minWidth: '20px' }}>
            {dmsOpen ? (
              <ExpandMore sx={{ fontSize: '1rem' }} />
            ) : (
              <ChevronRightIcon sx={{ fontSize: '1rem' }} />
            )}
          </ListItemIcon>
          <ListItemText
            primary="Direct Messages"
            primaryTypographyProps={{
              variant: 'caption',
              fontWeight: 'bold',
              color: 'text.slackHeader',
              textTransform: 'uppercase',
            }}
          />
        </ListItemButton>
        <Collapse in={dmsOpen} timeout="auto" unmountOnExit>
          <List component="div" disablePadding dense>
            {conversations.length === 0 && (
              <ListItemText
                primary="Pick a member below to start a chat."
                sx={{ pl: 3, pt: 0.5, pb: 0.5 }}
                primaryTypographyProps={{
                  variant: 'body2',
                  fontStyle: 'italic',
                  color: 'text.slack',
                }}
              />
            )}
            {conversations.map(({ _id, user }) => (
              <ListItemButton
                key={_id}
                selected={selectedChannelId === _id}
                onClick={() => selectChannel(_id)}
                sx={{ pl: 3, pr: 3 }}
              >
                <ListItemIcon>
                  <PresenceDot isOnline={onlineUserIds.has(user._id)} />
                </ListItemIcon>
                <ListItemText
                  primary={user.username}
                  primaryTypographyProps={{
                    variant: 'body2',
                    noWrap: true,
                    fontWeight: unreadCounts[_id] ? 'bold' : 'normal',
                  }}
                />
                <Badge badgeContent={unreadCounts[_id] || 0} max={99} />
              </ListItemButton>
            ))}
          </List>
        </Collapse>
      </List>
    </>
  );
}

export default DirectMessagesSection;
