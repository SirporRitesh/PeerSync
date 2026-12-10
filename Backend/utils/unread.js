// utils/unread.js — unread message counts, derived from each user's last-read time.
import Channel from '../models/Channel.js';
import ChannelRead from '../models/ChannelRead.js';
import Message from '../models/Message.js';
import Workspace from '../models/Workspace.js';

export const markChannelRead = (userId, channelId) =>
  ChannelRead.updateOne(
    { user: userId, channel: channelId },
    { $max: { lastReadAt: new Date() } },
    { upsert: true }
  );

// Returns { [channelId]: count }, leaving out channels with nothing unread.
export const getUnreadCounts = async (userId) => {
  const [workspaces, directs, reads] = await Promise.all([
    Workspace.find({ 'members.userId': userId }).select('channels members createdAt'),
    Channel.find({ isDirect: true, members: userId }).select('workspace'),
    ChannelRead.find({ user: userId }),
  ]);
  const lastReadAt = new Map(reads.map((read) => [String(read.channel), read.lastReadAt]));

  const unreadFilters = workspaces.flatMap((workspace) => {
    // Messages from before the user joined never count. The member entry's _id records when that was.
    const member = workspace.members.find((m) => m.userId?.equals(userId));
    const joinedAt = member._id?.getTimestamp() ?? workspace.createdAt ?? new Date(0);
    const directIds = directs.filter((dm) => dm.workspace.equals(workspace._id)).map((dm) => dm._id);
    return [...workspace.channels, ...directIds].map((channel) => {
      const readAt = lastReadAt.get(String(channel));
      return { channel, createdAt: { $gt: readAt > joinedAt ? readAt : joinedAt } };
    });
  });
  if (!unreadFilters.length) return {};

  const counts = await Message.aggregate([
    { $match: { $or: unreadFilters, sender: { $ne: userId }, parentMessageId: null } }, // replies live in threads
    { $group: { _id: '$channel', count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(counts.map(({ _id, count }) => [_id, count]));
};
