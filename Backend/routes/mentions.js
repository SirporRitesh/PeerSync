import express from 'express';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { userRoom } from '../socket/rooms.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getMentions, markMentionsRead } from '../utils/mentions.js';

const router = express.Router();

// GET /api/mentions - { unreadCount, mentions }, newest first
router.get('/', verifyToken, asyncHandler(async (req, res) => {
  res.status(200).json(await getMentions(req.user._id));
}));

// POST /api/mentions/read - Mark all of the user's mentions as read
router.post('/read', verifyToken, asyncHandler(async (req, res) => {
  await markMentionsRead(req.user._id);
  req.io.to(userRoom(req.user.id)).emit('mentionsRead'); // keeps other tabs in step
  res.status(200).json({ message: 'Mentions marked as read' });
}));

export default router;
