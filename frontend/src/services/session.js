// src/services/session.js — who is signed in, tracked per tab.
//
// sessionStorage belongs to one tab and survives a refresh, so two accounts can be open side by
// side. localStorage holds the most recent sign-in, which newly opened tabs start from.
const TOKEN_KEY = 'token';
const USER_KEY = 'userDetails';
const LOGOUT_KEY = 'peersync-logout';

const read = (storage) => ({
  token: storage.getItem(TOKEN_KEY),
  user: JSON.parse(storage.getItem(USER_KEY) || 'null'),
});
const write = (storage, { token, user }) => {
  storage.setItem(TOKEN_KEY, token);
  storage.setItem(USER_KEY, JSON.stringify(user));
};
const clear = (storage) => {
  storage.removeItem(TOKEN_KEY);
  storage.removeItem(USER_KEY);
};

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);

// Called once when the tab loads. Returns { token, user }, with a null token if signed out.
export const restoreSession = () => {
  if (!getToken() && localStorage.getItem(TOKEN_KEY)) write(sessionStorage, read(localStorage));
  return read(sessionStorage);
};

export const saveSession = (session) => {
  write(sessionStorage, session);
  write(localStorage, session);
};

// Leaves localStorage alone if another account has signed in since.
export const clearSession = () => {
  if (localStorage.getItem(TOKEN_KEY) === getToken()) clear(localStorage);
  clear(sessionStorage);
};

// Signing out applies to every tab using the same account, but not to other accounts.
export const announceLogout = (userId) =>
  localStorage.setItem(LOGOUT_KEY, JSON.stringify({ userId, at: Date.now() }));

export const onLogoutElsewhere = (callback) => {
  const listener = (event) => {
    if (event.key === LOGOUT_KEY && event.newValue) callback(JSON.parse(event.newValue).userId);
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
};
