// src/components/MembersSection.js
import React from 'react';
import {
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Collapse,
  Divider,
  Box,
} from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

function MembersSection({ selectedWorkspace, membersOpen, toggleMembersOpen, onlineUserIds }) {
  if (!selectedWorkspace || !selectedWorkspace.members) return null;
  return (
    <>
      <Divider sx={{ bgcolor: 'rgba(255, 255, 255, 0.1)', my: 1 }} />
      <List dense>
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
              const isOnline = onlineUserIds.has(member.userId._id);
              return (
                <ListItemButton key={member.userId._id} sx={{ pl: 3 }}>
                  <ListItemIcon>
                    <Box
                      role="img"
                      aria-label={isOnline ? 'Online' : 'Offline'}
                      title={isOnline ? 'Online' : 'Offline'}
                      sx={{
                        width: 8,
                        height: 8,
                        bgcolor: isOnline ? '#2ee59d' : 'grey.600',
                        borderRadius: '50%',
                        mr: 1,
                      }}
                    />
                  </ListItemIcon>
                  <ListItemText
                    primary={member.userId.username || member.userId.email || 'Unknown'}
                    primaryTypographyProps={{ variant: 'body2' }}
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