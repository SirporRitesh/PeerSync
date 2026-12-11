// pages/landing/RevealText.js — renders lines of text as per-character spans for useLetterReveal.
// Words never break mid-word; segments marked { hl: true } finish in the highlight colour.
import React from 'react';

export default function RevealText({ lines }) {
  return lines.map((segments, lineIndex) => (
    <React.Fragment key={lineIndex}>
      {lineIndex > 0 && (
        <>
          <br className="hidden md:inline" />{' '}
        </>
      )}
      {segments.map(({ text, hl }, segIndex) =>
        text.split(/(\s+)/).map((word, wordIndex) =>
          /^\s+$/.test(word) || !word ? (
            word
          ) : (
            <span key={`${segIndex}-${wordIndex}`} className="inline-block whitespace-nowrap">
              {[...word].map((ch, i) => (
                <span key={i} data-ch="" data-hl={hl ? '' : undefined} style={{ color: 'transparent' }}>
                  {ch}
                </span>
              ))}
            </span>
          )
        )
      )}
    </React.Fragment>
  ));
}
