import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

/** How many grains the piece is drawn from: enough to read as the piece, few enough for a phone. */
const GRAINS = 7000;
/** Fewer on small screens, which also spares a phone's battery while it turns. */
const GRAINS_SMALL = 3800;
/** The widest a grain may wait before it starts to travel, so the piece gathers in a wave, not all at once. */
const SPREAD = 0.78;
/** How long one grain takes to travel in: short, so the piece arrives in pieces while the rest still drift far out. */
const FLIGHT = 0.22;
/** The gold the words turn into before each grain takes the piece's own colour. */
// R26: the words crumble over this stretch of the gathering (slow, left to right).
const LEAVE_FROM = 0.04;
const LEAVE_SPAN = 0.26;
/** Grains with a radius under this many canvas pixels are drawn as squares; ROUND gives the square a circle's area. */
const FINE = 1.3;
const ROUND = Math.sqrt(Math.PI);
const GOLD: [number, number, number] = [236, 196, 120];
const GOLD_CSS = `rgb(${GOLD.join(',')})`;

interface Grain {
  u: number;
  v: number;
  sx: number;
  sy: number;
  delay: number;
  rgb: [number, number, number];
  /** The same colour, ready to paint with. */
  css: string;
  /** Where in the dissolving words it starts, 0 to 1 of their box; -1 when there are no words. */
  wu: number;
  wv: number;
  /** Size: most grains are fine points of light, a few a little larger. */
  size: number;
  /** A small offset of its landing place, so the landed grains never sit in rows. */
  ju: number;
  jv: number;
}

export interface FormingHandle {
  /** 0: the grains are scattered and faint (formless). 1: every grain sits where the piece is (form). */
  set: (t: number) => void;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Smooth value noise (0 to 1) over the piece, so the dust gathers in soft islands, not rows or a box. */
const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const noise = (x: number, y: number) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi) + (hash(xi + 1, yi) - hash(xi, yi)) * sx;
  const b = hash(xi, yi + 1) + (hash(xi + 1, yi + 1) - hash(xi, yi + 1)) * sx;
  return a + (b - a) * sy;
};
/**
 * Adrian, 17 December (05:27): the piece should come in as an organic shape, in pieces,
 * "rather than boundaries", and only at the end can you see it's a rectangle. A few
 * islands of the piece gather first, each growing outward along a soft noise field;
 * the outer border of the rectangle is the very last to fill. Second pass (05:52 check):
 * the box still showed past halfway, so the blobs are larger with gaps between them and
 * the border band is deeper and ragged.
 */
const ISLANDS: Array<[number, number, number]> = [[0.5, 0.46, 0], [0.32, 0.24, 0.12], [0.66, 0.72, 0.2]];
const arrivalOf = (u: number, v: number, jitter: number) => {
  // Each island starts at its own moment and grows outward; its edge wanders with the noise.
  const reach = Math.min(...ISLANDS.map(([iu, iv, at]) => at + Math.hypot(u - iu, (v - iv) * 0.75) * 1.25));
  // Large slow blobs leave real gaps between the islands; a finer layer frays their edges.
  const blobs = noise(u * 2.3 + 11, v * 2.3 + 5) * 0.7 + noise(u * 6.5 + 3, v * 6.5 + 7) * 0.3;
  // The rectangle's edge comes last, along a ragged band (14% to 32% deep), never a ruled line.
  const toEdge = Math.min(u, 1 - u, v, 1 - v);
  const depth = 0.14 + 0.18 * noise(u * 5.1 + 2, v * 5.1 + 9);
  const border = Math.pow(1 - clamp01(toEdge / depth), 1.4);
  return 0.42 * reach + 0.4 * blobs + 0.55 * border + 0.05 * jitter;
};

/**
 * R26 (00:07, 17 December): the words "Formless into form" are what dissolves;
 * the grains are fine points of golden light and move slowly.
 *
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
  const waiting = () => last.current <= 0 && !!document.querySelector('[data-forming-source]');
  const spin = () => {
    loop.current = 0;
    paint(last.current);
    // Until the page moves the words are whole and no grain is drawn, so there is nothing to turn.
    if (waiting()) return;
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
    // R26: the words "Formless into form" are what dissolves. They fade as the
    // grains leave them, so the dust is the words coming apart.
    const words = document.querySelector<HTMLElement>('[data-forming-source]');
    const wr = words?.getBoundingClientRect();
    if (words) {
      // The letters crumble left to right, each fading only as its own grains leave it.
      const sweep = clamp01((t - LEAVE_FROM) / LEAVE_SPAN) * 1.2 - 0.1;
      const mask = t <= LEAVE_FROM ? '' : `linear-gradient(to right, transparent ${(sweep - 0.08) * 100}%, #000 ${(sweep + 0.08) * 100}%)`;
      words.style.maskImage = mask;
      words.style.setProperty('-webkit-mask-image', mask);
      words.style.opacity = '1';
      // Once its words have gone, the rest of the tag lets go too (it comes back on the way up).
      const tag = words.closest<HTMLElement>('[data-v2-tag]');
      if (tag) tag.style.opacity = String(1 - clamp01((t - LEAVE_FROM - LEAVE_SPAN * 0.9) / 0.16));
    }
    const wx = wr ? (wr.left - box.left) * dpr : cx;
    const wy = wr ? (wr.top - box.top) * dpr : cy;
    const ww = wr ? wr.width * dpr : 0;
    const wh = wr ? wr.height * dpr : 0;
    // Adrian (17 Dec): the piece starts WIDE and draws in to its true shape as it forms,
    // never squashed narrow. It breathes a little while still loose, and the grains
    // wheel round its centre like a slow galaxy.
    const secs = (performance.now() - born.current) / 1000;
    const settle = Math.pow(1 - clamp01(t), 2);
    // True width by the time the photograph starts to show (formed 0.78); only the dust widens, never the photo (A43).
    // Held wide while the dust gathers into a shape you can see, then drawn in (smoothly) from 0.45 to 0.78.
    const inward = clamp01((t - 0.45) / 0.33);
    const wide = 1 - inward * inward * (3 - 2 * inward);
    const face = 1 + wide * (0.7 + 0.05 * Math.sin(secs * 0.8));
    const pcx = px + pw / 2;
    const pcy = py + ph / 2;
    const wheel = settle * (secs * 0.1 + 1.6);
    const cw = Math.cos(wheel);
    const swh = Math.sin(wheel);
    // Words stay readable: grains thin out where an element asks to be kept clear (data-forming-clear).
    // 05:27 (the "black strip"): only words that can be seen clear the dust, only as wide as the words
    // themselves, and only as much as they are visible; a hidden title no longer cuts a dark band.
    const clear = Array.from(document.querySelectorAll<HTMLElement>('[data-forming-clear]')).map((el) => {
      let seen = 1;
      for (let n: HTMLElement | null = el; n && seen > 0.02; n = n.parentElement) seen *= Number(getComputedStyle(n).opacity) || 0;
      const range = document.createRange();
      range.selectNodeContents(el);
      const q = range.getBoundingClientRect();
      const pad = 10 * dpr;
      return [(q.left - box.left) * dpr - pad, (q.top - box.top) * dpr - pad, (q.right - box.left) * dpr + pad, (q.bottom - box.top) * dpr + pad, seen, pad * 2];
    }).filter((q) => q[4] > 0.02 && q[2] > q[0] && q[3] > 0 && q[1] < h);
    // 19 December (Adrian): subtle is fine, but the dust takes the attention for a moment twice,
    // as the words come apart and as the piece gathers again: brighter and fuller, then calm.
    const bump = (c: number, w: number) => Math.exp(-((t - c) * (t - c)) / (2 * w * w));
    const surge = Math.max(bump(0.16, 0.07), bump(0.7, 0.08));
    // Two passes: grains still in flight glow (added light), grains that have landed are the piece.
    for (const glow of [true, false]) {
      ctx.globalCompositeOperation = glow ? 'lighter' : 'source-over';
      for (const p of g.list) {
        // A grain on a letter leaves when the sweep reaches its letter, never before.
        const onWord = !!wr && p.wu >= 0;
        const leave = onWord ? LEAVE_FROM + LEAVE_SPAN * p.wu : 0;
        if (onWord && t <= leave) continue; // its letter is still whole
        // Short drift at first, so the dust is seen coming off the letter.
        const loose = onWord ? Math.pow(clamp01((t - leave) / 0.14), 2) : 1;
        const k = clamp01((t - Math.max(p.delay, leave)) / FLIGHT);
        if ((k < 0.82) !== glow) continue;
        if (t <= 0 && wr) continue; // the words are still whole
        const e = 1 - Math.pow(1 - k, 3);
        const tx = pcx + ((p.u - 0.5) * pw + p.ju * cell * 0.9) * face;
        const ty = py + p.v * ph + p.jv * cell * 0.9;
        // Each grain leaves its letter and drifts out on a slow wheel before it is drawn in.
        const lift = Math.sin(Math.PI * Math.min(1, e * 1.15));
        const ox = p.sx * reach * 0.45 * lift;
        const oy = p.sy * reach * 0.45 * lift;
        // Every grain leaves its letter as soon as the words fade, so the letters never pile up
        // into a heavier word; the late ones drift in a loose cloud until their turn comes.
        const sx0 = onWord ? wx + p.wu * ww + p.sx * reach * 0.3 * loose : cx + p.sx * reach;
        const sy0 = onWord ? wy + p.wv * wh + p.sy * reach * 0.3 * loose : cy + p.sy * reach;
        const bx = sx0 + (tx - sx0) * e;
        const by = sy0 + (ty - sy0) * e;
        const x = bx + ox * cw - oy * swh;
        const y = by + ox * swh + oy * cw;
        // Fine points of golden light that open into the piece's own colour as they land.
        // Fine on every screen: capped in screen pixels, not tied to the piece's width.
        // 05:27: the grains stay fine the whole way; they no longer swell into big dots as they land.
        const radius = (1 + 0.45 * surge) * Math.min(cell * p.size * (0.14 + 0.2 * e * e), dpr * p.size * (0.85 + 0.3 * e * e));
        // A grain shows on its letter as the letter fades, so the words become the dust.
        // Faint while still on the letters (thinner than the type), brighter once loose.
        // 18 December: brighter while drifting, so the dust carries the page once the film has gone.
        let alpha = Math.min(1, (glow ? 0.75 * (0.3 + 0.7 * loose) : 0.45 + 0.5 * e) * (1 + 0.6 * surge));
        for (const q of clear) {
          if (x <= q[0] || x >= q[2] || y <= q[1] || y >= q[3]) continue;
          // Soft at its edges, so the cleared place never reads as a cut-out block.
          const soft = clamp01(Math.min(x - q[0], q[2] - x, y - q[1], q[3] - y) / q[5]);
          alpha *= 1 - 0.94 * q[4] * soft * soft * (3 - 2 * soft);
          break;
        }
        const m = Math.min(1, e * e * 1.2);
        ctx.globalAlpha = alpha;
        // Most grains are plain gold or already home, so their colour is not worked out again every frame.
        ctx.fillStyle = m <= 0 ? GOLD_CSS : m >= 1 ? p.css : `rgb(${Math.round(GOLD[0] + (p.rgb[0] - GOLD[0]) * m)},${Math.round(GOLD[1] + (p.rgb[1] - GOLD[1]) * m)},${Math.round(GOLD[2] + (p.rgb[2] - GOLD[2]) * m)})`;
        // A grain smaller than a few pixels looks the same drawn as a square of the same area,
        // and draws several times faster, which keeps a phone smooth while thousands of them fly.
        if (radius < FINE) {
          const side = radius * ROUND;
          ctx.fillRect(x - side / 2, y - side / 2, side, side);
          continue;
        }
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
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
      // The words' own letters, drawn once in their own font, give each grain its starting place.
      const wordPts: Array<[number, number]> = [];
      const source = document.querySelector<HTMLElement>('[data-forming-source]');
      if (source) {
        const cs = getComputedStyle(source);
        const sw = Math.max(1, Math.round(source.offsetWidth));
        const sh = Math.max(1, Math.round(source.offsetHeight));
        const tc = document.createElement('canvas');
        tc.width = sw;
        tc.height = sh;
        const tctx = tc.getContext('2d', { willReadFrequently: true });
        if (tctx) {
          tctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
          (tctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = cs.letterSpacing;
          tctx.textBaseline = 'alphabetic';
          tctx.fillStyle = '#fff';
          // Each word drawn where the browser set it, on its own baseline, so the grain
          // letters sit exactly on the real ones (also when the line wraps on a phone).
          const box = source.getBoundingClientRect();
          const upper = cs.textTransform === 'uppercase';
          const walker = document.createTreeWalker(source, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const text = n.textContent ?? '';
            const re = /\S+/g;
            for (let m = re.exec(text); m; m = re.exec(text)) {
              const range = document.createRange();
              range.setStart(n, m.index);
              range.setEnd(n, m.index + m[0].length);
              const rr = range.getClientRects()[0];
              if (!rr) continue;
              const word = upper ? m[0].toUpperCase() : m[0];
              const mt = tctx.measureText(word);
              const asc = mt.fontBoundingBoxAscent || mt.actualBoundingBoxAscent;
              const desc = mt.fontBoundingBoxDescent || mt.actualBoundingBoxDescent;
              const base = rr.top - box.top + (rr.height - asc - desc) / 2 + asc;
              tctx.fillText(word, rr.left - box.left, base);
            }
          }
          const td = tctx.getImageData(0, 0, sw, sh).data;
          for (let y = 0; y < sh; y += 1) for (let x = 0; x < sw; x += 1) if (td[(y * sw + x) * 4 + 3] > 120) wordPts.push([x / sw, y / sh]);
        }
      }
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
            // Islands of the piece gather first and grow outward organically; the border comes last.
            delay: arrivalOf((x + 0.5) / cols, (y + 0.5) / rows, rand()),
            rgb: [data[i], data[i + 1], data[i + 2]],
            css: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`,
            ...(() => {
              const at = wordPts.length ? wordPts[Math.floor(rand() * wordPts.length)] : null;
              return { wu: at ? at[0] : -1, wv: at ? at[1] : -1 };
            })(),
            size: rand() < 0.8 ? 0.35 + rand() * 0.35 : 0.8 + rand() * 0.4,
            ju: rand() - 0.5,
            jv: rand() - 0.5,
          });
        }
      }
      // Spread the arrivals evenly over the gathering by their order, so the islands grow steadily
      // from the moment the words go until the last grain lands, just as the photograph takes over.
      list.map((p, i) => [p.delay, i] as const).sort((a, b) => a[0] - b[0]).forEach(([, i], rank) => {
        list[i].delay = SPREAD * (0.24 + 0.76 * (rank / Math.max(1, list.length - 1)));
      });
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
