// components/messages/mentions.js — finding @username mentions, matching the server's rules
// (whole names only; "someone@name" is an email address).
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Splits text into [{ text }] and [{ mention: username }] parts
export const splitMentions = (content, usernames) => {
  if (!content.includes('@') || !usernames.length) return [{ text: content }];
  const names = [...usernames].sort((a, b) => b.length - a.length).map(escapeRegExp).join('|');
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])@(${names})(?![\\p{L}\\p{N}_])`, 'giu');
  const parts = [];
  let last = 0;
  for (const match of content.matchAll(pattern)) {
    if (match.index > last) parts.push({ text: content.slice(last, match.index) });
    parts.push({ mention: match[1].toLowerCase() });
    last = match.index + match[0].length;
  }
  if (last < content.length) parts.push({ text: content.slice(last) });
  return parts;
};

// The "@partial" being typed just before the caret, or null
export const mentionQueryAt = (text, caret) => {
  const match = /(?:^|\s)@([\p{L}\p{N}._-]{0,30})$/u.exec(text.slice(0, caret));
  return match ? { query: match[1], start: caret - match[1].length - 1 } : null;
};

export const filterMembers = (members, query, limit = 6) => {
  const q = query.toLowerCase();
  const score = ({ username, fullName }) => {
    if (username.startsWith(q)) return 0;
    if (fullName.toLowerCase().split(' ').some((part) => part.startsWith(q))) return 1;
    if (username.includes(q)) return 2;
    return 3;
  };
  return members
    .map((member) => ({ member, rank: score(member) }))
    .filter(({ rank }) => rank < 3)
    .sort((a, b) => a.rank - b.rank || a.member.username.localeCompare(b.member.username))
    .slice(0, limit)
    .map(({ member }) => member);
};
