import React, { useEffect, useRef, useState } from 'react';

/**
 * One sheet cut by the laser, the way a laser cuts (P42; Adrian, 19 December
 * 2026: "Do you know how a laser cut drops the things out? It traces that
 * outside and then drops the pieces away"). The sheet starts as a whole blank
 * of wood in the piece's outline. The point of light walks round the edge of
 * one opening after another, from the centre of the piece outward, leaving a
 * burned line behind it; when it closes the line, that cut-out drops away and
 * the opening is there. `progress` (0 to 1) comes from the reader's scroll;
 * nothing here runs on a clock.
 *
 * `src` is the finished sheet (its openings transparent); `blank` is a whole
 * board in the same frame, whose wood fills the openings until they are cut.
 */

import { cutAt, prepare, TRACE_SHARE, type Hole, type Sheet } from './cutTracePrepare';

export { cutAt, DROP_SHARE, planCuts, TRACE_SHARE, type CutPlan } from './cutTracePrepare';

/** The halo of the light: stop, red, green, blue, strength. */
const HALO = [[0, 255, 240, 210, 1], [0.18, 255, 180, 90, 0.75], [1, 255, 138, 42, 0]] as const;

const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = src;
});

const read = (image: HTMLImageElement, w: number, h: number) => {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h).data;
};

/**
 * Reading a sheet into its openings takes about a second on an ordinary phone (24 December 2026: 1,042 ms at
 * 4x slowdown, on arrival at the making). It runs in a worker so the page never stalls; where a worker or
 * OffscreenCanvas is missing, it waits for an idle moment on the page itself.
 */
function prepareSheet(src: string, blank: string): Promise<Sheet> {
  const onPage = () => Promise.all([load(src), load(blank)]).then(([a, b]) => new Promise<Sheet>((resolve, reject) => {
    const run = () => {
      try {
        const w = a.naturalWidth;
        const h = a.naturalHeight;
        resolve(prepare(read(a, w, h), read(b, w, h), w, h));
      } catch (e) {
        reject(e);
      }
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 2000 });
    else setTimeout(run, 200);
  }));
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return onPage();
  return new Promise<Sheet>((resolve, reject) => {
    const worker = new Worker(new URL('./cutTrace.worker.ts', import.meta.url), { type: 'module' });
    const done = () => worker.terminate();
    worker.onmessage = (e: MessageEvent<{ sheet?: Sheet; error?: string }>) => {
      done();
      if (e.data.sheet) resolve(e.data.sheet);
      else onPage().then(resolve, reject);
    };
    worker.onerror = () => {
      done();
      onPage().then(resolve, reject);
    };
    worker.postMessage({ src: new URL(src, location.href).href, blank: new URL(blank, location.href).href });
  });
}

const CutTrace: React.FC<{ src: string; blank: string; progress: number }> = ({ src, blank, progress }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const data = useRef<Sheet | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    prepareSheet(src, blank).then((sheet) => {
      if (!live) return;
      data.current = sheet;
      setReady(true);
    }).catch(() => undefined); // A picture that cannot be read leaves the sheet to arrive whole.
    return () => { live = false; };
  }, [src, blank]);

  useEffect(() => {
    const el = ref.current;
    const d = data.current;
    if (!el || !d || !ready) return;
    if (el.width !== d.w) { el.width = d.w; el.height = d.h; }
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const { w, h } = d;
    const out = ctx.createImageData(w, h);
    const px = out.data;
    const p = Math.max(0, Math.min(1, progress));
    px.set(d.board);
    const rim = (list: Int32Array) => { for (let j = 0; j < list.length; j += 1) { const o = list[j] * 4; px[o] = d.wood[o]; px[o + 1] = d.wood[o + 1]; px[o + 2] = d.wood[o + 2]; } };
    if (p >= TRACE_SHARE) rim(d.outer);
    let head = -1;
    const falling: Array<{ hole: Hole; t: number }> = [];
    d.holes.forEach((hole, k) => {
      const { traced, dropped } = cutAt(p, d.plan.windows[k]);
      if (traced <= 0) return;
      if (traced >= 1) {
        rim(d.rims[k]);
        // Cut free: the opening is open, and its cut-out may still be falling.
        for (let j = 0; j < hole.pixels.length; j += 1) px[hole.pixels[j] * 4 + 3] = 0;
        if (dropped < 1) falling.push({ hole, t: dropped });
        return;
      }
      // The burned line, as far as the light has walked; glowing just behind the light.
      const upto = Math.floor(hole.edge.length * traced);
      const hot = Math.max(8, Math.floor(hole.edge.length * 0.12));
      for (let j = 0; j < upto; j += 1) {
        const o = hole.edge[j] * 4;
        const g = Math.max(0, 1 - (upto - j) / hot);
        px[o] = 40 + 215 * g; px[o + 1] = 22 + 150 * g; px[o + 2] = 10 + 60 * g;
      }
      if (upto > 0) head = hole.edge[upto - 1];
    });
    // The cut-outs fall away: down, smaller in the dark, and gone.
    for (const { hole, t } of falling) {
      const fall = Math.round(t * t * h * 0.05);
      const keep = (1 - t) * (1 - t);
      const shade = 1 - 0.55 * t;
      for (let j = 0; j < hole.pixels.length; j += 1) {
        const from = hole.pixels[j];
        const to = from + fall * w;
        if (to >= w * h || d.solid[to]) continue;
        const o = to * 4;
        const s = from * 4;
        px[o] = d.wood[s] * shade; px[o + 1] = d.wood[s + 1] * shade; px[o + 2] = d.wood[s + 2] * shade; px[o + 3] = 255 * keep;
      }
    }
    ctx.putImageData(out, 0, 0);
    if (head >= 0) {
      // The light itself: a small white-hot point and its halo, where the cut is.
      const x = head % w;
      const y = Math.floor(head / w);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(x, y, 0, x, y, w * 0.035);
      // White-hot at the point, the laser's amber around it, then nothing.
      HALO.forEach(([stop, r, g, b, a]) => halo.addColorStop(stop, `rgba(${[r, g, b, a].join(',')})`));
      ctx.fillStyle = halo;
      ctx.fillRect(x - w * 0.04, y - w * 0.04, w * 0.08, w * 0.08);
      ctx.restore();
    }
  }, [progress, ready]);

  return <canvas ref={ref} data-cut-trace={Math.round(Math.max(0, Math.min(1, progress)) * 100)} data-cut-ready={ready ? 'true' : undefined} />;
};

export default CutTrace;
