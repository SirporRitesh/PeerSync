// tests/api.test.mjs — REST API and Socket.IO. Run with: npm test
import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import {
  collection,
  connect,
  createTeam,
  join,
  objectId,
  openDirect,
  PASSWORD,
  post,
  request,
  serverErrors,
  setUp,
  signToken,
  signup,
  sleep,
  tearDown,
  unreadFor,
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
  const details = { firstName: 'a', lastName: 'b', username: ann.username, email: ann.email, password: 'x' };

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
