import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

import { readColour, rgba } from '../wall/SoftGlow';

/*
 * Every person's words are one lit curve of the piece (Adrian, 28 December
 * 2026: "The layers increase", "one of the many layers of this artwork", "found
 * in the contour of every curve"). The curves are the piece's own: its drawn
 * edges, read from its picture, so nothing is added to its shape. New words
 * loosen into grains of light, cross to the piece and settle along a curve
 * nobody has lit yet. Once settled nothing is redrawn.
 */

/** The picture is read at this width: fine enough for its curves, small enough for a phone. */
const READ_W = 260;
/** Grains in one person's curve. */
const CURVE = 240;
const FLIGHT_MS = 2600;
/** Only the stronger edges count as a curve. */
const STRONG = 0.8;
/** Where the picture is already this bright, light laid over it would only burn out, so no curve runs there. */
const BRIGHT = 205;

/** The eight ways on from a cell, in order round it, and the order they are tried in: straight on first. */
const ROUND: Array<[number, number]> = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const AHEAD = [0, 1, -1, 2, -2];

type Point = { u: number; v: number };

export interface LayerLightHandle {
  /** Carry these words from where they were written into the piece. Resolves when they have settled. */
  give: (words: string, from: DOMRect, id: string) => Promise<void>;
}

const hashOf = (id: string) => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** The piece's strongest edges, as a map of which cells of the small picture lie on a curve. */
function readCurves(img: HTMLImageElement): { on: Uint8Array; w: number; h: number; cells: number[] } | null {
  const w = READ_W;
  const h = Math.round((READ_W * img.naturalHeight) / img.naturalWidth);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx || !h) return null;
  ctx.drawImage(img, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < lum.length; i += 1) lum[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2];
  const edge = new Float32Array(w * h);
  // The frame is left out: a curve belongs to the drawing, not to the rectangle.
  const rim = Math.round(w * 0.085);
  for (let y = rim; y < h - rim; y += 1) {
    for (let x = rim; x < w - rim; x += 1) {
      const i = y * w + x;
      edge[i] = Math.abs(lum[i + 1] - lum[i - 1]) + Math.abs(lum[i + w] - lum[i - w]);
    }
  }
  const cut = [...edge].filter((e) => e > 0).sort((a, b) => a - b);
  const least = cut[Math.floor(cut.length * STRONG)] ?? Infinity;
  const on = new Uint8Array(w * h);
  const cells: number[] = [];
  edge.forEach((e, i) => { if (e >= least && lum[i] < BRIGHT) { on[i] = 1; cells.push(i); } });
  return cells.length ? { on, w, h, cells } : null;
}

/** One person's curve: from a place their words choose, along the edge as it runs. The same words always light the same curve. */
function curveFor(id: string, map: NonNullable<ReturnType<typeof readCurves>>): Point[] {
  const { on, w, h, cells } = map;
  const start = hashOf(id);
  let best: number[] = [];
  for (let tries = 0; tries < 24 && best.length < CURVE; tries += 1) {
    const first = cells[(start + tries * 7919) % cells.length];
    const seen = new Set([first]);
    const run = [first];
    // It keeps to the way it was going, so it follows a line instead of filling a patch; at an end it goes back to the last fork.
    const trail = [{ i: first, turn: start % 8 }];
    while (trail.length && run.length < CURVE) {
      const { i, turn } = trail[trail.length - 1];
      const step = AHEAD.map((d) => (turn + d + 8) % 8).find((d) => on[i + ROUND[d][0] + ROUND[d][1] * w] && !seen.has(i + ROUND[d][0] + ROUND[d][1] * w));
      if (step === undefined) { trail.pop(); continue; }
      const next = i + ROUND[step][0] + ROUND[step][1] * w;
      // The cells beside the line are taken with it, so it never doubles back along itself.
      seen.add(next);
      for (const d of [2, -2]) { const [dx, dy] = ROUND[(step + d + 8) % 8]; seen.add(next + dx + dy * w); }
      run.push(next);
      trail.push({ i: next, turn: step });
    }
    if (run.length > best.length) best = run;
  }
  return best.map((i) => ({ u: ((i % w) + 0.5) / w, v: (Math.floor(i / w) + 0.5) / h }));
}

/** Where grains of light lie in the words as they were written. */
function wordGrains(words: string, from: DOMRect, size: number, font: string): Array<{ x: number; y: number }> {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(from.width));
  c.height = Math.max(1, Math.round(from.height));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  ctx.font = `${size}px ${font}`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'white';
  const pad = size;
  let line = '';
  let y = pad;
  const put = () => { ctx.fillText(line, pad, y); y += size * 1.6; line = ''; };
  for (const word of words.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > c.width - pad * 2) { put(); line = word; } else line = next;
    if (y > c.height) break;
  }
  if (line) put();
  const px = ctx.getImageData(0, 0, c.width, c.height).data;
  const lit: Array<{ x: number; y: number }> = [];
  for (let i = 3, k = 0; i < px.length; i += 4, k += 1) if (px[i] > 120) lit.push({ x: k % c.width, y: Math.floor(k / c.width) });
  if (!lit.length) return [];
  return Array.from({ length: CURVE * 2 }, (_, k) => lit[Math.floor((k * lit.length) / (CURVE * 2))]);
}

const LayerLight = forwardRef<LayerLightHandle, {
  /** A same-origin picture of the piece. */
  src: string;
  /** The picture on the page the light settles on. */
  target: React.RefObject<HTMLImageElement | null>;
  /** One id per person's words already in the piece. */
  layers: string[];
  /** This person's own, which burns a little stronger so they can find it. */
  own: string | null;
  still: boolean;
}>(({ src, target, layers, own, still }, ref) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const map = useRef<ReturnType<typeof readCurves>>(null);
  const ids = useRef(layers);
  ids.current = layers;
  const mine = useRef(own);
  mine.current = own;
  const flying = useRef(0);

  /** The picture's box inside this canvas, in page pixels. */
  const place = () => {
    const c = canvas.current;
    const img = target.current;
    if (!c || !img) return null;
    const box = c.getBoundingClientRect();
    const at = img.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(box.width * dpr);
    const h = Math.round(box.height * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext('2d');
    if (!ctx || !w || !h) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, box, x: at.left - box.left, y: at.top - box.top, w: at.width, h: at.height };
  };

  const grain = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) => {
    ctx.globalAlpha = a;
    ctx.drawImage(sprite(), x - r, y - r, r * 2, r * 2);
  };
  const settle = (at: NonNullable<ReturnType<typeof place>>, id: string) => {
    if (!map.current) return;
    const r = Math.max(2, at.w * 0.012);
    for (const p of curveFor(id, map.current)) grain(at.ctx, at.x + p.u * at.w, at.y + p.v * at.h, id === mine.current ? r * 1.15 : r, id === mine.current ? 0.68 : 0.5);
  };
  const rest = (without?: string) => {
    const at = place();
    if (!at) return;
    at.ctx.clearRect(0, 0, at.box.width, at.box.height);
    at.ctx.globalCompositeOperation = 'lighter';
    for (const id of ids.current) if (id !== without) settle(at, id);
    at.ctx.globalAlpha = 1;
  };

  useEffect(() => {
    let gone = false;
    const img = new Image();
    img.onload = () => { if (!gone) { map.current = readCurves(img); if (!flying.current) rest(); } };
    img.src = src;
    const c = canvas.current;
    const watch = c && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (!flying.current) rest(); }) : null;
    if (c) watch?.observe(c);
    if (target.current) watch?.observe(target.current);
    return () => { gone = true; watch?.disconnect(); cancelAnimationFrame(flying.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);
  const key = `${own}|${layers.join('|')}`;
  useEffect(() => { if (!flying.current) rest(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [key]);

  useImperativeHandle(ref, () => ({
    give: (words, from, id) => new Promise<void>((done) => {
      const at = place();
      if (still || !at || !map.current) { done(); return; }
      const curve = curveFor(id, map.current);
      const style = getComputedStyle(document.documentElement);
      const grains = wordGrains(words, from, 18, style.getPropertyValue('--font-body') || 'serif');
      if (!curve.length || !grains.length) { done(); return; }
      // The grains leave from where the words stood, held to the page and not the screen, so a scroll does not tear them loose.
      const ox = from.left - at.box.left;
      const oy = from.top - at.box.top;
      const began = performance.now();
      const frame = (now: number) => {
        const t = (now - began) / FLIGHT_MS;
        rest(id);
        const here = place();
        if (!here || t >= 1) { flying.current = 0; done(); return; }
        here.ctx.globalCompositeOperation = 'lighter';
        const r = Math.max(2, here.w * 0.012);
        grains.forEach((g, k) => {
          const p = curve[k % curve.length];
          const wait = (k / grains.length) * 0.35;
          const f = Math.max(0, Math.min(1, (t - 0.08 - wait) / 0.55));
          const e = f * f * (3 - 2 * f);
          const sx = ox + g.x;
          const sy = oy + g.y;
          const tx = here.x + p.u * here.w;
          const ty = here.y + p.v * here.h;
          const lift = Math.sin(e * Math.PI) * (40 + (k % 13) * 5);
          const drift = Math.sin(e * Math.PI) * Math.sin(k * 1.7) * 26;
          grain(here.ctx, sx + (tx - sx) * e + drift, sy + (ty - sy) * e - lift, 2.2 + (r * 1.15 - 2.2) * e, f === 0 ? 0.6 : 0.7);
        });
        here.ctx.globalAlpha = 1;
        flying.current = requestAnimationFrame(frame);
      };
      flying.current = requestAnimationFrame(frame);
    }),
  }));

  return <canvas ref={canvas} className="v2-layer-light" aria-hidden="true" />;
});
LayerLight.displayName = 'LayerLight';

/** One soft grain in the globe's own light, a glow with no edge (G59), stamped many times. */
let stamp: HTMLCanvasElement | null = null;
function sprite(): HTMLCanvasElement {
  if (stamp) return stamp;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const colour = readColour('--color-v2-globe-glow', [240, 160, 80]);
  if (g) {
    const glow = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    for (let i = 0; i <= 8; i += 1) glow.addColorStop(i / 8, rgba(colour, Math.exp(-4 * (i / 8) ** 2) * (1 - i / 8)));
    g.fillStyle = glow;
    g.fillRect(0, 0, 32, 32);
  }
  stamp = c;
  return c;
}

export default LayerLight;
