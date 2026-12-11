// tests/support/api.mjs — runs the real backend against a throwaway local database.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as joinPath } from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { io } from 'socket.io-client';

export const API_URL = 'http://localhost:5099';
export const WEB_URL = 'http://localhost:3099';

const MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/peersync_test';
const JWT_SECRET = 'test-secret';
// Test uploads never land in Backend/uploads
export const UPLOAD_DIR = joinPath(tmpdir(), 'peersync-test-uploads');
const BACKEND_DIR = fileURLToPath(new URL('../../Backend', import.meta.url));

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Polls until `check` returns something truthy. Fails with `label` after the timeout.
export const waitFor = async (label, check, timeout = 8000) => {
  const deadline = Date.now() + timeout;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const result = await check();
      if (result) return result;
      lastError = undefined;
    } catch (err) {
      lastError = err; // e.g. an element that isn't there yet
    }
    await sleep(50);
  }
  throw new Error(`Timed out waiting for: ${label}`, { cause: lastError });
};

let server;
let serverLog = '';

export const startServer = async (extraEnv = {}) => {
  let output = '';
  server = spawn(process.execPath, ['server.js'], {
    cwd: BACKEND_DIR,
    env: { ...process.env, MONGO_URI, JWT_SECRET, PORT: '5099', CLIENT_URL: WEB_URL, UPLOAD_DIR, ...extraEnv },
  });
  const collect = (data) => {
    output += data;
    serverLog += data;
  };
  server.stdout.on('data', collect);
  server.stderr.on('data', collect);
  const started = waitFor('the API to start', () => output.includes('running on'), 20000);
  const exited = new Promise((_, reject) => {
    server.once('exit', () => reject(new Error(`The API exited early:\n${output}`)));
  });
  await Promise.race([started, exited]);
};

export const stopServer = async () => {
  if (!server || server.exitCode !== null) return;
  const exited = new Promise((resolve) => server.once('exit', resolve));
  server.kill();
  await exited;
};

// `npm run seed`, against the test database
export const runSeed = async () => {
  const seed = spawn(process.execPath, ['scripts/seed.js'], {
    cwd: BACKEND_DIR,
    env: { ...process.env, MONGO_URI, JWT_SECRET, UPLOAD_DIR },
  });
  let output = '';
  seed.stdout.on('data', (data) => { output += data; });
  seed.stderr.on('data', (data) => { output += data; });
  const code = await new Promise((resolve) => seed.once('close', resolve));
  if (code !== 0) throw new Error(`Seeding failed:\n${output}`);
};

// Unexpected (500) errors the server logged
export const serverErrors = () => serverLog.split('\n').filter((line) => /^\[|Error:/.test(line));

export const setUp = async () => {
  // These tests erase the database, so never let them near a real one
  const { pathname } = new URL(MONGO_URI);
  if (!pathname.endsWith('_test')) {
    throw new Error('The test database name must end in "_test"');
  }
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 }).catch((err) => {
    throw new Error(`Tests need a local MongoDB (or set TEST_MONGO_URI): ${err.message}`);
  });
  await mongoose.connection.dropDatabase();
  await startServer();
};

export const tearDown = async () => {
  await stopServer();
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  rmSync(UPLOAD_DIR, { recursive: true, force: true });
};

export const collection = (name) => mongoose.connection.db.collection(name);
export const objectId = (id) => new mongoose.Types.ObjectId(id);
export const signToken = (user, expiresIn) =>
  jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET, { expiresIn });

export const request = async (method, path, token, body) => {
  const response = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: typeof body === 'string' ? body : body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

const expectOk = ({ status, body }) => {
  if (status >= 300) throw new Error(`Request failed (${status}): ${body.message}`);
  return body;
};

// Names of every file currently stored by the server
export const storedFiles = () =>
  existsSync(UPLOAD_DIR)
    ? readdirSync(UPLOAD_DIR, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name)
    : [];

// A multipart request. `files` is [{ field, name, content, type }]
export const upload = async (path, token, fields, files, method = 'POST') => {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  files.forEach(({ field = 'files', name, content, type }) => form.append(field, new Blob([content], { type }), name));
  const response = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  return { status: response.status, body: await response.json() };
};

// A real 1x1 PNG
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpMIQAAAABJRU5ErkJggg==',
  'base64'
);

export const PASSWORD = 'secret1';
let userCount = 0;

// Usernames get a unique suffix, so tests don't depend on each other
export const signup = async (name, workspaceName) => {
  userCount += 1;
  const username = `${name}${userCount}`;
  const email = `${username}@example.com`;
  const { token, user, workspace } = expectOk(
    await request('POST', '/auth/signup', null, {
      fullName: `${name} Test`,
      username,
      email,
      password: PASSWORD,
      workspaceName,
    })
  );
  return { token, ...user, workspace };
};

// A workspace with #general and #dev. Ann is its admin, Joe a member; Xen belongs elsewhere.
export const createTeam = async () => {
  const ann = await signup('ann', 'Alpha');
  const joe = await signup('joe');
  const xen = await signup('xen', 'Elsewhere');
  const workspaceId = ann.workspace.id;
  await join(joe, ann);
  const dev = await createChannel(ann, workspaceId, 'dev');
  const { channels } = expectOk(await request('GET', `/workspace/${workspaceId}`, ann.token));
  return { ann, joe, xen, workspaceId, dev, general: channels.find((c) => c.name === 'general')._id };
};

export const join = async (user, owner) =>
  expectOk(await request('POST', '/workspace/join', user.token, { inviteCode: owner.workspace.inviteCode }));

export const createChannel = async (user, workspaceId, name) =>
  expectOk(await request('POST', '/channels', user.token, { workspaceId, name })).channel._id;

export const post = async (user, channelId, content) =>
  expectOk(await request('POST', '/messages', user.token, { channelId, content })).message;

export const reply = async (user, channelId, parentMessageId, content) =>
  expectOk(await request('POST', '/messages', user.token, { channelId, content, parentMessageId })).message;

export const unreadFor = async (user) => expectOk(await request('GET', '/channels/unread', user.token));

export const openDirect = async (user, other, workspaceId) =>
  expectOk(await request('POST', '/dms', user.token, { workspaceId, userId: other.id }))._id;

// A connected socket that records events: socket.received('message') returns their payloads
export const connect = async (token) => {
  const socket = io(API_URL, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true });
  const events = [];
  socket.onAny((event, payload) => events.push({ event, payload }));
  socket.received = (event) => events.filter((e) => e.event === event).map((e) => e.payload);
  socket.ask = (event, payload) => socket.timeout(5000).emitWithAck(event, payload);
  await new Promise((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });
  return socket;
};
