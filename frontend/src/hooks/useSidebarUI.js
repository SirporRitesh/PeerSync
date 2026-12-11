// src/hooks/useSidebarUI.js
import { useState, useRef, useEffect } from 'react';
import * as api from '../services/api';
import { useChat } from '../contexts/ChatContext';
import useToast from '../components/feedback/useToast';

export function useSidebarUI({ selectedWorkspace, workspaces, fetchInitialWorkspaces, selectWorkspace, selectChannel, logoutUser }) {
  const { setWorkspaceDialog } = useChat();
  const toast = useToast();

  // Local UI states
  const [channelsOpen, setChannelsOpen] = useState(true);
  const [membersOpen, setMembersOpen] = useState(true);
  const [dmsOpen, setDmsOpen] = useState(true);

  // Invite Menu State
  const [anchorElInvite, setAnchorElInvite] = useState(null);
  const openInviteMenu = Boolean(anchorElInvite);

  // Add User Dialog State
  const [openAddUserDialog, setOpenAddUserDialog] = useState(false);
  const [inviteUserIdentifier, setInviteUserIdentifier] = useState('');
  const [addUserLoading, setAddUserLoading] = useState(false);

  // New Channel State
  const [showAddChannelInput, setShowAddChannelInput] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const addChannelInputRef = useRef(null);

  // Workspace Menu State
  const [anchorElWorkspace, setAnchorElWorkspace] = useState(null);
  const openWorkspaceMenu = Boolean(anchorElWorkspace);

  // Leave Workspace States
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [otherWorkspaces, setOtherWorkspaces] = useState([]);

  // Focus new channel input when shown
  useEffect(() => {
    if (showAddChannelInput && addChannelInputRef.current) {
      addChannelInputRef.current.focus();
    }
  }, [showAddChannelInput]);

  // Handlers for toggling sections
  const toggleChannelsOpen = () => setChannelsOpen((prev) => !prev);
  const toggleDmsOpen = () => setDmsOpen((prev) => !prev);
  const toggleMembersOpen = () => setMembersOpen((prev) => !prev);

  // Logout handler
  const handleLogout = () => logoutUser();

  // Handlers for the invite menu
  const handleInviteMenuClick = (event) => setAnchorElInvite(event.currentTarget);
  const handleInviteMenuClose = () => setAnchorElInvite(null);
  const handleCopyToClipboard = (text) => {
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success('Invite code copied'))
      .catch((err) => {
        console.error('Failed to copy invite code: ', err);
        toast.error('Could not copy the invite code');
      });
    handleInviteMenuClose();
  };

  // Handlers for the Add User Dialog
  const handleOpenAddUserDialog = () => {
    setOpenAddUserDialog(true);
    handleInviteMenuClose();
  };
  const handleCloseAddUserDialog = () => {
    setOpenAddUserDialog(false);
    setInviteUserIdentifier('');
  };
  const handleAddUserSubmit = async () => {
    if (!inviteUserIdentifier.trim()) return;
    setAddUserLoading(true);
    try {
      await api.addUserToWorkspace(selectedWorkspace._id, inviteUserIdentifier.trim());
      await fetchInitialWorkspaces();
      toast.success(`Added ${inviteUserIdentifier.trim()} to ${selectedWorkspace.name}`);
      handleCloseAddUserDialog();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add that user');
    } finally {
      setAddUserLoading(false);
    }
  };

  // Handlers for adding channels
  const handleToggleAddChannelInput = (e) => {
    e.stopPropagation();
    setShowAddChannelInput((prev) => !prev);
    setNewChannelName('');
  };
  const handleCreateChannel = async (e) => {
    if (e.key === 'Enter' && newChannelName.trim() && selectedWorkspace?._id) {
      e.preventDefault();
      try {
        const createdChannel = await api.createChannel(selectedWorkspace._id, newChannelName.trim());
        await selectWorkspace(selectedWorkspace._id);
        selectChannel(createdChannel.channel._id);
        setShowAddChannelInput(false);
        setNewChannelName('');
      } catch (err) {
        toast.error(err.response?.data?.message || 'Could not create the channel');
      }
    } else if (e.key === 'Escape') {
      setShowAddChannelInput(false);
      setNewChannelName('');
    }
  };

  // Handlers for the Workspace Menu
  const handleWorkspaceMenuClick = (event) => setAnchorElWorkspace(event.currentTarget);
  const handleWorkspaceMenuClose = () => setAnchorElWorkspace(null);
  const handleCreateWorkspaceClick = () => {
    handleWorkspaceMenuClose();
    setWorkspaceDialog('create');
  };
  const handleJoinWorkspaceClick = () => {
    handleWorkspaceMenuClose();
    setWorkspaceDialog('join');
  };
  const handleWorkspaceSelect = (workspaceId) => {
    if (workspaceId !== selectedWorkspace?._id) {
      selectWorkspace(workspaceId);
    }
    handleWorkspaceMenuClose();
  };

  // Handler for leaving a workspace
  const handleLeaveWorkspaceClick = async () => {
    if (!selectedWorkspace) return;
    handleWorkspaceMenuClose();

    if (!window.confirm(`Are you sure you want to leave the workspace "${selectedWorkspace.name}"?`)) {
      return;
    }

    try {
      const leaveResponse = await api.leaveWorkspace(selectedWorkspace._id);
      console.log(leaveResponse.message);
      await fetchInitialWorkspaces();
      const remainingWorkspaces = workspaces.filter((ws) => ws._id !== selectedWorkspace._id);
      setOtherWorkspaces(remainingWorkspaces);
      setLeaveModalOpen(true);
    } catch (err) {
      console.error('Error leaving workspace:', err);
      toast.error(err.response?.data?.message || 'Could not leave the workspace');
    }
  };

  return {
    // State values
    channelsOpen,
    membersOpen,
    dmsOpen,
    openInviteMenu,
    openAddUserDialog,
    inviteUserIdentifier,
    addUserLoading,
    showAddChannelInput,
    newChannelName,
    addChannelInputRef,
    anchorElWorkspace,
    openWorkspaceMenu,
    leaveModalOpen,
    otherWorkspaces,
    // State setters (if needed)
    setInviteUserIdentifier,
    setNewChannelName,
    setLeaveModalOpen,
    // Handlers
    toggleChannelsOpen,
    toggleDmsOpen,
    toggleMembersOpen,
    handleLogout,
    handleInviteMenuClick,
    handleInviteMenuClose,
    handleCopyToClipboard,
    handleOpenAddUserDialog,
    handleCloseAddUserDialog,
    handleAddUserSubmit,
    handleToggleAddChannelInput,
    handleCreateChannel,
    handleWorkspaceMenuClick,
    handleWorkspaceMenuClose,
    handleWorkspaceSelect,
    handleCreateWorkspaceClick,
    handleJoinWorkspaceClick,
    handleLeaveWorkspaceClick,
  };
}