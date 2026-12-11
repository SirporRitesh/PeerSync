// components/messages/Composer.js — the message box, with @mention suggestions.
// Typing "@" lists matching members; arrows move, Enter or Tab inserts, Esc closes.
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Alert, Box, Chip, IconButton, Paper, Popper, Tooltip, Typography, InputBase, Grow } from '@mui/material';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import AttachFileRoundedIcon from '@mui/icons-material/AttachFileRounded';
import ClickSpark from '../reactbits/ClickSpark';
import { filterMembers, mentionQueryAt } from './mentions';
import { accent, accentTint, floatingShadow, hairline, muted } from './tokens';
import { v } from '../../theme/tokens';
import UserAvatar from '../UserAvatar';
import { ALLOWED_TYPES, formatSize } from '../../utils/files';

export default function Composer({
  value,
  onChange,
  onSubmit,
  members,
  placeholder,
  disabled = false,
  hasError = false,
  autoFocus = false,
  ariaLabel,
  attachments, // from useAttachments
}) {
  const fileInput = useRef(null);
  const { files } = attachments;
  const canSend = !disabled && (Boolean(value.trim()) || files.length > 0);
  const listId = useId();
  const anchorRef = useRef(null);
  const inputRef = useRef(null);
  const [mention, setMention] = useState(null); // { query, start }
  const [active, setActive] = useState(0);
  const [dismissedAt, setDismissedAt] = useState(null); // Esc hides the list until the "@" changes

  const suggestions = useMemo(
    () => (mention ? filterMembers(members, mention.query) : []),
    [mention, members]
  );
  const open = suggestions.length > 0 && dismissedAt !== mention?.start;

  useEffect(() => setActive(0), [mention?.query]);

  useEffect(() => {
    if (autoFocus && !disabled) inputRef.current?.focus();
  }, [autoFocus, disabled]);

  const readCaret = (text = inputRef.current?.value ?? '') => {
    const caret = inputRef.current?.selectionStart ?? text.length;
    setMention(mentionQueryAt(text, caret));
  };

  const insert = (member) => {
    const before = value.slice(0, mention.start);
    const after = value.slice(mention.start + mention.query.length + 1).replace(/^\s+/, '');
    const next = `${before}@${member.username} ${after}`;
    const caret = before.length + member.username.length + 2;
    onChange(next);
    setMention(null);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(caret, caret);
    });
  };

  const handleKeyDown = (e) => {
    if (open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setActive((i) => (i + step + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        insert(suggestions[active]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setDismissedAt(mention.start);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <>
      {attachments.error && (
        <Alert severity="warning" sx={{ mb: 1 }} onClose={attachments.dismissError}>
          {attachments.error}
        </Alert>
      )}
      {files.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 0.75 }}>
          {files.map((file, i) => (
            <Chip
              key={`${file.name}-${i}`}
              data-testid="pending-attachment"
              label={`${file.name} · ${formatSize(file.size)}`}
              onDelete={() => attachments.remove(i)}
              sx={{ maxWidth: '100%' }}
            />
          ))}
        </Box>
      )}
      <Paper
        ref={anchorRef}
        elevation={0}
        onPaste={(e) => {
          if (disabled || !e.clipboardData?.files.length) return;
          e.preventDefault();
          attachments.add(e.clipboardData.files);
        }}
        sx={{
          border: '1px solid',
          borderColor: hasError ? 'error.main' : hairline,
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'flex-end',
          '&:focus-within': {
            borderColor: hasError ? 'error.main' : 'primary.main',
            boxShadow: hasError ? `0 0 0 1px ${v('danger')}` : `0 0 0 1px ${accent}`,
          },
        }}
      >
        <Box sx={{ p: 0.75, pr: 0, flexShrink: 0 }}>
          <Tooltip title="Attach files">
            <span>
              <IconButton
                size="small"
                aria-label="Attach files"
                disabled={disabled}
                onClick={() => fileInput.current.click()}
                sx={{ width: 32, height: 32, color: muted }}
              >
                <AttachFileRoundedIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </span>
          </Tooltip>
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            accept={ALLOWED_TYPES.join(',')}
            data-testid="composer-file-input"
            onChange={(e) => {
              attachments.add(Array.from(e.target.files));
              e.target.value = ''; // so the same file can be picked again
              inputRef.current?.focus();
            }}
          />
        </Box>
        <InputBase
          multiline
          fullWidth
          minRows={1}
          maxRows={10}
          inputRef={inputRef}
          placeholder={placeholder}
          value={value}
          disabled={disabled}
          inputProps={{
            'aria-label': ariaLabel || placeholder,
            'aria-autocomplete': 'list',
            'aria-expanded': open,
            'aria-controls': open ? listId : undefined,
            'aria-activedescendant': open ? `${listId}-${active}` : undefined,
          }}
          onChange={(e) => {
            onChange(e.target.value);
            readCaret(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          onKeyUp={(e) => {
            if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) readCaret();
          }}
          onClick={() => readCaret()}
          onBlur={() => setMention(null)}
          sx={{ p: 1.5, fontSize: '0.95rem', lineHeight: 1.45, flexGrow: 1 }}
        />
        <Box sx={{ p: 0.75, flexShrink: 0 }}>
          <ClickSpark sparkColor="#38BDF8" sparkCount={8} sparkRadius={18} sparkSize={8} duration={420} disabled={!canSend}>
            <Tooltip title="Send (Enter)">
              <span>
                <IconButton
                  size="small"
                  aria-label="Send message"
                  data-testid="send-button"
                  disabled={!canSend}
                  onMouseDown={(e) => e.preventDefault()} // keep focus in the box
                  onClick={() => onSubmit()}
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: '8px',
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    transition: 'transform 120ms, background-color 120ms, opacity 120ms',
                    '&:hover': { bgcolor: 'primary.dark' },
                    '&:active': { transform: 'scale(0.92)' },
                    '&.Mui-disabled': { bgcolor: 'transparent', color: muted, opacity: 0.6 },
                  }}
                >
                  <SendRoundedIcon sx={{ fontSize: 17 }} />
                </IconButton>
              </span>
            </Tooltip>
          </ClickSpark>
        </Box>
      </Paper>

      <Popper
        open={open}
        anchorEl={anchorRef.current}
        placement="top-start"
        transition
        style={{ zIndex: 1300, width: 300 }}
        modifiers={[{ name: 'offset', options: { offset: [0, 6] } }]}
      >
        {({ TransitionProps }) => (
          <Grow {...TransitionProps} style={{ transformOrigin: 'bottom left' }} timeout={120}>
            <Paper
              elevation={0}
              data-testid="mention-suggestions"
              sx={{ border: `1px solid ${hairline}`, borderRadius: '10px', boxShadow: floatingShadow, overflow: 'hidden' }}
            >
              <Typography sx={{ px: 1.5, pt: 1, pb: 0.5, fontSize: '0.72rem', color: muted, fontWeight: 600 }}>
                Members matching “@{mention?.query}”
              </Typography>
              <Box component="ul" role="listbox" id={listId} sx={{ listStyle: 'none', m: 0, p: 0.5 }}>
                {suggestions.map((member, i) => (
                  <Box
                    component="li"
                    key={member._id}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseDown={(e) => e.preventDefault()} // keep focus in the input
                    onClick={() => insert(member)}
                    onMouseEnter={() => setActive(i)}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      px: 1,
                      py: 0.75,
                      borderRadius: '6px',
                      cursor: 'pointer',
                      bgcolor: i === active ? accentTint : 'transparent',
                    }}
                  >
                    <UserAvatar user={member} size={24} />
                    <Typography component="span" sx={{ fontSize: '0.88rem', fontWeight: 700, color: i === active ? accent : 'text.primary' }}>
                      {member.username}
                    </Typography>
                    <Typography component="span" noWrap sx={{ fontSize: '0.8rem', color: muted, minWidth: 0 }}>
                      {member.fullName}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Paper>
          </Grow>
        )}
      </Popper>
    </>
  );
}
