// src/config.js — backend URLs, overridable via frontend/.env (REACT_APP_* vars are baked in at build time).
export const API_ORIGIN = (process.env.REACT_APP_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

export const API_BASE_URL = `${API_ORIGIN}/api`;
export const SOCKET_URL = (process.env.REACT_APP_SOCKET_URL || API_ORIGIN).replace(/\/+$/, '');
