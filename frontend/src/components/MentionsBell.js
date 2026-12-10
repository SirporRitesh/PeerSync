import React, { useEffect, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Divider,
  IconButton,
  MenuItem,
  MenuList,
  Popover,
  Typography,
} from '@mui/material';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import { useChat } from '../contexts/ChatContext';
import { useMentions } from '../hooks/useMentions';

// Top-bar bell: counts and lists messages that @mention the signed-in user.
export default function MentionsBell() {
  const { handleGoToMessage } = useChat();
  const { mentions, unreadCount, markAllRead } = useMentions();
  const [anchorEl, setAnchorEl] = useState(null);
  const [newIds, setNewIds] = useState(new Set()); // stay highlighted until the list is closed
  const open = Boolean(anchorEl);

  const [canAskToNotify, setCanAskToNotify] = useState(
    'Notification' in window && Notification.permission === 'default'
  );
  // Browsers only allow this prompt in response to a click
  const enableDesktopNotifications = async () => {
    const permission = await Notification.requestPermission();
    setCanAskToNotify(permission === 'default');
  };

  // Opening the list reads everything in it, including mentions that arrive while it's open
  useEffect(() => {
    if (!open || unreadCount === 0) return;
    const unreadIds = mentions.filter((mention) => !mention.read).map((mention) => mention._id);
    setNewIds((ids) => new Set([...ids, ...unreadIds]));
    markAllRead();
  }, [open, unreadCount, mentions, markAllRead]);

  const close = () => {
    setAnchorEl(null);
    setNewIds(new Set());
  };

  const goTo = (mention) => {
    close();
    handleGoToMessage(mention.workspaceId, mention.channelId, mention.messageId, mention.parentMessageId);
  };

  return (
    <>
      <IconButton
        size="small"
        onClick={(event) => setAnchorEl(event.currentTarget)}
        title="Mentions"
        aria-label={unreadCount ? `Mentions, ${unreadCount} unread` : 'Mentions'}
      >
        <Badge badgeContent={unreadCount} max={99}>
          <NotificationsNoneIcon />
        </Badge>
      </IconButton>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{ sx: { width: 340, maxHeight: 440 } }}
      >
        <Typography variant="h6" sx={{ px: 2, py: 1.5 }}>Mentions</Typography>
        <Divider />
        {mentions.length === 0 ? (
          <Typography color="text.secondary" sx={{ p: 2 }}>
            When someone mentions you with @username, it will show up here.
          </Typography>
        ) : (
          <MenuList disablePadding data-testid="mentions-list">
            {mentions.map((mention) => (
              <MenuItem
                key={mention._id}
                onClick={() => goTo(mention)}
                sx={{
                  display: 'block',
                  whiteSpace: 'normal',
                  py: 1,
                  bgcolor: newIds.has(mention._id) ? 'action.selected' : 'transparent',
                }}
              >
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  <strong>{mention.senderName}</strong> in{' '}
                  {mention.isDirect ? 'a direct message' : <strong>#{mention.channelName}</strong>}:{' '}
                  {mention.preview}
                </Typography>
                <Typography variant="caption">
                  {mention.workspaceName} · {new Date(mention.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                </Typography>
              </MenuItem>
            ))}
          </MenuList>
        )}
        {canAskToNotify && (
          <Box sx={{ p: 1, borderTop: '1px solid', borderColor: 'divider' }}>
            <Button fullWidth size="small" onClick={enableDesktopNotifications} sx={{ textTransform: 'none' }}>
              Turn on desktop notifications for mentions
            </Button>
          </Box>
        )}
      </Popover>
    </>
  );
}
