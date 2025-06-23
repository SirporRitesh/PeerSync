import express from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Message from '../models/Message.js';
import Channel from '../models/Channel.js';
import { verifyToken } from '../middlewares/authMiddleware.js';

const router = express.Router();

// POST /api/user/messages/star
router.post('/messages/star', verifyToken, async (req, res) => {
  const { messageId, workspaceId, channelId } = req.body;
  const userId = req.user.id;

  if (!messageId || !workspaceId || !channelId) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  try {
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const alreadyStarred = user.starredMessages.some((sm) =>
      sm.messageId.equals(messageId)
    );
    if (alreadyStarred) {
      const existing = user.starredMessages.find((sm) =>
        sm.messageId.equals(messageId)
      );
      return res
        .status(200)
        .json({ message: 'Already starred', starredMessage: existing });
    }

    const newStarred = {
      messageId: new mongoose.Types.ObjectId(messageId),
      workspaceId,
      channelId,
      starredAt: new Date(),
    };

    user.starredMessages.push(newStarred);
    await user.save();

    res
      .status(201)
      .json({ message: 'Message starred successfully', starredMessage: newStarred });
  } catch (error) {
    console.error('Error starring message:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/user/messages/unstar/:messageId
router.delete('/messages/unstar/:messageId', verifyToken, async (req, res) => {
  const { messageId } = req.params;
  const userId = req.user.id;

  try {
    await User.updateOne(
      { _id: userId },
      { $pull: { starredMessages: { messageId: messageId } } }
    );
    res.status(200).json({ message: 'Message unstarred successfully' });
  } catch (error) {
    console.error('Error unstarring message:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/user/messages/starred
router.get('/messages/starred', verifyToken, async (req, res) => {
  const userId = req.user.id;

  try {
    const user = await User.findById(userId)
      .populate({
        path: 'starredMessages.messageId',
        model: 'Message',
        populate: { path: 'sender', select: 'username _id' },
      })
      .populate({
        path: 'starredMessages.channelId',
        model: 'Channel',
        select: 'name _id',
      });

    if (!user) return res.status(404).json({ message: 'User not found' });

    const sorted = [...user.starredMessages].sort(
      (a, b) => new Date(b.starredAt) - new Date(a.starredAt)
    );

    res.status(200).json({ starred: sorted });
  } catch (error) {
    console.error('Error fetching starred messages:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;