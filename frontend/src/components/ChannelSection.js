// src/components/ChannelSection.js
import React from 'react';
import {
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Collapse,
  CircularProgress,
  Box,
  List,
  ListItem,
  Input,
  Badge,
} from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import AddIcon from '@mui/icons-material/Add';
import TagIcon from '@mui/icons-material/Tag';
import { useSidebarUI } from '../hooks/useSidebarUI'; // <-- Import the custom hook

function ChannelSection({
  selectedWorkspace,
  channels,
  isLoadingChannels,
  selectedChannelId,
  selectChannel,
  unreadCounts,
  workspaces,
  fetchInitialWorkspaces,
  selectWorkspace,
  logoutUser,
}) {
  // Use the custom hook and destructure what ChannelSection needs
  const {
    channelsOpen,
    toggleChannelsOpen,
    showAddChannelInput,
    handleToggleAddChannelInput,
    addChannelInputRef,
    newChannelName,
    setNewChannelName,
    handleCreateChannel,
    setShowAddChannelInput, // <-- Add this from the hook
  } = useSidebarUI({
    selectedWorkspace,
    workspaces,
    fetchInitialWorkspaces,
    selectWorkspace,
    selectChannel,
    logoutUser,
  });

  if (!selectedWorkspace) return null;
  return (
    <>
      <ListItemButton
        onClick={toggleChannelsOpen}
        sx={{ '&:hover': { bgcolor: 'transparent' }, pl: 1, pr: 0.5 }}
      >
        <ListItemIcon sx={{ minWidth: '20px' }}>
          {channelsOpen ? (
            <ExpandMore sx={{ fontSize: '1rem' }} />
          ) : (
            <ChevronRightIcon sx={{ fontSize: '1rem' }} />
          )}
        </ListItemIcon>
        <ListItemText
          primary="Channels"
          primaryTypographyProps={{
            variant: 'caption',
            fontWeight: 'bold',
            color: 'text.slackHeader',
            textTransform: 'uppercase',
          }}
        />
        <IconButton
          size="small"
          onClick={handleToggleAddChannelInput}
          sx={{
            color: 'text.slackHeader',
            '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' },
          }}
        >
          <AddIcon sx={{ fontSize: '1rem' }} />
        </IconButton>
      </ListItemButton>
      <Collapse in={channelsOpen} timeout="auto" unmountOnExit>
        {isLoadingChannels ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 1 }}>
            <CircularProgress size={20} color="inherit" />
          </Box>
        ) : (
          <List component="div" disablePadding dense>
            {channels.length === 0 && (
              <ListItemText
                primary="No channels yet."
                sx={{ pl: 3 }}
                primaryTypographyProps={{ variant: 'body2' }}
              />
            )}
            {Array.isArray(channels) &&
              channels.map((ch) => (
                <ListItemButton
                  key={ch._id}
                  selected={selectedChannelId === ch._id}
                  onClick={() => selectChannel(ch._id)}
                  sx={{ pl: 3, pr: 3 }}
                >
                  <ListItemText
                    primary={ch.name}
                    primaryTypographyProps={{
                      noWrap: true,
                      fontWeight: unreadCounts[ch._id] ? 'bold' : 'normal',
                    }}
                  />
                  <Badge badgeContent={unreadCounts[ch._id] || 0} max={99} />
                </ListItemButton>
              ))}
            {/* Inline Add Channel Input */}
            {showAddChannelInput && (
              <ListItem sx={{ pl: 3, pt: 0.5, pb: 0.5 }}>
                <ListItemIcon>
                  <TagIcon sx={{ fontSize: '1.1rem' }} />
                </ListItemIcon>
                <Input
                  inputRef={addChannelInputRef}
                  disableUnderline
                  fullWidth
                  placeholder="new-channel-name"
                  value={newChannelName}
                  onChange={(e) =>
                    setNewChannelName(e.target.value.toLowerCase().replace(/\s+/g, '-'))
                  }
                  onKeyDown={handleCreateChannel}
                  onBlur={() => {
                    if (!newChannelName.trim()) setShowAddChannelInput(false);
                  }}
                  sx={{ color: 'text.slack', fontSize: '0.9rem' }}
                />
              </ListItem>
            )}
          </List>
        )}
      </Collapse>
    </>
  );
}

export default ChannelSection;