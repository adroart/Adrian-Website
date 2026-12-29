import React, { useEffect, useRef } from 'react';

import { useReducedMotion } from '../foundation/useReducedMotion';

/*
 * A light that is only glow, never a ball (Adrian, 22 December 2026: "the
 * lights that you have, they look like a ball. They're supposed to look more
 * like a glow"). No disc and no edge anywhere: light falls off smoothly from a
 * warm heart, in the globe's own light colours (--color-v2-globe-*), the way
 * the lit Earth's lights do. It breathes and flickers a little, like a flame
 * seen through paper, never a pulse. `level` (0 to 1) is how much it has been
 * given: it reaches further and burns warmer. With reduced motion it is still.
 */

type RGB = [number, number, number];

export function readColour(name: string, fallback: RGB): RGB {
  if (typeof document === 'undefined') return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim().replace('#', '');
  if (raw.length !== 6) return fallback;
  return [0, 2, 4].map((i) => parseInt(raw.slice(i, i + 2), 16)) as RGB;
}

export const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, a).toFixed(4)})`;

/** Smooth wandering noise, 0 to 1, from a few slow sines: the flicker. */
const wander = (t: number, seed: number) =>
  0.5 + 0.22 * Math.sin(t * 1.3 + seed) + 0.16 * Math.sin(t * 2.9 + seed * 2.1) + 0.12 * Math.sin(t * 5.7 + seed * 3.7);

/** A falloff with no edge: alpha at radius share x of a light of `reach`. */
function stops(g: CanvasGradient, colour: RGB, peak: number, sharp: number) {
  for (let i = 0; i <= 12; i += 1) {
    const x = i / 12;
    g.addColorStop(x, rgba(colour, peak * Math.exp(-sharp * x * x) * (1 - x)));
  }
}

const SoftGlow: React.FC<{
  /** 0 to 1: how much it has been given */
  level?: number;
  className?: string;
  /** motes drifting up through it */
  motes?: boolean;
}> = ({ level = 0.6, className = '', motes = true }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const amount = useRef(level);
  amount.current = level;
  const shown = useRef(level);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = canvas.current;
    if (!el) return undefined;
    const ctx = el.getContext('2d');
    if (!ctx) return undefined;
    const light = readColour('--color-v2-globe-light', [255, 233, 196]);
    const glow = readColour('--color-v2-globe-glow', [240, 160, 80]);
    const deep = readColour('--color-v2-globe-land', [124, 74, 39]);
    type Mote = { a: number; r: number; v: number; life: number; size: number };
    const flock: Mote[] = [];
    let raf = 0;
    let w = 0;
    let h = 0;
    const fit = () => {
      const box = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = box.width;
      h = box.height;
      el.width = Math.max(1, Math.round(w * dpr));
      el.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    observer?.observe(el);

    const paint = (ms: number) => {
      const t = ms / 1000;
      // The light eases toward what it has been given; it never jumps.
      shown.current = reduced ? amount.current : shown.current + (amount.current - shown.current) * 0.06;
      const n = Math.max(0, Math.min(1, shown.current));
      const flick = reduced ? 0.5 : wander(t, 1.7);
      const breathe = reduced ? 0 : Math.sin(t * 0.9) * 0.5 + 0.5;
      const cx = w / 2;
      const cy = h / 2;
      const room = Math.min(w, h) / 2;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      // The wide warmth it casts on the dark around it.
      const wide = room * (0.62 + 0.38 * n) * (0.97 + 0.03 * breathe);
      const g1 = ctx.createRadialGradient(cx, cy, 0, cx, cy, wide);
      stops(g1, deep, 0.32 + 0.3 * n, 2.2);
      ctx.fillStyle = g1;
      ctx.fillRect(cx - wide, cy - wide, wide * 2, wide * 2);

      // The flame's colour, a little off centre as it moves.
      const mid = room * (0.34 + 0.26 * n) * (0.94 + 0.08 * flick);
      const ox = reduced ? 0 : (wander(t * 0.7, 4.2) - 0.5) * room * 0.03;
      const oy = reduced ? 0 : (wander(t * 0.6, 8.1) - 0.5) * room * 0.03 - room * 0.01;
      const g2 = ctx.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, mid);
      stops(g2, glow, 0.36 + 0.34 * n, 3.4);
      ctx.fillStyle = g2;
      ctx.fillRect(cx + ox - mid, cy + oy - mid, mid * 2, mid * 2);

      // Its heart: bright, small, and still with no edge.
      const heart = room * (0.1 + 0.1 * n) * (0.9 + 0.2 * flick);
      const g3 = ctx.createRadialGradient(cx + ox * 0.5, cy + oy * 0.5, 0, cx + ox * 0.5, cy + oy * 0.5, heart);
      stops(g3, light, 0.55 + 0.4 * n, 4.5);
      ctx.fillStyle = g3;
      ctx.fillRect(cx - heart * 1.2, cy - heart * 1.2, heart * 2.4, heart * 2.4);

      // Motes of light rising through it, each a tiny glow, never a dot.
      if (motes && !reduced) {
        if (Math.random() < 0.15 + 0.6 * n) {
          flock.push({ a: Math.random() * Math.PI * 2, r: Math.random() * mid * 0.8, v: 0.25 + Math.random() * 0.6, life: 1, size: 2 + Math.random() * 4 });
        }
        for (let i = flock.length - 1; i >= 0; i -= 1) {
          const m = flock[i];
          m.life -= 0.005 + 0.004 * Math.random();
          if (m.life <= 0) { flock.splice(i, 1); continue; }
          const x = cx + Math.cos(m.a) * m.r + Math.sin(t * 1.4 + m.a * 3) * 3;
          const y = cy + Math.sin(m.a) * m.r * 0.5 - (1 - m.life) * room * 0.9 * m.v;
          const s = m.size * (0.6 + 0.4 * m.life);
          const gm = ctx.createRadialGradient(x, y, 0, x, y, s * 3);
          stops(gm, light, 0.5 * m.life * Math.min(1, (1 - m.life) * 6), 3);
          ctx.fillStyle = gm;
          ctx.fillRect(x - s * 3, y - s * 3, s * 6, s * 6);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      if (!reduced) raf = requestAnimationFrame(paint);
    };
    raf = requestAnimationFrame(paint);
    return () => { cancelAnimationFrame(raf); observer?.disconnect(); };
  // With reduced motion it paints one frame, again whenever the level changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, motes, reduced ? level : 0]);

  return <canvas ref={canvas} className={`v2-soft-glow ${className}`} aria-hidden="true" />;
};

export default SoftGlow;
