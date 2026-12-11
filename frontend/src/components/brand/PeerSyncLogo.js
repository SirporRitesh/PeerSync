// components/brand/PeerSyncLogo.js — the PeerSync mark: a geometric "P" whose bowl is a speech
// bubble, with a second peer node beside it. Colour (gradient tile) or mono (currentColor).
import React, { useId } from 'react';

export default function PeerSyncLogo({ size = 22, withWordmark = false, variant = 'color', wordmarkColor = 'currentColor', className, style }) {
  const gradientId = `ps-logo-${useId().replace(/:/g, '')}`;
  const mono = variant === 'mono';
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.42, ...style }}>
      <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label="PeerSync" style={{ flexShrink: 0 }}>
        {!mono && (
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#5B7CF0" />
              <stop offset="1" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
        )}
        <rect width="32" height="32" rx="9" fill={mono ? 'currentColor' : `url(#${gradientId})`} />
        {/* the P: a stem and a speech-bubble bowl */}
        <path
          d="M10.5 25V8.5h6.25a5.25 5.25 0 0 1 0 10.5H13"
          fill="none"
          stroke={mono ? 'var(--ps-logo-ink, #fff)' : '#FFFFFF'}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* the peer: a second node, in sync */}
        <circle cx="22.5" cy="23" r="2.6" fill={mono ? 'var(--ps-logo-ink, #fff)' : '#E0F2FE'} />
      </svg>
      {withWordmark && (
        <span
          style={{
            fontFamily: '"Plus Jakarta Sans Variable", system-ui, sans-serif',
            fontWeight: 700,
            fontSize: size * 0.8,
            letterSpacing: '-0.03em',
            color: wordmarkColor,
            lineHeight: 1,
          }}
        >
          PeerSync
        </span>
      )}
    </span>
  );
}
