// routes/channel.js
import express from 'express';
import Workspace from '../models/Workspace.js';
import Channel from '../models/Channel.js';
import Message from '../models/Message.js';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { emitWorkspaceUpdated } from '../socket/notify.js';
import { channelRoom } from '../socket/rooms.js';
import { assertObjectId, requireChannelAccess } from '../utils/access.js';
import asyncHandler from '../utils/asyncHandler.js';
import HttpError from '../utils/httpError.js';
import { getUnreadCounts } from '../utils/unread.js';

const router = express.Router();

const MAX_PINS = 3;

const PIN_POPULATE = [
  {
    path: 'pinnedMessages.messageId',
    model: 'Message',
    populate: { path: 'sender', select: 'username _id' },
  },
  { path: 'pinnedMessages.pinnedBy', select: 'username _id' },
];

// Reload the channel's pins and send them to everyone viewing it
const broadcastPins = async (io, channelId) => {
  const { pinnedMessages } = await Channel.findById(channelId).populate(PIN_POPULATE);
  io.to(channelRoom(channelId)).emit('channelPinsUpdated', { channelId, pinnedMessages });
  return pinnedMessages;
};

// GET /api/channels/unread - Unread counts by channel ID (must stay above /:id)
router.get('/unread', verifyToken, asyncHandler(async (req, res) => {
  res.status(200).json(await getUnreadCounts(req.user._id));
}));

// GET /api/channels/:id - Get channel details by ID
router.get('/:id', verifyToken, asyncHandler(async (req, res) => {
  const channel = await requireChannelAccess(req.params.id, req.user.id);
  await channel.populate([{ path: 'members', select: 'email' }, ...PIN_POPULATE]);
  res.status(200).json(channel);
}));

// Create a channel
router.post('/', verifyToken, asyncHandler(async (req, res) => {
  const { workspaceId, name } = req.body;
  const userId = req.user.id;

  if (!workspaceId || typeof name !== 'string' || !name.trim()) {
    throw new HttpError(400, 'Workspace ID and Channel name are required');
  }
  assertObjectId(workspaceId, 'workspace ID');

  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) throw new HttpError(404, 'Workspace not found');
  if (!workspace.members.some((member) => member.userId?.equals(userId))) {
    throw new HttpError(403, 'You are not a member of this workspace');
  }

  const existingChannel = await Channel.findOne({
    workspace: workspaceId,
    name: name.trim().toLowerCase(),
  });
  if (existingChannel) {
    throw new HttpError(400, `Channel '${name}' already exists in this workspace.`);
  }

  const channel = await Channel.create({
    name: name.trim(),
    workspace: workspaceId,
    members: [userId],
    createdBy: userId,
  });
  workspace.channels.push(channel._id);
  await workspace.save();
  emitWorkspaceUpdated(req.io, workspace, userId);

  res.status(201).json({ message: 'Channel created successfully', channel });
}));

// Pin a message in a channel
router.post('/:channelId/pins', verifyToken, asyncHandler(async (req, res) => {
  const { channelId } = req.params;
  const { messageId, replaceOldest } = req.body;

  if (!messageId) throw new HttpError(400, 'messageId is required.');
  assertObjectId(messageId, 'message ID');
  const channel = await requireChannelAccess(channelId, req.user.id);

  const message = await Message.exists({ _id: messageId, channel: channelId });
  if (!message) throw new HttpError(404, 'Message not found in this channel.');

  if (channel.pinnedMessages.some((pin) => pin.messageId.equals(messageId))) {
    throw new HttpError(400, 'Message already pinned.');
  }
  if (channel.pinnedMessages.length >= MAX_PINS && !replaceOldest) {
    return res.status(400).json({
      requiresConfirmation: true,
      message: `This channel already has ${MAX_PINS} pinned messages. Replace the oldest one?`,
    });
  }

  // Add the pin and keep only the newest MAX_PINS, in one atomic update
  await Channel.updateOne(
    { _id: channelId },
    {
      $push: {
        pinnedMessages: {
          $each: [{ messageId, pinnedBy: req.user.id, pinnedAt: new Date() }],
          $sort: { pinnedAt: 1 },
          $slice: -MAX_PINS,
        },
      },
    }
  );

  const pins = await broadcastPins(req.io, channelId);
  res.status(201).json(pins.find((pin) => pin.messageId?._id.equals(messageId)));
}));

// Unpin a message. :pinId is the pin entry's _id (what the frontend sends) or the message's _id.
router.delete('/:channelId/pins/:pinId', verifyToken, asyncHandler(async (req, res) => {
  const { channelId, pinId } = req.params;
  assertObjectId(pinId, 'pin ID');
  const channel = await requireChannelAccess(channelId, req.user.id);

  const pin = channel.pinnedMessages.find(
    (entry) => entry._id.equals(pinId) || entry.messageId.equals(pinId)
  );
  if (!pin) throw new HttpError(404, 'Pin not found.');

  await Channel.updateOne({ _id: channelId }, { $pull: { pinnedMessages: { _id: pin._id } } });

  const pinnedMessages = await broadcastPins(req.io, channelId);
  res.status(200).json({ message: 'Pin removed.', pinnedMessages });
}));

export default router;
