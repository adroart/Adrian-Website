import React, { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { WANDER_FROM_KEY } from '../collection/WanderCanvas';

const WANDER = '/creations?view=wander';

/**
 * Zoom back out to the infinite canvas (ruling P20: "how to maybe zoom back
 * out to the infinite canvas"). A word to tap, and the same gesture as Wander:
 * a pinch out, or ctrl or cmd and the wheel, over the work. Wander then opens
 * close on this piece and pulls back until the grid around it shows.
 */
export function useZoomOut(workId: string) {
  const navigate = useNavigate();
  return useCallback(() => {
    try {
      sessionStorage.setItem(WANDER_FROM_KEY, workId);
    } catch {
      // Private mode: Wander simply opens where it was.
    }
    navigate(WANDER);
  }, [navigate, workId]);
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

const ZoomOut: React.FC<{ onOut: () => void; className?: string }> = ({ onOut, className = '' }) => (
  <button type="button" className={`v2-word text-xs ${className}`} onClick={onOut} data-zoom-out>
    Zoom out to all works
  </button>
);

export default ZoomOut;
