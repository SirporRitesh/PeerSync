import express from 'express';
import Message from '../models/Message.js';
import Channel from '../models/Channel.js';
import Workspace from '../models/Workspace.js';
import { verifyToken } from '../middlewares/authMiddleware.js';
import mongoose from 'mongoose';

const router = express.Router();

// Send a Message in a Channel
router.post('/', verifyToken, async (req, res) => {
  try {
    const { channelId, content } = req.body;
    const io = req.io;
    const userId = req.user.id;

    if (!channelId || !content || !content.trim()) {
      console.log('[API POST /messages] Validation failed.');
      return res.status(400).json({ message: 'Channel ID and message content are required' });
    }

    // Check if channel exists BEFORE saving the message
    const channel = await Channel.findById(channelId);
    if (!channel) {
      console.log(`[API POST /messages] Channel not found: ${channelId}`);
      return res.status(404).json({ message: 'Channel not found.' });
    }

    // Save the message
    const newMessage = new Message({ content: content.trim(), sender: userId, channel: channelId });
    const savedMessage = await newMessage.save();
    console.log('[API POST /messages] Message saved:', savedMessage._id);

    // SAFER WAY: Use updateOne to avoid full channel validation errors
    const updateResult = await Channel.updateOne(
      { _id: channelId },
      { $push: { messages: savedMessage._id } }
    );
    if (updateResult.modifiedCount > 0) {
      console.log(`[API POST /messages] Message ID ${savedMessage._id} pushed to channel ${channelId} messages array.`);
    } else {
      console.warn(`[API POST /messages] Channel ${channelId} not found or messages array not updated for message ${savedMessage._id}.`);
    }

    // Populate sender details
    const populatedMessage = await Message.findById(savedMessage._id)
      .populate('sender', 'username _id firstName lastName');

    if (!populatedMessage) {
      console.error(`[API POST /messages] CRITICAL: Failed to populate message ${savedMessage._id} after saving.`);
      return res.status(201).json({
        message: 'Message sent (real-time update might fail)',
        message: savedMessage,
      });
    }

    // Defensive: Check if io exists before emitting
    if (!io) {
      console.error('[API POST /messages] ERROR: req.io is undefined! Real-time update will NOT be sent.');
    } else {
      try {
        console.log(`[API POST /messages] Broadcasting to channel ${channelId}`);
        io.to(channelId).emit('message', populatedMessage);
      } catch (emitErr) {
        console.error('[API POST /messages] ERROR during io.emit:', emitErr.message, emitErr.stack);
      }
    }

    res.status(201).json({
      message: 'Message sent successfully',
      message: populatedMessage,
    });

  } catch (err) {
    console.error('[API POST /messages] Error sending message:', err);
    res.status(500).json({ message: 'Server error while sending message', error: err.message });
  }
});

// Get all messages in a Channel (via channel details)
router.get('/:channelId', verifyToken, async (req, res) => {
  try {
    const { channelId } = req.params;

    const channel = await Channel.findById(channelId).populate({
      path: 'messages',
      populate: { path: 'sender', select: 'username _id' }, // Changed from email to username and _id
      options: { sort: { createdAt: 1 } }, // Optional sorting
    });

    if (!channel) {
      return res.status(404).json({ message: 'Channel not found' });
    }

    if (!channel.members.includes(req.user.id)) {
      return res.status(403).json({ message: 'You are not a member of this channel' });
    }

    // Log the fetched messages
    console.log(`[API GET /channels/:channelId] Sending messages via channel details:`, JSON.stringify(channel?.messages, null, 2));

    // Return the channel object or just the messages
    res.status(200).json(channel.messages); // If just sending messages
    // or res.status(200).json(channel); // If sending the whole channel object
  } catch (err) {
    console.error('Error fetching channel details:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Get messages in a Channel with sorting
router.get('/:channelId/messages', verifyToken, async (req, res) => {
  try {
    const { channelId } = req.params;

    const messages = await Message.find({ channel: channelId })
      .populate('sender', 'username _id') // Changed from email to username and _id
      .sort({ createdAt: 1 }); // Sort messages by creation time

    // Log the fetched messages
    console.log(`[API GET /messages/:channelId/messages] Sending messages for channel ${channelId}:`, JSON.stringify(messages, null, 2));

    if (!messages) {
      return res.status(404).json([]); // Send empty array if no messages
    }
    res.status(200).json(messages);
  } catch (err) {
    console.error(`Error fetching messages for channel ${channelId}:`, err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

export default router;