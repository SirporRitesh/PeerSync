// server.js (ESM-compliant)
import env from './config/env.js'; // must stay first: loads .env and validates it
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import jwt from 'jsonwebtoken'; // Import jwt for token verification
import authRoutes from './routes/auth.js';
import channelRoutes from './routes/channel.js';
import messageRoutes from './routes/message.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import starredMessagesRoutes from './routes/starredMessages.js';
import connectDB from './config/db.js';
import userActionsRoutes from './routes/userActions.js';


const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: env.clientOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// CORS middleware should be here, before anything else!
app.use(cors({ origin: env.clientOrigins, credentials: true }));

// Then the rest:
app.use(express.json());

// Middleware to make io instance available to routes
app.use((req, res, next) => {
  req.io = io;
  next();
});

// --- Register API Routes ---
app.use('/api/auth', authRoutes);
app.use('/api/channels', channelRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/workspace', workspaceRoutes);
app.use('/api/user', starredMessagesRoutes);
app.use('/api/user', userActionsRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// --- Socket.IO Online Status ---
const onlineUsers = new Map(); // userId -> { socketId, username }

// Socket.IO Authentication Middleware
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error('Authentication error: Token not provided'));
  }
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    socket.userId = decoded.userId; // Attach userId to socket object
    socket.username = decoded.username; // Attach username
    next();
  } catch (err) {
    console.error('Socket Auth Error:', err.message);
    return next(new Error('Authentication error: Invalid token'));
  }
});

// Socket.IO connection
io.on('connection', (socket) => {
  console.log(`SOCKET CONNECTED: User ${socket.userId} (socket ${socket.id})`);
  onlineUsers.set(socket.userId, { socketId: socket.id, username: socket.username });
  console.log(`ONLINE USERS after connect (${socket.userId}):`, Array.from(onlineUsers.keys()));
  io.emit('onlineUsersUpdate', Array.from(onlineUsers.keys()));

  socket.on('joinChannel', (channelId) => {
    socket.join(channelId);
    console.log(`User ${socket.id} joined channel ${channelId}`);
  });

  socket.on('disconnect', (reason) => {
    console.log(`SOCKET DISCONNECTED: User ${socket.userId} (socket ${socket.id}), Reason: ${reason}`);
    onlineUsers.delete(socket.userId);
    console.log(`ONLINE USERS after disconnect (${socket.userId}):`, Array.from(onlineUsers.keys()));
    io.emit('onlineUsersUpdate', Array.from(onlineUsers.keys()));
  });
});

// Connect to MongoDB, then start the server
await connectDB();
server.listen(env.port, () => {
  console.log(`🚀 API + Socket.IO running on http://localhost:${env.port}`);
});