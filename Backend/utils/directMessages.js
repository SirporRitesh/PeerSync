// utils/directMessages.js — a direct message is a private, two-person channel (isDirect: true).
// It isn't listed in Workspace.channels, so only its two members ever see it.
import Channel from '../models/Channel.js';
import Workspace from '../models/Workspace.js';
import { PROFILE_FIELDS } from './profile.js';

// The same for both people, so each pair has one conversation per workspace
const directKey = (workspaceId, userIds) => [workspaceId, ...userIds.map(String).sort()].join(':');

const PARTICIPANT_FIELDS = PROFILE_FIELDS;

// Shape for the client. `members` must be populated. Null if the other account was deleted.
const toClient = (channel, userId) => {
  const user = channel.members.find((member) => !member._id.equals(userId));
  return user ? { _id: channel._id, workspaceId: channel.workspace, user } : null;
};

export const findOrCreateDirect = async ({ workspaceId, userId, otherUserId }) => {
  const channel = await Channel.findOneAndUpdate(
    { directKey: directKey(workspaceId, [userId, otherUserId]) },
    {
      $setOnInsert: {
        workspace: workspaceId,
        isDirect: true,
        members: [userId, otherUserId],
        createdBy: userId,
      },
    },
    { upsert: true, new: true }
  ).populate('members', PARTICIPANT_FIELDS);
  return toClient(channel, userId);
};

export const listDirects = async (userId) => {
  const workspaceIds = await Workspace.find({ 'members.userId': userId }).distinct('_id');
  const channels = await Channel.find({
    isDirect: true,
    members: userId,
    workspace: { $in: workspaceIds },
    // Opening a conversation doesn't show it to the other person until there's a message
    $or: [{ createdBy: userId }, { 'messages.0': { $exists: true } }],
  })
    .select('-messages -pinnedMessages')
    .populate('members', PARTICIPANT_FIELDS);
  return channels.map((channel) => toClient(channel, userId)).filter(Boolean);
};

export const directChannelIds = (userId, workspaceId) =>
  Channel.find({ isDirect: true, members: userId, workspace: workspaceId }).distinct('_id');

// Who can see a channel: both people in a direct message, otherwise the whole workspace.
// Someone who has left the workspace is never included.
export const audienceIds = (workspace, channel) =>
  workspace.members
    .map((member) => member.userId)
    .filter((id) => id && (!channel.isDirect || channel.members.some((m) => m.equals(id))));
