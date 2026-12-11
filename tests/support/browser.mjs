// tests/support/browser.mjs — drives the real UI in an installed copy of Chrome.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { API_URL, sleep, waitFor, WEB_URL } from './api.mjs';

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

let web;
let chrome;
const pageErrors = [];

export const startBrowser = async () => {
  const executablePath = CHROME_PATHS.find(existsSync);
  if (!executablePath) throw new Error('Chrome not found. Set CHROME_PATH to its location.');

  let output = '';
  web = spawn(
    process.execPath,
    [fileURLToPath(new URL('../../node_modules/react-scripts/scripts/start.js', import.meta.url))],
    {
      cwd: fileURLToPath(new URL('../../frontend', import.meta.url)),
      env: { ...process.env, PORT: '3099', BROWSER: 'none', REACT_APP_API_URL: API_URL },
    }
  );
  web.stdout.on('data', (data) => { output += data; });
  web.stderr.on('data', (data) => { output += data; });
  await waitFor('the frontend to compile', () => /compiled/i.test(output), 180000);
  chrome = await puppeteer.launch({
    executablePath,
    headless: true,
    defaultViewport: { width: 1200, height: 800 },
  });
};

export const stopBrowser = async () => {
  await chrome?.close();
  web?.kill();
};

export const closeProfiles = () =>
  Promise.all(chrome.browserContexts().filter((c) => c !== chrome.defaultBrowserContext()).map((c) => c.close()));

export const takePageErrors = () => pageErrors.splice(0);

// Separate cookies and storage, like an incognito window
export const newProfile = () => chrome.createBrowserContext();

// Runs in the page before the app: records desktop notifications and lets tests hide the tab
const instrumentPage = () => {
  window.notifications = [];
  window.Notification = class {
    static permission = 'granted';

    constructor(title, { body }) {
      window.notifications.push({ title, body, click: () => this.onclick() });
    }

    close() {}
  };
  let visibility = 'visible';
  Object.defineProperty(document, 'visibilityState', { get: () => visibility });
  window.setVisibility = (value) => {
    visibility = value;
    document.dispatchEvent(new Event('visibilitychange'));
  };
};

// Rows, menu items and buttons are found by their first line of text
const CLICKABLE = 'button, [role=menuitem], [role=button]';
const ROOTS = {
  anywhere: 'body',
  members: '[data-testid=members]',
  directs: '[data-testid=direct-messages]',
};
const INPUT = 'textarea:not([aria-hidden])';

// One browser tab with helpers for the things a user does and sees
export class Tab {
  static async open(profile, path = '/login') {
    const page = await profile.newPage();
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('dialog', (dialog) => dialog.accept());
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]); // the OS setting must not change results
    await page.evaluateOnNewDocument(instrumentPage);
    await page.goto(WEB_URL + path);
    return new Tab(page);
  }

  constructor(page) {
    this.page = page;
  }

  // --- Actions ---
  async fill(selector, text) {
    await this.page.bringToFront();
    await this.waitForElement(selector);
    await this.page.click(selector);
    await this.page.keyboard.down('Control');
    await this.page.keyboard.press('a');
    await this.page.keyboard.up('Control');
    await this.page.keyboard.type(text);
  }

  async login({ email }, password) {
    await this.fill('input[type=password]', password);
    await this.fill('input[name=email], input[type=email]', email);
    await this.page.keyboard.press('Enter');
    await this.waitUntilLoaded();
  }

  waitUntilLoaded() {
    return this.waitForElement('#workspace-switcher-button:not([disabled])');
  }

  async reload() {
    await this.page.reload();
    await this.waitUntilLoaded();
  }

  // Clicks inside the page, because real clicks hang in a background tab
  async click(label, where = 'anywhere') {
    await waitFor(`"${label}" to click`, () =>
      this.page.evaluate(
        (root, selector, text) => {
          // Sidebar rows start with an avatar, so go by their label when they have one
          const matches = [...document.querySelector(root).querySelectorAll(selector)].filter((el) => {
            const label = el.querySelector('.MuiListItemText-primary') || el;
            return label.innerText.split('\n')[0].trim().toLowerCase() === text.toLowerCase();
          });
          matches.at(-1)?.click(); // the last one is in the topmost dialog or menu
          return matches.length > 0;
        },
        ROOTS[where],
        CLICKABLE,
        label
      )
    );
  }

  async openMenu(item) {
    await this.page.evaluate(() => document.querySelector('#workspace-switcher-button').click());
    await this.waitForElement('#workspace-menu');
    await sleep(300); // opening animation
    if (item) await this.click(item);
    await sleep(300);
  }

  async type(text) {
    await this.page.bringToFront();
    await this.waitForElement(`${INPUT}:not([disabled])`);
    await this.page.click(INPUT);
    await this.page.keyboard.type(text);
  }

  async send(text) {
    await this.type(text);
    await this.page.keyboard.press('Enter');
    await this.waitForMessage(text);
  }

  // Clicks a button (by aria-label) on a message. `where` is 'channel' or 'thread'.
  async messageButton(text, label, where = 'channel') {
    await waitFor(`"${label}" on "${text}"`, () =>
      this.page.evaluate(
        (content, name, scope) => {
          const rows = scope === 'thread'
            ? document.querySelectorAll('[data-testid=thread-panel] [data-message-id]')
            : document.querySelectorAll('[id^=message-]');
          const row = [...rows].find((el) => el.querySelector('p')?.innerText.includes(content));
          const button = row?.querySelector(`[aria-label="${name}"]`);
          button?.click();
          return Boolean(button);
        },
        text,
        label,
        where
      )
    );
  }

  async messageAction(text, action) {
    await this.messageButton(text, 'More actions');
    await waitFor(`the "${action}" menu item`, () =>
      this.page.evaluate((label) => {
        const item = [...document.querySelectorAll('[role=menuitem]')].find((el) =>
          el.innerText.trim().toLowerCase().startsWith(label)
        );
        item?.click();
        return Boolean(item);
      }, action.toLowerCase())
    );
    await sleep(300);
  }

  setVisibility(value) {
    return this.page.evaluate((v) => window.setVisibility(v), value);
  }

  // --- What's on screen ---
  // Puppeteer's waitForSelector depends on animation frames, which stop in a background tab
  waitForElement(selector) {
    return waitFor(selector, () => this.page.$(selector), 20000);
  }

  text() {
    return this.page.evaluate(() => document.body.innerText);
  }

  waitForText(text, timeout) {
    return waitFor(`"${text}" on the page`, async () => (await this.text()).includes(text), timeout);
  }

  threadMessages() {
    return this.page.$$eval('[data-testid=thread-panel] [data-message-id] p', (els) => els.map((el) => el.innerText));
  }

  // Types into the thread panel's reply box
  async typeInThread(text) {
    const box = '[data-testid=thread-panel] textarea:not([aria-hidden]):not([disabled])';
    await this.waitForElement(box);
    await this.page.click(box);
    await this.page.keyboard.type(text);
  }

  // Reaction pills on a message: [{ emoji, count, mine }]
  reactions(text) {
    return this.page.evaluate((content) => {
      const row = [...document.querySelectorAll('[id^=message-]')].find((el) => el.querySelector('p')?.innerText.includes(content));
      return [...(row?.querySelectorAll('[data-testid=reactions] [aria-pressed]') || [])].map((el) => {
        const [emoji, count] = el.getAttribute('aria-label').split(' ');
        return { emoji, count: Number(count), mine: el.getAttribute('aria-pressed') === 'true' };
      });
    }, text);
  }

  messages() {
    return this.page.$$eval('[id^=message-] p', (els) => els.map((el) => el.innerText));
  }

  waitForMessage(text, timeout) {
    return waitFor(`message "${text}"`, async () => (await this.messages()).includes(text), timeout);
  }

  workspace() {
    return this.page.$eval('#workspace-switcher-button', (el) => el.innerText.trim());
  }

  title() {
    return this.page.$eval('[data-testid=conversation-title]', (el) => el.innerText.split('\n')[0].trim());
  }

  inputValue() {
    return this.page.$eval(INPUT, (el) => el.value);
  }

  inputHasFocus() {
    return this.page.evaluate(() => document.activeElement.tagName === 'TEXTAREA');
  }

  // Details of a sidebar row or menu item: { exists, badge, online }
  row(label, where = 'anywhere') {
    return this.page.evaluate(
      (root, selector, text) => {
        const el = [...document.querySelector(root).querySelectorAll(selector)].find(
          (candidate) =>
            (candidate.querySelector('.MuiListItemText-primary') || candidate).innerText.split('\n')[0].trim() === text
        );
        const badge = el?.querySelector('.MuiBadge-badge:not(.MuiBadge-invisible)');
        const dot = el?.querySelector('[role=img]');
        return {
          exists: Boolean(el),
          badge: badge ? Number(badge.innerText) : 0,
          online: dot ? dot.getAttribute('aria-label') === 'Online' : null,
        };
      },
      ROOTS[where],
      CLICKABLE,
      label
    );
  }

  waitForBadge(label, count, where) {
    return waitFor(`badge ${count} on "${label}"`, async () => (await this.row(label, where)).badge === count);
  }

  waitForPresence(username, online) {
    return waitFor(`${username} ${online ? 'online' : 'offline'}`, async () =>
      (await this.row(username, 'members')).online === online);
  }

  bellCount() {
    return this.page.$eval('button[aria-label^=Mentions]', (el) => {
      const badge = el.querySelector('.MuiBadge-badge:not(.MuiBadge-invisible)');
      return badge ? Number(badge.innerText) : 0;
    });
  }

  // The typing text, but only if a person could actually read it
  visibleTyping() {
    return this.page.$eval('[data-testid=typing-indicator]', (el) => {
      const { height, bottom } = el.getBoundingClientRect();
      return height >= el.scrollHeight && bottom <= window.innerHeight ? el.innerText : '';
    });
  }

  // Whether a message is inside the visible part of the list and highlighted
  isHighlighted(text) {
    return this.page.evaluate((content) => {
      const el = [...document.querySelectorAll('[id^=message-]')].find((m) => m.innerText.includes(content));
      if (!el) return false;
      const { top, bottom } = el.getBoundingClientRect();
      // The highlight colour comes from the theme's --ps-highlight token
      const flat = (value) => value.replace(/\s/g, '');
      const highlight = getComputedStyle(document.documentElement).getPropertyValue('--ps-highlight');
      return top > 50 && bottom < window.innerHeight && flat(getComputedStyle(el).backgroundColor) === flat(highlight);
    }, text);
  }

  // Picks files in a file input, as the system's file chooser would
  async chooseFiles(selector, ...paths) {
    const input = await this.waitForElement(selector);
    await input.uploadFile(...paths);
  }

  // Pastes or drops a made-up file onto the message box
  giveFile(how, name, type, text) {
    return this.page.evaluate(
      (method, fileName, mimeType, content, selector) => {
        const data = new DataTransfer();
        data.items.add(new File([content], fileName, { type: mimeType }));
        const target = document.querySelector(selector);
        const event = method === 'paste'
          ? new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
          : new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true });
        target.dispatchEvent(event);
      },
      how, name, type, text, INPUT
    );
  }

  notifications() {
    return this.page.evaluate(() => window.notifications.map(({ title, body }) => ({ title, body })));
  }
}
