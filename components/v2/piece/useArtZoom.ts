import { useCallback, useEffect, useRef, useState } from 'react';

import { useReducedMotion } from '../foundation/useReducedMotion';
import { between, clampView, isWhole, panBy, transformFor, WHOLE, zoomAbout, type ArtView } from './artZoom';

/** How long one move in or out takes. */
const MOVE_MS = 520;
/** A double click or double tap goes this far in. */
const TAP_SCALE = 2.6;
/** A wheel step that starts after this long a pause is a new gesture (the one that carried you in has ended). */
const QUIET_MS = 220;

export interface ArtZoom {
  /** True while the picture is in closer than the whole piece. */
  zoomed: boolean;
  /** One move to a view (a close-up tile, or back to the whole piece). */
  moveTo: (v: ArtView) => void;
}

/**
 * Every way into the details of the picture on the piece page, on one view
 * (artZoom.ts): a close-up tile, the wheel or a trackpad pinch over the art,
 * a two-finger pinch on glass, a double click or double tap, and the keys
 * (+, -, arrows, 0, Escape) once the picture has focus. Zoomed in, a drag
 * moves around the piece. The transform is written straight onto the layer,
 * so a gesture never waits on React.
 *
 * Leaving for the canvas (`onOut`) only happens from the whole piece: a pinch
 * or a Control-wheel out that starts at the whole piece. Coming back out of a
 * detail always stops at the whole piece first.
 */
export function useArtZoom(
  frameRef: React.RefObject<HTMLElement | null>,
  layerRef: React.RefObject<HTMLElement | null>,
  opts: { enabled: boolean; onOut?: () => void; onFree?: (closer: boolean) => void },
): ArtZoom {
  const reduced = useReducedMotion();
  const view = useRef<ArtView>({ ...WHOLE });
  const anim = useRef(0);
  const [zoomed, setZoomed] = useState(false);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const paint = useCallback((v: ArtView) => {
    view.current = v;
    const frame = frameRef.current;
    const layer = layerRef.current;
    if (!frame || !layer) return;
    layer.style.transform = isWhole(v) ? '' : transformFor(v, frame.clientWidth, frame.clientHeight);
    const on = !isWhole(v);
    frame.toggleAttribute('data-zoomed', on);
    setZoomed(on);
  }, [frameRef, layerRef]);

  const stop = () => {
    if (anim.current) cancelAnimationFrame(anim.current);
    anim.current = 0;
  };

  const moveTo = useCallback((to: ArtView) => {
    stop();
    const target = clampView(to);
    const from = view.current;
    if (reduced) {
      paint(target);
      return;
    }
    const t0 = performance.now();
    const step = (now: number) => {
      const t = (now - t0) / MOVE_MS;
      if (t >= 1) {
        anim.current = 0;
        paint(target);
        return;
      }
      paint(between(from, target, t));
      anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }, [paint, reduced]);

  // A gesture moves the picture now, and tells the page the view is the visitor's own (no tile is chosen).
  const free = useCallback((v: ArtView) => {
    stop();
    paint(v);
    optsRef.current.onFree?.(!isWhole(v));
  }, [paint]);

  // Keep the view in place when the frame changes size (a turned phone, a resized window).
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => paint(view.current));
    ro.observe(frame);
    return () => ro.disconnect();
  }, [frameRef, paint]);

  useEffect(() => () => stop(), []);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !opts.enabled) return undefined;
    const at = (x: number, y: number) => {
      const r = frame.getBoundingClientRect();
      return { u: (x - r.left) / r.width, w: (y - r.top) / r.height, r };
    };

    // The wheel. Over the art it reads like the canvas: a pinch (Control or Command held) or a scroll
    // up goes in, toward the hand; a scroll down comes back out, then the page scrolls again.
    let last = 0;
    let armed = false;
    let outPull = 0;
    let settleUntil = 0;
    const onWheel = (e: WheelEvent) => {
      const now = performance.now();
      if (now - last > QUIET_MS) {
        armed = true;
        outPull = 0;
      }
      last = now;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5 && isWhole(view.current)) return;
      const pinch = e.ctrlKey || e.metaKey;
      const unit = e.deltaMode === 1 ? 16 : 1;
      const dy = e.deltaY * unit;
      const v = view.current;
      if (!isWhole(v)) {
        e.preventDefault();
        const { u, w } = at(e.clientX, e.clientY);
        const next = zoomAbout(v, Math.exp(-dy * (pinch ? 0.01 : 0.0035)), u, w);
        free(next);
        // Arrived back at the whole piece: the rest of this scroll is held, so the page does not jump on.
        if (isWhole(next)) settleUntil = now + QUIET_MS;
        return;
      }
      if (now < settleUntil) {
        settleUntil = now + QUIET_MS;
        e.preventDefault();
        return;
      }
      if (pinch) {
        e.preventDefault();
        if (dy < 0) {
          const { u, w } = at(e.clientX, e.clientY);
          free(zoomAbout(v, Math.exp(-dy * 0.01), u, w));
        } else if (armed) {
          outPull += dy;
          if (outPull > 160) {
            outPull = 0;
            armed = false;
            optsRef.current.onOut?.();
          }
        }
        return;
      }
      // A plain scroll up at the very top of the page, as a fresh gesture, goes on in: the same
      // move that carried the visitor in from the canvas now carries them into the details.
      if (dy < 0 && window.scrollY <= 0 && armed) {
        e.preventDefault();
        const { u, w } = at(e.clientX, e.clientY);
        free(zoomAbout(v, Math.exp(-dy * 0.0035), u, w));
      }
    };

    // Pointers: a drag moves around a detail; two fingers pinch; a double tap goes in; a tap while closer comes back out.
    const pts = new Map<number, { x: number; y: number }>();
    let pinchStart: { first: number; span: number; view: ArtView; fromWhole: boolean } | null = null;
    let drag: { x: number; y: number; moved: boolean } | null = null;
    let lastTap = { t: 0, x: 0, y: 0 };
    const span = () => {
      const [a, b] = [...pts.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const mid = () => {
      const [a, b] = [...pts.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        stop();
        const now = span();
        pinchStart = { first: now, span: now, view: view.current, fromWhole: isWhole(view.current) };
        drag = null;
      } else if (pts.size === 1) {
        drag = { x: e.clientX, y: e.clientY, moved: false };
        if (!isWhole(view.current)) {
          stop();
          frame.setPointerCapture?.(e.pointerId);
        }
      }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId)!;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && pinchStart) {
        const k = span() / pinchStart.span;
        const m = mid();
        const { u, w } = at(m.x, m.y);
        // From the whole piece, closing the fingers leaves for the canvas, as it always has.
        if (pinchStart.fromWhole && span() / pinchStart.first < 0.6) {
          pts.clear();
          pinchStart = null;
          optsRef.current.onOut?.();
          return;
        }
        free(zoomAbout(pinchStart.view, k, u, w));
        pinchStart = { ...pinchStart, span: span(), view: view.current, fromWhole: pinchStart.fromWhole && isWhole(view.current) };
        return;
      }
      if (drag && pts.size === 1) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) drag.moved = true;
        if (!isWhole(view.current)) {
          const r = frame.getBoundingClientRect();
          free(panBy(view.current, (e.clientX - prev.x) / r.width, (e.clientY - prev.y) / r.height));
        }
      }
    };
    const up = (e: PointerEvent) => {
      const wasDrag = drag;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinchStart = null;
      if (pts.size > 0) return;
      drag = null;
      if (!wasDrag || wasDrag.moved || e.type === 'pointercancel') return;
      // A tap while closer is the way back to the whole piece (as the tiles' first tile is).
      if (!isWhole(view.current)) {
        lastTap = { t: 0, x: 0, y: 0 };
        optsRef.current.onFree?.(false);
        moveTo(WHOLE);
        return;
      }
      // At the whole piece, two taps close together go in toward that point.
      const now = performance.now();
      const near = Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30;
      if (now - lastTap.t < 320 && near) {
        lastTap = { t: 0, x: 0, y: 0 };
        const { u, w } = at(e.clientX, e.clientY);
        optsRef.current.onFree?.(true);
        moveTo(zoomAbout(view.current, TAP_SCALE, u, w));
        return;
      }
      lastTap = { t: now, x: e.clientX, y: e.clientY };
    };
    // A drag never selects the picture or drags it out as a file.
    const noDrag = (e: Event) => e.preventDefault();

    frame.addEventListener('wheel', onWheel, { passive: false });
    frame.addEventListener('pointerdown', down);
    frame.addEventListener('pointermove', move);
    frame.addEventListener('pointerup', up);
    frame.addEventListener('pointercancel', up);
    frame.addEventListener('dragstart', noDrag);
    return () => {
      frame.removeEventListener('wheel', onWheel);
      frame.removeEventListener('pointerdown', down);
      frame.removeEventListener('pointermove', move);
      frame.removeEventListener('pointerup', up);
      frame.removeEventListener('pointercancel', up);
      frame.removeEventListener('dragstart', noDrag);
    };
  }, [frameRef, opts.enabled, free, moveTo]);

  // Keys. Escape and the arrows belong to the detail while one is open, so they never leave the page
  // (PieceWayfinder listens on the window after this, and skips a key already handled).
  useEffect(() => {
    if (!opts.enabled) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey) return;
      const frame = frameRef.current;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const focused = !!frame && frame.contains(document.activeElement);
      const v = view.current;
      const whole = isWhole(v);
      if (!focused && whole) return;
      const step = 0.12;
      let next: ArtView | null = null;
      if (e.key === 'Escape' || e.key === '0') next = whole ? null : WHOLE;
      else if (e.key === '+' || e.key === '=') next = zoomAbout(v, 1.6, 0.5, 0.5);
      else if (e.key === '-' || e.key === '_') next = zoomAbout(v, 1 / 1.6, 0.5, 0.5);
      else if (!whole && e.key === 'ArrowLeft') next = panBy(v, step, 0);
      else if (!whole && e.key === 'ArrowRight') next = panBy(v, -step, 0);
      else if (!whole && e.key === 'ArrowUp') next = panBy(v, 0, step);
      else if (!whole && e.key === 'ArrowDown') next = panBy(v, 0, -step);
      if (!next) return;
      e.preventDefault();
      optsRef.current.onFree?.(!isWhole(next));
      moveTo(next);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [opts.enabled, frameRef, moveTo]);

  return { zoomed, moveTo };
}
