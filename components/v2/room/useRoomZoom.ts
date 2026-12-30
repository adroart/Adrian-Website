import { useCallback, useEffect, useRef, useState } from 'react';

import { useReducedMotion } from '../foundation/useReducedMotion';
import { AT_REST, betweenRooms, panRoom, zoomRoom, type Box, type RoomView, type Stage } from '../../../utils/v2/roomZoom';

const MOVE_MS = 360;
/** One press of the plus or minus button. */
const PRESS = 1.6;
/** A double click or double tap goes this far in. */
const TAP = 2.5;

export interface RoomFrame { base: Box; stage: Stage; /** The middle of the piece, where the first press of plus goes. */ focus: { x: number; y: number } | null }

/**
 * Going closer to the room and back out (Adrian, 30 December 2026: "There should also be a zoom. To zoom in and
 * out of the pictures", S16): the two buttons, the wheel, a trackpad or two-finger pinch, and a double tap. A
 * plain scroll down goes closer, as on the canvas (R42). In close, a drag looks around; at rest it moves the piece.
 */
export function useRoomZoom(ref: React.RefObject<HTMLElement | null>, frame: React.RefObject<RoomFrame | null>, opts: { key: string; paused: boolean; onTapPiece: (id: string) => void; onPinch: () => void }) {
  const reduced = useReducedMotion();
  const [view, setView] = useState<RoomView>(AT_REST);
  const [live, setLive] = useState(false);
  const now = useRef(view);
  const anim = useRef(0);
  const quiet = useRef(0);
  const o = useRef(opts);
  o.current = opts;

  const put = useCallback((v: RoomView) => {
    now.current = v;
    setView(v);
    setLive(true);
    window.clearTimeout(quiet.current);
    quiet.current = window.setTimeout(() => setLive(false), 160);
  }, []);
  const stop = () => cancelAnimationFrame(anim.current);
  const go = useCallback((to: RoomView) => {
    stop();
    const f = frame.current;
    if (reduced || !f) { put(to); return; }
    const from = now.current;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.max(0, (t - t0) / MOVE_MS);
      put(betweenRooms(from, to, f.base, f.stage, k));
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }, [frame, put, reduced]);
  const press = (way: 1 | -1) => {
    const f = frame.current;
    if (!f) return;
    const v = now.current;
    const mid = { x: f.stage.width / 2, y: f.stage.height / 2 };
    // From the room as it opens, going closer heads for the piece.
    const at = way > 0 && v.z <= 1.01 && f.focus ? f.focus : mid;
    let factor = way > 0 ? PRESS : 1 / PRESS;
    // A press never skips past the room as it opened.
    if ((v.z > 1.01 && v.z * factor < 1) || (v.z < 0.99 && v.z * factor > 1)) factor = 1 / v.z;
    let to = zoomRoom(v, f.base, f.stage, factor, at.x, at.y);
    if (at !== mid) to = panRoom(to, f.base, f.stage, mid.x - at.x, mid.y - at.y);
    // Back at the size it opened, it stands where it opened.
    go(Math.abs(to.z - 1) < 0.005 ? AT_REST : to);
  };

  // A new room or a new piece is seen as it opens.
  useEffect(() => { stop(); now.current = AT_REST; setView(AT_REST); }, [opts.key]);
  useEffect(() => () => { stop(); window.clearTimeout(quiet.current); }, []);

  const paused = opts.paused;
  useEffect(() => {
    const el = ref.current;
    if (!el || paused) return undefined;
    const at = (x: number, y: number) => {
      const r = el.getBoundingClientRect();
      return { x: x - r.left, y: y - r.top };
    };
    const zoomTo = (factor: number, x: number, y: number) => {
      const f = frame.current;
      if (!f) return;
      stop();
      put(zoomRoom(now.current, f.base, f.stage, factor, x, y));
    };
    const onWheel = (e: WheelEvent) => {
      const pinch = e.ctrlKey || e.metaKey;
      // Where the page itself scrolls (a very low window), a plain scroll stays the page's.
      if (!pinch && !el.closest('.v2-place-full') && document.documentElement.scrollHeight > window.innerHeight + 4) return;
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      const p = at(e.clientX, e.clientY);
      zoomTo(Math.exp(pinch ? -dy * 0.01 : dy * 0.0025), p.x, p.y);
    };

    const pts = new Map<number, { x: number; y: number }>();
    let span = 0;
    let look: { x: number; y: number; moved: boolean; piece: string | null } | null = null;
    let start: { x: number; y: number } | null = null;
    let pinched = false;
    let last = { t: 0, x: 0, y: 0 };
    const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const t = e.target as Element;
      if (t.closest('[data-resize]')) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        e.stopPropagation();
        span = gap();
        look = null;
        pinched = true;
        o.current.onPinch();
        return;
      }
      if (pts.size > 2) return;
      stop();
      pinched = false;
      start = { x: e.clientX, y: e.clientY };
      const piece = t.closest<HTMLElement>('[data-piece-id]')?.dataset.pieceId ?? null;
      if (now.current.z > 1.02 || !piece) {
        look = { x: e.clientX, y: e.clientY, moved: false, piece };
        // In close the piece stays where it hangs, and the hand looks around.
        if (piece) e.stopPropagation();
        el.setPointerCapture?.(e.pointerId);
      }
    };
    const move = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const f = frame.current;
      if (!f) return;
      if (pts.size === 2) {
        e.stopPropagation();
        const [a, b] = [...pts.values()];
        const g = gap();
        const m = at((a.x + b.x) / 2, (a.y + b.y) / 2);
        if (span > 0) zoomTo(g / span, m.x, m.y);
        span = g;
        return;
      }
      if (!look) return;
      e.stopPropagation();
      if (!look.moved && Math.hypot(e.clientX - look.x, e.clientY - look.y) < 5) return;
      const from = look.moved ? prev : look;
      look.moved = true;
      stop();
      put(panRoom(now.current, f.base, f.stage, e.clientX - from.x, e.clientY - from.y));
    };
    const up = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return;
      const was = look;
      if (was) e.stopPropagation();
      look = null;
      if (pinched || pts.size > 0 || e.type === 'pointercancel' || !start) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) return;
      const t = performance.now();
      if (t - last.t < 320 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) {
        last = { t: 0, x: 0, y: 0 };
        const f = frame.current;
        const p = at(e.clientX, e.clientY);
        if (f) go(now.current.z > 1.05 ? AT_REST : zoomRoom(now.current, f.base, f.stage, TAP / now.current.z, p.x, p.y));
        return;
      }
      last = { t, x: e.clientX, y: e.clientY };
      if (was?.piece) o.current.onTapPiece(was.piece);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    // Heard on the way down, before the piece's own drag, so in close a drag looks around instead.
    el.addEventListener('pointerdown', down, true);
    el.addEventListener('pointermove', move, true);
    el.addEventListener('pointerup', up, true);
    el.addEventListener('pointercancel', up, true);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', down, true);
      el.removeEventListener('pointermove', move, true);
      el.removeEventListener('pointerup', up, true);
      el.removeEventListener('pointercancel', up, true);
    };
  }, [ref, frame, paused, opts.key, go, put]);

  return { view, live, press };
}
