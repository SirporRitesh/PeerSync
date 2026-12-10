// src/components/MembersSection.js
import React from 'react';
import {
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

function MembersSection({
  selectedWorkspace,
  membersOpen,
  toggleMembersOpen,
  onlineUserIds,
  currentUserId,
  openDirectMessage,
}) {
  if (!selectedWorkspace || !selectedWorkspace.members) return null;
  return (
    <>
      <Divider sx={{ bgcolor: 'rgba(255, 255, 255, 0.1)', my: 1 }} />
      <List dense data-testid="members">
        <ListItemButton onClick={toggleMembersOpen} sx={{ '&:hover': { bgcolor: 'transparent' } }}>
          <ListItemIcon sx={{ minWidth: '20px' }}>
            {membersOpen ? (
              <ExpandMore sx={{ fontSize: '1rem' }} />
            ) : (
              <ChevronRightIcon sx={{ fontSize: '1rem' }} />
            )}
          </ListItemIcon>
          <ListItemText
            primary="Members"
            primaryTypographyProps={{
              variant: 'caption',
              fontWeight: 'bold',
              color: 'text.slackHeader',
              textTransform: 'uppercase',
            }}
          />
        </ListItemButton>
        <Collapse in={membersOpen} timeout="auto" unmountOnExit>
          <List component="div" disablePadding dense>
            {selectedWorkspace.members.map((member) => {
              if (!member.userId || !member.userId._id) return null;
              const { _id, username, email } = member.userId;
              const isMe = _id === currentUserId;
              return (
                <ListItemButton
                  key={_id}
                  onClick={isMe ? undefined : () => openDirectMessage(_id)}
                  title={isMe ? undefined : `Message ${username}`}
                  sx={{ pl: 3, cursor: isMe ? 'default' : 'pointer' }}
                >
                  <ListItemIcon>
                    <PresenceDot isOnline={onlineUserIds.has(_id)} />
                  </ListItemIcon>
                  <ListItemText
                    primary={`${username || email || 'Unknown'}${isMe ? ' (you)' : ''}`}
                    primaryTypographyProps={{ variant: 'body2', noWrap: true }}
                  />
                </ListItemButton>
              );
            })}
          </List>
        </Collapse>
      </List>
    </>
  );
}

export default MembersSection;