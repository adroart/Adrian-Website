/**
 * The resonant grid's lines (A26, Adrian 16 December 2026): low arcs that
 * rise a little off the planet and trace its curve, from piece to piece.
 * "The art pieces are what create the lights, not these sacred geometries
 * overlaid on top of it. Think sophisticated." Look B of the line study
 * (canon/blueprint/prototypes/line-geometry/b-refined.html), lowered.
 *
 * Every idea is a switch in GRID_LOOK, so Adrian's picks on that page can
 * turn any of them off without touching the drawing.
 */
import type { Vec3 } from './network';
import { angle } from './network';

export const GRID_LOOK = {
  /** Arcs rise with distance, capped low; off = a lift that ignores distance. */
  lowArcs: true,
  /** A small light travels each line, slower on the long ones. */
  pulse: true,
  /** A line is as bright as the two places it joins are fed (G-rule: glow is feeding). */
  fed: true,
  /** Thin in the middle, fuller where it meets a place. */
  taper: true,
  /** A faint trace on the ground under each arc. */
  ground: true,
  /** The whole grid breathes together, slowly. */
  breath: true,
  /** Pointing at a place wakes its lines and quiets the rest. */
  hover: true,
  /** Lines show at rest. Off for the lit Earth: the glow lights the land, and lines rise only when a place is touched. */
  atRest: false,
};
export type GridLook = typeof GRID_LOOK;

/** The line joining pieces in the order people joined (G82): always there, or only while playing or touching a light. */
export const ORDER_LINE = 'always' as 'always' | 'touch';

/** How far an arc rises at its middle, as a share of the globe's radius. Never higher than 0.09. */
export const ARC_MAX_LIFT = 0.09;
export function arcLift(a: Vec3, b: Vec3, look: Pick<GridLook, 'lowArcs'> = GRID_LOOK): number {
  if (!look.lowArcs) return 0.05;
  return Math.min(ARC_MAX_LIFT, 0.01 + angle(a, b) * 0.055);
}

/** The point `t` (0 to 1) of the way along the arc from a to b, lifted off the unit sphere. */
export function arcPoint(a: Vec3, b: Vec3, t: number, lift: number): Vec3 {
  const om = angle(a, b);
  let p: Vec3;
  if (om < 1e-6) p = [a[0], a[1], a[2]];
  else {
    const s = Math.sin(om);
    const u = Math.sin((1 - t) * om) / s;
    const v = Math.sin(t * om) / s;
    p = [u * a[0] + v * b[0], u * a[1] + v * b[1], u * a[2] + v * b[2]];
  }
  const k = 1 + lift * Math.sin(Math.PI * t);
  return [p[0] * k, p[1] * k, p[2] * k];
}

/** Points along the arc, `drawn` (0 to 1) of the way, steps by length so short lines stay cheap. */
export function arcPath(a: Vec3, b: Vec3, lift: number, drawn = 1): Vec3[] {
  const steps = Math.max(6, Math.min(48, Math.round(angle(a, b) * 30)));
  const end = Math.max(0, Math.min(1, drawn));
  const out: Vec3[] = [];
  for (let k = 0; k <= steps; k += 1) out.push(arcPoint(a, b, (k / steps) * end, lift));
  return out;
}

/** 1 at both ends, thinning toward the middle. */
export const arcTaper = (u: number, look: Pick<GridLook, 'taper'> = GRID_LOOK) =>
  (look.taper ? 0.45 + 0.55 * Math.abs(Math.cos(Math.PI * u)) : 1);

/** A line's brightness from the feeding of its two ends (each 0 to 1): never dark, never a count. */
export const arcFed = (fa: number, fb: number, look: Pick<GridLook, 'fed'> = GRID_LOOK) =>
  (look.fed ? 0.35 + 0.65 * Math.sqrt(Math.max(0, fa) * Math.max(0, fb)) : 1);

/** Where the travelling light is on line `k` at time `ms`, 0 to 1; long lines travel slower. */
export function pulseAt(ms: number, a: Vec3, b: Vec3, k: number): number {
  const speed = 0.12 / Math.max(0.35, angle(a, b));
  const u = ((ms / 1000) * speed + k * 0.37) % 1;
  return u < 0 ? u + 1 : u;
}

/** The grid's shared breath at time `ms`. */
export const gridBreath = (ms: number, look: Pick<GridLook, 'breath'> = GRID_LOOK) =>
  (look.breath ? 1 + 0.12 * Math.sin((ms / 1000) * 0.7) : 1);
