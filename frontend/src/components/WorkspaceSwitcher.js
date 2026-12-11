// src/components/WorkspaceSwitcher.js
import React from 'react';
import {
  Badge,
  Box,
  Button,
  Menu,
  MenuItem,
  Typography,
  Divider,
  CircularProgress,
  ListItemIcon,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import LogoutIcon from '@mui/icons-material/Logout';
import MeetingRoomIcon from '@mui/icons-material/MeetingRoom';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';

function WorkspaceSwitcher({
  isLoadingWorkspaces,
  selectedWorkspace,
  workspaces,
  anchorElWorkspace,
  openWorkspaceMenu,
  handleWorkspaceMenuClick,
  handleWorkspaceMenuClose,
  handleWorkspaceSelect,
  handleJoinWorkspaceClick,
  handleCreateWorkspaceClick,
  handleLeaveWorkspaceClick,
  handleCopyToClipboard,
  handleOpenAddUserDialog,
  handleLogout,
  user,
  unreadCounts,
  directMessages,
}) {
  const countUnread = (workspace) =>
    [
      ...(workspace.channels || []),
      ...directMessages.filter((dm) => dm.workspaceId === workspace._id),
    ].reduce((total, ch) => total + (unreadCounts[ch._id] || 0), 0);

  return (
    <>
      {/* Workspace Switcher Header */}
      <Box
        sx={{
          p: 1.5,
          pb: 1,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <Button
          id="workspace-switcher-button"
          aria-controls={openWorkspaceMenu ? 'workspace-menu' : undefined}
          aria-haspopup="true"
          aria-expanded={openWorkspaceMenu ? 'true' : undefined}
          onClick={handleWorkspaceMenuClick}
          disabled={isLoadingWorkspaces}
          sx={{
            color: 'common.white',
            textTransform: 'none',
            flexGrow: 1,
            justifyContent: 'flex-start',
            p: 0,
            '& .MuiButton-endIcon': { ml: 'auto' },
          }}
          endIcon={
            openWorkspaceMenu ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />
          }
        >
          <Typography
            variant="h6"
            sx={{ fontWeight: 'bold', color: 'inherit', textAlign: 'left' }}
          >
            {isLoadingWorkspaces
              ? 'Loading...'
              : selectedWorkspace?.name || 'Select Workspace'}
          </Typography>
        </Button>
      </Box>

      {/* Workspace Menu */}
      <Menu
        id="workspace-menu"
        anchorEl={anchorElWorkspace}
        open={openWorkspaceMenu}
        onClose={handleWorkspaceMenuClose}
        MenuListProps={{ 'aria-labelledby': 'workspace-switcher-button' }}
        PaperProps={{ sx: { mt: 1, minWidth: 260 } }}
        transformOrigin={{ horizontal: 'left', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'left', vertical: 'bottom' }}
        sx={{ '& .MuiMenu-list': { minWidth: '260px' } }}
      >
        <Typography
          variant="caption"
          sx={{
            pl: 2,
            color: 'text.secondary',
            display: 'block',
            pt: 1,
          }}
        >
          Workspaces for {user?.username || 'user'}
        </Typography>
        <Divider sx={{ my: 0.5 }} />
        {isLoadingWorkspaces ? (
          <MenuItem disabled>
            <CircularProgress size={20} sx={{ mr: 1 }} />
            Loading...
          </MenuItem>
        ) : (
          workspaces.map((ws) => (
            <MenuItem
              key={ws._id}
              selected={ws._id === selectedWorkspace?._id}
              onClick={() => handleWorkspaceSelect(ws._id)}
            >
              <Box component="span" sx={{ flexGrow: 1, mr: 3 }}>{ws.name}</Box>
              <Badge badgeContent={countUnread(ws)} max={99} sx={{ mr: 1 }} />
            </MenuItem>
          ))
        )}
        {!isLoadingWorkspaces && workspaces.length === 0 && (
          <MenuItem disabled>No workspaces found.</MenuItem>
        )}
        <Divider sx={{ my: 0.5 }} />
        <MenuItem onClick={handleJoinWorkspaceClick}>
          <ListItemIcon>
            <AddIcon fontSize="small" />
          </ListItemIcon>
          Join Workspace
        </MenuItem>
        <MenuItem onClick={handleCreateWorkspaceClick}>
          <ListItemIcon>
            <AddIcon fontSize="small" />
          </ListItemIcon>
          Create Workspace
        </MenuItem>
        {selectedWorkspace && (
          <MenuItem
            onClick={() => {
              handleWorkspaceMenuClose();
              handleOpenAddUserDialog();
            }}
          >
            <ListItemIcon>
              <PersonAddAlt1OutlinedIcon fontSize="small" />
            </ListItemIcon>
            Invite people
          </MenuItem>
        )}
        {selectedWorkspace?.inviteCode && (
          <MenuItem
            onClick={() => {
              handleWorkspaceMenuClose();
              handleCopyToClipboard(selectedWorkspace.inviteCode);
            }}
          >
            <ListItemIcon>
              <ContentCopyIcon fontSize="small" />
            </ListItemIcon>
            Invite code: {selectedWorkspace.inviteCode}
          </MenuItem>
        )}
        {selectedWorkspace && (
          <MenuItem onClick={handleLeaveWorkspaceClick} sx={{ color: 'error.main' }}>
            <ListItemIcon>
              <MeetingRoomIcon fontSize="small" color="error" />
            </ListItemIcon>
            Leave Workspace
          </MenuItem>
        )}
        <Divider sx={{ my: 0.5 }} />
        <MenuItem onClick={handleLogout}>
          <ListItemIcon>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          Log out
        </MenuItem>
      </Menu>
    </>
  );
}

export default WorkspaceSwitcher;