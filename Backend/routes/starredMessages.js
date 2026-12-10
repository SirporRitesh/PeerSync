import express from 'express';
import User from '../models/User.js';
import Message from '../models/Message.js';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { assertObjectId, requireChannelAccess } from '../utils/access.js';
import asyncHandler from '../utils/asyncHandler.js';
import HttpError from '../utils/httpError.js';

const router = express.Router();

// POST /api/user/messages/star
router.post('/messages/star', verifyToken, asyncHandler(async (req, res) => {
  const { messageId, workspaceId, channelId } = req.body;
  if (!messageId || !workspaceId || !channelId) {
    throw new HttpError(400, 'messageId, workspaceId and channelId are required');
  }
  assertObjectId(messageId, 'message ID');
  await requireChannelAccess(channelId, req.user.id);

  const message = await Message.exists({ _id: messageId, channel: channelId });
  if (!message) throw new HttpError(404, 'Message not found in this channel');

  const { user } = req;
  const findStar = () => user.starredMessages.find((star) => star.messageId.equals(messageId));

  const existing = findStar();
  if (existing) {
    return res.status(200).json({ message: 'Already starred', starredMessage: existing });
  }

  user.starredMessages.push({ messageId, workspaceId, channelId });
  await user.save();
  res.status(201).json({ message: 'Message starred successfully', starredMessage: findStar() });
}));

// DELETE /api/user/messages/unstar/:messageId (succeeds even if it wasn't starred)
router.delete('/messages/unstar/:messageId', verifyToken, asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  assertObjectId(messageId, 'message ID');
  await User.updateOne({ _id: req.user.id }, { $pull: { starredMessages: { messageId } } });
  res.status(200).json({ message: 'Message unstarred successfully' });
}));

// GET /api/user/messages/starred, most recently starred first
router.get('/messages/starred', verifyToken, asyncHandler(async (req, res) => {
  const user = await req.user.populate([
    {
      path: 'starredMessages.messageId',
      model: 'Message',
      populate: { path: 'sender', select: 'username _id' },
    },
    { path: 'starredMessages.channelId', model: 'Channel', select: 'name _id workspace isDirect' },
  ]);
  const starred = [...user.starredMessages].sort((a, b) => b.starredAt - a.starredAt);
  res.status(200).json({ starred });
}));

export default router;
