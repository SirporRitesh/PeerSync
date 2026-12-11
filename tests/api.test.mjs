// tests/api.test.mjs — REST API and Socket.IO. Run with: npm test
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildFullName } from '../Backend/scripts/fullName.js';
import { after, afterEach, before, test } from 'node:test';
import {
  API_URL,
  collection,
  connect,
  createTeam,
  join,
  objectId,
  openDirect,
  PASSWORD,
  PNG,
  post,
  reply,
  request,
  runSeed,
  serverErrors,
  setUp,
  signToken,
  signup,
  sleep,
  startServer,
  stopServer,
  storedFiles,
  tearDown,
  unreadFor,
  upload,
  UPLOAD_DIR,
  waitFor,
} from './support/api.mjs';

const SETTLE_MS = 200; // long enough for an event that shouldn't arrive to have arrived

const sockets = [];
const open = async (user) => {
  const socket = await connect(user.token);
  sockets.push(socket);
  return socket;
};

// expectStatus(403, 'GET', '/path', token, body)
const expectStatus = async (status, ...args) => {
  const response = await request(...args);
  assert.equal(response.status, status, `${args[0]} ${args[1]}: ${JSON.stringify(response.body)}`);
  if (status >= 400) assert.equal(typeof response.body.message, 'string');
  return response.body;
};

before(setUp);
afterEach(() => sockets.splice(0).forEach((socket) => socket.close()));
after(async () => {
  await tearDown();
  assert.deepEqual(serverErrors(), [], 'the server logged unexpected errors');
});

test('auth: rejects bad input and bad tokens', async () => {
  const ann = await signup('ann');
  const details = { fullName: 'a b', username: ann.username, email: ann.email, password: 'x' };
  const noName = await expectStatus(400, 'POST', '/auth/signup', null, {
    username: 'nofull',
    email: 'nofull@example.com',
    password: 'x',
  });
  assert.equal(noName.message, 'Full name, username, email, and password are required.');

  await expectStatus(400, 'POST', '/auth/signup', null, details); // duplicate
  await expectStatus(400, 'POST', '/auth/signup', null, { ...details, password: { a: 1 } });
  await expectStatus(400, 'POST', '/auth/login', null, {});
  await expectStatus(400, 'POST', '/auth/login', null, '{not json');
  await expectStatus(200, 'POST', '/auth/login', null, { email: ann.email, password: PASSWORD });
  const wrong = await expectStatus(400, 'POST', '/auth/login', null, { email: ann.email, password: 'no' });
  assert.equal(wrong.message, 'Invalid credentials');

  await expectStatus(401, 'GET', '/workspace');
  await expectStatus(403, 'GET', '/workspace', 'junk');
  await expectStatus(403, 'GET', '/workspace', signToken(ann, -60));
  await expectStatus(404, 'GET', '/nope', ann.token);
  await assert.rejects(connect('junk'), /Invalid token/);
});

test('workspaces: create, join and leave', async () => {
  const { ann, joe, xen, workspaceId } = await createTeam();

  const created = await expectStatus(201, 'POST', '/workspace', joe.token, { name: ' Joe HQ ' });
  assert.equal(created.workspace.name, 'Joe HQ');
  assert.equal(created.workspace.channels.length, 1, 'starts with #general');
  await expectStatus(400, 'POST', '/workspace', joe.token, { name: '  ' });

  await expectStatus(400, 'POST', '/workspace/join', xen.token, {});
  await expectStatus(400, 'POST', '/workspace/join', xen.token, { inviteCode: 'NOPE' });
  // An object would be a MongoDB operator that matches any code
  await expectStatus(400, 'POST', '/workspace/invite', xen.token, { workspaceId, inviteCode: { $ne: null } });
  await expectStatus(403, 'GET', `/workspace/${workspaceId}`, xen.token);
  await expectStatus(400, 'GET', '/workspace/not-an-id', ann.token);

  await expectStatus(403, 'POST', `/workspace/${workspaceId}/members/add`, joe.token, { identifier: xen.username });
  await expectStatus(200, 'POST', `/workspace/${workspaceId}/members/add`, ann.token, { identifier: xen.email.toUpperCase() });

  await expectStatus(400, 'DELETE', `/workspace/${workspaceId}/members/me`, ann.token); // last admin
  await expectStatus(200, 'DELETE', `/workspace/${workspaceId}/members/me`, joe.token);
  await expectStatus(404, 'DELETE', `/workspace/${workspaceId}/members/me`, joe.token);
});

test('workspaces: tolerate members whose accounts were deleted', async () => {
  const { ann, joe, workspaceId, general } = await createTeam();
  await collection('workspaces').updateOne(
    { _id: objectId(workspaceId) },
    { $push: { members: { $each: [{ userId: null }, { userId: objectId() }], $position: 0 } } }
  );
  await expectStatus(200, 'GET', `/workspace/${workspaceId}`, joe.token);
  await expectStatus(201, 'POST', '/channels', joe.token, { workspaceId, name: 'new' });
  await post(ann, general, `hi @${joe.username}`);
  assert.equal((await unreadFor(joe))[general], 1);
});

test('channels: outsiders are kept out', async () => {
  const { ann, xen, workspaceId, general } = await createTeam();
  const message = await post(ann, general, 'secret');

  await expectStatus(403, 'GET', `/channels/${general}`, xen.token);
  await expectStatus(403, 'GET', `/messages/${general}/messages`, xen.token);
  await expectStatus(403, 'POST', '/messages', xen.token, { channelId: general, content: 'hi' });
  await expectStatus(403, 'POST', '/channels', xen.token, { workspaceId, name: 'x' });
  await expectStatus(403, 'POST', `/channels/${general}/pins`, xen.token, { messageId: message._id });
  await expectStatus(403, 'POST', '/user/messages/star', xen.token, { messageId: message._id, workspaceId, channelId: general });

  const socket = await open(xen);
  for (const id of [general, 'junk', null, { $ne: null }, '0'.repeat(24)]) {
    const reply = await socket.ask('joinChannel', id);
    assert.equal(reply.ok, false);
    assert.notEqual(reply.message, 'Server error');
  }
});

test('channels: names are unique within a workspace, whatever the case', async () => {
  const { ann, xen, workspaceId } = await createTeam();
  await expectStatus(201, 'POST', '/channels', ann.token, { workspaceId, name: 'Design Review' });
  for (const name of ['Design Review', 'design review', '  DESIGN REVIEW  ', 'DEV']) {
    await expectStatus(400, 'POST', '/channels', ann.token, { workspaceId, name });
  }
  // Regex characters are only characters, and other workspaces have their own names
  await expectStatus(201, 'POST', '/channels', ann.token, { workspaceId, name: 'de.' });
  await expectStatus(201, 'POST', '/channels', xen.token, { workspaceId: xen.workspace.id, name: 'design review' });
});

test('channels: live messages reach members, until they leave', async () => {
  const { ann, joe, xen, workspaceId, general } = await createTeam();
  const [annSocket, joeSocket, xenSocket] = await Promise.all([ann, joe, xen].map(open));
  assert.deepEqual(await annSocket.ask('joinChannel', general), { ok: true });
  assert.deepEqual(await joeSocket.ask('joinChannel', general), { ok: true });

  await expectStatus(400, 'POST', '/messages', ann.token, { channelId: general, content: 5 });
  await post(ann, general, 'hello');
  await waitFor('both to receive it', () =>
    [annSocket, joeSocket].every((s) => s.received('message')[0]?.content === 'hello'));
  assert.equal(joeSocket.received('message')[0].sender.username, ann.username);

  await expectStatus(200, 'DELETE', `/workspace/${workspaceId}/members/me`, joe.token);
  await post(ann, general, 'after joe left');
  await sleep(SETTLE_MS);
  assert.equal(joeSocket.received('message').length, 1);
  assert.equal(xenSocket.received('message').length, 0);
  assert.equal(xenSocket.received('channelActivity').length, 0);
});

test('channels: leaving a room stops messages; old channels without a workspace still work', async () => {
  const { ann, joe, xen, dev } = await createTeam();
  await collection('channels').updateOne({ _id: objectId(dev) }, { $unset: { workspace: 1 } });
  const socket = await open(joe);
  assert.deepEqual(await socket.ask('joinChannel', dev), { ok: true });
  assert.equal((await (await open(xen)).ask('joinChannel', dev)).ok, false);

  socket.emit('leaveChannel', dev);
  await sleep(SETTLE_MS);
  await post(ann, dev, 'joe is elsewhere');
  await waitFor('activity', () => socket.received('channelActivity').length === 1);
  assert.equal(socket.received('message').length, 0);
});

test('pins: limit, replace oldest, and unpin, all broadcast live', async () => {
  const { ann, joe, general } = await createTeam();
  const socket = await open(joe);
  await socket.ask('joinChannel', general);
  const pin = (messageId, replaceOldest) =>
    request('POST', `/channels/${general}/pins`, ann.token, { messageId, replaceOldest });

  const messages = [];
  for (const text of ['m0', 'm1', 'm2', 'm3']) messages.push(await post(ann, general, text));
  for (const { _id } of messages.slice(0, 3)) assert.equal((await pin(_id)).status, 201);

  const refused = await pin(messages[3]._id);
  assert.equal(refused.status, 400);
  assert.equal(refused.body.requiresConfirmation, true);
  assert.equal((await pin(messages[3]._id, true)).status, 201);

  const { pinnedMessages } = await expectStatus(200, 'GET', `/channels/${general}`, joe.token);
  assert.deepEqual(pinnedMessages.map((p) => p.messageId.content), ['m1', 'm2', 'm3']);

  await expectStatus(200, 'DELETE', `/channels/${general}/pins/${pinnedMessages[0]._id}`, joe.token); // by pin
  await expectStatus(200, 'DELETE', `/channels/${general}/pins/${messages[2]._id}`, joe.token); // by message
  await expectStatus(404, 'DELETE', `/channels/${general}/pins/${messages[2]._id}`, joe.token);
  await waitFor('live pin updates', () => socket.received('channelPinsUpdated').length === 6);
  assert.equal(socket.received('channelPinsUpdated').at(-1).pinnedMessages.length, 1);
});

test('stars: add, list and remove', async () => {
  const { ann, joe, workspaceId, general, dev } = await createTeam();
  const { _id: messageId } = await post(ann, general, 'star me');
  const star = { messageId, workspaceId, channelId: general };

  await expectStatus(201, 'POST', '/user/messages/star', joe.token, star);
  await expectStatus(200, 'POST', '/user/messages/star', joe.token, star); // already starred
  await expectStatus(404, 'POST', '/user/messages/star', joe.token, { ...star, channelId: dev });
  const { starred } = await expectStatus(200, 'GET', '/user/messages/starred', joe.token);
  assert.deepEqual(starred.map((s) => s.messageId.content), ['star me']);
  await expectStatus(200, 'DELETE', `/user/messages/unstar/${messageId}`, joe.token);
  assert.deepEqual((await expectStatus(200, 'GET', '/user/messages/starred', joe.token)).starred, []);
});

test('presence: online until the last tab closes', async () => {
  const { ann, joe } = await createTeam();
  const watcher = await open(ann);
  const isOnline = () => watcher.received('onlineUsersUpdate').at(-1).includes(joe.id);

  const [tab1, tab2] = [await open(joe), await open(joe)];
  await waitFor('joe online', isOnline);
  tab1.close();
  await sleep(SETTLE_MS);
  assert.ok(isOnline());
  tab2.close();
  await waitFor('joe offline', () => !isOnline());
});

test('typing: reaches others in the channel only', async () => {
  const { ann, joe, general, dev } = await createTeam();
  const [annSocket, joeSocket] = [await open(ann), await open(joe)];
  await annSocket.ask('joinChannel', general);
  await joeSocket.ask('joinChannel', general);

  annSocket.emit('typing', { channelId: dev, isTyping: true }); // hasn't joined it
  annSocket.emit('typing', { channelId: general, isTyping: true });
  const [event] = await waitFor('typing', () => joeSocket.received('userTyping').length && joeSocket.received('userTyping'));
  assert.deepEqual(event, { channelId: general, userId: ann.id, username: ann.username, isTyping: true });
  await sleep(SETTLE_MS);
  assert.equal(joeSocket.received('userTyping').length, 1);
  assert.equal(annSocket.received('userTyping').length, 0);
});

test('unread: counts new messages from others until read', async () => {
  const { ann, joe, general, dev } = await createTeam();
  const late = await signup('late');
  await post(ann, general, 'one');
  await post(ann, dev, 'two');
  assert.deepEqual(await unreadFor(joe), { [general]: 1, [dev]: 1 });
  assert.deepEqual(await unreadFor(ann), {}, 'your own messages are not unread');

  await sleep(1100); // join times have a resolution of one second
  await join(late, ann);
  assert.deepEqual(await unreadFor(late), {}, 'neither is history from before you joined');

  const [tab1, tab2] = [await open(joe), await open(joe)];
  assert.deepEqual(await tab1.ask('markRead', general), { ok: true });
  assert.deepEqual(await unreadFor(joe), { [dev]: 1 });
  await waitFor('the other tab to hear about it', () => tab2.received('channelRead')[0]?.channelId === general);
});

test('mentions: only exact names, only people who can see the message', async () => {
  const { ann, joe, xen, dev } = await createTeam();
  const socket = await open(joe);
  const mentionsFor = (user) => expectStatus(200, 'GET', '/mentions', user.token);

  await post(ann, dev, 'nobody in particular');
  await post(ann, dev, `mail me@${joe.username}`);
  await post(ann, dev, `@${joe.username}0 is someone else`);
  await post(joe, dev, `@${joe.username} talking to myself`);
  await post(ann, dev, `@${xen.username} is not here`);
  assert.equal((await mentionsFor(joe)).unreadCount, 0);
  assert.equal((await mentionsFor(xen)).unreadCount, 0);

  await post(ann, dev, `hey @${joe.username.toUpperCase()}, @${joe.username}!`);
  const { unreadCount, mentions } = await mentionsFor(joe);
  assert.equal(unreadCount, 1);
  assert.equal(mentions[0].senderName, ann.username);
  assert.equal(mentions[0].channelName, 'dev');
  await waitFor('the live event', () => socket.received('mention').length === 1);

  await expectStatus(200, 'POST', '/mentions/read', joe.token);
  assert.equal((await mentionsFor(joe)).unreadCount, 0);
  assert.equal((await mentionsFor(joe)).mentions.length, 1);
});

test('direct messages: one conversation per pair', async () => {
  const { ann, joe, xen, workspaceId } = await createTeam();

  // Both opening it at the same moment must still give one conversation
  const ids = await Promise.all([
    openDirect(ann, joe, workspaceId),
    openDirect(joe, ann, workspaceId),
    openDirect(ann, joe, workspaceId),
  ]);
  assert.equal(new Set(ids).size, 1);

  await expectStatus(400, 'POST', '/dms', ann.token, { workspaceId, userId: ann.id });
  await expectStatus(400, 'POST', '/dms', ann.token, { workspaceId, userId: { $ne: null } });
  await expectStatus(403, 'POST', '/dms', ann.token, { workspaceId, userId: xen.id });
  await expectStatus(403, 'POST', '/dms', xen.token, { workspaceId, userId: ann.id });
  await expectStatus(401, 'GET', '/dms');
});

test('direct messages: delivered live, listed and counted for the other person', async () => {
  const { ann, joe, workspaceId } = await createTeam();
  const list = (user) => expectStatus(200, 'GET', '/dms', user.token);
  const direct = await openDirect(ann, joe, workspaceId);
  assert.equal((await list(ann))[0].user.username, joe.username);
  assert.deepEqual(await list(joe), [], 'hidden from joe until there is a message');

  const socket = await open(joe);
  await post(ann, direct, `psst @${joe.username}`);
  const [activity] = await waitFor('activity', () => socket.received('channelActivity').length && socket.received('channelActivity'));
  assert.equal(activity.channelId, direct);
  assert.equal(activity.isDirect, true);
  assert.equal((await list(joe))[0].user.username, ann.username);
  assert.deepEqual(await unreadFor(joe), { [direct]: 1 });
  assert.equal((await expectStatus(200, 'GET', '/mentions', joe.token)).mentions[0].isDirect, true);

  await socket.ask('joinChannel', direct);
  await post(ann, direct, 'you there?');
  await waitFor('the live message', () => socket.received('message')[0]?.content === 'you there?');
  await socket.ask('markRead', direct);
  assert.deepEqual(await unreadFor(joe), {});
});

test('direct messages: private, even from workspace admins', async () => {
  const { ann: admin, joe, workspaceId } = await createTeam();
  const kim = await signup('kim');
  await join(kim, admin);
  const adminSocket = await open(admin);

  const direct = await openDirect(joe, kim, workspaceId);
  const { _id: messageId } = await post(joe, direct, `about @${admin.username}`);

  await expectStatus(403, 'GET', `/messages/${direct}/messages`, admin.token);
  await expectStatus(403, 'GET', `/messages/${direct}`, admin.token);
  await expectStatus(403, 'GET', `/channels/${direct}`, admin.token);
  await expectStatus(403, 'POST', '/messages', admin.token, { channelId: direct, content: 'hi' });
  await expectStatus(403, 'POST', `/channels/${direct}/pins`, admin.token, { messageId });
  await expectStatus(403, 'POST', '/user/messages/star', admin.token, { messageId, workspaceId, channelId: direct });
  assert.equal((await adminSocket.ask('joinChannel', direct)).ok, false);
  assert.equal((await adminSocket.ask('markRead', direct)).ok, false);

  assert.deepEqual(await expectStatus(200, 'GET', '/dms', admin.token), []);
  assert.deepEqual(await unreadFor(admin), {});
  assert.equal((await expectStatus(200, 'GET', '/mentions', admin.token)).unreadCount, 0);
  const workspace = await expectStatus(200, 'GET', `/workspace/${workspaceId}`, admin.token);
  assert.ok(!workspace.channels.some((channel) => channel._id === direct));
  await sleep(SETTLE_MS);
  assert.equal(adminSocket.received('channelActivity').length, 0);
});

test('direct messages: leaving the workspace ends access', async () => {
  const { ann, joe, workspaceId } = await createTeam();
  const direct = await openDirect(ann, joe, workspaceId);
  const socket = await open(joe);
  await socket.ask('joinChannel', direct);
  await expectStatus(200, 'DELETE', `/workspace/${workspaceId}/members/me`, joe.token);

  await post(ann, direct, 'too late');
  await sleep(SETTLE_MS);
  assert.equal(socket.received('message').length, 0);
  assert.equal(socket.received('channelActivity').length, 0);
  await expectStatus(403, 'GET', `/messages/${direct}/messages`, joe.token);
  assert.deepEqual(await expectStatus(200, 'GET', '/dms', joe.token), []);
});

// --- M4: rich messaging ---

const page = (user, channelId, before) =>
  expectStatus(200, 'GET', `/messages/${channelId}/messages${before ? `?before=${before}` : ''}`, user.token);

test('history: pages of 30, newest last, without thread replies', async () => {
  const { ann, joe, general } = await createTeam();
  const sent = [];
  for (let i = 0; i < 65; i += 1) sent.push(await post(ann, general, `m${i}`));
  await reply(joe, general, sent[64]._id, 'a reply stays in its thread');

  const first = await page(joe, general);
  assert.equal(first.hasMore, true);
  assert.deepEqual(first.messages.map((m) => m.content), sent.slice(35).map((m) => m.content));
  assert.equal(first.messages.at(-1).replyCount, 1);
  assert.equal(first.messages.at(-1).latestReply.content, 'a reply stays in its thread');
  assert.equal(first.messages.at(-1).latestReply.sender.username, joe.username);

  const second = await page(joe, general, first.messages[0]._id);
  assert.deepEqual(second.messages.map((m) => m.content), sent.slice(5, 35).map((m) => m.content));
  const last = await page(joe, general, second.messages[0]._id);
  assert.equal(last.hasMore, false);
  assert.deepEqual(last.messages.map((m) => m.content), ['m0', 'm1', 'm2', 'm3', 'm4']);

  await expectStatus(400, 'GET', `/messages/${general}/messages?before=junk`, joe.token);
  await expectStatus(400, 'GET', `/messages/${general}/messages?before=${'0'.repeat(24)}`, joe.token);
});

test('threads: replies stream live, update the summary and stay out of unread counts', async () => {
  const { ann, joe, xen, general, dev } = await createTeam();
  const parent = await post(ann, general, 'thread starter');
  const socket = await open(ann);
  await socket.ask('joinChannel', general);

  const first = await reply(joe, general, parent._id, `on it @${ann.username}`);
  assert.equal(first.parentMessageId, parent._id);
  await waitFor('the live reply', () => socket.received('message').some((m) => m.parentMessageId === parent._id));
  await waitFor('the parent summary', () => socket.received('messageUpdated').at(-1)?.replyCount === 1);
  assert.equal(socket.received('channelActivity').length, 0, 'replies do not raise unread counts');
  assert.deepEqual(await unreadFor(ann), {});
  assert.equal((await expectStatus(200, 'GET', '/mentions', ann.token)).mentions[0].parentMessageId, parent._id);

  await reply(ann, general, parent._id, 'thanks');
  const thread = await expectStatus(200, 'GET', `/messages/${parent._id}/thread`, joe.token);
  assert.equal(thread.parent.content, 'thread starter');
  assert.equal(thread.parent.replyCount, 2);
  assert.deepEqual(thread.replies.map((r) => r.content), [`on it @${ann.username}`, 'thanks']);

  // One level deep, same channel, members only
  await expectStatus(400, 'POST', '/messages', ann.token, { channelId: general, content: 'x', parentMessageId: first._id });
  await expectStatus(404, 'POST', '/messages', ann.token, { channelId: dev, content: 'x', parentMessageId: parent._id });
  await expectStatus(400, 'POST', '/messages', ann.token, { channelId: general, content: 'x', parentMessageId: 'junk' });
  await expectStatus(400, 'GET', `/messages/${first._id}/thread`, ann.token);
  await expectStatus(403, 'GET', `/messages/${parent._id}/thread`, xen.token);
  await expectStatus(403, 'POST', '/messages', xen.token, { channelId: general, content: 'x', parentMessageId: parent._id });
});

test('edit: only the author, marked as edited, synced live, new mentions notified once', async () => {
  const { ann, joe, xen, general } = await createTeam();
  const message = await post(ann, general, 'frist');
  const [watcher, joeSocket] = [await open(joe), await open(joe)];
  await watcher.ask('joinChannel', general);
  const edit = (user, content, id = message._id) => request('PATCH', `/messages/${id}`, user.token, { content });

  assert.equal((await edit(joe, 'hijack')).status, 403);
  assert.equal((await edit(xen, 'hijack')).status, 403);
  assert.equal((await edit(ann, '   ')).status, 400);
  assert.equal((await edit(ann, 'x', 'junk')).status, 400);

  const { body } = await edit(ann, ` first, cc @${joe.username} `);
  assert.equal(body.message.content, `first, cc @${joe.username}`);
  assert.ok(body.message.editedAt);
  await waitFor('the live edit', () => watcher.received('messageUpdated').at(-1)?.content === body.message.content);
  await waitFor('the new mention', () => joeSocket.received('mention').length === 1);

  await edit(ann, `first!! cc @${joe.username}`);
  await sleep(SETTLE_MS);
  assert.equal(joeSocket.received('mention').length, 1, 'not mentioned twice');
  assert.equal((await expectStatus(200, 'GET', '/mentions', joe.token)).unreadCount, 1);
});

test('delete: author or channel admin; a message with replies leaves a placeholder', async () => {
  const { ann: admin, joe, general, workspaceId } = await createTeam();
  const socket = await open(joe);
  await socket.ask('joinChannel', general);
  const remove = (user, id) => request('DELETE', `/messages/${id}`, user.token);

  const lonely = await post(admin, general, 'delete me');
  assert.equal((await remove(joe, lonely._id)).status, 403);
  await expectStatus(201, 'POST', `/channels/${general}/pins`, admin.token, { messageId: lonely._id });
  assert.equal((await remove(admin, lonely._id)).body.deleted, 'removed');
  await waitFor('the live removal', () => socket.received('messageDeleted').at(-1)?.messageId === lonely._id);
  await waitFor('the pin to go', () => socket.received('channelPinsUpdated').at(-1)?.pinnedMessages.length === 0);
  assert.equal((await remove(admin, lonely._id)).status, 404);

  const joes = await post(joe, general, 'admin may remove this');
  assert.equal((await remove(admin, joes._id)).status, 200);

  const parent = await post(joe, general, 'starts a thread');
  const answer = await reply(admin, general, parent._id, 'the only reply');
  const { body } = await remove(joe, parent._id);
  assert.equal(body.deleted, 'placeholder');
  assert.equal(body.message.content, '[Message deleted]');
  assert.ok(body.message.deletedAt);
  assert.equal((await page(joe, general)).messages.find((m) => m._id === parent._id).replyCount, 1);
  await expectStatus(400, 'POST', `/messages/${parent._id}/reactions`, joe.token, { emoji: '👍' });
  await expectStatus(400, 'PATCH', `/messages/${parent._id}`, joe.token, { content: 'back' });
  await expectStatus(400, 'POST', '/messages', joe.token, { channelId: general, content: 'x', parentMessageId: parent._id });

  // The placeholder goes with its last reply
  await remove(admin, answer._id);
  await waitFor('both removed', () => {
    const ids = socket.received('messageDeleted').map((e) => e.messageId);
    return ids.includes(answer._id) && ids.includes(parent._id);
  });
  assert.deepEqual((await page(joe, general)).messages, []);

  // In direct messages, admins have no special rights
  const direct = await openDirect(admin, joe, workspaceId);
  const privateMessage = await post(joe, direct, 'mine');
  assert.equal((await remove(admin, privateMessage._id)).status, 403);
});

test('reactions: toggle per person, curated set only, synced live', async () => {
  const { ann, joe, xen, general } = await createTeam();
  const message = await post(ann, general, 'react to me');
  const socket = await open(ann);
  await socket.ask('joinChannel', general);
  const react = (user, emoji) => request('POST', `/messages/${message._id}/reactions`, user.token, { emoji });

  await react(ann, '👍');
  await react(joe, '👍');
  const { body } = await react(joe, '🎉');
  assert.deepEqual(body.message.reactions, [
    { emoji: '👍', userIds: [ann.id, joe.id] },
    { emoji: '🎉', userIds: [joe.id] },
  ]);
  await react(joe, '🎉');
  const { body: after } = await react(ann, '👍');
  assert.deepEqual(after.message.reactions, [{ emoji: '👍', userIds: [joe.id] }]);
  await waitFor('live reactions', () => socket.received('messageUpdated').length === 5);

  assert.equal((await react(ann, '💩')).status, 400);
  assert.equal((await react(ann, { $ne: null })).status, 400);
  assert.equal((await react(xen, '👍')).status, 403);
});

test('migration: buildFullName joins and trims legacy names', () => {
  assert.equal(buildFullName({ firstName: 'Ann', lastName: 'Lee' }), 'Ann Lee');
  assert.equal(buildFullName({ firstName: 'Ann', lastName: '' }), 'Ann');
  assert.equal(buildFullName({ fullName: 'Kept Name', firstName: 'X', lastName: 'Y' }), 'Kept Name');
  assert.equal(buildFullName({ firstName: '  Ann ', lastName: ' Lee  ' }), 'Ann Lee');
  assert.equal(buildFullName({ firstName: 'Mary  Ann', lastName: 'Lee' }), 'Mary Ann Lee');
  assert.equal(buildFullName({ fullName: ' Kept   Name ' }), 'Kept Name');
});

// --- M6: search, uploads, profiles ---

const search = (user, workspaceId, q) =>
  request('GET', `/workspaces/${workspaceId}/search?q=${encodeURIComponent(q)}`, user.token);

test('search: finds messages, newest first, only where the user belongs', async () => {
  const { ann, joe, xen, workspaceId, general, dev } = await createTeam();
  const kim = await signup('kim');
  await join(kim, ann);
  await post(ann, general, 'the Rocket launches today');
  const parent = await post(joe, dev, 'planning');
  await reply(ann, dev, parent._id, 'rocket fuel is ready');
  const direct = await openDirect(ann, joe, workspaceId);
  await post(joe, direct, `${'x '.repeat(200)}secret rocket plans`);
  await post(xen, xen.workspace && (await request('GET', `/workspace/${xen.workspace.id}`, xen.token)).body.channels[0]._id, 'rocket elsewhere');

  const { status, body } = await search(ann, workspaceId, ' ROCKET ');
  assert.equal(status, 200);
  const [fromDirect, inThread, inChannel] = body.results;
  assert.equal(body.results.length, 3);
  assert.deepEqual(
    [fromDirect.isDirect, fromDirect.channelName, fromDirect.author.username],
    [true, joe.username, joe.username],
    'a DM is labelled with the other person'
  );
  assert.ok(fromDirect.snippet.startsWith('…') && fromDirect.snippet.includes('secret rocket plans'));
  assert.ok(fromDirect.snippet.length < 200);
  assert.equal(inThread.parentMessageId, parent._id);
  assert.deepEqual([inChannel.channelName, inChannel.isDirect, inChannel.channelId], ['general', false, general]);
  assert.ok(inChannel.createdAt && inChannel._id);

  // Another member of the workspace never sees other people's direct messages
  assert.equal((await search(kim, workspaceId, 'rocket')).body.results.length, 2);
  assert.equal((await search(xen, workspaceId, 'rocket')).status, 403);

  // The query is text, not a pattern, and deleted messages are gone
  assert.deepEqual((await search(ann, workspaceId, '.*')).body.results, []);
  await expectStatus(400, 'GET', `/workspaces/${workspaceId}/search?q=%20`, ann.token);
  await expectStatus(400, 'GET', `/workspaces/${workspaceId}/search?q[$ne]=1`, ann.token);
  await request('DELETE', `/messages/${parent._id}`, joe.token); // leaves a placeholder
  assert.deepEqual((await search(ann, workspaceId, 'deleted')).body.results, []);
});

const png = (name = 'pic.png') => ({ name, content: PNG, type: 'image/png' });
const text = (name, content = 'hello file') => ({ name, content, type: 'text/plain' });
const download = (url) => fetch(`${API_URL}${url}`);

test('uploads: attach images and documents to messages and replies', async () => {
  const { ann, joe, xen, workspaceId, general } = await createTeam();
  const socket = await open(joe);
  await socket.ask('joinChannel', general);

  const sent = await upload('/messages', ann.token, { channelId: general, content: '' }, [png(), text('Notes é.txt')]);
  assert.equal(sent.status, 201, JSON.stringify(sent.body));
  const [image, doc] = sent.body.message.attachments;
  assert.deepEqual([image.name, image.mimeType, image.size], ['pic.png', 'image/png', PNG.length]);
  assert.deepEqual([doc.name, doc.mimeType], ['Notes é.txt', 'text/plain']);
  await waitFor('joe to get it', () => socket.received('message')[0]?.attachments.length === 2);
  await waitFor('a preview naming the file', () => socket.received('channelActivity')[0]?.preview === '📎 pic.png');

  const shown = await download(image.url);
  assert.equal(shown.headers.get('content-type'), 'image/png');
  assert.equal(shown.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(Buffer.from(await shown.arrayBuffer()).equals(PNG));
  const saved = await download(doc.url);
  assert.equal(saved.headers.get('content-disposition'), 'attachment');
  assert.equal(await saved.text(), 'hello file');

  const replied = await upload(
    '/messages', joe.token, { channelId: general, content: 'see this', parentMessageId: sent.body.message._id }, [png('r.png')]
  );
  assert.equal(replied.body.message.attachments.length, 1);
  const found = await search(ann, workspaceId, 'notes');
  assert.equal(found.body.results[0].snippet, '📎 Notes é.txt', 'files are searchable by name');

  // Nothing is stored when the request is refused
  const before = storedFiles().length;
  const refused = async (user, files, status = 400, content = 'x') => {
    const response = await upload('/messages', user.token, { channelId: general, content }, files);
    assert.equal(response.status, status, JSON.stringify(response.body));
    assert.equal(typeof response.body.message, 'string');
  };
  await refused(ann, [{ name: 'evil.html', content: '<script>1</script>', type: 'text/html' }]);
  await refused(ann, [{ name: 'fake.png', content: '<script>1</script>', type: 'image/png' }]);
  await refused(ann, [text('big.txt', Buffer.alloc(10 * 1024 * 1024 + 1, 'a'))], 413);
  await refused(ann, [1, 2, 3, 4, 5, 6].map((i) => text(`${i}.txt`)));
  await refused(xen, [png()], 403);
  await refused(ann, [], 400, '  ');
  assert.equal(storedFiles().length, before);

  // Path characters can't escape the upload folder
  const sneaky = await upload('/messages', ann.token, { channelId: general }, [text('..\\..\\up.txt')]);
  assert.ok(!sneaky.body.message.attachments[0].url.includes('..'));

  // Deleting the message removes its files; the one with replies keeps only a placeholder
  await request('DELETE', `/messages/${sent.body.message._id}`, ann.token);
  assert.equal((await download(image.url)).status, 404);
  await request('DELETE', `/messages/${replied.body.message._id}`, joe.token);
  assert.equal((await download(replied.body.message.attachments[0].url)).status, 404);
});

test('profiles: name, status and avatar, announced live to teammates', async () => {
  const { ann, joe, xen, workspaceId, general } = await createTeam();
  const [joeSocket, xenSocket] = await Promise.all([open(joe), open(xen)]);

  const patch = (body) => request('PATCH', '/users/me', ann.token, body);
  const updated = await patch({ fullName: '  Ann Archer ', status: ' shipping ', avatar: 'preset:fox' });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  assert.deepEqual(
    [updated.body.fullName, updated.body.status, updated.body.avatar, updated.body.username],
    ['Ann Archer', 'shipping', 'preset:fox', ann.username]
  );
  await waitFor('joe to hear', () => joeSocket.received('profileUpdated').at(-1)?.avatar === 'preset:fox');

  for (const bad of [{ fullName: ' ' }, { status: 'x'.repeat(161) }, { avatar: 'preset:nope' }, { avatar: '/uploads/someone/else.png' }, { fullName: { a: 1 } }]) {
    assert.equal((await patch(bad)).status, 400, JSON.stringify(bad));
  }

  const message = await post(ann, general, 'hi');
  assert.equal(message.sender.avatar, 'preset:fox');
  const { body: workspace } = await request('GET', `/workspace/${workspaceId}`, joe.token);
  const member = workspace.members.find((m) => m.userId._id === ann.id).userId;
  assert.deepEqual([member.avatar, member.status, member.password], ['preset:fox', 'shipping', undefined]);

  const sendAvatar = (file) => upload('/users/me/avatar', ann.token, {}, [{ field: 'avatar', ...file }]);
  const first = await sendAvatar(png('me.png'));
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.match(first.body.avatar, /^\/uploads\//);
  assert.equal((await download(first.body.avatar)).status, 200);
  assert.equal((await sendAvatar(text('me.txt'))).status, 400);
  const second = await sendAvatar(png('me2.png'));
  assert.equal((await download(first.body.avatar)).status, 404, 'the old picture is removed');
  await patch({ avatar: '' });
  assert.equal((await download(second.body.avatar)).status, 404);

  assert.equal((await request('GET', '/users/me', ann.token)).body.fullName, 'Ann Archer');
  assert.deepEqual(xenSocket.received('profileUpdated'), [], 'strangers are not told');
});

// --- M7: single-service hosting and demo data ---
const restart = async (env) => {
  await stopServer();
  await startServer(env);
};

test('hosting: serves the web app with an SPA fallback, without swallowing API or file 404s', async () => {
  const webDir = mkdtempSync(path.join(tmpdir(), 'peersync-web-'));
  writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><title>spa-shell</title>');
  writeFileSync(path.join(webDir, 'app.js'), 'window.ok = true;');
  try {
    await restart({ WEB_BUILD_DIR: webDir, CLIENT_URL: '', RENDER_EXTERNAL_URL: 'https://demo.example.com' });
    for (const route of ['/', '/workspace', '/login']) {
      const page = await fetch(`${API_URL}${route}`);
      assert.equal(page.status, 200, route);
      assert.match(await page.text(), /spa-shell/, route);
    }
    assert.match(await (await fetch(`${API_URL}/app.js`)).text(), /window\.ok/);
    for (const route of ['/missing.js', '/uploads/none/none.png', '/api/nope', '/api']) {
      assert.equal((await fetch(`${API_URL}${route}`)).status, 404, route);
    }
    const health = await fetch(`${API_URL}/api/health`, { headers: { Origin: 'https://demo.example.com' } });
    assert.deepEqual(await health.json(), { status: 'ok' });
    assert.equal(health.headers.get('access-control-allow-origin'), 'https://demo.example.com');
    const stranger = await fetch(`${API_URL}/api/health`, { headers: { Origin: 'https://evil.example.com' } });
    assert.equal(stranger.headers.get('access-control-allow-origin'), null);
  } finally {
    await restart();
    rmSync(webDir, { recursive: true, force: true });
  }
});

const DEMO = { email: 'alex@peersync.demo', password: 'peersync-demo' };

// Every attachment the demo user can see, as [{ name, url }]
const demoAttachments = async () => {
  const { token } = await expectStatus(200, 'POST', '/auth/login', null, DEMO);
  const [workspace] = await collection('workspaces').find({ name: 'PeerSync Demo' }).toArray();
  const { channels } = await expectStatus(200, 'GET', `/workspace/${workspace._id}`, token);
  const pages = await Promise.all(channels.map((c) => expectStatus(200, 'GET', `/messages/${c._id}`, token)));
  return pages.flatMap((page) => page.messages.flatMap((m) => m.attachments));
};

const assertDownloadable = async (attachments) => {
  for (const { url, name, size } of attachments) {
    const response = await fetch(`${API_URL}${url}`);
    assert.equal(response.status, 200, name);
    assert.equal((await response.arrayBuffer()).byteLength, size, `${name} size`);
  }
};

const demoCounts = () =>
  Promise.all(['users', 'workspaces', 'channels', 'messages', 'mentions'].map((n) => collection(n).countDocuments()));

test('demo: a taken demo username skips seeding without stopping the server', async () => {
  const taken = { fullName: 'Real Alex', username: 'alex', email: 'real-alex@example.com', password: PASSWORD };
  await expectStatus(201, 'POST', '/auth/signup', null, taken);
  try {
    await restart({ SEED_DEMO: 'true' });
    await expectStatus(400, 'POST', '/auth/login', null, DEMO);
  } finally {
    await collection('users').deleteOne({ username: 'alex' });
  }
});

test('demo: seeded once, and sample files come back after the disk is wiped', async () => {
  await restart({ SEED_DEMO: 'true' });
  const attachments = await demoAttachments();
  assert.ok(attachments.length >= 3, 'the demo has sample attachments');
  await assertDownloadable(attachments);
  const counts = await demoCounts();

  rmSync(UPLOAD_DIR, { recursive: true, force: true }); // what a Render spin-down does
  await restart(); // restoring doesn't depend on SEED_DEMO
  await assertDownloadable(attachments);

  await restart({ SEED_DEMO: 'true' });
  assert.deepEqual(await demoCounts(), counts, 'starting again adds nothing');

  rmSync(UPLOAD_DIR, { recursive: true, force: true });
  await runSeed();
  assert.deepEqual(await demoCounts(), counts, 'npm run seed adds nothing either');
  await assertDownloadable(attachments);
});
