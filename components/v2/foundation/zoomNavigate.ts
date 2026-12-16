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
 * How going down into a piece looks (Adrian 15:17 asked for a few ideas and a
 * recommendation). One machine, three looks, chosen with ?enter= and kept for
 * the visit:
 *   through: the grid keeps zooming into the work, the picture lands, then the
 *            page rises in around it. The recommendation: it is the same move
 *            as zooming in on the canvas, so the piece feels found, not opened.
 *   fly:     the picture flies to its place while everything else crossfades.
 *   settle:  the grid dims and steps back, the picture lifts off it, and the
 *            page writes itself in after it lands.
 */
export const ENTER_LOOKS = ['through', 'fly', 'settle'] as const;
export type EnterLook = (typeof ENTER_LOOKS)[number];
export const ENTER_KEY = 'v2-enter-look';

export function enterLook(search: string = typeof window === 'undefined' ? '' : window.location.search): EnterLook {
  const asked = new URLSearchParams(search).get('enter');
  if (asked && (ENTER_LOOKS as readonly string[]).includes(asked)) {
    try { sessionStorage.setItem(ENTER_KEY, asked); } catch { /* private mode */ }
    return asked as EnterLook;
  }
  let kept: string | null = null;
  try { kept = sessionStorage.getItem(ENTER_KEY); } catch { /* private mode */ }
  return kept && (ENTER_LOOKS as readonly string[]).includes(kept) ? (kept as EnterLook) : 'through';
}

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

export function useZoomNavigate(): (to: To, options?: NavigateOptions) => void {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  return useCallback((to: To, options?: NavigateOptions) => {
    const doc = typeof document === 'undefined' ? null : (document as Document & { startViewTransition?: (cb: () => void) => unknown });
    if (reduced || !doc?.startViewTransition) {
      navigate(to, options);
      return;
    }
    // Where the move starts: the picture being walked into (the grid's tile, or the
    // piece's own art when stepping to a neighbour). The page grows from that point.
    const root = document.documentElement;
    const from = document.querySelector<HTMLElement>('.v2-zoom-art, .v2-piece-art');
    if (from) {
      const r = from.getBoundingClientRect();
      root.style.setProperty('--zoom-x', `${Math.round(r.left + r.width / 2)}px`);
      root.style.setProperty('--zoom-y', `${Math.round(r.top + r.height / 2)}px`);
    }
    root.dataset.enter = enterLook();
    const t = doc.startViewTransition(async () => {
      flushSync(() => navigate(to, options));
      await landed();
    }) as { finished?: Promise<unknown> } | undefined;
    const done = () => { delete root.dataset.enter; };
    if (t?.finished) t.finished.then(done, done);
    else done();
  }, [navigate, reduced]);
}
