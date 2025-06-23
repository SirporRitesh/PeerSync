// models/Channel.js
import mongoose from 'mongoose';

const channelSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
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

export default mongoose.models.Channel || mongoose.model('Channel', channelSchema);