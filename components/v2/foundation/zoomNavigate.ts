import { useCallback } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom';

import { useReducedMotion } from './useReducedMotion';

/**
 * Moving into a piece from the infinite canvas, and from piece to piece, as
 * one continuous move rather than a page change (Adrian, 16 December 2026:
 * "integrating it into the grid system should be easier and more
 * effortless"). Zooming back out is ZoomOut.tsx. The piece's picture carries the view-transition name `v2-piece`
 * on both sides (the piece page's art and the work being opened on the
 * canvas, or the art of the piece before and after a step to its neighbour), so the browser flies that one picture between its two
 * places while the rest crossfades. Browsers without view transitions, and
 * visitors who asked for less motion, simply navigate.
 */
/**
 * Ruling R25 (Adrian, 16 December 2026, 23:46: "It zooms in and it zooms
 * out"): every move into or out of a piece is ONE continuous move in one
 * direction, and the picture never changes the direction of its scale. So
 * nothing behind it is scaled: the page it leaves dims and holds still, the
 * picture only travels to its place (growing going in, shrinking going out),
 * and the new page's words come in around it once it has nearly landed. The
 * three trial looks (through, fly, settle) are retired: "through" scaled the
 * page up while the picture shrank, which is the very fault he saw.
 */
export type ZoomWay = 'in' | 'out' | 'step';

/** Where the picture sits now, for the other side to start from (the grid reads it going out). */
export const ZOOM_FROM_RECT_KEY = 'v2-wander-from-rect';

/**
 * Wait (briefly) until the picture on the new page has its real size, so the
 * flying picture lands exactly where the art sits and does not jump after
 * (Adrian 15:17: "the photo is not accurately displaying where it is").
 */
async function landed(way: ZoomWay, maxMs = 600): Promise<void> {
  // React may not have put the piece page in the document when navigate
  // returns, and requestAnimationFrame can stall inside a view transition, so
  // poll with timers: wait until the new art is there and the grid's tile is
  // gone (measured on the Mac: 110 to 160 ms), then for its picture to decode.
  const t0 = performance.now();
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let frame: HTMLElement | null = null;
  while (performance.now() - t0 < maxMs) {
    // Going out, the arriving picture is the grid's tile (it carries .v2-zoom-art for a moment).
    const [arrive, leave] = way === 'out' ? ['.v2-zoom-art', '.v2-piece-art'] : ['.v2-piece-art', '.v2-zoom-art'];
    frame = document.querySelector<HTMLElement>(arrive);
    if (frame && !document.querySelector(leave)) break;
    frame = null;
    await sleep(16);
  }
  const im = frame instanceof HTMLImageElement ? frame : frame?.querySelector<HTMLImageElement>('img') ?? null;
  if (!im) return;
  const left = Math.max(0, maxMs - (performance.now() - t0));
  const ready = im.complete && im.naturalWidth > 0 ? Promise.resolve() : im.decode().catch(() => undefined);
  await Promise.race([ready, sleep(left)]);
  await sleep(16);
}

/**
 * The browser moves the picture by animating its box's width and height and
 * its transform separately, which makes it bulge on the way (measured on the
 * Mac: 497 to 656 to 467 px). Replace that with one uniform scale and move, so
 * the picture only grows or only shrinks.
 */
function scaleOnly(): void {
  const anim = document.getAnimations().find((a) => (a.effect as KeyframeEffect | null)?.pseudoElement === '::view-transition-group(v2-piece)');
  const fx = anim?.effect as KeyframeEffect | undefined;
  if (!fx) return;
  const kf = fx.getKeyframes();
  const a = kf[0];
  const b = kf[kf.length - 1];
  const w0 = parseFloat(String(a.width));
  const w1 = parseFloat(String(b.width));
  const h0 = parseFloat(String(a.height));
  const h1 = parseFloat(String(b.height));
  if (!(w0 > 0 && w1 > 0 && h0 > 0 && h1 > 0)) return;
  const k = Math.sqrt((w0 / w1) * (h0 / h1));
  const base = { width: String(b.width), height: String(b.height), transformOrigin: '0 0' };
  fx.setKeyframes([
    { ...base, transform: `${String(a.transform)} scale(${k})` },
    { ...base, transform: String(b.transform) },
  ]);
}

export function useZoomNavigate(): (to: To, options?: NavigateOptions & { way?: ZoomWay }) => void {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  return useCallback((to: To, options?: NavigateOptions & { way?: ZoomWay }) => {
    const { way = 'in', ...nav } = options ?? {};
    const doc = typeof document === 'undefined' ? null : (document as Document & { startViewTransition?: (cb: () => void) => unknown });
    const from = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('.v2-zoom-art, .v2-piece-art');
    if (from && way === 'out') {
      const r = from.getBoundingClientRect();
      try {
        sessionStorage.setItem(ZOOM_FROM_RECT_KEY, JSON.stringify({ x: r.left, y: r.top, w: r.width, h: r.height }));
      } catch { /* private mode */ }
    }
    if (reduced || !doc?.startViewTransition) {
      navigate(to, nav);
      return;
    }
    const root = document.documentElement;
    root.dataset.zoom = way;
    const t = doc.startViewTransition(async () => {
      flushSync(() => navigate(to, nav));
      await landed(way, way === 'out' ? 300 : 600);
    }) as { finished?: Promise<unknown>; ready?: Promise<unknown> } | undefined;
    t?.ready?.then(() => { try { scaleOnly(); } catch { /* the browser's own move stays */ } }, () => undefined);
    const done = () => { delete root.dataset.zoom; };
    if (t?.finished) t.finished.then(done, done);
    else done();
  }, [navigate, reduced]);
}
