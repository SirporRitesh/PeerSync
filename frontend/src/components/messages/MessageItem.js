// components/messages/MessageItem.js — one message: text, reactions, thread summary, inline editing,
// and the toolbar that appears on hover or keyboard focus.
import React, { useState } from 'react';
import { Box, Button, ButtonBase, IconButton, InputBase, Tooltip, Typography } from '@mui/material';
import AddReactionOutlinedIcon from '@mui/icons-material/AddReactionOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import * as api from '../../services/api';
import MessageActionsMenu from '../MessageActionsMenu';
import EmojiPicker from './EmojiPicker';
import MessageText from './MessageText';
import ReactionPills from './ReactionPills';
import { useMessageActions } from './MessageActionsContext';
import { accent, accentTint, floatingShadow, hairline, highlight, muted, reducedMotion, rowHover, surface } from './tokens';
import UserAvatar from '../UserAvatar';
import Attachments from './Attachments';
import { previewOf } from '../../utils/files';

const formatTime = (timestamp) =>
  timestamp ? new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';

const relativeTime = (timestamp) => {
  const minutes = Math.round((Date.now() - new Date(timestamp)) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)}h ago`;
  return new Date(timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' });
};

function ToolbarButton({ label, onClick, children }) {
  return (
    <Tooltip title={label} placement="top" disableInteractive>
      <IconButton
        size="small"
        aria-label={label}
        onClick={onClick}
        sx={{ width: 30, height: 30, borderRadius: '6px', color: muted, '&:hover': { color: accent, bgcolor: accentTint } }}
      >
        {children}
      </IconButton>
    </Tooltip>
  );
}

// "3 replies · Last reply 5m ago from ann: preview"
function ThreadSummary({ message, onOpen }) {
  const { replyCount, latestReply } = message;
  return (
    <ButtonBase
      onClick={onOpen}
      aria-label={`Open thread, ${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}`}
      data-testid="thread-summary"
      sx={{
        mt: 0.5,
        ml: -0.75,
        px: 0.75,
        py: 0.5,
        gap: 0.75,
        maxWidth: '100%',
        borderRadius: '6px',
        border: '1px solid transparent',
        justifyContent: 'flex-start',
        textAlign: 'left',
        '& .thread-chevron': { opacity: 0 },
        '&:hover, &.Mui-focusVisible': { bgcolor: surface, borderColor: hairline, '& .thread-chevron': { opacity: 1 } },
      }}
    >
      <UserAvatar user={latestReply?.sender} size={20} />
      <Typography component="span" sx={{ fontSize: '0.8rem', fontWeight: 700, color: accent, whiteSpace: 'nowrap' }}>
        {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
      </Typography>
      {latestReply && (
        <Typography component="span" noWrap sx={{ fontSize: '0.8rem', color: muted, minWidth: 0 }}>
          {latestReply.sender.username}: {latestReply.content}
          <Box component="span" sx={{ ml: 0.75, opacity: 0.8 }}>{relativeTime(latestReply.createdAt)}</Box>
        </Typography>
      )}
      <ChevronRightIcon className="thread-chevron" sx={{ fontSize: 16, color: muted, transition: 'opacity 120ms' }} />
    </ButtonBase>
  );
}

// variant: 'channel' (the main feed), 'threadParent' (top of the thread panel), 'reply' (in a thread)
export default function MessageItem({ message, variant = 'channel', highlighted = false, onChanged, onRemoved }) {
  const actions = useMessageActions();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [pickerAnchor, setPickerAnchor] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState(null);

  const isDeleted = Boolean(message.deletedAt);
  const isMine = message.sender?._id === actions.currentUserId;
  const canEdit = isMine && !isDeleted;
  const canDelete = !isDeleted && actions.canDelete(message);
  const inChannel = variant === 'channel';
  const myReactions = (message.reactions || []).filter((r) => r.userIds.includes(actions.currentUserId)).map((r) => r.emoji);

  const run = async (request, failure) => {
    try {
      const result = await request();
      if (result?.message) onChanged?.(result.message); // the socket brings it too; this covers a dropped one
      return true;
    } catch (err) {
      actions.notify(err.response?.data?.message || failure, 'error');
      return false;
    }
  };

  const toggleReaction = (emoji) => run(() => api.toggleReaction(message._id, emoji), 'Could not add the reaction.');

  const startEditing = () => {
    setDraft(message.content);
    setEditing(true);
  };

  const saveEdit = async () => {
    const content = draft.trim();
    if ((!content && !message.attachments?.length) || content === message.content) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const saved = await run(() => api.editMessage(message._id, content), 'Could not save your changes.');
    setSaving(false);
    if (saved) setEditing(false);
  };

  const remove = async () => {
    setMenuAnchor(null);
    const keepsReplies = message.replyCount > 0;
    const question = keepsReplies
      ? 'Delete this message? Its replies will stay in the thread.'
      : 'Delete this message? This cannot be undone.';
    if (!window.confirm(question)) return;
    try {
      const result = await api.deleteMessage(message._id);
      if (result.deleted === 'removed') onRemoved?.(message._id);
      else onChanged?.(result.message);
    } catch (err) {
      actions.notify(err.response?.data?.message || 'Could not delete the message.', 'error');
    }
  };

  const toolbarOpen = Boolean(pickerAnchor || menuAnchor);

  return (
    <Box
      id={inChannel ? `message-${message._id}` : `thread-message-${message._id}`}
      data-message-id={message._id}
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.5,
        px: 1.25,
        py: 0.75,
        mx: -1.25,
        position: 'relative',
        borderRadius: '8px',
        transition: 'background-color 0.4s',
        bgcolor: highlighted ? highlight : editing ? accentTint : 'transparent',
        '&:hover': { bgcolor: highlighted ? highlight : editing ? accentTint : rowHover },
        '&:hover .message-toolbar, &:focus-within .message-toolbar': { opacity: 1, transform: 'none', pointerEvents: 'auto' },
      }}
    >
      <UserAvatar user={message.sender} size={36} sx={{ mt: 0.25, borderRadius: '10px', ...(isDeleted && { bgcolor: hairline }) }} />

      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
          <Typography component="span" data-testid="message-author" sx={{ fontWeight: 700, fontSize: '0.92rem' }}>
            {message.sender?.username || 'Unknown User'}
          </Typography>
          <Typography component="span" variant="caption" color="text.secondary">
            {formatTime(message.createdAt || message.timestamp)}
          </Typography>
        </Box>

        {editing ? (
          <Box sx={{ mt: 0.5 }}>
            <InputBase
              multiline
              fullWidth
              autoFocus
              maxRows={10}
              value={draft}
              inputProps={{ 'aria-label': 'Edit message' }}
              onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault(); // just stop editing; don't close the thread too
                  setEditing(false);
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  saveEdit();
                }
              }}
              sx={{ px: 1.25, py: 0.75, bgcolor: surface, border: `1px solid ${accent}`, borderRadius: '8px', fontSize: '0.9rem' }}
            />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.75 }}>
              <Typography variant="caption" color="text.secondary" sx={{ flexGrow: 1 }}>
                Enter saves, Esc cancels
              </Typography>
              <Button size="small" onClick={() => setEditing(false)} sx={{ textTransform: 'none', color: muted }}>
                Cancel
              </Button>
              <Button
                size="small"
                variant="contained"
                disableElevation
                disabled={saving}
                onClick={saveEdit}
                sx={{ textTransform: 'none', borderRadius: '6px' }}
              >
                Save
              </Button>
            </Box>
          </Box>
        ) : (
          (message.content || message.editedAt) && (
            <MessageText message={message} usernames={actions.usernames} currentUsername={actions.currentUsername} />
          )
        )}

        <Attachments attachments={message.attachments} />

        <ReactionPills
          reactions={message.reactions}
          currentUserId={actions.currentUserId}
          nameOf={actions.nameOf}
          onToggle={toggleReaction}
          onAdd={setPickerAnchor}
        />

        {inChannel && message.replyCount > 0 && (
          <ThreadSummary message={message} onOpen={() => actions.openThread(message._id)} />
        )}
      </Box>

      {!editing && !isDeleted && (
        <Box
          className="message-toolbar"
          role="toolbar"
          aria-label="Message actions"
          sx={{
            position: 'absolute',
            top: -14,
            right: 12,
            display: 'flex',
            gap: 0.25,
            p: 0.25,
            bgcolor: surface,
            border: `1px solid ${hairline}`,
            borderRadius: '8px',
            boxShadow: floatingShadow,
            opacity: toolbarOpen ? 1 : 0,
            transform: toolbarOpen ? 'none' : 'translateY(3px)',
            pointerEvents: toolbarOpen ? 'auto' : 'none',
            transition: 'opacity 120ms ease-out, transform 120ms ease-out',
            zIndex: 2,
            [reducedMotion]: { transition: 'none' },
          }}
        >
          <ToolbarButton label="Add reaction" onClick={(e) => setPickerAnchor(e.currentTarget)}>
            <AddReactionOutlinedIcon sx={{ fontSize: 18 }} />
          </ToolbarButton>
          {inChannel && (
            <ToolbarButton label="Reply in thread" onClick={() => actions.openThread(message._id)}>
              <ChatBubbleOutlineIcon sx={{ fontSize: 17 }} />
            </ToolbarButton>
          )}
          {canEdit && (
            <ToolbarButton label="Edit message" onClick={startEditing}>
              <EditOutlinedIcon sx={{ fontSize: 18 }} />
            </ToolbarButton>
          )}
          <ToolbarButton label="More actions" onClick={(e) => setMenuAnchor(e.currentTarget)}>
            <MoreHorizIcon sx={{ fontSize: 18 }} />
          </ToolbarButton>
        </Box>
      )}

      <EmojiPicker
        anchorEl={pickerAnchor}
        onClose={() => setPickerAnchor(null)}
        onPick={toggleReaction}
        mine={myReactions}
      />

      {menuAnchor && (
        <MessageActionsMenu
          anchorEl={menuAnchor}
          open
          onClose={() => setMenuAnchor(null)}
          message={message}
          isStarred={actions.isStarred(message._id)}
          isPinned={actions.isPinned(message._id)}
          canPin={inChannel && actions.canPin}
          canEdit={canEdit}
          canDelete={canDelete}
          onToggleStar={() => {
            setMenuAnchor(null);
            actions.toggleStar(message);
          }}
          onTogglePin={() => {
            setMenuAnchor(null);
            actions.togglePin(message);
          }}
          onEdit={() => {
            setMenuAnchor(null);
            startEditing();
          }}
          onDelete={remove}
          onCopy={() => {
            setMenuAnchor(null);
            actions.copy(previewOf(message));
          }}
        />
      )}
    </Box>
  );
}
