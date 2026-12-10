// models/Mention.js — one entry per user @mentioned in a message; feeds the notification bell.
import mongoose from 'mongoose';

const ref = (model) => ({ type: mongoose.Schema.Types.ObjectId, ref: model, required: true });

const mentionSchema = new mongoose.Schema(
  {
    user: ref('User'), // who was mentioned
    message: ref('Message'),
    channel: ref('Channel'),
    workspace: ref('Workspace'),
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

mentionSchema.index({ user: 1, _id: -1 });

export default mongoose.models.Mention || mongoose.model('Mention', mentionSchema);
