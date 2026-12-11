// routes/workspaceRoutes.js
import express from 'express';
import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { emitWorkspaceUpdated } from '../socket/notify.js';
import { channelRoom, userRoom } from '../socket/rooms.js';
import { assertObjectId } from '../utils/access.js';
import asyncHandler from '../utils/asyncHandler.js';
import createWorkspace from '../utils/createWorkspace.js';
import { directChannelIds } from '../utils/directMessages.js';
import HttpError from '../utils/httpError.js';
import { PROFILE_FIELDS } from '../utils/profile.js';

const router = express.Router();

// `userId` can be null on old member entries
const findMember = (workspace, userId) =>
  workspace.members.find((member) => member.userId?.equals(userId));

const requireWorkspace = async (workspaceId) => {
  assertObjectId(workspaceId, 'workspace ID');
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) throw new HttpError(404, 'Workspace not found');
  return workspace;
};

const requireWorkspaceMember = async (workspaceId, userId) => {
  const workspace = await requireWorkspace(workspaceId);
  if (!findMember(workspace, userId)) {
    throw new HttpError(403, 'You are not a member of this workspace');
  }
  return workspace;
};

// Fetch all workspaces for the authenticated user
router.get('/', verifyToken, asyncHandler(async (req, res) => {
  const workspaces = await Workspace.find({ 'members.userId': req.user._id })
    .populate('channels')
    .populate('members.userId', 'email');
  res.status(200).json(workspaces);
}));

// Create a new workspace
router.post('/', verifyToken, asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (typeof name !== 'string' || !name.trim()) {
    throw new HttpError(400, 'Workspace name is required');
  }

  const workspace = await createWorkspace({ name: name.trim(), description, userId: req.user._id });
  emitWorkspaceUpdated(req.io, workspace, req.user._id); // the creator's other tabs
  res.status(201).json({ message: 'Workspace created', workspace });
}));

// Fetch workspace details
router.get('/:id', verifyToken, asyncHandler(async (req, res) => {
  const workspace = await requireWorkspaceMember(req.params.id, req.user._id);
  await workspace.populate([
    { path: 'channels' },
    { path: 'members.userId', select: `${PROFILE_FIELDS} email` },
  ]);
  res.status(200).json(workspace);
}));

// Get channels
router.get('/:id/channels', verifyToken, asyncHandler(async (req, res) => {
  const workspace = await requireWorkspaceMember(req.params.id, req.user._id);
  await workspace.populate('channels');
  res.status(200).json(workspace.channels);
}));

// Join a specific workspace with its ID and invite code
router.post('/invite', verifyToken, asyncHandler(async (req, res) => {
  const { workspaceId, inviteCode } = req.body;
  assertObjectId(workspaceId, 'workspace ID');
  // Must be a string: an object such as { "$ne": null } would match any invite code
  if (typeof inviteCode !== 'string') throw new HttpError(400, 'Invite code is required');

  const workspace = await Workspace.findOne({ _id: workspaceId, inviteCode });
  if (!workspace) throw new HttpError(400, 'Invalid invite code or workspace not found');
  if (findMember(workspace, req.user._id)) {
    throw new HttpError(400, 'You are already a member of this workspace');
  }

  workspace.members.push({ userId: req.user._id, role: 'Member' });
  await workspace.save();
  emitWorkspaceUpdated(req.io, workspace, req.user._id);
  res.status(200).json({ message: 'You have successfully joined the workspace' });
}));

// Join a workspace with just an invite code
router.post('/join', verifyToken, asyncHandler(async (req, res) => {
  const { inviteCode } = req.body;
  if (typeof inviteCode !== 'string') throw new HttpError(400, 'Invite code is required');

  const workspace = await Workspace.findOne({ inviteCode: inviteCode.trim().toUpperCase() });
  if (!workspace) throw new HttpError(400, 'Invalid invite code or workspace not found');
  if (findMember(workspace, req.user._id)) {
    throw new HttpError(400, 'You are already a member of this workspace');
  }

  workspace.members.push({ userId: req.user._id, role: 'Member' });
  await workspace.save();
  emitWorkspaceUpdated(req.io, workspace, req.user._id);

  // Return the joined workspace so the frontend can update its context if needed
  await workspace.populate([
    { path: 'channels' },
    { path: 'members.userId', select: PROFILE_FIELDS },
  ]);
  res.status(200).json({ message: 'Successfully joined workspace', workspace });
}));

// Add user to workspace by username or email (admin only)
router.post('/:workspaceId/members/add', verifyToken, asyncHandler(async (req, res) => {
  const { identifier } = req.body; // username or email
  if (typeof identifier !== 'string' || !identifier.trim()) {
    throw new HttpError(400, 'Username or email is required.');
  }

  const workspace = await requireWorkspace(req.params.workspaceId);
  if (findMember(workspace, req.user._id)?.role !== 'Admin') {
    throw new HttpError(403, 'Only admins can add members.');
  }

  const lookup = identifier.trim().toLowerCase();
  const userToAdd = await User.findOne({ $or: [{ email: lookup }, { username: lookup }] });
  if (!userToAdd) throw new HttpError(404, 'User not found.');
  if (findMember(workspace, userToAdd._id)) {
    throw new HttpError(400, 'User is already a member of this workspace.');
  }

  workspace.members.push({ userId: userToAdd._id, role: 'Member' });
  await workspace.save();
  emitWorkspaceUpdated(req.io, workspace, userToAdd._id);

  await workspace.populate([
    { path: 'channels' },
    { path: 'members.userId', select: `${PROFILE_FIELDS} email` },
  ]);
  res.status(200).json({ message: `User ${userToAdd.username} added to workspace.`, workspace });
}));

// Leave a workspace
router.delete('/:workspaceId/members/me', verifyToken, asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const workspace = await requireWorkspace(req.params.workspaceId);

  const member = findMember(workspace, userId);
  if (!member) throw new HttpError(404, 'You are not a member of this workspace.');

  // The last admin can't leave while other members remain
  const adminCount = workspace.members.filter((m) => m.role === 'Admin').length;
  if (member.role === 'Admin' && adminCount <= 1 && workspace.members.length > 1) {
    throw new HttpError(
      400,
      'You cannot leave as you are the only admin. Assign another admin first or delete the workspace.'
    );
  }

  await Workspace.updateOne({ _id: workspace._id }, { $pull: { members: { userId } } });

  // Access is only checked on join, so drop the user's open sockets from this workspace's rooms
  const channelIds = [...workspace.channels, ...(await directChannelIds(userId, workspace._id))];
  if (channelIds.length) {
    req.io.in(userRoom(userId)).socketsLeave(channelIds.map(channelRoom));
  }
  emitWorkspaceUpdated(req.io, workspace, userId);

  res.status(200).json({ message: 'Successfully left the workspace.' });
}));

export default router;
