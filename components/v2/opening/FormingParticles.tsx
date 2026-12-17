import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

/** How many grains the piece is drawn from: enough to read as the piece, few enough for a phone. */
const GRAINS = 7000;
/** Fewer on small screens, which also spares a phone's battery while it turns. */
const GRAINS_SMALL = 3800;
/** The widest a grain may wait before it starts to travel, so the piece gathers in a wave, not all at once. */
const SPREAD = 0.4;

interface Grain {
  u: number;
  v: number;
  sx: number;
  sy: number;
  delay: number;
  colour: string;
}

export interface FormingHandle {
  /** 0: the grains are scattered and faint (formless). 1: every grain sits where the piece is (form). */
  set: (t: number) => void;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * The piece forming out of particles (Adrian, 16 December 2026, R21: "it
 * should be like particles that starts forming into the art piece"). Grains
 * take their colour from the piece's own cut-out, start scattered across the
 * screen and travel to their place in the piece as `set` moves from 0 to 1.
 * The real photograph then takes over (the caller fades it in). While it is
 * still forming it keeps turning (R24: "can it be spinning on top of the video
 * and on top of the whole site"); once formed it stops drawing.
 */
const FormingParticles = forwardRef<FormingHandle, {
  /** A same-origin picture of the piece to take the grains' colours from (its cut-out). */
  src: string;
  /** The element the piece is shown in; the grains land on its picture. */
  target: React.RefObject<HTMLElement | null>;
  className?: string;
}>(({ src, target, className = '' }, ref) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const grains = useRef<{ list: Grain[]; aspect: number; cols: number } | null>(null);
  const last = useRef(0);
  const loop = useRef(0);
  const born = useRef(typeof performance === 'undefined' ? 0 : performance.now());

  // R24: while the piece is still forming it keeps turning, even when the page is still.
  const spin = () => {
    loop.current = 0;
    paint(last.current);
    if (last.current < 1 && !document.hidden) loop.current = requestAnimationFrame(spin);
  };
  const draw = (t: number) => {
    last.current = t;
    if (t < 1 && !loop.current && typeof requestAnimationFrame !== 'undefined') loop.current = requestAnimationFrame(spin);
    if (t >= 1) paint(t);
  };

  const paint = (t: number) => {
    const c = canvas.current;
    const g = grains.current;
    const host = target.current;
    if (!c || !g || !host) return;
    const box = c.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(box.width * dpr);
    const h = Math.round(box.height * dpr);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // Where the piece's picture is drawn (object-contain inside its element), in canvas pixels.
    const img = host.querySelector('img');
    const r = (img ?? host).getBoundingClientRect();
    let pw = r.width;
    let ph = pw / g.aspect;
    if (ph > r.height) {
      ph = r.height;
      pw = ph * g.aspect;
    }
    const px = (r.left + (r.width - pw) / 2 - box.left) * dpr;
    const py = (r.top + (r.height - ph) / 2 - box.top) * dpr;
    pw *= dpr;
    ph *= dpr;
    const cx = w / 2;
    const cy = h / 2;
    const reach = Math.max(w, h) * 0.7;
    const cell = pw / g.cols;
    // The piece turns about its upright axis as it gathers, slowing to face you
    // as it forms, and the grains wheel round its centre like a slow galaxy.
    const secs = (performance.now() - born.current) / 1000;
    const settle = Math.pow(1 - clamp01(t), 2);
    const turn = settle * (Math.PI * 3 + secs * 0.9);
    // Never edge on: it turns like a card but always shows at least a third of its face.
    const c0 = Math.cos(turn);
    const face = Math.sign(c0 || 1) * (0.34 + 0.66 * Math.abs(c0));
    const pcx = px + pw / 2;
    const pcy = py + ph / 2;
    const wheel = settle * (secs * 0.25 + 2.4);
    const cw = Math.cos(wheel);
    const swh = Math.sin(wheel);
    // Words stay readable: grains thin out where an element asks to be kept clear (data-forming-clear).
    const clear = Array.from(document.querySelectorAll('[data-forming-clear]')).map((el) => {
      const q = el.getBoundingClientRect();
      const pad = 10 * dpr;
      return [(q.left - box.left) * dpr - pad, (q.top - box.top) * dpr - pad, (q.right - box.left) * dpr + pad, (q.bottom - box.top) * dpr + pad];
    }).filter((q) => q[3] > 0 && q[1] < h);
    for (const p of g.list) {
      const k = clamp01((t - p.delay) / (1 - SPREAD));
      const e = 1 - Math.pow(1 - k, 3);
      const tx = pcx + (p.u - 0.5) * pw * face;
      const ty = py + p.v * ph;
      const ox = p.sx * reach;
      const oy = p.sy * reach;
      const sx = cx + ox * cw - oy * swh;
      const sy = cy + ox * swh + oy * cw;
      const x = sx + (tx - sx) * e;
      const y = sy + (ty - sy) * e;
      // Soft round grains, like dust in light, that close up into the surface as they land.
      const radius = Math.max(0.9, cell * (0.38 + 0.34 * e));
      let alpha = 0.34 + 0.6 * e;
      for (const q of clear) if (x > q[0] && x < q[2] && y > q[1] && y < q[3]) { alpha *= 0.08; break; }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  useImperativeHandle(ref, () => ({ set: draw }));
  useEffect(() => () => { if (loop.current) cancelAnimationFrame(loop.current); }, []);

  useEffect(() => {
    let alive = true;
    const pic = new Image();
    pic.decoding = 'async';
    pic.onload = () => {
      if (!alive) return;
      const aspect = pic.naturalWidth / pic.naturalHeight;
      // Sample the cut-out on a grid fine enough to give about GRAINS grains.
      const count = window.matchMedia('(max-width: 47.99rem)').matches ? GRAINS_SMALL : GRAINS;
      const step = Math.sqrt((pic.naturalWidth * pic.naturalHeight) / count);
      const cols = Math.max(1, Math.round(pic.naturalWidth / step));
      const rows = Math.max(1, Math.round(pic.naturalHeight / step));
      const off = document.createElement('canvas');
      off.width = cols;
      off.height = rows;
      const octx = off.getContext('2d', { willReadFrequently: true });
      if (!octx) return;
      octx.drawImage(pic, 0, 0, cols, rows);
      const data = octx.getImageData(0, 0, cols, rows).data;
      const list: Grain[] = [];
      let seed = 7;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = (y * cols + x) * 4;
          if (data[i + 3] < 40) continue;
          const angle = rand() * Math.PI * 2;
          const radius = 0.35 + rand() * 0.75;
          list.push({
            u: (x + 0.5) / cols,
            v: (y + 0.5) / rows,
            sx: Math.cos(angle) * radius,
            sy: Math.sin(angle) * radius,
            // The middle of the piece gathers first, the edges last.
            delay: SPREAD * (0.55 * Math.hypot(x / cols - 0.5, y / rows - 0.5) / 0.71 + 0.45 * rand()),
            colour: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`,
          });
        }
      }
      grains.current = { list, aspect, cols };
      paint(last.current);
      draw(last.current);
    };
    pic.src = src;
    const onResize = () => paint(last.current);
    window.addEventListener('resize', onResize);
    return () => {
      alive = false;
      window.removeEventListener('resize', onResize);
    };
    // draw reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  return <canvas ref={canvas} aria-hidden="true" className={className} data-forming />;
});

FormingParticles.displayName = 'FormingParticles';

export default FormingParticles;
