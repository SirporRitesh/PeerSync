// server.js (ESM-compliant)
import env from './config/env.js'; // must stay first: loads .env and validates it
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { existsSync } from 'node:fs';
import path from 'node:path';
import connectDB from './config/db.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import authRoutes from './routes/auth.js';
import channelRoutes from './routes/channel.js';
import directMessageRoutes from './routes/directMessages.js';
import mentionRoutes from './routes/mentions.js';
import messageRoutes from './routes/message.js';
import starredMessagesRoutes from './routes/starredMessages.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import searchRoutes from './routes/search.js';
import userRoutes from './routes/users.js';
import { restoreDemoFiles, seedDemo } from './utils/demo.js';
import { serveUploads } from './utils/uploads.js';
import registerSocketHandlers from './socket/index.js';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: env.clientOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});
registerSocketHandlers(io);

// CORS must run before everything else
app.use(cors({ origin: env.clientOrigins, credentials: true }));
app.use(express.json());

// Make the io instance available to routes
app.use((req, res, next) => {
  req.io = io;
  next();
});

// --- API routes ---
app.use('/api/auth', authRoutes);
app.use('/api/channels', channelRoutes);
app.use('/api/dms', directMessageRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/mentions', mentionRoutes);
app.use('/api/workspace', workspaceRoutes);
app.use('/api/user', starredMessagesRoutes);
app.use('/api/users', userRoutes);
app.use('/api/workspaces', searchRoutes);
app.use('/uploads', serveUploads);
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// --- The built web app, with an SPA fallback so deep links like /workspace load it ---
const indexHtml = path.join(env.webDir, 'index.html');
if (existsSync(indexHtml)) {
  app.use(express.static(env.webDir));
  // Not for API or upload paths, nor for missing assets: those stay 404s
  app.get(/^\/(?!(api|uploads|socket\.io)(\/|$))/, (req, res, next) =>
    path.extname(req.path) ? next() : res.sendFile(indexHtml)
  );
}

// Must come after all routes
app.use(notFound);
app.use(errorHandler);

// Connect to MongoDB, then start the server
await connectDB();
try {
  if (env.seedDemo) await seedDemo();
  await restoreDemoFiles();
} catch (error) {
  console.warn('⚠️  Demo data skipped:', error.message); // the app works without it
}
server.listen(env.port, () => {
  console.log(`🚀 API + Socket.IO running on http://localhost:${env.port}`);
});
