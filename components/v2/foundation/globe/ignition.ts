/**
 * Ignition: the moment a piece becomes a light (canon/why/totality.md 8.2,
 * step 4; ticket G4). Pure timeline, no drawing, so it is tested directly
 * (tests/v2-globe-ignition.test.ts) and any renderer can play it.
 *
 * What it plays, from the locked flow:
 * - The globe turns until their city holds still at the centre.
 * - Their light comes on: it swells once and settles. Nothing loops.
 * - Lines draw from it to the nearest lights, and for one of the 64 a warmer
 *   thread to each of its kin. Each line draws once, under a second and a half.
 * - A tap completes it at once.
 * - Reduced motion: clean fades, the lines simply present.
 * - In this flow a lit point is warm ink, not brass (brass is only for what
 *   can be pressed). The renderer takes the colour; this file only says which
 *   lines are kin.
 * - Placement off: nothing on the globe changes. The caller does not play
 *   ignition at all, and the person is Light N all the same.
 *
 * Timing is a single table (IGNITION_TIMING) so it can be tuned by eye
 * without touching the logic.
 */
import { angle, toVec, type Vec3 } from './network';

export const IGNITION_TIMING = Object.freeze({
  /** the turn to their city */
  turnMs: 1600,
  /** the pause with the city held still before the light comes on */
  holdMs: 250,
  /** the swell: up past its glow, then down to it */
  swellMs: 900,
  /** when the first line starts, after the light begins */
  linesAfterMs: 450,
  /** each line's draw; locked under a second and a half */
  lineMs: 1200,
  /** the gap between one line starting and the next */
  lineStaggerMs: 140,
  /** reduced motion: one clean fade for everything */
  fadeMs: 600,
  /** how far past its own glow the swell reaches */
  swellOvershoot: 0.35,
});

export interface IgnitionLightRef {
  lat: number;
  lng: number;
}

export interface IgnitionPlan {
  /** where the view starts: the studio, or wherever it was */
  from: { lat: number; lng: number };
  /** their city */
  to: { lat: number; lng: number };
  /** the glow the new light settles at (utils/resonantGrid.ts) */
  glow: number;
  /** indexes into the scene's lights: the nearest, and the kin (warmer) */
  lines: Array<{ to: number; kin: boolean }>;
  reducedMotion: boolean;
}

export interface IgnitionFrame {
  /** where the view is turned to now */
  centre: { lat: number; lng: number };
  /** 0 before the light, rising past `glow` and settling at it */
  lightGlow: number;
  /** 0 to 1: how present the new light is (opacity) */
  lightPresence: number;
  /** each line's draw, 0 to 1, in plan order */
  lines: Array<{ to: number; kin: boolean; drawn: number }>;
  done: boolean;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const easeOut = (v: number) => 1 - Math.pow(1 - v, 3);

/** Shortest turn in longitude, so the globe never spins the long way round. */
export function lerpLng(a: number, b: number, t: number): number {
  let d = ((b - a + 540) % 360) - 180;
  if (d === -180) d = 180;
  const v = a + d * t;
  return ((v + 540) % 360) - 180;
}

/** The nearest lights to a point, by angle on the sphere, never itself. */
export function nearestLights(points: readonly IgnitionLightRef[], at: IgnitionLightRef, count = 3, skip?: number): number[] {
  const p: Vec3 = toVec(at.lat, at.lng);
  return points
    .map((l, i) => ({ i, d: angle(p, toVec(l.lat, l.lng)) }))
    .filter(({ i, d }) => i !== skip && d > 1e-6)
    .sort((x, y) => x.d - y.d || x.i - y.i)
    .slice(0, count)
    .map(({ i }) => i);
}

/** Builds the line list: kin first (warmer, each one), then the nearest that are not kin. */
export function ignitionLines(points: readonly IgnitionLightRef[], at: IgnitionLightRef, kin: readonly number[] = [], nearest = 3, self?: number): IgnitionPlan['lines'] {
  const kinSet = new Set(kin.filter((i) => i !== self && i >= 0 && i < points.length));
  const near = nearestLights(points, at, nearest + kinSet.size, self).filter((i) => !kinSet.has(i)).slice(0, nearest);
  return [...near.map((to) => ({ to, kin: false })), ...[...kinSet].map((to) => ({ to, kin: true }))];
}

/** The whole length of a plan, in milliseconds. */
export function ignitionDuration(plan: IgnitionPlan): number {
  const T = IGNITION_TIMING;
  if (plan.reducedMotion) return T.fadeMs;
  const lightAt = T.turnMs + T.holdMs;
  const lastLineEnd = plan.lines.length ? lightAt + T.linesAfterMs + (plan.lines.length - 1) * T.lineStaggerMs + T.lineMs : 0;
  return Math.max(lightAt + T.swellMs, lastLineEnd);
}

/** The finished state, used for a tap, for reduced motion's end, and for any time past the end. */
export function finalFrame(plan: IgnitionPlan): IgnitionFrame {
  return {
    centre: { ...plan.to },
    lightGlow: plan.glow,
    lightPresence: 1,
    lines: plan.lines.map((l) => ({ ...l, drawn: 1 })),
    done: true,
  };
}

/** The frame at `ms` since ignition began. */
export function ignitionFrame(plan: IgnitionPlan, ms: number): IgnitionFrame {
  const T = IGNITION_TIMING;
  if (ms >= ignitionDuration(plan)) return finalFrame(plan);
  if (plan.reducedMotion) {
    // Clean fades: the view is already at their city, the lines simply present.
    const f = smooth(clamp01(ms / T.fadeMs));
    return {
      centre: { ...plan.to },
      lightGlow: plan.glow,
      lightPresence: f,
      lines: plan.lines.map((l) => ({ ...l, drawn: 1 })),
      done: false,
    };
  }
  const turn = smooth(clamp01(ms / T.turnMs));
  const centre = {
    lat: plan.from.lat + (plan.to.lat - plan.from.lat) * turn,
    lng: lerpLng(plan.from.lng, plan.to.lng, turn),
  };
  const lightAt = T.turnMs + T.holdMs;
  const s = clamp01((ms - lightAt) / T.swellMs);
  // Up past its glow in the first third, then down to rest. Once, never again.
  const peak = Math.min(1, plan.glow * (1 + T.swellOvershoot));
  const lightGlow = s <= 0 ? 0 : s < 1 / 3 ? peak * easeOut(s * 3) : peak + (plan.glow - peak) * smooth((s - 1 / 3) * 1.5);
  const lines = plan.lines.map((l, k) => {
    const start = lightAt + T.linesAfterMs + k * T.lineStaggerMs;
    return { ...l, drawn: easeOut(clamp01((ms - start) / T.lineMs)) };
  });
  return { centre, lightGlow, lightPresence: s > 0 ? 1 : 0, lines, done: false };
}

/**
 * A small player around the timeline: start, read the current frame, tap to
 * complete. The clock is passed in so tests and stills can step it.
 */
export function createIgnition(plan: IgnitionPlan, now: () => number = () => performance.now()) {
  const started = now();
  let completed = false;
  return {
    plan,
    frame(): IgnitionFrame {
      return completed ? finalFrame(plan) : ignitionFrame(plan, now() - started);
    },
    /** a tap completes it */
    complete() {
      completed = true;
    },
    get duration() {
      return ignitionDuration(plan);
    },
  };
}
