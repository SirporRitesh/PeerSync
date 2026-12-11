// routes/search.js — searching the messages of one workspace.
import express from 'express';
import Channel from '../models/Channel.js';
import Message from '../models/Message.js';
import Workspace from '../models/Workspace.js';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { assertObjectId } from '../utils/access.js';
import asyncHandler from '../utils/asyncHandler.js';
import { directChannelIds } from '../utils/directMessages.js';
import HttpError from '../utils/httpError.js';
import { PROFILE_FIELDS } from '../utils/profile.js';

const router = express.Router();

const LIMIT = 20;
const MAX_QUERY = 100;
const BEFORE_MATCH = 40;
const SNIPPET_LENGTH = 140;

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The part of the message around the match, on one line
const snippetOf = ({ content, attachments }, pattern) => {
  const text = content.replace(/\s+/g, ' ');
  const at = text.search(pattern);
  if (at === -1) {
    const file = attachments.find((a) => pattern.test(a.name)) || attachments[0];
    return file ? `📎 ${file.name}` : text.slice(0, SNIPPET_LENGTH);
  }
  const start = Math.max(0, at - BEFORE_MATCH);
  const end = start + SNIPPET_LENGTH;
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
};

// GET /api/workspaces/:workspaceId/search?q= - newest matches first, from the workspace's channels
// and the user's own direct messages
router.get('/:workspaceId/search', verifyToken, asyncHandler(async (req, res) => {
  const { workspaceId } = req.params;
  const { q } = req.query;
  assertObjectId(workspaceId, 'workspace ID');
  if (typeof q !== 'string' || !q.trim() || q.trim().length > MAX_QUERY) {
    throw new HttpError(400, `Search for 1 to ${MAX_QUERY} characters`);
  }

  const userId = req.user._id;
  const workspace = await Workspace.findOne({ _id: workspaceId, 'members.userId': userId }).select('channels');
  if (!workspace) throw new HttpError(403, 'You are not a member of this workspace');

  const channelIds = [...workspace.channels, ...(await directChannelIds(userId, workspace._id))];
  const pattern = new RegExp(escapeRegExp(q.trim()), 'i');
  const messages = await Message.find({
    channel: { $in: channelIds },
    deletedAt: null,
    $or: [{ content: pattern }, { 'attachments.name': pattern }],
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(LIMIT)
    .populate('sender', PROFILE_FIELDS);

  const channels = await Channel.find({ _id: { $in: messages.map((m) => m.channel) } })
    .select('name isDirect members')
    .populate('members', 'username');
  const channelOf = new Map(channels.map((c) => [String(c._id), c]));
  const labelOf = (channel) => {
    if (!channel.isDirect) return channel.name;
    return channel.members.find((m) => !m._id.equals(userId))?.username || 'Deleted user';
  };

  const results = messages.map((message) => {
    const channel = channelOf.get(String(message.channel));
    return {
      _id: message._id,
      channelId: channel._id,
      channelName: labelOf(channel),
      isDirect: channel.isDirect,
      parentMessageId: message.parentMessageId,
      author: message.sender || { username: 'Unknown user' },
      snippet: snippetOf(message, pattern),
      createdAt: message.createdAt,
    };
  });
  res.status(200).json({ results });
}));

export default router;
