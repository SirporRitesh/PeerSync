// utils/access.js — membership checks shared by the REST routes and Socket.IO.
import mongoose from 'mongoose';
import Channel from '../models/Channel.js';
import Workspace from '../models/Workspace.js';
import HttpError from './httpError.js';

export const assertObjectId = (id, label) => {
  const isId = id instanceof mongoose.Types.ObjectId || typeof id === 'string';
  if (!isId || !mongoose.isValidObjectId(id)) throw new HttpError(400, `Invalid ${label}`);
};

// Normal channels are open to everyone in their workspace. Their `members` only ever holds the
// creator (joining or leaving a workspace doesn't update it), so it can't decide access.
// Direct messages are the exception: only the two people in `members` may see them.
export const loadChannelAccess = async (channelId, userId) => {
  assertObjectId(channelId, 'channel ID');

  const channel = await Channel.findById(channelId);
  if (!channel) throw new HttpError(404, 'Channel not found');

  // Also match on Workspace.channels, in case an older channel has no valid workspace reference.
  const workspace = await Workspace.findOne({
    'members.userId': userId,
    $or: [{ _id: channel.workspace }, { channels: channel._id }],
  });
  const isParticipant = !channel.isDirect || channel.members.some((id) => id.equals(userId));
  if (!workspace || !isParticipant) {
    throw new HttpError(403, 'You are not a member of this channel');
  }

  return { channel, workspace };
};

export const requireChannelAccess = async (channelId, userId) =>
  (await loadChannelAccess(channelId, userId)).channel;
