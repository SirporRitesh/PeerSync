// utils/demo.js — the demo workspace used for walkthroughs, and the sample files its messages carry.
// Every record has a fixed id and is only inserted when missing, so seeding again changes nothing.
// Free hosts wipe the disk on spin-down while the database survives, so the sample files are
// copied back from Backend/fixtures at startup.
import { copyFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import env from '../config/env.js';
import Channel from '../models/Channel.js';
import Mention from '../models/Mention.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import { findOrCreateDirect } from './directMessages.js';

export const DEMO_PASSWORD = 'peersync-demo';
export const DEMO_WORKSPACE = 'PeerSync Demo';

const FIXTURE_DIR = fileURLToPath(new URL('../fixtures', import.meta.url));

const id = (kind, n) => `de${kind}`.padEnd(22, '0') + String(n).padStart(2, '0');

const USERS = {
  alex: { _id: id(1, 1), fullName: 'Alex Rivera', status: 'Running the demo', avatar: 'preset:rocket' },
  sam: { _id: id(1, 2), fullName: 'Sam Chen', status: 'Reviewing pull requests', avatar: 'preset:owl' },
  priya: { _id: id(1, 3), fullName: 'Priya Nair', status: 'Designing the next screen', avatar: 'preset:fox' },
};
const WORKSPACE_ID = id(2, 1);
const CHANNELS = { general: id(3, 1), engineering: id(3, 2), design: id(3, 3) };

const FILES = {
  diagram: { id: 'demo-architecture', name: 'architecture.png', mimeType: 'image/png' },
  checklist: { id: 'demo-checklist', name: 'release-checklist.pdf', mimeType: 'application/pdf' },
  notes: { id: 'demo-notes', name: 'demo-notes.txt', mimeType: 'text/plain' },
};
const urlOf = (file) => `/uploads/${file.id}/${file.name}`;

// [key, channel, sender, minutes ago, text, extras]
const MESSAGES = [
  ['welcome', 'general', 'alex', 180, 'Welcome to PeerSync! This workspace is ready for a live demo.', { pinned: true }],
  ['notes', 'general', 'alex', 175, 'The walkthrough is in the notes below.', { file: 'notes' }],
  ['hello', 'general', 'priya', 170, 'Hi all 👋', { reactions: [['🎉', ['alex', 'sam']]] }],
  ['diagram', 'engineering', 'sam', 120, 'Here is how a message travels through the app.', { file: 'diagram' }],
  ['question', 'engineering', 'priya', 90, 'Do we poll for new messages, or push them?'],
  ['answer', 'engineering', 'sam', 88, 'Push. Each channel is a Socket.IO room.', { replyTo: 'question' }],
  ['thanks', 'engineering', 'priya', 87, 'Perfect, thank you.', { replyTo: 'question' }],
  ['mention', 'engineering', 'sam', 60, '@alex the release checklist is ready for you.', { file: 'checklist', mentions: 'alex' }],
  ['design', 'design', 'priya', 45, 'Dark mode is in. Try the toggle in the top bar.', { reactions: [['👀', ['alex']]] }],
  ['direct', 'direct', 'sam', 20, 'Ready for the interview demo?'],
];
const messageId = (key) => id(4, MESSAGES.findIndex(([name]) => name === key) + 1);

// Inserts the document unless one with this id exists. Timestamps are the ones given.
const insert = (Model, _id, fields) =>
  Model.updateOne({ _id }, { $setOnInsert: fields }, { upsert: true, timestamps: false });

const attachment = async (key) => {
  const file = FILES[key];
  const { size } = await stat(path.join(FIXTURE_DIR, file.name));
  return { url: urlOf(file), name: file.name, mimeType: file.mimeType, size };
};

export const seedDemo = async () => {
  const now = Date.now();
  const password = await bcrypt.hash(DEMO_PASSWORD, 10);
  for (const [username, { _id, ...profile }] of Object.entries(USERS)) {
    const email = `${username}@peersync.demo`;
    await insert(User, _id, { ...profile, username, email, password, createdAt: new Date(now), updatedAt: new Date(now) });
  }

  const owner = USERS.alex._id;
  const memberIds = Object.values(USERS).map((user) => user._id);
  const created = new Date(now - 24 * 60 * 60 * 1000);
  for (const [name, _id] of Object.entries(CHANNELS)) {
    await insert(Channel, _id, {
      name, workspace: WORKSPACE_ID, createdBy: owner, members: memberIds, createdAt: created, updatedAt: created,
    });
  }
  await insert(Workspace, WORKSPACE_ID, {
    name: DEMO_WORKSPACE,
    description: 'Sample data for walkthroughs',
    createdBy: owner,
    inviteCode: 'PEERDEMO',
    members: memberIds.map((userId) => ({ userId, role: userId === owner ? 'Admin' : 'Member' })),
    channels: Object.values(CHANNELS),
    createdAt: created,
    updatedAt: created,
  });
  const direct = await findOrCreateDirect({ workspaceId: WORKSPACE_ID, userId: USERS.sam._id, otherUserId: owner });

  for (const [key, channelName, sender, minutesAgo, content, extras = {}] of MESSAGES) {
    const channel = CHANNELS[channelName] ?? direct._id;
    const _id = messageId(key);
    const sentAt = new Date(now - minutesAgo * 60 * 1000);
    await insert(Message, _id, {
      content,
      channel,
      sender: USERS[sender]._id,
      attachments: extras.file ? [await attachment(extras.file)] : [],
      parentMessageId: extras.replyTo ? messageId(extras.replyTo) : null,
      reactions: (extras.reactions ?? []).map(([emoji, names]) => ({ emoji, userIds: names.map((n) => USERS[n]._id) })),
      timestamp: sentAt,
      createdAt: sentAt,
      updatedAt: sentAt,
    });
    await Channel.updateOne({ _id: channel }, { $addToSet: { messages: _id } });
    if (extras.pinned) {
      await Channel.updateOne(
        { _id: channel, 'pinnedMessages.messageId': { $ne: _id } },
        { $push: { pinnedMessages: { messageId: _id, pinnedBy: owner } } }
      );
    }
    if (extras.mentions) {
      await insert(Mention, id(5, 1), {
        user: USERS[extras.mentions]._id, message: _id, channel, workspace: WORKSPACE_ID,
        read: false, createdAt: sentAt, updatedAt: sentAt,
      });
    }
  }
};

// Copies back the sample files that stored messages point at
export const restoreDemoFiles = async () => {
  const files = Object.values(FILES);
  const used = await Message.distinct('attachments.url', { 'attachments.url': { $in: files.map(urlOf) } });
  for (const file of files.filter((f) => used.includes(urlOf(f)))) {
    const folder = path.join(env.uploadDir, file.id);
    await mkdir(folder, { recursive: true });
    await copyFile(path.join(FIXTURE_DIR, file.name), path.join(folder, file.name));
  }
};
