// utils/messages.js — loading messages the way clients see them: sender populated, and for
// messages that start a thread, its reply count and latest reply.
import mongoose from 'mongoose';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { assertObjectId } from './access.js';
import HttpError from './httpError.js';
import { PROFILE_FIELDS } from './profile.js';

export const SENDER_FIELDS = PROFILE_FIELDS;
export const PAGE_SIZE = 30;
const PREVIEW_LENGTH = 140;

// A line of text standing for the message: its words, or else its first file
export const previewText = ({ content, attachments }, length) =>
  content ? content.slice(0, length) : `📎 ${attachments?.[0]?.name ?? 'Attachment'}`;

// Adds { replyCount, latestReply } to each top-level message. Takes documents, returns plain objects.
export const withThreadSummaries = async (messages) => {
  const plain = messages.map((m) => (typeof m.toObject === 'function' ? m.toObject() : m));
  const parentIds = plain.filter((m) => !m.parentMessageId).map((m) => m._id);
  if (!parentIds.length) return plain;

  const summaries = await Message.aggregate([
    { $match: { parentMessageId: { $in: parentIds } } },
    { $sort: { createdAt: 1, _id: 1 } },
    {
      $group: {
        _id: '$parentMessageId',
        replyCount: { $sum: 1 },
        latest: {
          $last: { _id: '$_id', content: '$content', attachments: '$attachments', sender: '$sender', createdAt: '$createdAt' },
        },
      },
    },
  ]);
  const senders = await User.find({ _id: { $in: summaries.map((s) => s.latest.sender) } }).select(PROFILE_FIELDS);
  const senderOf = new Map(senders.map((u) => [String(u._id), u.toObject()]));
  const byParent = new Map(summaries.map((s) => [String(s._id), s]));

  return plain.map((message) => {
    if (message.parentMessageId) return message;
    const summary = byParent.get(String(message._id));
    if (!summary) return { ...message, replyCount: 0, latestReply: null };
    const { latest } = summary;
    return {
      ...message,
      replyCount: summary.replyCount,
      latestReply: {
        _id: latest._id,
        content: previewText(latest, PREVIEW_LENGTH),
        createdAt: latest.createdAt,
        sender: senderOf.get(String(latest.sender)) || { _id: latest.sender, username: 'Unknown user' },
      },
    };
  });
};

// One message as clients see it, or null if it no longer exists
export const loadMessageForClient = async (messageId) => {
  const message = await Message.findById(messageId).populate('sender', SENDER_FIELDS);
  if (!message) return null;
  const [serialized] = await withThreadSummaries([message]);
  return serialized;
};

// A page of a channel's top-level messages, oldest first. `before` is the ID of the oldest message
// the client already has; the page holds the messages just before it.
export const loadChannelPage = async (channelId, before, limit = PAGE_SIZE) => {
  const filter = { channel: channelId, parentMessageId: null };
  if (before !== undefined) {
    assertObjectId(before, 'cursor');
    const cursor = await Message.findOne({ _id: before, channel: channelId }).select('createdAt');
    if (!cursor) throw new HttpError(400, 'Invalid cursor');
    // createdAt can repeat, so break ties on _id
    filter.$or = [
      { createdAt: { $lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, _id: { $lt: new mongoose.Types.ObjectId(String(before)) } },
    ];
  }
  const newestFirst = await Message.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .populate('sender', SENDER_FIELDS);
  const hasMore = newestFirst.length > limit;
  const messages = await withThreadSummaries(newestFirst.slice(0, limit).reverse());
  return { messages, hasMore };
};

// A thread: its first message and every reply, oldest first
export const loadThread = async (parent) => {
  const replies = await Message.find({ parentMessageId: parent._id })
    .sort({ createdAt: 1, _id: 1 })
    .populate('sender', SENDER_FIELDS);
  await parent.populate('sender', SENDER_FIELDS);
  const [serializedParent] = await withThreadSummaries([parent]);
  return { parent: serializedParent, replies: replies.map((r) => r.toObject()) };
};
