// utils/files.js — what can be attached, and how files are addressed. Mirrors Backend/utils/uploads.js.
import { API_ORIGIN } from '../config';

export const MAX_FILES = 5;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPES = ['.png', '.jpg', '.jpeg', '.gif', '.webp'];
export const ALLOWED_TYPES = [...IMAGE_TYPES, '.pdf', '.txt', '.zip'];

export const fileUrl = (url) => `${API_ORIGIN}${url}`;
export const extensionOf = (name) => name.slice(name.lastIndexOf('.')).toLowerCase();
export const isImage = (attachment) => attachment.mimeType?.startsWith('image/');

export const formatSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

// A line of text standing for a message that may be only files
export const previewOf = (message) =>
  message?.content || (message?.attachments?.length ? `📎 ${message.attachments[0].name}` : '');
