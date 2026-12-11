// tests/e2e.test.mjs — the real UI in Chrome, with several users and tabs. Run with: npm run test:e2e
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, afterEach, before, test } from 'node:test';
import {
  collection,
  createChannel,
  createTeam,
  join,
  objectId,
  openDirect,
  PASSWORD,
  PNG,
  post,
  reply,
  setUp,
  signToken,
  signup,
  sleep,
  startServer,
  stopServer,
  tearDown,
  unreadFor,
  waitFor,
} from './support/api.mjs';
import { closeProfiles, newProfile, startBrowser, stopBrowser, Tab, takePageErrors } from './support/browser.mjs';

const NOTIFY_MS = 1800; // longer than the app waits before notifying

const signIn = async (user, profile) => {
  const tab = await Tab.open(profile || (await newProfile()));
  await tab.login(user, PASSWORD);
  return tab;
};

before(async () => {
  await setUp();
  await startBrowser();
});
afterEach(async () => {
  await closeProfiles();
  assert.deepEqual(takePageErrors(), [], 'the page threw errors');
});
after(async () => {
  await stopBrowser();
  await tearDown();
});

test('messages, pins and new channels appear live', async () => {
  const { ann, joe, workspaceId } = await createTeam();
  const [annTab, joeTab] = [await signIn(ann), await signIn(joe)];
  assert.equal(await joeTab.title(), '# general');

  await annTab.send('hello live');
  await joeTab.waitForMessage('hello live', 2000);
  assert.equal((await annTab.messages()).length, 1, 'the sender sees one copy');
  await sleep(500);
  assert.deepEqual(await unreadFor(joe), {}, 'the open channel counts as read');
  await joeTab.click('general'); // already open
  await sleep(300);
  assert.deepEqual(await joeTab.messages(), ['hello live']);

  const pinCount = () => joeTab.page.$$eval('[title="Go to message"]', (els) => els.length);
  await annTab.messageAction('hello live', 'Pin');
  await waitFor('the pin', async () => (await pinCount()) === 1);
  await annTab.messageAction('hello live', 'Unpin');
  await waitFor('the pin to go', async () => (await pinCount()) === 0);

  await createChannel(ann, workspaceId, 'fresh');
  await waitFor('the new channel', async () => (await joeTab.row('fresh')).exists);
});

test('sending keeps focus and order, and a failed message is not lost', async () => {
  const { ann } = await createTeam();
  const tab = await signIn(ann);
  for (const text of ['one', 'two', 'three']) {
    await tab.type(text);
    await tab.page.keyboard.press('Enter');
    assert.ok(await tab.inputHasFocus());
  }
  await waitFor('all three', async () => (await tab.messages()).length === 3);
  assert.deepEqual(await tab.messages(), ['one', 'two', 'three']);

  await tab.page.setRequestInterception(true);
  const failSends = (req) =>
    req.method() === 'POST' && req.url().endsWith('/messages') ? req.abort() : req.continue();
  tab.page.on('request', failSends);
  await tab.type('keep me');
  await tab.page.keyboard.press('Enter');
  await tab.waitForText('Failed to send message');
  assert.equal(await tab.inputValue(), 'keep me');
  tab.page.off('request', failSends);
  await tab.page.setRequestInterception(false);
  await tab.page.keyboard.press('Enter');
  await tab.waitForMessage('keep me');
});

test('typing indicator is readable, even in a long channel', async () => {
  const { ann, joe, general } = await createTeam();
  for (let i = 0; i < 30; i += 1) await post(ann, general, `history ${i}`);
  const [annTab, joeTab] = [await signIn(ann), await signIn(joe)];
  await joeTab.waitForMessage('history 29');
  await annTab.waitForMessage('history 29');
  const typing = `${ann.username} is typing…`;
  const shown = async () => (await joeTab.visibleTyping()) === typing;
  const hidden = async () => (await joeTab.visibleTyping()) === '';

  await annTab.type('first');
  await waitFor('typing', shown);
  assert.equal(await annTab.visibleTyping(), '', 'not shown to the person typing');
  await annTab.page.keyboard.press('Enter');
  await annTab.page.keyboard.type('n'); // straight into the next message
  await joeTab.waitForMessage('first');
  await sleep(500);
  assert.ok(await shown());
  await annTab.page.keyboard.press('Backspace');
  await waitFor('typing to clear', hidden, 1500);
  await annTab.page.keyboard.type('gone quiet');
  await waitFor('typing', shown);
  await waitFor('typing to expire', hidden, 6000);
});

test('unread counts survive a refresh and stay in step across tabs', async () => {
  const { ann, joe, dev } = await createTeam();
  await post(ann, dev, 'while joe was away');
  const profile = await newProfile();
  const tab1 = await signIn(joe, profile);
  const tab2 = await Tab.open(profile, '/workspace');
  await tab1.waitForBadge('dev', 1);
  await post(ann, dev, 'another');
  await tab1.waitForBadge('dev', 2);
  await tab2.waitForBadge('dev', 2);
  await sleep(NOTIFY_MS);
  assert.ok(!(await tab1.text()).includes('another'), 'no banner for normal messages');

  await tab1.reload();
  await tab1.waitForBadge('dev', 2);
  await tab1.click('dev');
  await tab1.waitForBadge('dev', 0);
  await tab2.waitForBadge('dev', 0);
});

test('two accounts can share a browser, each in its own tab', async () => {
  const { ann, joe } = await createTeam();
  const profile = await newProfile();
  const annTab = await Tab.open(profile);
  const joeTab = await Tab.open(profile);
  await annTab.login(ann, PASSWORD);
  await joeTab.login(joe, PASSWORD);
  await annTab.click('dev');
  await annTab.reload();
  await annTab.click('dev');
  await annTab.send('from ann');
  assert.equal(await annTab.page.$eval('[id^=message-] [data-testid=message-author]', (el) => el.innerText), ann.username);
  await joeTab.waitForBadge('dev', 1);
});

test('presence follows tabs, logout and login', async () => {
  const { ann, joe } = await createTeam();
  const annTab = await signIn(ann);
  await annTab.waitForPresence(joe.username, false);
  const profile = await newProfile();
  const tab1 = await signIn(joe, profile);
  await annTab.waitForPresence(joe.username, true);
  await tab1.waitForPresence(ann.username, true);

  const tab2 = await Tab.open(profile, '/workspace');
  await tab2.waitForPresence(ann.username, true);
  await tab2.page.close();
  await sleep(500);
  assert.equal((await annTab.row(joe.username, 'members')).online, true);

  const tab3 = await Tab.open(profile, '/workspace');
  await tab3.waitUntilLoaded();
  await tab3.openMenu('Log out');
  await tab1.waitForElement('input[type=password]'); // the same account's other tab
  await annTab.waitForPresence(joe.username, false);
  await tab1.login(joe, PASSWORD);
  await annTab.waitForPresence(joe.username, true);
});

test('an expired session returns to the login page', async () => {
  const ann = await signup('ann', 'Alpha');
  const tab = await Tab.open(await newProfile());
  await tab.page.evaluate(
    (token, user) => {
      localStorage.setItem('token', token);
      localStorage.setItem('userDetails', user);
    },
    signToken(ann, 6),
    JSON.stringify(ann)
  );
  await tab.page.reload();
  await tab.waitUntilLoaded();
  await tab.waitForText('Your session has expired', 12000);
});

test('the bell counts, lists and opens mentions', async () => {
  const { ann, joe, dev } = await createTeam();
  const tab = await signIn(joe);
  await post(ann, dev, 'nothing special');
  await tab.waitForBadge('dev', 1);
  assert.equal(await tab.bellCount(), 0);
  await post(ann, dev, `ping @${joe.username}`);
  await waitFor('the bell', async () => (await tab.bellCount()) === 1);
  await tab.reload();
  await waitFor('the bell after a refresh', async () => (await tab.bellCount()) === 1);

  await tab.page.click('button[aria-label^=Mentions]');
  await tab.waitForText(`ping @${joe.username}`);
  await waitFor('the bell to clear', async () => (await tab.bellCount()) === 0);
  await tab.page.click('[data-testid=mentions-list] li');
  await waitFor('the highlighted message', () => tab.isHighlighted('ping @'));
  assert.equal(await tab.title(), '# dev');
});

test('desktop notifications: only for mentions and direct messages, only when away', async () => {
  const { ann, joe, workspaceId, dev } = await createTeam();
  const tab = await signIn(joe);
  await post(ann, dev, `visible @${joe.username}`);
  await tab.waitForBadge('dev', 1);
  await sleep(NOTIFY_MS);
  await tab.setVisibility('hidden');
  await post(ann, dev, 'ordinary');
  await post(ann, dev, `hey @${joe.username}`);
  const direct = await openDirect(ann, joe, workspaceId);
  await post(ann, direct, 'psst');

  await waitFor('two notifications', async () => (await tab.notifications()).length === 2);
  await sleep(500);
  assert.deepEqual(await tab.notifications(), [
    { title: `${ann.username} in #dev`, body: `hey @${joe.username}` },
    { title: ann.username, body: 'psst' },
  ]);
  await tab.page.evaluate(() => window.notifications[1].click());
  await tab.setVisibility('visible');
  await tab.waitForMessage('psst');
});

test('pins: the limit offers to replace the oldest, and a pin leads to its message', async () => {
  const { ann, general } = await createTeam();
  for (const text of ['pin 1', 'pin 2', 'pin 3', 'pin 4']) await post(ann, general, text);
  const tab = await signIn(ann);
  await tab.waitForMessage('pin 4');
  const pins = () => tab.page.$$eval('[title="Go to message"]', (els) => els.map((el) => el.innerText.trim()));
  for (const text of ['pin 1', 'pin 2', 'pin 3']) {
    await tab.messageAction(text, 'Pin');
    await waitFor(`${text} pinned`, async () => (await pins()).includes(text));
  }

  await tab.messageAction('pin 4', 'Pin');
  await tab.waitForText('Pin Limit Reached');
  await tab.click('Cancel');
  await waitFor('the dialog to close', async () => !(await tab.text()).includes('Pin Limit Reached'));
  assert.deepEqual(await pins(), ['pin 1', 'pin 2', 'pin 3']);
  await tab.messageAction('pin 4', 'Pin');
  await tab.waitForText('Pin Limit Reached');
  await tab.click('Replace Oldest');
  await waitFor('the replaced pin', async () => (await pins()).join() === 'pin 2,pin 3,pin 4');

  for (let i = 0; i < 25; i += 1) await post(ann, general, `filler ${i}`);
  await tab.waitForMessage('filler 24');
  await sleep(800); // scrolling down
  await tab.page.click('[title="Go to message"]');
  await waitFor('the highlighted message', () => tab.isHighlighted('pin 2'));
});

test('direct messages: start from the member list and chat live', async () => {
  const { ann, joe } = await createTeam();
  const [annTab, joeTab] = [await signIn(ann), await signIn(joe)];

  await annTab.click(`${ann.username} (you)`, 'members'); // does nothing
  await annTab.click(joe.username, 'members');
  await annTab.waitForText(`Start a conversation with ${joe.fullName}`);
  assert.equal(await annTab.title(), joe.username);
  assert.equal((await joeTab.row(ann.username, 'directs')).exists, false);

  await annTab.send('hi joe');
  await joeTab.waitForBadge(ann.username, 1, 'directs');
  assert.equal((await joeTab.row(ann.username, 'directs')).online, true);
  assert.ok(!(await joeTab.messages()).includes('hi joe'), 'stays out of the open channel');
  await joeTab.reload();
  await joeTab.waitForBadge(ann.username, 1, 'directs');

  await joeTab.click(ann.username, 'directs');
  await joeTab.waitForMessage('hi joe');
  await joeTab.waitForBadge(ann.username, 0, 'directs');
  await joeTab.type('hey');
  await waitFor('typing', async () => (await annTab.visibleTyping()) === `${joe.username} is typing…`);
  await joeTab.page.keyboard.press('Enter');
  await annTab.waitForMessage('hey', 2000);

  await joeTab.click(ann.username, 'members'); // reopens the same conversation
  await sleep(500);
  assert.deepEqual(await joeTab.messages(), ['hi joe', 'hey']);
  await joeTab.messageAction('hi joe', 'Pin'); // joe isn't an admin
  await waitFor('the pin on the other side', () => annTab.page.$('[title="Go to message"]'));
});

test('direct messages: unread ones show on the workspace menu', async () => {
  const { ann, joe, workspaceId } = await createTeam();
  const direct = await openDirect(ann, joe, workspaceId);
  const tab = await signIn(joe);
  await tab.openMenu('Create Workspace');
  await tab.fill('#workspace-dialog-input', 'Joe HQ');
  await tab.page.keyboard.press('Enter');
  await waitFor('the new workspace', async () => (await tab.workspace()) === 'Joe HQ');
  assert.equal((await tab.row(ann.username, 'directs')).exists, false, 'conversations stay in their workspace');
  await post(ann, direct, 'over here');
  await sleep(500);
  await tab.openMenu();
  await tab.waitForBadge('Alpha', 1);
});

test('reconnects after a server restart and catches up', async () => {
  const { ann, joe, workspaceId, general, dev } = await createTeam();
  const direct = await openDirect(ann, joe, workspaceId);
  await post(ann, direct, 'before');
  const [annTab, joeTab] = [await signIn(ann), await signIn(joe)];
  await annTab.send('before the restart');
  await joeTab.waitForMessage('before the restart');

  await stopServer();
  const missed = (channel, content) => ({
    content,
    channel: objectId(channel),
    sender: objectId(ann.id),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  await collection('messages').insertMany([missed(general, 'missed'), missed(dev, 'm'), missed(direct, 'm')]);
  await sleep(1500);
  await startServer();

  await joeTab.waitForMessage('missed', 15000);
  await joeTab.waitForBadge('dev', 1);
  await joeTab.waitForBadge(ann.username, 2, 'directs');
  await annTab.waitForMessage('missed', 15000);
  await annTab.send('back again');
  await joeTab.waitForMessage('back again', 3000);
  await joeTab.waitForPresence(ann.username, true);
});

test('leaving the last workspace still offers a way forward', async () => {
  const { ann, joe } = await createTeam();
  const [annTab, joeTab] = [await signIn(ann), await signIn(joe)];
  await joeTab.openMenu('Leave Workspace');
  await joeTab.waitForText('Workspace Left');
  await waitFor('joe to leave the member list', async () => !(await annTab.row(joe.username, 'members')).exists);
  await joeTab.click('Join with invite code');
  await joeTab.fill('#workspace-dialog-input', 'NOPE');
  await joeTab.page.keyboard.press('Enter');
  await joeTab.waitForText('Invalid invite code');
  await joeTab.page.keyboard.press('Escape');
  await joeTab.reload();
  await joeTab.waitForText('You’re not in a workspace yet');

  await joeTab.fill('input[name=inviteCode]', ann.workspace.inviteCode.toLowerCase());
  await joeTab.page.keyboard.press('Enter');
  await waitFor('joe to be back', async () => (await joeTab.workspace()) === 'Alpha');
  await annTab.waitForPresence(joe.username, true);
});

test('signing up lands in the new or joined workspace', async () => {
  const owner = await signup('owner', 'Alpha');
  for (const [action, field, value, button, expected] of [
    ['create', 'workspaceName', 'Cat HQ', 'Create workspace', 'Cat HQ'],
    ['join', 'inviteCode', owner.workspace.inviteCode, 'Join workspace', 'Alpha'],
  ]) {
    const tab = await Tab.open(await newProfile(), '/signup');
    const name = `new${action}`;
    await tab.fill('#signup input[name=fullName]', `${name} Test`);
    await tab.fill('#signup input[name=username]', name);
    await tab.fill('#signup input[name=email]', `${name}@example.com`);
    await tab.fill('#signup input[name=password]', PASSWORD);
    await tab.page.keyboard.press('Enter');
    await tab.fill(`#signup input[name=${field}]`, value);
    await tab.click(button);
    await waitFor(`workspace ${expected}`, async () => (await tab.workspace().catch(() => null)) === expected);
    await sleep(1000); // it must also stay there
    assert.equal(await tab.workspace(), expected);
    assert.equal(await tab.title(), '# general');
  }
});

test('reloading during the workspace step still offers create or join', async () => {
  const tab = await Tab.open(await newProfile(), '/signup');
  await tab.fill('#signup input[name=fullName]', 'Rae Load');
  await tab.fill('#signup input[name=username]', 'raeload');
  await tab.fill('#signup input[name=email]', 'raeload@example.com');
  await tab.fill('#signup input[name=password]', PASSWORD);
  await tab.page.keyboard.press('Enter');
  await tab.waitForElement('#signup input[name=workspaceName]');
  await tab.page.reload();
  await tab.waitForElement('input[name=workspaceName]');
  await tab.waitForElement('input[name=inviteCode]');
});

test('logging in from the hero during the workspace step opens that account', async () => {
  const owner = await signup('hero', 'Alpha');
  const tab = await Tab.open(await newProfile(), '/signup');
  await tab.fill('#signup input[name=fullName]', 'Half Way');
  await tab.fill('#signup input[name=username]', 'halfway');
  await tab.fill('#signup input[name=email]', 'halfway@example.com');
  await tab.fill('#signup input[name=password]', PASSWORD);
  await tab.page.keyboard.press('Enter');
  await tab.waitForElement('#signup input[name=workspaceName]');
  await tab.fill('[data-testid=landing-hero] input[name=email]', owner.email);
  await tab.fill('[data-testid=landing-hero] input[name=password]', PASSWORD);
  await tab.page.keyboard.press('Enter');
  await waitFor('the existing account\'s workspace', async () => (await tab.workspace().catch(() => null)) === 'Alpha');
});

test('first paint: signed-out visitors see the light landing, signed-in users keep dark mode', async () => {
  const firstPaint = () => {
    localStorage.setItem('colorMode', 'dark');
    document.addEventListener('DOMContentLoaded', () => {
      window.firstPaint = document.documentElement.style.background;
    });
  };
  const visitor = await Tab.open(await newProfile(), '/');
  await visitor.page.evaluateOnNewDocument(firstPaint);
  await visitor.page.reload();
  assert.equal(await visitor.page.evaluate(() => window.firstPaint), 'rgb(255, 255, 255)');

  const { ann } = await createTeam();
  const tab = await signIn(ann);
  await tab.page.evaluateOnNewDocument(firstPaint);
  await tab.page.reload();
  assert.equal(await tab.page.evaluate(() => window.firstPaint), 'rgb(7, 13, 25)');
});

// --- M4: rich messaging ---

const selectAllAndType = async (tab, text) => {
  await tab.page.keyboard.down('Control');
  await tab.page.keyboard.press('a');
  await tab.page.keyboard.up('Control');
  await tab.page.keyboard.type(text);
};

test('edits, threads and deletions stay in step for everyone', async () => {
  const { ann, joe } = await createTeam();
  const [annTab, joeTab] = [await signIn(ann), await signIn(joe)];
  await annTab.send('teh plan');
  await joeTab.waitForMessage('teh plan');

  // Inline edit
  await annTab.messageButton('teh plan', 'Edit message');
  await annTab.waitForElement('textarea[aria-label="Edit message"]');
  await selectAllAndType(annTab, 'the plan');
  await annTab.page.keyboard.press('Enter');
  await joeTab.waitForMessage('the plan (edited)');

  // A reply, with a mention picked from the suggestions
  await joeTab.messageButton('the plan', 'Reply in thread');
  await joeTab.waitForElement('[data-testid=thread-panel]');
  await joeTab.typeInThread(`@${ann.username.slice(0, 3)}`);
  await joeTab.waitForElement('[data-testid=mention-suggestions]');
  await joeTab.page.keyboard.press('Enter');
  await joeTab.page.keyboard.type('on it');
  await joeTab.page.keyboard.press('Enter');
  const replyText = `@${ann.username} on it`;
  await waitFor('the reply in the thread', async () => (await joeTab.threadMessages()).includes(replyText));
  assert.ok(!(await joeTab.messages()).includes(replyText), 'replies stay out of the channel');
  await annTab.waitForText('1 reply');
  assert.ok(!(await annTab.messages()).includes(replyText));

  // The mention leads into the thread
  await waitFor('the bell', async () => (await annTab.bellCount()) === 1);
  await annTab.page.click('button[aria-label^=Mentions]');
  await annTab.page.click('[data-testid=mentions-list] li');
  await waitFor('the thread to open', async () => (await annTab.threadMessages()).includes(replyText));

  // Deleting a message with replies leaves a placeholder; the thread survives
  await annTab.messageAction('the plan', 'Delete');
  await joeTab.waitForMessage('[Message deleted]');
  assert.ok((await joeTab.threadMessages()).includes(replyText));
  await joeTab.waitForText('closed to new replies');

  // An admin removes the last reply: the placeholder goes too, and the thread closes
  await annTab.messageButton(replyText, 'More actions', 'thread');
  await annTab.click('Delete message');
  await waitFor('the placeholder to go', async () => (await joeTab.messages()).length === 0);
  await waitFor('the thread to close', async () => !(await joeTab.page.$('[data-testid=thread-panel]')));

  // A message without replies simply disappears
  await joeTab.send('brb');
  await annTab.waitForMessage('brb');
  await joeTab.messageAction('brb', 'Delete');
  await waitFor('it to disappear', async () => (await annTab.messages()).length === 0);
});

test('reactions toggle live, and @mentions are suggested and highlighted', async () => {
  const { ann, joe } = await createTeam();
  const kim = await signup('kim');
  await join(kim, ann);
  const [annTab, joeTab] = [await signIn(ann), await signIn(joe)];

  // "@" lists everyone else; arrows choose, Enter inserts
  await joeTab.type('@');
  await joeTab.waitForElement('[data-testid=mention-suggestions]');
  const options = await joeTab.page.$$eval('[role=option]', (els) => els.map((el) => el.innerText.split('\n')[1]));
  assert.deepEqual(options, [ann.username, kim.username]);
  await joeTab.page.keyboard.press('ArrowDown');
  await joeTab.page.keyboard.press('Enter');
  assert.equal(await joeTab.inputValue(), `@${kim.username} `);
  await joeTab.page.keyboard.type(`and @${ann.username} look`);
  await joeTab.page.keyboard.press('Escape');
  await joeTab.page.keyboard.press('Enter');
  const text = `@${kim.username} and @${ann.username} look`;
  await annTab.waitForMessage(text);
  const pills = await annTab.page.$$eval('[data-mention]', (els) =>
    els.map((el) => [el.dataset.mention, getComputedStyle(el).backgroundColor]));
  assert.deepEqual(pills, [[kim.username, 'rgba(74, 103, 224, 0.08)'], [ann.username, 'rgb(254, 243, 199)']]);

  // React from the picker, then toggle by clicking the pill
  await annTab.messageButton(text, 'Add reaction');
  await annTab.waitForElement('[data-testid=emoji-picker]');
  await annTab.page.click('[aria-label="React with 🎉"]');
  await waitFor('joe to see it', async () =>
    JSON.stringify(await joeTab.reactions(text)) === JSON.stringify([{ emoji: '🎉', count: 1, mine: false }]));
  await joeTab.page.evaluate(() => document.querySelector('[data-testid=reactions] [aria-pressed]').click());
  await waitFor('two reactions', async () => (await annTab.reactions(text))[0]?.count === 2);
  assert.deepEqual(await joeTab.reactions(text), [{ emoji: '🎉', count: 2, mine: true }]);
  await annTab.page.evaluate(() => document.querySelector('[data-testid=reactions] [aria-pressed]').click());
  await waitFor('ann to take hers back', async () =>
    JSON.stringify(await joeTab.reactions(text)) === JSON.stringify([{ emoji: '🎉', count: 1, mine: true }]));
});

test('a reaction pops when it lands, for the reactor and for everyone else', async () => {
  const { ann, joe, general } = await createTeam();
  await post(ann, general, 'pop me');
  const [annTab, joeTab] = [await signIn(ann), await signIn(joe)];
  for (const tab of [annTab, joeTab]) {
    await tab.waitForMessage('pop me');
    await tab.page.evaluate(() => {
      window.pops = 0;
      document.addEventListener('animationend', (e) => { if (e.animationName.includes('reaction-pop')) window.pops += 1; });
    });
  }
  const pops = (tab) => tab.page.evaluate(() => window.pops);

  // The first reaction on a message: a brand-new pill
  await annTab.messageButton('pop me', 'Add reaction');
  await annTab.waitForElement('[data-testid=emoji-picker]');
  await annTab.page.click('[aria-label="React with 🎉"]');
  await waitFor('ann\'s new pill to pop', async () => (await pops(annTab)) === 1);
  await waitFor('joe\'s new pill to pop', async () => (await pops(joeTab)) === 1);

  // Adding to an existing pill pops it again
  await joeTab.page.evaluate(() => document.querySelector('[data-testid=reactions] [aria-pressed]').click());
  await waitFor('joe\'s pill to pop again', async () => (await pops(joeTab)) === 2);
  await waitFor('ann\'s pill to pop again', async () => (await pops(annTab)) === 2);

  // Taking a reaction back does not pop
  await joeTab.page.evaluate(() => document.querySelector('[data-testid=reactions] [aria-pressed]').click());
  await waitFor('the count to drop', async () => (await joeTab.reactions('pop me'))[0]?.count === 1);
  await sleep(500);
  assert.equal(await pops(joeTab), 2);
});

test('history loads upward in pages and keeps your place', async () => {
  const { ann, general } = await createTeam();
  for (let i = 0; i < 70; i += 1) await post(ann, general, `old ${i}`);
  const tab = await signIn(ann);
  await tab.waitForMessage('old 69');
  assert.equal((await tab.messages()).length, 30);
  assert.equal(await tab.page.$('[data-testid=history-start]'), null);

  // Where "old 40" (the oldest loaded) sits, right after scrolling to the top
  const scrollUp = () => tab.page.evaluate(() => {
    const list = document.querySelector('[data-testid=message-list]');
    list.scrollTop = 0;
    const row = [...list.querySelectorAll('[id^=message-]')].find((el) => el.querySelector('p').innerText === 'old 40');
    return row.getBoundingClientRect().top;
  });
  const topOf = (text) => tab.page.evaluate((t) =>
    [...document.querySelectorAll('[id^=message-]')].find((el) => el.querySelector('p').innerText === t)
      .getBoundingClientRect().top, text);

  const before = await scrollUp();
  await waitFor('the second page', async () => (await tab.messages()).length === 60);
  assert.ok(Math.abs((await topOf('old 40')) - before) < 2, 'the view does not jump');

  await scrollUp();
  await waitFor('the last page', async () => (await tab.messages()).length === 70);
  assert.equal((await tab.messages())[0], 'old 0');
  await tab.waitForElement('[data-testid=history-start]');
});

// --- M5: UI/UX overhaul ---

const bodyBackground = (tab) => tab.page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const LIGHT_BG = 'rgb(255, 255, 255)';
const DARK_BG = 'rgb(7, 13, 25)';

test('theme toggle persists across reload', async () => {
  const { ann } = await createTeam();
  const tab = await signIn(ann);
  const before = await bodyBackground(tab);
  assert.ok([LIGHT_BG, DARK_BG].includes(before), `unexpected background ${before}`);
  await tab.page.click('[data-testid=theme-toggle]');
  const expected = before === LIGHT_BG ? DARK_BG : LIGHT_BG;
  await waitFor('the other theme', async () => (await bodyBackground(tab)) === expected);

  await tab.reload();
  assert.equal(await bodyBackground(tab), expected);
});

test('top bar shows the real member count', async () => {
  const { ann } = await createTeam();
  const tab = await signIn(ann);
  await waitFor('the member count', async () =>
    (await tab.page.$eval('[data-testid=member-count]', (el) => el.innerText.trim()).catch(() => null)) === '2'
  );
});

test('user menu logs out to the landing page', async () => {
  const { ann } = await createTeam();
  const tab = await signIn(ann);
  await tab.page.click('[data-testid=user-menu-button]');
  await tab.click('Log out');
  await tab.waitForElement('input[type=password]');
});

test('inviting a user from the workspace menu adds them', async () => {
  const { ann, xen } = await createTeam();
  const tab = await signIn(ann);
  await tab.openMenu('Invite people');
  await tab.fill('#user-identifier', xen.username);
  await tab.click('Add to workspace');
  await waitFor('the new member', async () =>
    (await tab.page.$eval('[data-testid=member-count]', (el) => el.innerText.trim()).catch(() => null)) === '3'
  );
});

test('mobile drawer opens the sidebar', async () => {
  const { ann } = await createTeam();
  const tab = await signIn(ann);
  await tab.page.setViewport({ width: 390, height: 844 });
  const sidebarVisible = () =>
    tab.page.evaluate(() => {
      const el = document.querySelector('[data-testid=members]');
      if (!el) return false;
      const { right, width } = el.getBoundingClientRect();
      return width > 0 && right > 0 && getComputedStyle(el).visibility !== 'hidden';
    });
  await waitFor('the sidebar to hide', async () => !(await sidebarVisible()));
  await tab.page.click('[data-testid=mobile-menu-button]');
  await waitFor('the drawer to open', sidebarVisible);
  await tab.click('general');
  await waitFor('the drawer to close', async () => !(await sidebarVisible()));
});

test('a new channel shows its empty state', async () => {
  const { ann } = await createTeam();
  const tab = await signIn(ann);
  await tab.click('dev');
  await waitFor('the empty state', async () =>
    ((await tab.page.$eval('[data-testid=empty-state]', (el) => el.innerText).catch(() => '')) || '').includes('very beginning of #dev')
  );
});

test('landing shows the hero login', async () => {
  const tab = await Tab.open(await newProfile(), '/');
  await tab.waitForElement('[data-testid=landing-hero] input[name=email]');
  await tab.waitForElement('[data-testid=landing-hero] input[name=password]');
});

test('landing redirects signed-in users', async () => {
  const { ann } = await createTeam();
  const profile = await newProfile();
  await signIn(ann, profile);
  for (const path of ['/', '/login', '/signup']) {
    const tab = await Tab.open(profile, path);
    await tab.waitUntilLoaded();
    assert.equal(await tab.page.$('[data-testid=landing-hero]'), null, `${path} must not show the landing page`);
  }
});

// --- M6: search, uploads, profiles ---

const fixtures = mkdtempSync(path.join(tmpdir(), 'peersync-fixtures-'));
const fixture = (name, content) => {
  const file = path.join(fixtures, name);
  writeFileSync(file, content);
  return file;
};
after(() => rmSync(fixtures, { recursive: true, force: true }));

const pressSearchShortcut = async (tab) => {
  await tab.page.bringToFront();
  await tab.page.keyboard.down('Control');
  await tab.page.keyboard.press('k');
  await tab.page.keyboard.up('Control');
};

const searchResults = (tab) =>
  tab.page.$$eval('[data-testid=search-result]', (els) =>
    els.map((el) => ({ text: el.innerText, marked: [...el.querySelectorAll('mark')].map((m) => m.innerText) })));

test('Ctrl+K searches the workspace and jumps to old messages and thread replies', async () => {
  const { ann, joe, general, dev } = await createTeam();
  await post(ann, general, 'the Pineapple protocol');
  for (let i = 0; i < 40; i += 1) await post(ann, general, `filler ${i}`);
  const parent = await post(ann, dev, 'standup notes');
  await reply(joe, dev, parent._id, 'pineapple is blocked');
  const tab = await signIn(ann);
  await tab.waitForMessage('filler 39');

  await pressSearchShortcut(tab);
  await tab.waitForElement('[data-testid=search-dialog] input');
  await tab.page.keyboard.type('pineapple');
  await waitFor('two results', async () => (await searchResults(tab)).length === 2);
  const [threadHit, oldHit] = await searchResults(tab);
  assert.ok(threadHit.text.includes('#dev') && threadHit.text.includes(joe.username) && threadHit.text.includes('thread'));
  assert.deepEqual(threadHit.marked, ['pineapple']);
  assert.ok(oldHit.text.includes('#general') && oldHit.text.includes(ann.username));
  assert.deepEqual(oldHit.marked, ['Pineapple']);

  // Beyond the first page of history: older pages load until it is found
  await tab.page.evaluate(() => document.querySelectorAll('[data-testid=search-result]')[1].click());
  await waitFor('the old message, highlighted', () => tab.isHighlighted('the Pineapple protocol'));

  // The keyboard works too, and a reply opens its thread
  await pressSearchShortcut(tab);
  await tab.waitForElement('[data-testid=search-dialog] input');
  await tab.page.keyboard.type('blocked');
  await waitFor('one result', async () => (await searchResults(tab)).length === 1);
  await tab.page.keyboard.press('Enter');
  await waitFor('the thread', async () => (await tab.threadMessages()).includes('pineapple is blocked'));
  assert.equal(await tab.title(), '# dev');
});

const imageLoaded = (tab, selector) =>
  tab.page.$eval(selector, (img) => img.complete && img.naturalWidth > 0).catch(() => false);
const fileCards = (tab, scope = '[data-testid=message-list]') =>
  tab.page.$$eval(`${scope} [data-testid=attachment-file]`, (els) => els.map((el) => el.innerText.split('\n')[0]));
const pending = (tab) => tab.page.$$eval('[data-testid=pending-attachment]', (els) => els.length);

test('files can be attached, pasted or dropped, and show up for everyone', async () => {
  const { ann, joe } = await createTeam();
  const [annTab, joeTab] = [await signIn(ann), await signIn(joe)];
  const composerInput = '[data-testid=composer-file-input]';

  await annTab.chooseFiles(composerInput, fixture('shot.png', PNG), fixture('spec.pdf', '%PDF-1.4 demo'));
  await waitFor('two chips', async () => (await pending(annTab)) === 2);
  await annTab.type('two files');
  await annTab.page.keyboard.press('Enter');
  await joeTab.waitForMessage('two files');
  await waitFor('the image preview', () => imageLoaded(joeTab, '[data-testid=attachment-image] img'));
  assert.deepEqual(await fileCards(joeTab), ['spec.pdf']);
  assert.match(
    await joeTab.page.$eval('a[data-testid=attachment-file]', (a) => a.href),
    /\/uploads\/.+\/spec\.pdf$/
  );
  assert.equal(await pending(annTab), 0);

  await joeTab.page.evaluate(() => document.querySelector('[data-testid=attachment-image]').click());
  await waitFor('the lightbox', () => imageLoaded(joeTab, '[data-testid=lightbox] img'));
  await joeTab.page.keyboard.press('Escape');
  await waitFor('it to close', async () => !(await joeTab.page.$('[data-testid=lightbox]')));

  // Pasting and dropping, with files only
  await annTab.giveFile('paste', 'pasted.txt', 'text/plain', 'from the clipboard');
  await annTab.giveFile('drop', 'dropped.zip', 'application/zip', 'PK demo');
  await waitFor('two chips', async () => (await pending(annTab)) === 2);
  await annTab.page.click('[data-testid=send-button]');
  await waitFor('all three cards', async () => (await fileCards(joeTab)).join() === 'spec.pdf,pasted.txt,dropped.zip');

  // An unsupported type is refused before it is sent
  await annTab.chooseFiles(composerInput, fixture('virus.exe', 'MZ'));
  await annTab.waitForText('virus.exe');
  assert.equal(await pending(annTab), 0);

  // In a thread
  await annTab.messageButton('two files', 'Reply in thread');
  await annTab.waitForElement('[data-testid=thread-panel] textarea:not([disabled])');
  await annTab.chooseFiles('[data-testid=thread-panel] [data-testid=composer-file-input]', fixture('reply.txt', 'hi'));
  await waitFor('the chip', async () => (await pending(annTab)) === 1);
  await annTab.page.click('[data-testid=thread-panel] [data-testid=send-button]');
  await waitFor('the reply card', async () =>
    (await fileCards(annTab, '[data-testid=thread-panel]')).includes('reply.txt'));
});

test('profile changes and avatars update live for teammates', async () => {
  const { ann, joe, general } = await createTeam();
  await post(ann, general, 'look at me');
  const [annTab, joeTab] = [await signIn(ann), await signIn(joe)];
  await joeTab.waitForMessage('look at me');
  const avatarIn = (scope) =>
    joeTab.page.$eval(`${scope} [data-user="${ann.id}"]`, (el) => ({
      avatar: el.dataset.avatar,
      loaded: Boolean(el.querySelector('img')?.naturalWidth),
    })).catch(() => ({}));
  const places = ['[data-testid=message-list]', '[data-testid=members]', 'header'];
  const everywhere = (check) => async () => (await Promise.all(places.map(avatarIn))).every(check);

  const openProfile = async () => {
    await annTab.page.bringToFront();
    await annTab.page.click('[data-testid=user-menu-button]');
    await annTab.click('Profile');
    await annTab.waitForElement('[data-testid=profile-dialog]');
  };

  await openProfile();
  await annTab.fill('[data-testid=profile-dialog] input[name=fullName]', 'Ann Archer');
  await annTab.fill('[data-testid=profile-dialog] textarea[name=status]', 'Shipping M6');
  await annTab.page.click('[data-testid=avatar-preset-rocket]');
  await annTab.click('Save profile');
  await waitFor('the preset everywhere', everywhere((a) => a.avatar === 'preset:rocket'));
  await joeTab.click(ann.username, 'members'); // opens the DM
  await joeTab.waitForText('Ann Archer');
  await joeTab.waitForText('Shipping M6');
  await joeTab.click('general');

  await openProfile();
  await annTab.chooseFiles('[data-testid=avatar-file-input]', fixture('me.png', PNG));
  await annTab.waitForElement('[data-testid=avatar-cropper]');
  await annTab.click('Save profile');
  await waitFor('the picture everywhere', everywhere((a) => a.avatar?.startsWith('/uploads/') && a.loaded));
  await annTab.reload();
  await waitFor('ann\'s own picture after reload', () =>
    imageLoaded(annTab, '[data-testid=user-menu-button] img'));
});

