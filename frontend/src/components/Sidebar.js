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
        width: 280,
        position: 'fixed',
        left: 0,
        top: 0,
        bottom: 0,
        zIndex: 1200,
        backgroundColor: 'primary.main',
        color: 'text.slack',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        borderRight: '1px solid rgba(255,255,255,0.08)',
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
          selectChannel={selectChannel}
          unreadCounts={unreadCounts}
          {...sidebarUI}
        />
        <DirectMessagesSection
          selectedWorkspace={selectedWorkspace}
          directMessages={directMessages}
          selectedChannelId={selectedChannelId}
          selectChannel={selectChannel}
          onlineUserIds={onlineUserIds}
          unreadCounts={unreadCounts}
          {...sidebarUI}
        />
        <MembersSection
          selectedWorkspace={selectedWorkspace}
          currentUserId={user?.id}
          openDirectMessage={openDirectMessage}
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