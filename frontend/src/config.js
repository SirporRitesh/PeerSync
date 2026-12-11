// src/config.js — backend URLs, overridable via frontend/.env (REACT_APP_* vars are baked in at build time).
// A production build is served by the backend itself, so by default it talks to its own origin.
const DEFAULT_ORIGIN = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5000';
export const API_ORIGIN = (process.env.REACT_APP_API_URL || DEFAULT_ORIGIN).replace(/\/+$/, '');

export const API_BASE_URL = `${API_ORIGIN}/api`;
export const SOCKET_URL = (process.env.REACT_APP_SOCKET_URL || API_ORIGIN).replace(/\/+$/, '');
