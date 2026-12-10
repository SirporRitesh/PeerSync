// socket/notify.js — events for everyone in a workspace, whichever channel they have open.
import { userRoom } from './rooms.js';

const PREVIEW_LENGTH = 120;

const memberRooms = (workspace) =>
  workspace.members.filter((m) => m.userId).map((m) => userRoom(m.userId));

// Drives unread counts and notifications. `message.sender` must be populated.
export const emitChannelActivity = (io, { workspace, channel, message, mentionedUserIds }) => {
  const senderRoom = userRoom(message.sender._id);
  // Including the sender's room keeps the list non-empty: Socket.IO treats no rooms as "everyone".
  io.to([senderRoom, ...memberRooms(workspace)])
    .except(senderRoom)
    .emit('channelActivity', {
      workspaceId: workspace.id,
      channelId: channel.id,
      channelName: channel.name,
      messageId: message.id,
      senderName: message.sender.username,
      preview: message.content.slice(0, PREVIEW_LENGTH),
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
