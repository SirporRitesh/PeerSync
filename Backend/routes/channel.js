// routes/channel.js
import express from 'express';
import mongoose from 'mongoose';
import Workspace from '../models/Workspace.js';
import Channel from '../models/Channel.js';
import Message from '../models/Message.js'; // Make sure this is imported at the top
import { verifyToken } from '../middlewares/authMiddleware.js';

const router = express.Router();

// GET /api/channels/:id - Get channel details by ID
router.get('/:id', verifyToken, async (req, res) => {
  try {
    console.log(`Fetching channel with ID: ${req.params.id}`);
    const channel = await Channel.findById(req.params.id)
      .populate('members', 'email')
      .populate({
        path: 'pinnedMessages.messageId',
        populate: { path: 'sender', select: 'username' }
      })
      .populate('pinnedMessages.pinnedBy', 'username');
    if (!channel) {
      return res.status(404).json({ message: 'Channel not found' });
    }
    res.status(200).json(channel);
  } catch (err) {
    console.error('Error fetching channel:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Create a Channel (POST route)
router.post('/', verifyToken, async (req, res) => {
  try {
    const { workspaceId, name } = req.body;
    const userId = req.user.id; // User creating the channel

    console.log(`[API Create Channel] Received request: workspaceId=${workspaceId}, name=${name}, userId=${userId}`);

    // Validate input
    if (!workspaceId || !name || !name.trim()) {
      console.log('[API Create Channel] Validation failed: Missing workspaceId or name.');
      return res.status(400).json({ message: 'Workspace ID and Channel name are required' });
    }

    // Find workspace
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
      console.log(`[API Create Channel] Workspace not found: ${workspaceId}`);
      return res.status(404).json({ message: 'Workspace not found' });
    }

    // Check if user is a member of the workspace
    const isMember = workspace.members.some(member => member.userId.equals(userId));
    if (!isMember) {
      console.log(`[API Create Channel] User ${userId} is not a member of workspace ${workspaceId}`);
      return res.status(403).json({ message: 'You are not a member of this workspace' });
    }

    // Check for duplicate channel name (case-insensitive)
    const existingChannel = await Channel.findOne({
      workspace: workspaceId,
      name: name.trim().toLowerCase()
    });
    if (existingChannel) {
      console.log(`[API Create Channel] Channel '${name}' already exists in workspace ${workspaceId}`);
      return res.status(400).json({ message: `Channel '${name}' already exists in this workspace.` });
    }

    // Create and save new channel
    const newChannel = new Channel({
      name: name.trim(),
      workspace: workspaceId,
      members: [userId],
      createdBy: userId,
    });
    const savedChannel = await newChannel.save();

    // Add channel to workspace and save
    workspace.channels.push(savedChannel._id);
    await workspace.save();

    console.log('[API Create Channel] Channel created successfully:', savedChannel);

    res.status(201).json({
      message: 'Channel created successfully',
      channel: savedChannel,
    });
  } catch (err) {
    // Detailed error logging for debugging
    console.error('[API Create Channel] Error creating channel:', err.message, err.stack);
    res.status(500).json({ message: 'Server error while creating channel', error: err.message });
  }
});

// Pin a message in a channel
router.post('/:channelId/pins', verifyToken, async (req, res) => {
    const { channelId } = req.params;
    const { messageId, replaceOldest } = req.body;
    const userId = req.user.id;
    const io = req.io; // Make sure this is passed correctly

    console.log(`[API Pin Message] Req to pin msg ${messageId} in ch ${channelId} by user ${userId}. Replace oldest: ${replaceOldest}. IO defined: ${!!io}`);

    if (!messageId) {
        console.log("[API Pin Message] Error: messageId is required.");
        return res.status(400).json({ message: "messageId is required." });
    }

    try {
        const channel = await Channel.findById(channelId);
        if (!channel) {
            console.log(`[API Pin Message] Channel not found: ${channelId}`);
            return res.status(404).json({ message: "Channel not found" });
        }
        console.log(`[API Pin Message] Found channel: ${channel.name}`);

        // Permission check (optional, uncomment if needed)
        // const workspace = await Workspace.findById(channel.workspace);
        // const member = workspace.members.find(m => m.userId.equals(userId));
        // if (!member || member.role !== 'Admin') {
        //     return res.status(403).json({ message: "Permission denied to pin messages." });
        // }

        // Make sure the message exists and belongs to this channel
        const messageToPin = await Message.findOne({ _id: messageId, channel: channelId });
        if (!messageToPin) {
            console.log(`[API Pin Message] Message ${messageId} not found in channel ${channelId}`);
            return res.status(404).json({ message: "Message not found in this channel." });
        }
        console.log(`[API Pin Message] Found message to pin: ${messageToPin._id}`);

        // Check if already pinned
        const isAlreadyPinned = channel.pinnedMessages.some(pm => pm.messageId && pm.messageId.equals(messageId));
        if (isAlreadyPinned) {
            console.log(`[API Pin Message] Message ${messageId} already pinned.`);
            return res.status(400).json({ message: "Message already pinned." });
        }

        // Pin limit logic
        if (channel.pinnedMessages.length >= 3) {
            if (replaceOldest) {
                channel.pinnedMessages.sort((a, b) => a.pinnedAt - b.pinnedAt);
                const removedPin = channel.pinnedMessages.shift();
                console.log(`[API Pin Message] Pin limit reached, replaced oldest pin: ${removedPin?.messageId}`);
            } else {
                console.log(`[API Pin Message] Pin limit reached (3), requires confirmation.`);
                return res.status(400).json({
                    requiresConfirmation: true,
                    message: "This channel already has 3 pinned messages. Replace the oldest one?"
                });
            }
        }

        // SAFER WAY using updateOne to add to the pinnedMessages array
        await Channel.updateOne(
            { _id: channelId },
            { $push: { pinnedMessages: { messageId: messageToPin._id, pinnedBy: userId, pinnedAt: new Date() } } }
        );
        console.log(`[API Pin Message] Pinned message ${messageToPin._id} to channel ${channelId} via updateOne.`);

        // Populate for response and socket emission
        const updatedChannel = await Channel.findById(channelId)
            .populate({
                path: 'pinnedMessages.messageId', model: 'Message',
                populate: { path: 'sender', select: 'username _id' }
            })
            .populate({ path: 'pinnedMessages.pinnedBy', select: 'username _id' });

        if (!updatedChannel) {
            console.error(`[API Pin Message] CRITICAL: Channel ${channelId} not found after saving pin.`);
            return res.status(500).json({message: "Error retrieving channel after pinning."});
        }

        console.log(`[API Pin Message] Broadcasting 'channelPinsUpdated' for channel ${channelId}`);
        if (io) {
            io.to(`channel_${channelId}`).emit('channelPinsUpdated', { channelId, pinnedMessages: updatedChannel.pinnedMessages });
        } else {
            console.warn("[API Pin Message] IO object undefined, cannot emit socket event.");
        }

        // Find the newly added pin entry in the populated list to return it
        const newPinEntry = updatedChannel.pinnedMessages.find(pm => pm.messageId && pm.messageId._id.equals(messageId));
        res.status(201).json(newPinEntry || { message: "Message pinned, but new entry not found in populated list." });

    } catch (error) {
        console.error("[API Pin Message] Error during pin operation:", error.message, error.stack);
        res.status(500).json({ message: 'Server error while pinning message.' });
    }
});

// Unpin a message in a channel
router.delete('/:channelId/pins/:messageId', verifyToken, async (req, res) => {
  const { channelId, messageId } = req.params;
  const userId = req.user.id;

  try {
    const channel = await Channel.findById(channelId);
    if (!channel) return res.status(404).json({ message: 'Channel not found.' });

    // Permission check: Only allow members (or admins, if you want stricter)
    if (!channel.members.some(m => m.equals(userId))) {
      return res.status(403).json({ message: 'You are not a member of this channel.' });
    }

    const beforeCount = channel.pinnedMessages.length;
    channel.pinnedMessages = channel.pinnedMessages.filter(
      pin => !pin.messageId.equals(messageId)
    );
    if (channel.pinnedMessages.length === beforeCount) {
      return res.status(404).json({ message: 'Pin not found.' });
    }
    await channel.save();

    // Populate for socket event
    await channel.populate({
      path: 'pinnedMessages.messageId',
      populate: { path: 'sender', select: 'username' }
    }).populate('pinnedMessages.pinnedBy', 'username');

    req.io?.to(`channel_${channelId}`).emit('channelPinsUpdated', channel.pinnedMessages);

    res.status(200).json({ message: 'Pin removed.', pinnedMessages: channel.pinnedMessages });
  } catch (err) {
    console.error('[API Unpin Message] Error:', err);
    res.status(500).json({ message: 'Server error while unpinning message.' });
  }
});

export default router;