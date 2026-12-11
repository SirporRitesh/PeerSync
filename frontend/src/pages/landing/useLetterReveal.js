// pages/landing/useLetterReveal.js — Halden's per-letter reveal: invisible → blurred ghost → accent → final.
// Characters are rendered as <span data-ch> (see RevealText); paint(p) colours them for progress p ∈ [0, 1].
import { useCallback } from 'react';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export default function useLetterReveal(ref, { spread = 0.16, final = '#0B1D3A', accent = '#3F7CFF', ghost = '#FFFFFF', highlight = '#5B7CF0' }) {
  return useCallback(
    (p) => {
      const chars = ref.current?.querySelectorAll('[data-ch]');
      if (!chars?.length) return;
      const [cFinal, cAccent, cGhost, cHighlight] = [final, accent, ghost, highlight].map(rgb);
      const n = chars.length;
      chars.forEach((el, i) => {
        const t = clamp01((p * (1 + spread) - i / n) / spread);
        const end = 'hl' in el.dataset ? cHighlight : cFinal;
        let color;
        let opacity = 1;
        let blur = 0;
        if (t < 0.35) {
          opacity = t / 0.35;
          blur = 8 - (8 - 1.5) * (t / 0.35);
          color = cGhost;
        } else if (t < 0.7) {
          const k = (t - 0.35) / 0.35;
          blur = 1.5 * (1 - k);
          color = mix(cGhost, cAccent, k);
        } else {
          color = mix(cAccent, end, (t - 0.7) / 0.3);
        }
        el.style.color = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${opacity.toFixed(3)})`;
        el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
      });
    },
    [ref, spread, final, accent, ghost, highlight]
  );
}
