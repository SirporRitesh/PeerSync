// socket/rooms.js — every room name is built here so joins and broadcasts can't drift apart.
export const channelRoom = (channelId) => `channel_${channelId}`;
export const userRoom = (userId) => `user_${userId}`;
