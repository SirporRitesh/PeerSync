// utils/profile.js — the public face of a user, as other people see it.

// Selected wherever a user is sent to clients. `updatedAt` lets a client tell which copy is newer.
export const PROFILE_FIELDS = 'username fullName status avatar updatedAt';

// Must match the presets in frontend/src/components/avatarPresets.js
export const AVATAR_PRESETS = ['fox', 'owl', 'whale', 'cactus', 'rocket', 'comet', 'koala', 'wave'];

export const toProfile = ({ _id, username, fullName, status, avatar, updatedAt }) => ({
  _id,
  username,
  fullName,
  status: status || '',
  avatar: avatar || '',
  updatedAt,
});
