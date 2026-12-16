import { useCallback } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom';

import { useReducedMotion } from './useReducedMotion';

/**
 * Moving into a piece from the infinite canvas, and from piece to piece, as
 * one continuous move rather than a page change (Adrian, 16 December 2026:
 * "integrating it into the grid system should be easier and more
 * effortless"). Zooming back out is ZoomOut.tsx. The piece's picture carries the view-transition name `v2-piece`
 * on both sides (the piece page's art and the work brought forward on the
 * canvas, or the art of the piece before and after a step to its neighbour), so the browser flies that one picture between its two
 * places while the rest crossfades. Browsers without view transitions, and
 * visitors who asked for less motion, simply navigate.
 */
export function useZoomNavigate(): (to: To, options?: NavigateOptions) => void {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  return useCallback((to: To, options?: NavigateOptions) => {
    const doc = typeof document === 'undefined' ? null : (document as Document & { startViewTransition?: (cb: () => void) => unknown });
    if (reduced || !doc?.startViewTransition) {
      navigate(to, options);
      return;
    }
    doc.startViewTransition(() => {
      flushSync(() => navigate(to, options));
    });
  }, [navigate, reduced]);
}
