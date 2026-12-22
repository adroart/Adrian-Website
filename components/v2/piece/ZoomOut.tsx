import React, { useCallback, useEffect } from 'react';

import { WANDER_FROM_KEY } from '../collection/WanderCanvas';
import { wheelGate } from '../foundation/wheelGate';
import { useZoomNavigate } from '../foundation/zoomNavigate';

const WANDER = '/creations?view=wander';

/**
 * Zoom back out to the infinite canvas (ruling P20: "how to maybe zoom back
 * out to the infinite canvas"). A word to tap, and the same gesture as Wander:
 * a pinch out, or ctrl or cmd and the wheel, over the work. Wander then opens
 * close on this piece and pulls back until the grid around it shows.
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

/** How far a visitor pulls up at the head of the page before it leaves for the canvas. */
export const PULL_OUT_PX = 420;
/** How much the art shrinks over a full pull, so the pull is felt before it lands. */
const PULL_SHRINK = 0.12;
/** A pull let go before it lands settles back after this pause. */
const PULL_RELEASE_MS = 180;

/**
 * Pulling back at the head of a piece page leaves it for the canvas (Adrian,
 * 15:17 UTC 16 December 2026: "when I zoom all the way in, I actually can't
 * zoom out"). Zooming into a work on the canvas lands here, where the wheel
 * reads the page, so there was no wheel way back. Now, with the page at its
 * very top, scrolling up again zooms out.
 *
 * Two guards keep that from firing by itself (Adrian's pick, 19 December
 * 2026, "Firm guard plus a felt pull"). The scroll that carried the visitor
 * in, and the momentum of any scroll that reached the top, must come fully to
 * rest first (wheelGate). Then the pull is felt: the art shrinks a little as
 * the visitor pulls, which is the start of the way out (R25, one direction),
 * and a pull let go early settles back.
 */
export function usePullBackOut(onOut: () => void) {
  useEffect(() => {
    let armed = false;
    let pull = 0;
    let release = 0;
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = (k: number, ease: boolean) => {
      const el = document.querySelector<HTMLElement>('.v2-piece-art');
      if (!el || reduced) return;
      el.style.transition = ease ? 'transform 320ms cubic-bezier(0.2, 0.7, 0.2, 1)' : 'none';
      el.style.transform = k > 0 ? `scale(${1 - PULL_SHRINK * Math.min(1, k)})` : '';
    };
    const letGo = () => {
      pull = 0;
      show(0, true);
    };
    const fresh = wheelGate();
    const onWheel = (e: WheelEvent) => {
      const anew = fresh(e);
      if (e.ctrlKey || e.metaKey) return;
      // Inside a detail the wheel moves closer and back out (useArtZoom.ts); it never leads off the page.
      if ((e.target as Element | null)?.closest?.('.v2-piece-frame[data-zoomed]')) {
        armed = false;
        if (pull) letGo();
        return;
      }
      if (window.scrollY > 0) {
        // Reading down the page: a scroll that reaches the top must stop before it can lead out.
        armed = false;
        if (pull) letGo();
        return;
      }
      // Still the scroll that came in, or one still running from below: it never leads out.
      if (anew) armed = true;
      if (!armed) return;
      if (e.deltaY >= 0 && pull === 0) return;
      pull = Math.max(0, pull - e.deltaY * (e.deltaMode === 1 ? 16 : 1));
      window.clearTimeout(release);
      if (pull >= PULL_OUT_PX) {
        armed = false;
        window.removeEventListener('wheel', onWheel);
        onOut();
        return;
      }
      show(pull / PULL_OUT_PX, false);
      release = window.setTimeout(letGo, PULL_RELEASE_MS);
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.clearTimeout(release);
      window.removeEventListener('wheel', onWheel);
    };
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

