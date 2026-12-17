/**
 * How the Wander canvas shows itself without words (A22; Adrian, 16 December
 * 2026: "I don't even know I can scroll and zoom in and zoom out and move all
 * around this"). Pure, so it is tested directly.
 *
 * Four things teach the gestures instead of a sentence:
 *   1. Arrival: the canvas opens in its middle under a spotlight, and the
 *      works come up ring by ring outward, so it is plain there is more. Depth is seen before it is used.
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

/** The size of the whole grid in canvas pixels: every work once (A28). */
export interface Field {
  w: number;
  h: number;
}

/** How many cells span the width at rest. Never a whole number, so works are cut by both edges. */
export function cellsAcross(viewW: number): number {
  // A little closer in than before (Adrian, 15:17 UTC 16 December 2026: "we want to start a little closer in").
  if (viewW < 640) return 1.7;
  if (viewW < 1100) return 2.6;
  return 3.4;
}

/** The scale at which the whole grid, every work, is in view at once. */
export function fitScale(view: { w: number; h: number }, field: Field): number {
  return Math.min(MAX_SCALE, view.w / (field.w + CELL * 0.2), view.h / (field.h + CELL * 0.2));
}

/** The furthest view: a little past everything at once. There is nothing beyond it, so zooming out ends there. */
export function furthestScale(view: { w: number; h: number }, field: Field): number {
  return Math.max(0.02, Math.min(fitScale(view, field) * 0.85, restScale(view) * 0.6));
}

function restScale(view: { w: number; h: number }): number {
  return Math.min(1, view.w / (CELL * cellsAcross(view.w)));
}

/**
 * The resting view: a few works across, the work nearest the middle of the
 * grid dead centre, the rest running off every edge.
 */
export function restView(view: { w: number; h: number }, field: Field, scale?: number): Camera {
  const middle = (len: number) => (Math.floor((Math.max(1, Math.round(len / CELL)) - 1) / 2) + 0.5) * CELL;
  return { scale: scale ?? restScale(view), x: middle(field.w), y: middle(field.h) };
}

/**
 * Arrival (A29): the canvas opens in the middle, the nearest works sharp and
 * lit as if under a spotlight, and the rest come up ring by ring outward.
 * This is how long a work waits before its picture is asked for: nothing at
 * the centre, a beat more for each cell further out, and nothing at all once
 * the arrival is over, so a work met while wandering loads at once.
 */
export const ARRIVAL_MS = 2600;
export function arrivalWait(distance: number, sinceArrivalMs: number): number {
  if (sinceArrivalMs >= ARRIVAL_MS) return 0;
  const ring = Math.max(0, distance / CELL - 0.6);
  return Math.max(0, Math.round(Math.min(ARRIVAL_MS, ring * 260) - sinceArrivalMs));
}

/** The camera never leaves the grid: its centre stays over the works, so the view is never empty ground. */
export function holdIn(cam: Camera, field: Field): Camera {
  const x = Math.max(0, Math.min(field.w, cam.x));
  const y = Math.max(0, Math.min(field.h, cam.y));
  return x === cam.x && y === cam.y ? cam : { ...cam, x, y };
}

/**
 * One frame of an eased zoom: the scale moves most of the way to `goal` and
 * settles, so a wheel, a key or the depth line glide instead of jumping.
 */
export function easeScale(scale: number, goal: number, dtMs: number): number {
  const k = 1 - Math.exp(-dtMs / 110);
  const next = scale * Math.pow(goal / scale, k);
  return Math.abs(Math.log(goal / next)) < 0.002 ? goal : next;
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
 * that work, the same as touching it (Adrian, 16 December 2026: "once I zoom
 * in to a certain point of the art, it should actually be similar to clicking
 * on it"). This is how much further the zoom must push: one more nudge.
 */
export const ENTER_FACTOR = 1.12;

/**
 * The scale at which a work's tile is about the size its art has on its own
 * page: 74% of the view high, or the page's art column wide, whichever comes
 * first (R25: going into a piece is one continuous move, so the piece opens
 * when the tile has reached that size and the way out starts from it). The
 * widths are the piece page's own, measured by its thread: about 42% of the
 * view from 1024 wide, and the view less 72 px on a phone.
 */
export const PAGE_ART_HIGH = 0.74;
export const PAGE_ART_WIDE = 0.42;
export function pageArtScale(view: { w: number; h: number }, tile: { w: number; h: number }): number {
  const wide = view.w >= 1024 ? view.w * PAGE_ART_WIDE : view.w - 72;
  return Math.min((view.h * PAGE_ART_HIGH) / tile.h, wide / tile.w);
}
