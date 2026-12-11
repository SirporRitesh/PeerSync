// `text` with every occurrence of `query` marked
import React from 'react';
import { selfMention } from '../messages/tokens';

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default function Highlighted({ text, query }) {
  const parts = text.split(new RegExp(`(${escapeRegExp(query)})`, 'gi'));
  return parts.map((part, i) =>
    i % 2 ? <mark key={i} style={{ background: selfMention.bg, color: selfMention.fg, borderRadius: 3 }}>{part}</mark> : <React.Fragment key={i}>{part}</React.Fragment>
  );
}
