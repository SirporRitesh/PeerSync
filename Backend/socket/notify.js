// socket/notify.js — events that reach people whichever channel they have open.
import Workspace from '../models/Workspace.js';
import { audienceIds } from '../utils/directMessages.js';
import { previewText } from '../utils/messages.js';
import { userRoom } from './rooms.js';

const PREVIEW_LENGTH = 120;

const memberRooms = (workspace) =>
  workspace.members.filter((m) => m.userId).map((m) => userRoom(m.userId));

// Drives unread counts and notifications. `message.sender` must be populated.
export const emitChannelActivity = (io, { workspace, channel, message, mentionedUserIds }) => {
  const senderRoom = userRoom(message.sender._id);
  // Including the sender's room keeps the list non-empty: Socket.IO treats no rooms as "everyone".
  io.to([senderRoom, ...audienceIds(workspace, channel).map(userRoom)])
    .except(senderRoom)
    .emit('channelActivity', {
      workspaceId: workspace.id,
      channelId: channel.id,
      channelName: channel.name,
      isDirect: channel.isDirect,
      messageId: message.id,
      senderName: message.sender.username,
      preview: previewText(message, PREVIEW_LENGTH),
      mentionedUserIds,
    });
};

// Tells clients to reload a workspace after its channels or members changed.
// `userId` is whoever made or was affected by the change, who may no longer be a member.
export const emitWorkspaceUpdated = (io, workspace, userId) => {
  io.to([userRoom(userId), ...memberRooms(workspace)]).emit('workspaceUpdated', {
    workspaceId: workspace.id,
  });
};

// A new name, status or avatar, for everyone who can see this person (and their own other tabs)
export const emitProfileUpdated = async (io, profile) => {
  const memberIds = await Workspace.find({ 'members.userId': profile._id }).distinct('members.userId');
  const rooms = [profile._id, ...memberIds.filter(Boolean)].map((id) => userRoom(String(id)));
  io.to(rooms).emit('profileUpdated', profile);
};
