// components/search/SearchDialog.js — search this workspace's messages and jump to one
import React, { useEffect, useState } from 'react';
import { Box, Chip, CircularProgress, Dialog, InputBase, List, ListItemButton, Typography } from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { useChat } from '../../contexts/ChatContext';
import * as api from '../../services/api';
import UserAvatar from '../UserAvatar';
import Highlighted from './Highlighted';

const DEBOUNCE_MS = 200;
const formatWhen = (date) => new Date(date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

// Mounted only while open, so each search starts empty
export default function SearchDialog({ onClose }) {
  const { selectedWorkspace, handleGoToMessage } = useChat();
  const workspaceId = selectedWorkspace?._id;
  const [input, setInput] = useState('');
  const [found, setFound] = useState({ query: '', results: [], error: null });
  const [active, setActive] = useState(0);
  const query = input.trim();
  // Never show results (or highlights) belonging to an earlier query
  const current = Boolean(query) && found.query === query;
  const results = current ? found.results : [];

  useEffect(() => {
    if (!query || !workspaceId) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      let next;
      try {
        next = { query, results: await api.searchMessages(workspaceId, query), error: null };
      } catch (err) {
        next = { query, results: [], error: err.response?.data?.message || 'Search failed. Try again.' };
      }
      if (cancelled) return;
      setFound(next);
      setActive(0);
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, workspaceId]);

  const open = (result) => {
    onClose();
    handleGoToMessage(workspaceId, result.channelId, result._id, result.parentMessageId);
  };

  const handleKeyDown = (e) => {
    if (!results.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      setActive(next);
      document.getElementById(`search-result-${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      open(results[active]);
    }
  };

  const note = (text) => (
    <Typography color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>{text}</Typography>
  );

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      data-testid="search-dialog"
      disableRestoreFocus
      sx={{ '& .MuiDialog-container': { alignItems: 'flex-start' } }}
      PaperProps={{ sx: { mt: { xs: 2, sm: 10 } } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1.25, borderBottom: '1px solid', borderColor: 'divider' }}>
        <SearchRoundedIcon sx={{ color: 'text.secondary' }} />
        <InputBase
          autoFocus
          fullWidth
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`Search ${selectedWorkspace?.name || 'messages'}`}
          inputProps={{ 'aria-label': 'Search messages', maxLength: 100 }}
        />
        {query && !current && <CircularProgress size={16} />}
      </Box>
      <Box sx={{ maxHeight: '60vh', overflowY: 'auto' }}>
        {!query && note('Search messages and file names in channels and direct messages.')}
        {current && found.error && note(found.error)}
        {current && !found.error && results.length === 0 && note(`Nothing matches “${query}”.`)}
        <List disablePadding>
          {results.map((result, i) => (
            <ListItemButton
              key={result._id}
              id={`search-result-${i}`}
              data-testid="search-result"
              selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => open(result)}
              sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start', px: 2, py: 1.25 }}
            >
              <UserAvatar user={result.author} size={32} />
              <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
                  <Chip size="small" label={result.isDirect ? `DM · ${result.channelName}` : `#${result.channelName}`} sx={{ height: 20 }} />
                  {result.parentMessageId && <Chip size="small" variant="outlined" label="in thread" sx={{ height: 20 }} />}
                  <Typography component="span" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>{result.author.username}</Typography>
                  <Typography component="span" variant="caption" color="text.secondary">{formatWhen(result.createdAt)}</Typography>
                </Box>
                <Typography variant="body2" sx={{ mt: 0.25, overflowWrap: 'anywhere' }}>
                  <Highlighted text={result.snippet} query={query} />
                </Typography>
              </Box>
            </ListItemButton>
          ))}
        </List>
      </Box>
    </Dialog>
  );
}
