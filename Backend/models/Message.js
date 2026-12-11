// models/Message.js
import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// The quick-reaction set. Kept small on purpose: one tap, no search.
export const REACTION_EMOJIS = ['👍', '❤️', '😂', '🎉', '👀', '🚀'];
export const DELETED_TEXT = '[Message deleted]';

const reactionSchema = new mongoose.Schema(
  {
    emoji: { type: String, required: true },
    userIds: [{ type: ObjectId, ref: 'User' }],
  },
  { _id: false }
);

const attachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true }, // path on this server, under /uploads/
    name: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    // Empty when a message is only files
    content: {
      type: String,
      default: '',
      required() {
        return !this.attachments?.length;
      },
    },
    attachments: { type: [attachmentSchema], default: [] },
    sender: {
      type: ObjectId,
      ref: "User",
      required: true,
    },
    channel: {
      type: ObjectId,
      ref: "Channel",
      required: true,
    },
    // Set on thread replies. Threads are one level deep: a reply never has replies.
    parentMessageId: { type: ObjectId, ref: 'Message', default: null },
    editedAt: { type: Date, default: null },
    // Set when a message with replies is deleted: its text becomes DELETED_TEXT, the replies stay
    deletedAt: { type: Date, default: null },
    reactions: { type: [reactionSchema], default: [] },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Channel history pages (newest first, top-level only) and unread counts
messageSchema.index({ channel: 1, parentMessageId: 1, createdAt: -1, _id: -1 });
// Thread replies, oldest first
messageSchema.index({ parentMessageId: 1, createdAt: 1 });

const Message = mongoose.models.Message || mongoose.model("Message", messageSchema);
export default Message;
