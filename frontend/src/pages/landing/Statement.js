// pages/landing/Statement.js — a pinned statement that reveals letter by letter as you scroll.
// Reports progress so the nav can pop its "Get started" pill in at 40%.
import React, { useEffect, useRef } from 'react';
import RevealText from './RevealText';
import useLetterReveal from './useLetterReveal';

const LINES = [
  [{ text: 'Messages land the instant ' }, { text: "they're sent.", hl: true }],
  [{ text: 'Threads keep side-talk tidy, reactions say it faster,' }],
  [{ text: "and presence shows who's around — all in one calm place." }],
];

const clamp01 = (x) => Math.min(1, Math.max(0, x));

export default function Statement({ onProgress }) {
  const sectionRef = useRef(null);
  const textRef = useRef(null);
  const paint = useLetterReveal(textRef, { spread: 0.16 });

  useEffect(() => {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    const update = () => {
      frame = 0;
      const section = sectionRef.current;
      if (!section) return;
      const vh = window.innerHeight;
      const { top, height } = section.getBoundingClientRect();
      // Starts as the section's top reaches 60% of the screen, completes near the end of the pin
      const p = reduceMotion ? 1 : clamp01((0.6 * vh - top) / (0.6 * vh + 0.85 * (height - vh)));
      // The text eases up into place as it starts to reveal
      const rise = 1 - clamp01((0.6 * vh - top) / (0.9 * vh));
      if (textRef.current) textRef.current.style.transform = reduceMotion ? 'none' : `translateY(${(0.2 * rise * rise * vh).toFixed(1)}px)`;
      paint(p);
      onProgress?.(p);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [paint, onProgress]);

  return (
    <section ref={sectionRef} id="how-it-works" className="relative" style={{ height: '220vh' }}>
      <div className="sticky top-0 flex h-screen items-center justify-center px-6">
        <p
          ref={textRef}
          className="m-0 max-w-[15em] text-center font-normal text-ink md:max-w-none"
          style={{ fontSize: 'clamp(22px, 2.8vw, 42px)', lineHeight: 1.16, letterSpacing: '-0.03em', willChange: 'transform' }}
        >
          <RevealText lines={LINES} />
        </p>
      </div>
    </section>
  );
}
