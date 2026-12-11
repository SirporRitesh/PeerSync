// utils/uploads.js — files on local disk, one folder per file: uploads/<random id>/<original name>.
// The random id makes a URL unguessable; anyone who has the URL can open the file.
import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import env from '../config/env.js';
import HttpError from './httpError.js';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
export const MAX_FILES = 5;
const URL_PREFIX = '/uploads/';

const startsWith = (bytes, offset = 0) => (buffer) =>
  buffer.subarray(offset, offset + bytes.length).equals(Buffer.from(bytes, 'latin1'));

// The extension decides how a file is served, so its contents must match
const TYPES = {
  '.png': { mimeType: 'image/png', looksRight: startsWith('\x89PNG') },
  '.jpg': { mimeType: 'image/jpeg', looksRight: startsWith('\xff\xd8\xff') },
  '.jpeg': { mimeType: 'image/jpeg', looksRight: startsWith('\xff\xd8\xff') },
  '.gif': { mimeType: 'image/gif', looksRight: startsWith('GIF8') },
  '.webp': { mimeType: 'image/webp', looksRight: startsWith('WEBP', 8) },
  '.pdf': { mimeType: 'application/pdf', looksRight: startsWith('%PDF') },
  '.zip': { mimeType: 'application/zip', looksRight: startsWith('PK') },
  '.txt': { mimeType: 'text/plain', looksRight: (buffer) => !buffer.includes(0) },
};
export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.webp'];

// Held in memory until the request has been checked, so a refused request leaves nothing behind
const receive = (fileSize, files) => multer({ storage: multer.memoryStorage(), limits: { fileSize, files } });

const explain = (err, fileSize) => {
  if (!(err instanceof multer.MulterError)) return new HttpError(400, 'Could not read the upload');
  if (err.code === 'LIMIT_FILE_SIZE') {
    return new HttpError(413, `Files can be up to ${fileSize / 1024 / 1024} MB`);
  }
  return new HttpError(400, `You can attach up to ${MAX_FILES} files at once`);
};

// Middleware. Requests that aren't multipart pass straight through.
const parse = (handler, fileSize) => (req, res, next) =>
  handler(req, res, (err) => next(err ? explain(err, fileSize) : undefined));

export const attachmentUpload = parse(receive(MAX_FILE_BYTES, MAX_FILES).array('files'), MAX_FILE_BYTES);
export const avatarUpload = parse(receive(MAX_AVATAR_BYTES, 1).single('avatar'), MAX_AVATAR_BYTES);

const safeName = (originalName) => {
  // Browsers send UTF-8 names, which multer reads as latin1
  const name = Buffer.from(originalName, 'latin1').toString('utf8').split(/[\\/]/).pop();
  const ext = path.extname(name).toLowerCase();
  const stem = name
    .slice(0, name.length - ext.length)
    .replace(/[^\p{L}\p{N} ._()-]/gu, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^[. ]+/, '')
    .slice(0, 80)
    .trim();
  return { name: `${stem || 'file'}${ext}`, ext };
};

const check = (file, allowed) => {
  const { name, ext } = safeName(file.originalname);
  const type = allowed.includes(ext) && TYPES[ext];
  if (!type || !type.looksRight(file.buffer)) {
    throw new HttpError(400, `"${name}" is not a supported file. Use ${allowed.join(', ')}`);
  }
  return { name, mimeType: type.mimeType, size: file.size, buffer: file.buffer };
};

// Checks every file before writing any. Returns [{ url, name, mimeType, size }].
export const saveFiles = async (files = [], allowed = Object.keys(TYPES)) => {
  const checked = files.map((file) => check(file, allowed));
  return Promise.all(
    checked.map(async ({ buffer, ...file }) => {
      const id = randomUUID();
      await mkdir(path.join(env.uploadDir, id), { recursive: true });
      await writeFile(path.join(env.uploadDir, id, file.name), buffer);
      return { url: `${URL_PREFIX}${id}/${encodeURIComponent(file.name)}`, ...file };
    })
  );
};

// Best effort: a file that is already gone is not an error
export const removeFiles = (urls) =>
  Promise.all(
    urls
      .filter((url) => url?.startsWith(URL_PREFIX))
      .map((url) => url.slice(URL_PREFIX.length).split('/')[0])
      .filter((id) => /^[\w-]+$/.test(id))
      .map((id) =>
        rm(path.join(env.uploadDir, id), { recursive: true, force: true }).catch((err) =>
          console.error('[removeFiles]', err)
        )
      )
  );

// Images open in the browser; everything else downloads
export const serveUploads = express.static(env.uploadDir, {
  index: false,
  redirect: false,
  setHeaders: (res, filePath) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!IMAGE_EXTENSIONS.includes(path.extname(filePath).toLowerCase())) {
      res.setHeader('Content-Disposition', 'attachment');
    }
  },
});
