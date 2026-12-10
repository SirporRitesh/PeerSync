// utils/pins.js — reloading a channel's pins and broadcasting them to everyone viewing it.
import Channel from '../models/Channel.js';
import { channelRoom } from '../socket/rooms.js';

export const PIN_POPULATE = [
  {
    path: 'pinnedMessages.messageId',
    model: 'Message',
    populate: { path: 'sender', select: 'username _id' },
  },
  { path: 'pinnedMessages.pinnedBy', select: 'username _id' },
];

export const broadcastPins = async (io, channelId) => {
  const { pinnedMessages } = await Channel.findById(channelId).populate(PIN_POPULATE);
  io.to(channelRoom(channelId)).emit('channelPinsUpdated', { channelId: String(channelId), pinnedMessages });
  return pinnedMessages;
};
