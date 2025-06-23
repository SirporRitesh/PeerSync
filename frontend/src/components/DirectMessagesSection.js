// src/components/DirectMessagesSection.js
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

function DirectMessagesSection({ selectedWorkspace, dmsOpen, toggleDmsOpen }) {
  if (!selectedWorkspace) return null;
  return (
    <>
      <Divider sx={{ bgcolor: 'rgba(255, 255, 255, 0.1)', my: 1 }} />
      <List dense>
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
            <ListItemText
              primary="No direct messages yet."
              sx={{ pl: 3, pt: 0.5, pb: 0.5 }}
              primaryTypographyProps={{
                variant: 'body2',
                fontStyle: 'italic',
                color: 'text.slack',
              }}
            />
          </List>
        </Collapse>
      </List>
    </>
  );
}

export default DirectMessagesSection;