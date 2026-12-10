// utils/createWorkspace.js — a new workspace always starts with its creator and a #general channel.
import Channel from '../models/Channel.js';
import Workspace from '../models/Workspace.js';

const generateInviteCode = () => Math.random().toString(36).substring(2, 10).toUpperCase();

const createWorkspace = async ({ name, description, userId }) => {
  const workspace = await Workspace.create({
    name,
    description,
    createdBy: userId,
    inviteCode: generateInviteCode(),
    members: [{ userId, role: 'Admin' }],
    channels: [],
  });
  const general = await Channel.create({
    name: 'general',
    workspace: workspace._id,
    createdBy: userId,
    members: [userId],
  });
  workspace.channels.push(general._id);
  return workspace.save();
};

export default createWorkspace;
