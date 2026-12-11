//frontend/src/components/TopBar.js
import React, { useEffect, useMemo, useState } from 'react';
import { AppBar, AvatarGroup, Box, ButtonBase, IconButton, Toolbar, Tooltip, Typography } from '@mui/material';
import StarBorderRoundedIcon from '@mui/icons-material/StarBorderRounded';
import { useChat } from '../contexts/ChatContext';
import MentionsBell from './MentionsBell';
import PresenceDot from './PresenceDot';
import StarredMessagesPanel from './StarredMessagesPanel';
import ThemeToggle from './ThemeToggle';
import UserAvatar from './UserAvatar';
import UserMenu from './UserMenu';
import SearchDialog from './search/SearchDialog';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { useProfile } from '../contexts/ProfileContext';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import ViewSidebarOutlinedIcon from '@mui/icons-material/ViewSidebarOutlined';
import { useLayout } from './layout/AppShell';
import { fonts } from '../theme/tokens';

export default function TopBar() {
  const { conversation, onlineUserIds, selectedWorkspace } = useChat();
  const [starredOpen, setStarredOpen] = useState(false);
  const { isMobile, collapsed, toggleSidebar } = useLayout();
  const [searchOpen, setSearchOpen] = useState(false);
  const person = useProfile(conversation?.user);
  const canSearch = Boolean(selectedWorkspace);

  useEffect(() => {
    if (!canSearch) return undefined;
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault(); // the browser would focus its own search box
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canSearch]);

  // Channels are open to the whole workspace, so a channel's people are the workspace's members.
  // Direct messages show the other person instead.
  const members = useMemo(() => {
    if (!conversation || conversation.user) return [];
    return (selectedWorkspace?.members || []).map((m) => m.userId).filter((u) => u?._id);
  }, [conversation, selectedWorkspace]);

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
          {/* Left Side: sidebar toggle, then the open channel or person */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
            {isMobile ? (
              <IconButton size="small" edge="start" onClick={toggleSidebar} aria-label="Open navigation" data-testid="mobile-menu-button">
                <MenuRoundedIcon />
              </IconButton>
            ) : (
              <Tooltip title={collapsed ? 'Show sidebar' : 'Hide sidebar'}>
                <IconButton size="small" edge="start" onClick={toggleSidebar} aria-label={collapsed ? 'Show sidebar' : 'Hide sidebar'} data-testid="sidebar-toggle">
                  <ViewSidebarOutlinedIcon fontSize="small" sx={{ transform: 'scaleX(-1)' }} />
                </IconButton>
              </Tooltip>
            )}
            <Box data-testid="conversation-title" sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
              {conversation?.user && <PresenceDot isOnline={onlineUserIds.has(conversation.user._id)} />}
              {conversation && (
                <Typography variant="h6" noWrap>
                  {conversation.user ? conversation.name : `# ${conversation.name}`}
                </Typography>
              )}
              {person && (
                <Typography variant="body2" color="text.secondary" noWrap>
                  {person.fullName}
                  {person.status && ` · ${person.status}`}
                </Typography>
              )}
            </Box>
          </Box>

          {/* Right Side: Participants and Actions */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.25, sm: 1 }, flexShrink: 0 }}>
            {members.length > 0 && (
              <Tooltip title={`${members.length} member${members.length === 1 ? '' : 's'} can see this channel`}>
                <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 0.75, mr: 1, px: 0.75, py: 0.25, borderRadius: 999, border: '1px solid', borderColor: 'divider' }}>
                  <AvatarGroup max={3} sx={{ '& .MuiAvatar-root': { width: 22, height: 22, fontSize: '0.6rem', borderWidth: 1.5 } }}>
                    {members.map((u) => <UserAvatar key={u._id} user={u} size={22} />)}
                  </AvatarGroup>
                  <Typography variant="body2" data-testid="member-count" sx={{ fontWeight: 600, fontFamily: fonts.mono }}>
                    {members.length}
                  </Typography>
                </Box>
              </Tooltip>
            )}
            {canSearch && (
              <ButtonBase
                onClick={() => setSearchOpen(true)}
                aria-label="Search messages"
                data-testid="search-button"
                sx={{ gap: 0.75, px: { xs: 0.75, lg: 1.25 }, py: 0.5, borderRadius: '8px', border: '1px solid', borderColor: 'divider', color: 'text.secondary', width: { lg: 220 }, justifyContent: 'flex-start' }}
              >
                <SearchRoundedIcon sx={{ fontSize: 18 }} />
                <Typography variant="body2" sx={{ flexGrow: 1, textAlign: 'left', display: { xs: 'none', lg: 'block' } }}>Search…</Typography>
                <Typography variant="caption" sx={{ fontFamily: fonts.mono, display: { xs: 'none', lg: 'block' } }}>Ctrl K</Typography>
              </ButtonBase>
            )}
            <ThemeToggle />
            <MentionsBell />
            <Tooltip title="Starred messages">
              <IconButton size="small" onClick={() => setStarredOpen(true)} aria-label="Starred messages">
                <StarBorderRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <UserMenu />
          </Box>
        </Toolbar>
      </AppBar>
      {searchOpen && <SearchDialog onClose={() => setSearchOpen(false)} />}
      <StarredMessagesPanel open={starredOpen} onClose={() => setStarredOpen(false)} />
    </>
  );
}