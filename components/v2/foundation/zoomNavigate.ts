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
async function landed(maxMs = 450): Promise<void> {
  const im = document.querySelector<HTMLImageElement>('.v2-piece-art img, img.v2-piece-art, .v2-store-art img');
  if (!im) return;
  const ready = im.complete && im.naturalWidth > 0 ? Promise.resolve() : im.decode().catch(() => undefined);
  await Promise.race([ready, new Promise((r) => setTimeout(r, maxMs))]);
  // One frame for layout to settle around the decoded picture.
  await new Promise((r) => requestAnimationFrame(() => r(undefined)));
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
      if (way !== 'out') await landed();
    }) as { finished?: Promise<unknown> } | undefined;
    const done = () => { delete root.dataset.zoom; };
    if (t?.finished) t.finished.then(done, done);
    else done();
  }, [navigate, reduced]);
}
