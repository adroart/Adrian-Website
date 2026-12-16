/**
 * How the Wander canvas shows itself without words (A22; Adrian, 16 December
 * 2026: "I don't even know I can scroll and zoom in and zoom out and move all
 * around this"). Pure, so it is tested directly.
 *
 * Four things teach the gestures instead of a sentence:
 *   1. Arrival: the canvas opens far out, a field of works to every edge, and
 *      dives in to the resting view. Depth is seen before it is used.
 *   2. A shown hand: on the first visit a touch point presses the canvas and
 *      drags it, then two points spread and it comes closer (`teachFrame`).
 *   3. Drift: left alone, the canvas is never quite still (`DRIFT`).
 *   4. The depth line at the right edge: a bead that rides up as you come
 *      closer (`depthOf`, `scaleAt`).
 */
import type { Camera } from './endlessField';
import { CELL } from './gridField';

export const MIN_SCALE = 0.1;
export const MAX_SCALE = 2.5;

/** How many cells span the width at rest. Never a whole number, so works are cut by both edges. */
export function cellsAcross(viewW: number): number {
  if (viewW < 640) return 2.3;
  if (viewW < 1100) return 3.4;
  return 4.6;
}

/** The resting view: a few works across, one of them dead centre, the rest running off every edge. */
export function restView(view: { w: number; h: number }, scale?: number): Camera {
  const s = scale ?? Math.min(1, view.w / (CELL * cellsAcross(view.w)));
  return { scale: s, x: CELL / 2, y: CELL / 2 };
}

/** Arrival starts this far out, then dives to the resting scale. */
export function arrivalScale(rest: number): number {
  return Math.max(MIN_SCALE, rest * 0.3);
}

/** Where the bead sits on the depth line: 0 furthest out, 1 closest. Even steps feel even, so it is a log scale. */
export function depthOf(scale: number, min = MIN_SCALE, max = MAX_SCALE): number {
  const k = Math.log(scale / min) / Math.log(max / min);
  return Math.max(0, Math.min(1, k));
}

/** The scale for a place on the depth line. */
export function scaleAt(depth: number, min = MIN_SCALE, max = MAX_SCALE): number {
  const k = Math.max(0, Math.min(1, depth));
  return min * Math.pow(max / min, k);
}

/** Drift, in screen pixels per second: slow enough to tap a work, plain enough to see. */
export const DRIFT = { x: 11, y: 4 } as const;
/** The canvas rests this long after a touch before it drifts again. */
export const DRIFT_IDLE_MS = 4000;

export interface TeachDot {
  /** Screen position inside the canvas. */
  x: number;
  y: number;
  /** 0 to 1. */
  opacity: number;
  /** True while the point is pressing the canvas. */
  down: boolean;
}

export interface TeachFrame {
  dots: TeachDot[];
  /** Total screen pixels the canvas has been dragged so far. */
  pan: { x: number; y: number };
  /** Total zoom so far, about the centre of the view. 1 at the start and the end. */
  zoom: number;
  done: boolean;
}

export const TEACH_MS = 5200;

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const span = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));

/**
 * The shown hand at `t` ms: one point presses and drags the canvas a third of
 * the way across, lets go and the canvas coasts; then two points spread, the
 * canvas comes closer, and they close again. It ends where the zoom began.
 */
export function teachFrame(t: number, view: { w: number; h: number }): TeachFrame {
  const cx = view.w / 2;
  const cy = view.h / 2;
  const reach = Math.min(view.w * 0.3, 360);
  // Drag: 300 to 1900 ms.
  const dragK = ease(span(t, 700, 1700));
  const coastK = 1 - Math.pow(1 - span(t, 1700, 2500), 3);
  const pan = { x: -(reach * dragK + reach * 0.22 * coastK), y: -(reach * 0.18 * dragK + reach * 0.04 * coastK) };
  const dots: TeachDot[] = [];
  if (t < 2000) {
    dots.push({
      x: cx + reach / 2 - reach * dragK,
      y: cy + reach * 0.09 - reach * 0.18 * dragK,
      opacity: span(t, 200, 500) * (1 - span(t, 1700, 2000)),
      down: t >= 520 && t < 1700,
    });
  }
  // Pinch: 2600 to 4900 ms.
  const openK = ease(span(t, 3000, 3800)) - ease(span(t, 4000, 4800));
  const zoom = 1 + 0.4 * openK;
  if (t >= 2600 && t < TEACH_MS) {
    const gap = Math.min(view.w * 0.09, 46) + Math.min(view.w * 0.16, 90) * openK;
    const opacity = span(t, 2600, 2900) * (1 - span(t, 4800, 5100));
    const down = t >= 2950 && t < 4800;
    dots.push({ x: cx - gap, y: cy + gap * 0.6, opacity, down });
    dots.push({ x: cx + gap, y: cy - gap * 0.6, opacity, down });
  }
  return { dots, pan, zoom, done: t >= TEACH_MS };
}

/**
 * Zooming in past the closest view, with a work in the middle, walks into
 * that work. This is how much further the fingers must spread to do it.
 */
export const ENTER_FACTOR = 1.5;
