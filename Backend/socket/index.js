// socket/index.js — Socket.IO authentication, presence, channel rooms, typing and read state.
import { decodeToken } from '../middlewares/authMiddleware.js';
import { requireChannelAccess } from '../utils/access.js';
import HttpError from '../utils/httpError.js';
import { markChannelRead } from '../utils/unread.js';
import { channelRoom, userRoom } from './rooms.js';

// userId -> Set of socket ids. A user is online until their last tab or device disconnects.
const onlineUsers = new Map();

// Run an async handler and report the outcome through the optional acknowledgement:
// { ok: true } or { ok: false, message }.
const withAck = (event, handler) => async (payload, ack) => {
  const reply = typeof ack === 'function' ? ack : () => {};
  try {
    await handler(payload);
    reply({ ok: true });
  } catch (err) {
    const expected = err instanceof HttpError;
    if (!expected) console.error(`[socket ${event}]`, err);
    reply({ ok: false, message: expected ? err.message : 'Server error' });
  }
};

const registerSocketHandlers = (io) => {
  io.use((socket, next) => {
    const { token } = socket.handshake.auth;
    if (!token) return next(new Error('Authentication error: Token not provided'));
    try {
      const { userId, username } = decodeToken(token);
      socket.userId = userId;
      socket.username = username;
      next();
    } catch {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { userId, username } = socket;
    const onlineUserIds = () => Array.from(onlineUsers.keys());

    socket.join(userRoom(userId));

    const connections = onlineUsers.get(userId);
    if (connections) {
      connections.add(socket.id);
      socket.emit('onlineUsersUpdate', onlineUserIds()); // nothing changed for anyone else
    } else {
      onlineUsers.set(userId, new Set([socket.id]));
      io.emit('onlineUsersUpdate', onlineUserIds());
    }

    socket.on('joinChannel', withAck('joinChannel', async (channelId) => {
      await requireChannelAccess(channelId, userId);
      // The connection may have dropped while we were checking
      if (socket.connected) socket.join(channelRoom(channelId));
    }));

    socket.on('leaveChannel', (channelId) => {
      socket.leave(channelRoom(channelId));
    });

    socket.on('markRead', withAck('markRead', async (channelId) => {
      await requireChannelAccess(channelId, userId);
      await markChannelRead(userId, channelId);
      io.to(userRoom(userId)).emit('channelRead', { channelId }); // keeps other tabs in step
    }));

    socket.on('typing', (payload) => {
      const { channelId, isTyping } = payload ?? {};
      const room = channelRoom(channelId);
      if (!socket.rooms.has(room)) return; // access was checked when joining
      io.to(room)
        .except(userRoom(userId))
        .emit('userTyping', { channelId, userId, username, isTyping: Boolean(isTyping) });
    });

    socket.on('disconnect', () => {
      const remaining = onlineUsers.get(userId);
      remaining?.delete(socket.id);
      if (remaining?.size) return;
      onlineUsers.delete(userId);
      io.emit('onlineUsersUpdate', onlineUserIds());
    });
  });
};

export default registerSocketHandlers;
