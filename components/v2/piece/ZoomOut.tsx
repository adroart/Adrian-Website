import React, { useCallback, useEffect } from 'react';

import { WANDER_FROM_KEY } from '../collection/WanderCanvas';
import { useZoomNavigate } from '../foundation/zoomNavigate';

const WANDER = '/creations?view=wander';

/**
 * Zoom back out to the infinite canvas (ruling P20: "how to maybe zoom back
 * out to the infinite canvas"). A word to tap, and the same gesture as Wander:
 * a pinch out, or ctrl or cmd and the wheel, over the whole work (that gesture
 * lives in useArtZoom.ts, so it never fires from inside a detail). Wander then
 * opens close on this piece and pulls back until the grid around it shows.
 */
export function useZoomOut(workId: string) {
  const zoom = useZoomNavigate();
  return useCallback(() => {
    try {
      sessionStorage.setItem(WANDER_FROM_KEY, workId);
    } catch {
      // Private mode: Wander simply opens where it was.
    }
    // R25: one move outward. The art's place and size go with it (ZOOM_FROM_RECT_KEY),
    // so the canvas starts with this tile exactly there and keeps pulling back.
    zoom(WANDER, { way: 'out' });
  }, [zoom, workId]);
}

/**
 * Pulling back at the head of a piece page leaves it for the canvas (Adrian,
 * 15:17 UTC 16 December 2026: "when I zoom all the way in, I actually can't
 * zoom out"). Zooming into a work on the canvas lands here, where the wheel
 * reads the page, so there was no wheel way back. Now, with the page at its
 * very top, scrolling up again zooms out. The scroll that carried the visitor
 * in is let run out first, so it never bounces them straight back.
 */
export function usePullBackOut(onOut: () => void) {
  useEffect(() => {
    let armed = false;
    let last = performance.now();
    let pull = 0;
    const onWheel = (e: WheelEvent) => {
      const now = performance.now();
      const quiet = now - last;
      last = now;
      // A fresh gesture begins after a pause; the first pause also ends the scroll that came in from the canvas.
      if (quiet > 220) {
        armed = true;
        pull = 0;
      }
      if (!armed || e.ctrlKey || e.metaKey) return;
      // Over the art the wheel goes closer instead (useArtZoom.ts), as on the canvas.
      if ((e.target as Element | null)?.closest?.('.v2-piece-frame')) {
        pull = 0;
        return;
      }
      if (window.scrollY > 0 || e.deltaY >= 0) {
        pull = 0;
        return;
      }
      pull -= e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      if (pull > 220) {
        pull = 0;
        armed = false;
        onOut();
      }
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [onOut]);
}

/** Listens on `target` for a pinch out or a ctrl/cmd wheel out, and zooms out to Wander. */
export function usePinchOut(target: React.RefObject<HTMLElement | null>, onOut: () => void) {
  useEffect(() => {
    const el = target.current;
    if (!el) return undefined;
    let wheel = 0;
    let wheelAt = 0;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const now = performance.now();
      if (now - wheelAt > 400) wheel = 0;
      wheelAt = now;
      wheel += e.deltaY;
      if (wheel > 160) onOut();
    };
    const pts = new Map<number, { x: number; y: number }>();
    let start = 0;
    const span = () => {
      const [a, b] = [...pts.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) start = span();
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && start > 0 && span() < start * 0.6) {
        pts.clear();
        start = 0;
        onOut();
      }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) start = 0;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [target, onOut]);
}

