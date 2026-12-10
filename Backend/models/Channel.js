// models/Channel.js
import mongoose from 'mongoose';

const channelSchema = new mongoose.Schema({
  // Direct messages have no name: each side sees the other person's
  name: { type: String, trim: true, required() { return !this.isDirect; } },
  isDirect: { type: Boolean, default: false },
  directKey: { type: String }, // workspace and both users; see utils/directMessages.js
  workspace: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  messages: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Message' }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  pinnedMessages: [
    {
      messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', required: true },
      pinnedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      pinnedAt: { type: Date, default: Date.now }
    }
  ]
}, { timestamps: true });

// One conversation per pair of users. Sparse: normal channels have no directKey.
channelSchema.index({ directKey: 1 }, { unique: true, sparse: true });
channelSchema.index({ members: 1, isDirect: 1 });

export default mongoose.models.Channel || mongoose.model('Channel', channelSchema);