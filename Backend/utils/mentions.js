// utils/mentions.js — finding, storing and listing @username mentions.
import Mention from '../models/Mention.js';
import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import { audienceIds } from './directMessages.js';

const LIST_LIMIT = 30;
const PREVIEW_LENGTH = 120;

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Returns the usernames that `content` mentions. Matches whole names only: "@nnn2" doesn't mention
// "nnn", and "someone@nnn" is an email address. Usernames are stored in lowercase.
export const findMentionedUsernames = (content, usernames) => {
  if (!content.includes('@') || !usernames.length) return new Set();
  const names = [...usernames]
    .sort((a, b) => b.length - a.length) // prefer "ann.b" over "ann"
    .map(escapeRegExp)
    .join('|');
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])@(${names})(?![\\p{L}\\p{N}_])`, 'giu');
  return new Set([...content.matchAll(pattern)].map((match) => match[1].toLowerCase()));
};

const toClient = ({ mention, message, channel, workspace }) => ({
  _id: mention._id,
  read: mention.read,
  createdAt: mention.createdAt,
  messageId: message._id,
  parentMessageId: message.parentMessageId || null, // set when the mention is in a thread reply
  channelId: channel._id,
  channelName: channel.name,
  isDirect: channel.isDirect,
  workspaceId: workspace._id,
  workspaceName: workspace.name,
  senderName: message.sender?.username || 'Unknown user',
  preview: message.content.slice(0, PREVIEW_LENGTH),
});

// Stores a mention for everyone named in the message who can see it, except its sender.
// After an edit, people the message already mentioned aren't notified again.
// Returns [{ userId, mention }]. `message.sender` must be populated.
export const recordMentions = async ({ workspace, channel, message, isEdit = false }) => {
  if (!message.content.includes('@')) return [];

  const notified = isEdit ? await Mention.find({ message: message._id }).distinct('user') : [];
  const memberIds = audienceIds(workspace, channel).filter(
    (id) => !id.equals(message.sender._id) && !notified.some((n) => n.equals(id))
  );
  const members = await User.find({ _id: { $in: memberIds } }).select('username');
  const mentioned = findMentionedUsernames(message.content, members.map((m) => m.username));

  const mentions = await Mention.insertMany(
    members
      .filter((member) => mentioned.has(member.username))
      .map((member) => ({ user: member._id, message: message._id, channel: channel._id, workspace: workspace._id }))
  );
  return mentions.map((mention) => ({
    userId: String(mention.user),
    mention: toClient({ mention, message, channel, workspace }),
  }));
};

// Returns the latest mentions and the unread total, for workspaces the user still belongs to.
export const getMentions = async (userId) => {
  const workspaceIds = await Workspace.find({ 'members.userId': userId }).distinct('_id');
  const filter = { user: userId, workspace: { $in: workspaceIds } };
  const [mentions, unreadCount] = await Promise.all([
    Mention.find(filter)
      .sort({ _id: -1 })
      .limit(LIST_LIMIT)
      .populate({ path: 'message', populate: { path: 'sender', select: 'username' } })
      .populate('channel', 'name isDirect')
      .populate('workspace', 'name'),
    Mention.countDocuments({ ...filter, read: false }),
  ]);
  return {
    unreadCount,
    mentions: mentions
      .filter((m) => m.message && m.channel && m.workspace) // skip anything deleted since
      .map((m) => toClient({ mention: m, message: m.message, channel: m.channel, workspace: m.workspace })),
  };
};

export const markMentionsRead = (userId) =>
  Mention.updateMany({ user: userId, read: false }, { read: true });
