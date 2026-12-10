//frontend/src/components/Topbar.js
import React, { useState } from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Box,
  Avatar,
  IconButton,
  AvatarGroup // Import AvatarGroup
} from '@mui/material';
import HeadsetIcon from '@mui/icons-material/Headset'; // Huddle/Call icon
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'; // Details icon
import StarIcon from '@mui/icons-material/Star';
import { useChat } from '../contexts/ChatContext';
import MentionsBell from './MentionsBell';
import PresenceDot from './PresenceDot';
import StarredMessagesPanel from './StarredMessagesPanel';

export default function TopBar() {
  const { conversation, onlineUserIds } = useChat();
  const [starredOpen, setStarredOpen] = useState(false);

  // Dummy participant data
  const participants = [
    { alt: 'Ritesh Sirpor', src: '/path/to/lisa.jpg' },
    { alt: 'Arcadio Buendía', src: '/path/to/arcadio.jpg' },
    { alt: 'Matt Brewer', src: '/path/to/matt.jpg' },
    { alt: 'Extra User 1', src: '/path/to/extra1.jpg' },
  ];

  return (
    <>
      <AppBar
        position="sticky"
        sx={{
          bgcolor: 'background.paper', // Use theme background
          color: 'text.primary', // Use theme text color
          boxShadow: 'none',
          borderBottom: '1px solid', // Add border
          borderColor: 'divider', // Use theme divider color
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between', minHeight: '50px !important' }}> {/* Adjust height */}
          {/* Left Side: the open channel or person. Offset by the width of the fixed sidebar. */}
          <Box data-testid="conversation-title" sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: '280px', minWidth: 0 }}>
            {conversation?.user && <PresenceDot isOnline={onlineUserIds.has(conversation.user._id)} />}
            {conversation && (
              <Typography variant="h6" noWrap>
                {conversation.user ? conversation.name : `# ${conversation.name}`}
              </Typography>
            )}
            {conversation?.user && (
              <Typography variant="body2" color="text.secondary" noWrap>
                {conversation.user.firstName} {conversation.user.lastName}
              </Typography>
            )}
          </Box>

          {/* Right Side: Participants and Actions */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {/* Avatar Group */}
            <AvatarGroup max={4} sx={{ '& .MuiAvatar-root': { width: 28, height: 28, fontSize: '0.75rem', marginLeft: '-8px' } }}>
              {participants.map((p, i) => (
                <Avatar key={i} alt={p.alt} src={p.src}>{!p.src ? p.alt[0] : null}</Avatar>
              ))}
            </AvatarGroup>
            {/* Participant Count */}
             <Typography variant="body2" sx={{mr: 1}}>17</Typography>

            {/* Action Icons */}
            <IconButton size="small"><HeadsetIcon /></IconButton>
            <IconButton size="small"><InfoOutlinedIcon /></IconButton> {/* Details Icon */}
            <MentionsBell />
            <IconButton onClick={() => setStarredOpen(true)}>
              <StarIcon />
            </IconButton>
          </Box>
        </Toolbar>
      </AppBar>
      <StarredMessagesPanel open={starredOpen} onClose={() => setStarredOpen(false)} />
    </>
  );
}