// socket/index.js — Socket.IO authentication, presence and channel rooms.
import { decodeToken } from '../middlewares/authMiddleware.js';
import { requireChannelAccess } from '../utils/access.js';
import HttpError from '../utils/httpError.js';
import { channelRoom, userRoom } from './rooms.js';

const onlineUsers = new Map(); // userId -> { socketId, username }

const registerSocketHandlers = (io) => {
  const broadcastOnlineUsers = () => io.emit('onlineUsersUpdate', Array.from(onlineUsers.keys()));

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
    socket.join(userRoom(socket.userId));
    onlineUsers.set(socket.userId, { socketId: socket.id, username: socket.username });
    broadcastOnlineUsers();

    // Optional acknowledgement: { ok: true } or { ok: false, message }.
    socket.on('joinChannel', async (channelId, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        await requireChannelAccess(channelId, socket.userId);
        if (!socket.connected) return; // dropped while we were checking
        socket.join(channelRoom(channelId));
        reply({ ok: true });
      } catch (err) {
        const expected = err instanceof HttpError;
        if (!expected) console.error('[socket joinChannel]', err);
        reply({ ok: false, message: expected ? err.message : 'Server error' });
      }
    });

    socket.on('leaveChannel', (channelId) => {
      socket.leave(channelRoom(channelId));
    });

    socket.on('disconnect', () => {
      onlineUsers.delete(socket.userId);
      broadcastOnlineUsers();
    });
  });
};

export default registerSocketHandlers;
