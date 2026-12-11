import React from 'react';
import { Box } from '@mui/material';
import { useAuth } from '../contexts/AuthContext';
import { useChat } from '../contexts/ChatContext';
import { useSidebarUI } from '../hooks/useSidebarUI';

// Import modular subcomponents
import WorkspaceSwitcher from './WorkspaceSwitcher';
import ChannelSection from './ChannelSection';
import DirectMessagesSection from './DirectMessagesSection'; // ✅ corrected
import MembersSection from './MembersSection';              // ✅ corrected name
import AddUserDialog from './AddUserDialog';
import LeaveWorkspaceModal from './LeaveWorkspaceModal';
import { useLayout } from './layout/AppShell';

export default function Sidebar() {
  // Global context
  const {
    workspaces,
    selectedWorkspace,
    isLoadingWorkspaces,
    selectWorkspace,
    channels,
    selectedChannelId,
    isLoadingChannels,
    selectChannel,
    onlineUserIds,
    unreadCounts,
    directMessages,
    openDirectMessage,
    fetchInitialWorkspaces,
  } = useChat();

  const { user, logoutUser } = useAuth();
  const { closeMobileNav } = useLayout();

  // On a phone, picking a conversation also closes the drawer
  const pickChannel = (id) => {
    selectChannel(id);
    closeMobileNav();
  };
  const pickMember = (...args) => {
    closeMobileNav();
    return openDirectMessage(...args);
  };

  // Sidebar UI hook
  const sidebarUI = useSidebarUI({
    selectedWorkspace,
    workspaces,
    fetchInitialWorkspaces,
    selectWorkspace,
    selectChannel,
    logoutUser,
  });

  return (
    <Box
      sx={{
        width: '100%',
        backgroundColor: 'sidebar.bg',
        color: 'sidebar.text',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        borderRight: '1px solid',
        borderColor: 'sidebar.border',
        '& .MuiListItemButton-root': {
          borderRadius: '8px',
          py: '2px',
          px: 1,
          color: 'sidebar.text',
          '&:hover': { bgcolor: 'sidebar.hover' },
          '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'sidebar.active', color: '#FFFFFF' },
        },
      }}
    >
      {/* Workspace Switcher */}
      <WorkspaceSwitcher
        user={user}
        workspaces={workspaces}
        selectedWorkspace={selectedWorkspace}
        isLoadingWorkspaces={isLoadingWorkspaces}
        selectWorkspace={selectWorkspace}
        unreadCounts={unreadCounts}
        directMessages={directMessages}
        {...sidebarUI}
      />

      {/* Scrollable Sections */}
      <Box sx={{ flexGrow: 1, overflowY: 'auto', overflowX: 'hidden', p: 1 }}>
        <ChannelSection
          selectedWorkspace={selectedWorkspace}
          channels={channels}
          isLoadingChannels={isLoadingChannels}
          selectedChannelId={selectedChannelId}
          selectChannel={pickChannel}
          unreadCounts={unreadCounts}
          {...sidebarUI}
        />
        <DirectMessagesSection
          selectedWorkspace={selectedWorkspace}
          directMessages={directMessages}
          selectedChannelId={selectedChannelId}
          selectChannel={pickChannel}
          onlineUserIds={onlineUserIds}
          unreadCounts={unreadCounts}
          {...sidebarUI}
        />
        <MembersSection
          selectedWorkspace={selectedWorkspace}
          currentUserId={user?.id}
          openDirectMessage={pickMember}
          onlineUserIds={onlineUserIds}
          {...sidebarUI}
        />
      </Box>

      {/* Modals */}
      <AddUserDialog
        open={sidebarUI.openAddUserDialog}
        onClose={sidebarUI.handleCloseAddUserDialog}
        onSubmit={sidebarUI.handleAddUserSubmit}
        loading={sidebarUI.addUserLoading}
        value={sidebarUI.inviteUserIdentifier}
        onChange={(e) => sidebarUI.setInviteUserIdentifier(e.target.value)}
        workspaceName={selectedWorkspace?.name}
        inviteCode={selectedWorkspace?.inviteCode}
        onCopyInviteCode={sidebarUI.handleCopyToClipboard}
      />

      {sidebarUI.leaveModalOpen && (
        <LeaveWorkspaceModal
          isOpen={sidebarUI.leaveModalOpen}
          onClose={() => sidebarUI.setLeaveModalOpen(false)}
          otherWorkspaces={sidebarUI.otherWorkspaces}
          selectWorkspace={selectWorkspace}
        />
      )}
    </Box>
  );
}