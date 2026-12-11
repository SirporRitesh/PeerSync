// routes/message.js — sending, paging, editing, deleting and reacting to messages, and threads.
import express from 'express';
import Channel from '../models/Channel.js';
import Mention from '../models/Mention.js';
import Message, { DELETED_TEXT, REACTION_EMOJIS } from '../models/Message.js';
import User from '../models/User.js';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { emitChannelActivity } from '../socket/notify.js';
import { channelRoom, userRoom } from '../socket/rooms.js';
import { assertObjectId, loadChannelAccess, requireChannelAccess } from '../utils/access.js';
import asyncHandler from '../utils/asyncHandler.js';
import HttpError from '../utils/httpError.js';
import { recordMentions } from '../utils/mentions.js';
import { loadChannelPage, loadMessageForClient, loadThread, SENDER_FIELDS } from '../utils/messages.js';
import { broadcastPins } from '../utils/pins.js';
import { attachmentUpload, removeFiles, saveFiles } from '../utils/uploads.js';

const router = express.Router();

// A message needs words or files
const readContent = (content, hasFiles) => {
  if (hasFiles && content === undefined) return '';
  if (typeof content !== 'string' || (!content.trim() && !hasFiles)) {
    throw new HttpError(400, 'Message content is required');
  }
  return content.trim();
};

const urlsOf = (message) => message.attachments.map((file) => file.url);

// Loads a message and checks that the user can see its channel
const loadMessageAccess = async (messageId, userId) => {
  assertObjectId(messageId, 'message ID');
  const message = await Message.findById(messageId);
  if (!message) throw new HttpError(404, 'Message not found');
  const access = await loadChannelAccess(message.channel, userId);
  return { message, ...access };
};

const toChannel = (io, channelId) => io.to(channelRoom(String(channelId)));

// Sends the message's current state to everyone viewing its channel
const emitUpdated = async (io, messageId) => {
  const message = await loadMessageForClient(messageId);
  if (message) toChannel(io, message.channel).emit('messageUpdated', message);
  return message;
};

// Notifies newly mentioned people. The message is already saved, so a failure here mustn't fail the request.
const notifyMentions = async (io, { workspace, channel, message, isEdit }) => {
  const mentions = await recordMentions({ workspace, channel, message, isEdit }).catch((err) => {
    console.error('[recordMentions]', err);
    return [];
  });
  mentions.forEach(({ userId, mention }) => io.to(userRoom(userId)).emit('mention', mention));
  return mentions.map(({ userId }) => userId);
};

// Removes a message and everything that points at it
const hardDelete = async (io, message) => {
  const { _id: messageId, channel: channelId } = message;
  await Message.deleteOne({ _id: messageId });
  const { modifiedCount: unpinned } = await Channel.updateOne(
    { _id: channelId, 'pinnedMessages.messageId': messageId },
    { $pull: { pinnedMessages: { messageId } } }
  );
  await Promise.all([
    Channel.updateOne({ _id: channelId }, { $pull: { messages: messageId } }),
    Mention.deleteMany({ message: messageId }),
    User.updateMany({ 'starredMessages.messageId': messageId }, { $pull: { starredMessages: { messageId } } }),
    removeFiles(urlsOf(message)),
  ]);
  if (unpinned) await broadcastPins(io, channelId);
  toChannel(io, channelId).emit('messageDeleted', {
    channelId: String(channelId),
    messageId: String(messageId),
    parentMessageId: message.parentMessageId ? String(message.parentMessageId) : null,
  });
};

// Send a message in a channel, or a reply in a thread when parentMessageId is given.
// Takes JSON, or multipart form data when files are attached.
router.post('/', verifyToken, attachmentUpload, asyncHandler(async (req, res) => {
  const { channelId, parentMessageId } = req.body;
  if (!channelId) throw new HttpError(400, 'Channel ID and message content are required');
  const content = readContent(req.body.content, Boolean(req.files?.length));
  const { channel, workspace } = await loadChannelAccess(channelId, req.user.id);

  if (parentMessageId != null) {
    assertObjectId(parentMessageId, 'parent message ID');
    const parent = await Message.findOne({ _id: parentMessageId, channel: channelId });
    if (!parent) throw new HttpError(404, 'Message not found in this channel');
    if (parent.parentMessageId) throw new HttpError(400, 'Replies can only be made to the first message of a thread');
    if (parent.deletedAt) throw new HttpError(400, 'This message was deleted');
  }

  const attachments = await saveFiles(req.files); // only once the request is known to be allowed
  const message = await Message.create({
    content,
    attachments,
    sender: req.user.id,
    channel: channelId,
    parentMessageId: parentMessageId ?? null,
  });
  // updateOne rather than save(): doesn't re-validate the whole channel document
  await Channel.updateOne({ _id: channelId }, { $push: { messages: message._id } });
  await message.populate('sender', SENDER_FIELDS);
  const payload = message.parentMessageId ? message.toObject() : { ...message.toObject(), replyCount: 0, latestReply: null };

  toChannel(req.io, channelId).emit('message', payload);
  const mentionedUserIds = await notifyMentions(req.io, { workspace, channel, message });

  if (message.parentMessageId) {
    // Replies stay in their thread: they update the parent's summary, not unread counts
    await emitUpdated(req.io, message.parentMessageId);
  } else {
    emitChannelActivity(req.io, { workspace, channel, message, mentionedUserIds });
  }

  res.status(201).json({ message: payload });
}));

// A thread: the message that started it and its replies
router.get('/:messageId/thread', verifyToken, asyncHandler(async (req, res) => {
  const { message } = await loadMessageAccess(req.params.messageId, req.user.id);
  if (message.parentMessageId) throw new HttpError(400, 'This message is a reply, not a thread');
  res.status(200).json(await loadThread(message));
}));

// A page of a channel's messages, oldest first: the latest ones, or with ?before=<messageId>
// the ones just before that. Thread replies are left out. Returns { messages, hasMore }.
// The frontend uses /:channelId/messages; /:channelId is kept as an alias.
router.get(['/:channelId', '/:channelId/messages'], verifyToken, asyncHandler(async (req, res) => {
  const { channelId } = req.params;
  await requireChannelAccess(channelId, req.user.id);
  res.status(200).json(await loadChannelPage(channelId, req.query.before));
}));

// Edit your own message
router.patch('/:messageId', verifyToken, asyncHandler(async (req, res) => {
  const { message, channel, workspace } = await loadMessageAccess(req.params.messageId, req.user.id);
  if (!message.sender.equals(req.user._id)) throw new HttpError(403, 'You can only edit your own messages');
  if (message.deletedAt) throw new HttpError(400, 'This message was deleted');
  const content = readContent(req.body.content, message.attachments.length > 0);

  if (content !== message.content) {
    message.content = content;
    message.editedAt = new Date();
    await message.save();
    await message.populate('sender', SENDER_FIELDS);
    await notifyMentions(req.io, { workspace, channel, message, isEdit: true });
  }
  const updated = await emitUpdated(req.io, message._id);
  if (message.parentMessageId) await emitUpdated(req.io, message.parentMessageId); // its preview may show this
  res.status(200).json({ message: updated });
}));

// Delete a message: its author, or a workspace admin outside direct messages.
// A message with replies leaves a placeholder behind, so the thread stays readable.
router.delete('/:messageId', verifyToken, asyncHandler(async (req, res) => {
  const { message, channel, workspace } = await loadMessageAccess(req.params.messageId, req.user.id);
  const isAuthor = message.sender.equals(req.user._id);
  const isAdmin = !channel.isDirect && workspace.members.some(
    (m) => m.userId?.equals(req.user._id) && m.role === 'Admin'
  );
  if (!isAuthor && !isAdmin) throw new HttpError(403, 'You can only delete your own messages');
  if (message.deletedAt) throw new HttpError(404, 'Message not found');

  const hasReplies = !message.parentMessageId && (await Message.exists({ parentMessageId: message._id }));
  if (hasReplies) {
    const files = urlsOf(message);
    message.set({ content: DELETED_TEXT, attachments: [], deletedAt: new Date(), editedAt: null, reactions: [] });
    await message.save();
    await removeFiles(files);
    const { modifiedCount: unpinned } = await Channel.updateOne(
      { _id: channel._id, 'pinnedMessages.messageId': message._id },
      { $pull: { pinnedMessages: { messageId: message._id } } }
    );
    await Mention.deleteMany({ message: message._id });
    if (unpinned) await broadcastPins(req.io, channel._id);
    const updated = await emitUpdated(req.io, message._id);
    return res.status(200).json({ deleted: 'placeholder', message: updated });
  }

  await hardDelete(req.io, message);
  if (message.parentMessageId) {
    const parent = await Message.findById(message.parentMessageId);
    const repliesLeft = parent && (await Message.exists({ parentMessageId: parent._id }));
    // A deleted message only stayed for its replies
    if (parent?.deletedAt && !repliesLeft) await hardDelete(req.io, parent);
    else if (parent) await emitUpdated(req.io, parent._id);
  }
  res.status(200).json({ deleted: 'removed', messageId: message._id });
}));

// Add your reaction, or take it back if you already reacted with that emoji
router.post('/:messageId/reactions', verifyToken, asyncHandler(async (req, res) => {
  const { emoji } = req.body;
  if (!REACTION_EMOJIS.includes(emoji)) throw new HttpError(400, 'Unsupported reaction');
  const { message } = await loadMessageAccess(req.params.messageId, req.user.id);
  if (message.deletedAt) throw new HttpError(400, 'This message was deleted');
  const userId = req.user._id;
  const _id = message._id;

  // Each step is atomic, so two people reacting at once can't overwrite each other
  const removed = await Message.updateOne(
    { _id, reactions: { $elemMatch: { emoji, userIds: userId } } },
    { $pull: { 'reactions.$.userIds': userId } }
  );
  if (removed.modifiedCount) {
    await Message.updateOne({ _id }, { $pull: { reactions: { emoji, userIds: { $size: 0 } } } });
  } else {
    const added = await Message.updateOne(
      { _id, 'reactions.emoji': emoji },
      { $addToSet: { 'reactions.$.userIds': userId } }
    );
    if (!added.matchedCount) {
      await Message.updateOne(
        { _id, 'reactions.emoji': { $ne: emoji } },
        { $push: { reactions: { emoji, userIds: [userId] } } }
      );
    }
  }
  const updated = await emitUpdated(req.io, _id);
  res.status(200).json({ message: updated });
}));

export default router;
