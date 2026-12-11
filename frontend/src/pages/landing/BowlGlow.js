// pages/landing/BowlGlow.js — the sky-cyan "bowl" glow behind the landing page.
// A 96×60 canvas, stretched to the viewport so the browser's upscaling makes it perfectly soft.
// The bowl deepens and widens as you scroll until the screen floods cyan (Halden's scroll table).
import React, { useEffect, useRef } from 'react';
import { tokens } from '../../theme/tokens';

const W = 96;
const H = 60;
const EDGE_POINTS = 48;
const ROUNDING = 0.25;
const STOP_AFTER_SCREENS = 1.8;

// q = scrollY / innerHeight → bowl shape
const KEYS = [0, 0.03, 0.08, 0.18, 0.4, 0.66, 0.87, 1.15, 1.43, 1.8];
const TIP = [0.3, 0.45, 0.65, 0.8, 0.95, 1.05, 1.05, 1.1, 1.3, 2.4];
const HALF = [0.34, 0.38, 0.38, 0.38, 0.38, 0.46, 0.66, 0.9, 1.6, 3.0];
const SOFT = [0.22, 0.26, 0.22, 0.22, 0.19, 0.16, 0.13, 0.1, 0.1, 0.1];

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const WHITE = [255, 255, 255];
const RIM = hex(tokens.landing.bowlRim);
const CORE = hex(tokens.landing.bowlCore);

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smoothstep = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

const sample = (table, q) => {
  if (q <= KEYS[0]) return table[0];
  for (let i = 1; i < KEYS.length; i += 1) {
    if (q <= KEYS[i]) return lerp(table[i - 1], table[i], (q - KEYS[i - 1]) / (KEYS[i] - KEYS[i - 1]));
  }
  return table[table.length - 1];
};

// Distance from point p to segment ab
const segmentDistance = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy || 1e-9;
  const t = clamp01(((px - ax) * dx + (py - ay) * dy) / len);
  const ex = px - (ax + t * dx);
  const ey = py - (ay + t * dy);
  return Math.sqrt(ex * ex + ey * ey);
};

const draw = (ctx, image, { tip, half, soft }, aspect) => {
  const { data } = image;
  if (tip <= 0.001) {
    data.fill(255);
    ctx.putImageData(image, 0, 0);
    return;
  }
  const edgeX = new Float32Array(EDGE_POINTS);
  const edgeY = new Float32Array(EDGE_POINTS);
  for (let i = 0; i < EDGE_POINTS; i += 1) {
    const yy = lerp(-0.3, tip, i / (EDGE_POINTS - 1));
    edgeX[i] = half * aspect * Math.pow(Math.max(0, 1 - yy / tip), 0.72);
    edgeY[i] = yy;
  }
  for (let y = 0; y < H; y += 1) {
    const py = (y + 0.5) / H;
    for (let x = 0; x < W; x += 1) {
      const px = Math.abs((x + 0.5) / W - 0.5) * aspect;
      let d = Infinity;
      for (let i = 1; i < EDGE_POINTS; i += 1) {
        const s = segmentDistance(px, py, edgeX[i - 1], edgeY[i - 1], edgeX[i], edgeY[i]);
        if (s < d) d = s;
      }
      const inside = py < tip && px < half * aspect * Math.pow(1 - py / tip, 0.72);
      const sd = (inside ? -d : d) - ROUNDING;
      const g = 1 - smoothstep((sd + soft) / (2 * soft));
      let from;
      let to;
      let t;
      if (g < 0.38) {
        from = WHITE;
        to = RIM;
        t = smoothstep(g / 0.38);
      } else {
        from = RIM;
        to = CORE;
        t = smoothstep((g - 0.38) / 0.62);
      }
      const o = (y * W + x) * 4;
      data[o] = lerp(from[0], to[0], t);
      data[o + 1] = lerp(from[1], to[1], t);
      data[o + 2] = lerp(from[2], to[2], t);
      data[o + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
};

export default function BowlGlow() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(W, H);
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const targetsAt = (q) => ({ tip: sample(TIP, q), half: sample(HALF, q), soft: sample(SOFT, q) });
    const screens = () => window.scrollY / window.innerHeight;
    const aspect = () => window.innerWidth / window.innerHeight;

    if (reduceMotion) {
      // No intro, drift or inertia: the bowl simply follows the scroll position
      const paintStill = () => draw(ctx, image, targetsAt(screens()), aspect());
      paintStill();
      window.addEventListener('scroll', paintStill, { passive: true });
      window.addEventListener('resize', paintStill);
      return () => {
        window.removeEventListener('scroll', paintStill);
        window.removeEventListener('resize', paintStill);
      };
    }

    const start = performance.now();
    const INTRO_DELAY = 250;
    const INTRO_MS = 1050;
    const hidden = { tip: -0.3, half: 0.3, soft: 0.1 };
    let cur = { ...hidden };
    let settled = false;
    let frame = 0;

    const tick = (now) => {
      frame = 0;
      const elapsed = now - start;
      const target = targetsAt(screens());
      if (elapsed < INTRO_DELAY + INTRO_MS) {
        // The glow drops in from the top edge, then blooms into the bowl
        const k = smoothstep((elapsed - INTRO_DELAY) / INTRO_MS);
        cur = { tip: lerp(hidden.tip, target.tip, k), half: lerp(hidden.half, target.half, k), soft: lerp(hidden.soft, target.soft, k) };
      } else {
        cur = {
          tip: cur.tip + (target.tip - cur.tip) * 0.12,
          half: cur.half + (target.half - cur.half) * 0.12,
          soft: cur.soft + (target.soft - cur.soft) * 0.12,
        };
      }
      const drift = {
        tip: cur.tip + Math.sin(now * 0.00033 + 1.3) * 0.02,
        half: cur.half + Math.sin(now * 0.0005) * 0.015,
        soft: cur.soft,
      };
      draw(ctx, image, drift, aspect());
      settled = Math.abs(target.tip - cur.tip) + Math.abs(target.half - cur.half) + Math.abs(target.soft - cur.soft) < 0.002;
      schedule();
    };

    // Run only while the page is visible, and stop once the glow has caught up past the full flood
    const schedule = () => {
      if (frame || document.hidden || (settled && screens() > STOP_AFTER_SCREENS + 0.2)) return;
      frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      settled = false;
      schedule();
    };

    schedule();
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 bg-white">
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full" />
    </div>
  );
}
