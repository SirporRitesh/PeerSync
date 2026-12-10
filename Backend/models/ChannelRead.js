// models/ChannelRead.js — how far each user has read in each channel.
import mongoose from 'mongoose';

const channelReadSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  channel: { type: mongoose.Schema.Types.ObjectId, ref: 'Channel', required: true },
  lastReadAt: { type: Date, required: true },
});

channelReadSchema.index({ user: 1, channel: 1 }, { unique: true });

export default mongoose.models.ChannelRead || mongoose.model('ChannelRead', channelReadSchema);
