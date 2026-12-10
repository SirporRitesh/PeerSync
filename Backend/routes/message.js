import express from 'express';
import Message from '../models/Message.js';
import Channel from '../models/Channel.js';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { channelRoom } from '../socket/rooms.js';
import { requireChannelAccess } from '../utils/access.js';
import asyncHandler from '../utils/asyncHandler.js';
import HttpError from '../utils/httpError.js';

const router = express.Router();

// Send a message in a channel
router.post('/', verifyToken, asyncHandler(async (req, res) => {
  const { channelId, content } = req.body;
  if (!channelId || typeof content !== 'string' || !content.trim()) {
    throw new HttpError(400, 'Channel ID and message content are required');
  }
  await requireChannelAccess(channelId, req.user.id);

  const message = await Message.create({
    content: content.trim(),
    sender: req.user.id,
    channel: channelId,
  });
  // updateOne rather than save(): doesn't re-validate the whole channel document
  await Channel.updateOne({ _id: channelId }, { $push: { messages: message._id } });
  await message.populate('sender', 'username _id firstName lastName');

  req.io.to(channelRoom(channelId)).emit('message', message);
  res.status(201).json({ message });
}));

// Get all messages in a channel, oldest first.
// The frontend uses /:channelId/messages; /:channelId is kept as an alias.
router.get(['/:channelId', '/:channelId/messages'], verifyToken, asyncHandler(async (req, res) => {
  const { channelId } = req.params;
  await requireChannelAccess(channelId, req.user.id);

  const messages = await Message.find({ channel: channelId })
    .populate('sender', 'username _id')
    .sort({ createdAt: 1 });
  res.status(200).json(messages);
}));

export default router;
