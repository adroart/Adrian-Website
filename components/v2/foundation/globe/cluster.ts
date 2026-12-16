/**
 * Many lights at one place (canon/rulings.md G30 and G31). Pure, so the
 * renderer, the studio embers and the tests share one layout.
 *
 * G30: "have like a spiraling orbiting dot so you could see many of them
 * together in one place, but no, it's in one point, not in the other map
 * points." Every work keeps its own light. Lights that sit closer together on
 * screen than a few pixels gather into one cluster, held at ONE real place
 * (the place with the most lights in it, never an average that could land in
 * the sea), and slowly spiral around it.
 *
 * G31: "when you zoom in, deeper you can start to see where they move around
 * the island." The cluster test is in screen pixels, so as the globe grows a
 * cluster splits into its real places, each still spiralling if it holds more
 * than one light. Lights in the same city never separate: the city is the
 * finest detail the grid ever shows (grid.md, Privacy: "the maximum detail you
 * can get is the city").
 */
import { angle, toVec, type Vec3 } from './network';

export interface ClusterPoint {
  lat: number;
  lng: number;
}

export interface Cluster {
  /** Indices of the lights in this cluster, in their input order. */
  members: number[];
  /** The real place the cluster is held at: the place with the most lights. */
  lat: number;
  lng: number;
  vec: Vec3;
}

/** Two lights closer than this sit in the same city (about 6 km; the curated city list gives one point per city). */
export const SAME_PLACE_RAD = 0.001;

/**
 * A grid over the unit sphere's 3D points, cell size `cell` (a chord, so two
 * points closer than `cell` along the sphere sit in neighbouring cells). Lets
 * the greedy groupings below find "the first group within reach" without
 * looking at every group, so thousands of lights stay quick (A34). Same
 * answers as a full scan: it returns the earliest-made group in reach.
 */
class SphereGrid {
  private cells = new Map<string, number[]>();
  constructor(private cell: number) {}
  private key(x: number, y: number, z: number) {
    return `${x},${y},${z}`;
  }
  private at(v: Vec3): [number, number, number] {
    return [Math.floor(v[0] / this.cell), Math.floor(v[1] / this.cell), Math.floor(v[2] / this.cell)];
  }
  add(v: Vec3, id: number) {
    const k = this.key(...this.at(v));
    const list = this.cells.get(k);
    if (list) list.push(id);
    else this.cells.set(k, [id]);
  }
  /** The smallest id within reach of `v` for which `near(id)` holds, or -1. */
  first(v: Vec3, near: (id: number) => boolean): number {
    const [x, y, z] = this.at(v);
    let best = -1;
    for (let dx = -1; dx <= 1; dx += 1)
      for (let dy = -1; dy <= 1; dy += 1)
        for (let dz = -1; dz <= 1; dz += 1) {
          const list = this.cells.get(this.key(x + dx, y + dy, z + dz));
          if (!list) continue;
          for (const id of list) if ((best === -1 || id < best) && near(id)) best = id;
        }
    return best;
  }
}

/** One place per distinct city, each with its lights. Deterministic. */
export function places(points: ClusterPoint[]): Array<{ members: number[]; lat: number; lng: number; vec: Vec3 }> {
  const out: Array<{ members: number[]; lat: number; lng: number; vec: Vec3 }> = [];
  const grid = new SphereGrid(SAME_PLACE_RAD * 1.01);
  points.forEach((p, i) => {
    const v = toVec(p.lat, p.lng);
    const at = grid.first(v, (id) => angle(out[id].vec, v) < SAME_PLACE_RAD);
    if (at >= 0) out[at].members.push(i);
    else {
      grid.add(v, out.length);
      out.push({ members: [i], lat: p.lat, lng: p.lng, vec: v });
    }
  });
  return out;
}

/**
 * Lights grouped so no two clusters sit closer than `thresholdRad` on the
 * sphere. On screen, thresholdRad = pixels / globe radius in pixels.
 * Greedy and stable: the busiest places claim their neighbours first.
 */
export function clusterLights(points: ClusterPoint[], thresholdRad: number): { clusters: Cluster[]; clusterOf: number[] } {
  const ps = places(points)
    .map((p, order) => ({ ...p, order }))
    .sort((a, b) => b.members.length - a.members.length || a.order - b.order);
  const clusters: Array<Cluster & { order: number }> = [];
  // A full scan for wide thresholds (few clusters); the grid when they are small and many.
  const grid = thresholdRad < 0.5 ? new SphereGrid(Math.max(thresholdRad, 1e-6) * 1.01) : null;
  for (const p of ps) {
    const at = grid
      ? grid.first(p.vec, (id) => angle(clusters[id].vec, p.vec) < thresholdRad)
      : clusters.findIndex((c) => angle(c.vec, p.vec) < thresholdRad);
    if (at >= 0) clusters[at].members.push(...p.members);
    else {
      grid?.add(p.vec, clusters.length);
      clusters.push({ members: [...p.members], lat: p.lat, lng: p.lng, vec: p.vec, order: p.order });
    }
  }
  clusters.sort((a, b) => a.order - b.order);
  const clusterOf = new Array<number>(points.length).fill(-1);
  const result: Cluster[] = clusters.map(({ order: _order, ...c }, ci) => {
    c.members.sort((x, y) => x - y);
    for (const m of c.members) clusterOf[m] = ci;
    return c;
  });
  return { clusters: result, clusterOf };
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/**
 * Where the k-th of `count` lights sits around its place, in screen pixels:
 * a golden angle spiral, so a crowd reads as one gathered place and every dot
 * stays its own. It turns slowly; the inner lights turn a little faster, like
 * a galaxy. With `timeMs` held at 0 (reduced motion) it is still.
 */
export function spiralOffset(index: number, count: number, timeMs: number, spacingPx = 6): [number, number] {
  if (count <= 1) return [0, 0];
  const r = spacingPx * Math.sqrt(index + 0.6);
  const turn = (timeMs / 1000) * (0.16 / (1 + r / 30));
  const a = index * GOLDEN + turn;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

/** The outer radius of a spiral of `count` lights, for the faint ring around a place. */
export function spiralRadius(count: number, spacingPx = 6): number {
  return count <= 1 ? 0 : spacingPx * Math.sqrt(count - 1 + 0.6);
}

/*
 * The planetary orbit (Adrian, 16 December 2026, blueprint note on the Atlas
 * globe: "I like the orbit. Think of it like a planetary orbit. For example,
 * the wider spiral", look E3-B). A crowd at one place sits on concentric
 * orbits around that one point, each orbit a faint ring with its lights spaced
 * evenly along it, the inner orbits turning faster than the outer ones. Same
 * promise as the spiral: every work its own light, all at one place.
 */

/** Lights on the innermost orbit; each orbit further out holds this many more. */
export const FIRST_ORBIT = 6;
/** Distance between orbits, in units of the crowd's spacing. */
export const ORBIT_STEP = 1.8;

/** At most this many orbits: a large crowd packs its orbits fuller instead of growing a disc (E3-B shows three or four). */
export const MAX_ORBITS = 4;

/** How many lights each orbit holds for a crowd of `count`, innermost first. */
export function orbitSizes(count: number): number[] {
  if (count <= 1) return [];
  const natural: number[] = [];
  for (let left = count, ring = 0; left > 0; ring += 1) {
    const take = Math.min(left, FIRST_ORBIT * (ring + 1));
    natural.push(take);
    left -= take;
  }
  if (natural.length <= MAX_ORBITS) return natural;
  // Share the crowd across the orbits in proportion to their length (1 : 2 : 3 : 4).
  const weights = Array.from({ length: MAX_ORBITS }, (_, r) => r + 1);
  const total = weights.reduce((a, b) => a + b, 0);
  const sizes = weights.map((w) => Math.floor((count * w) / total));
  for (let r = MAX_ORBITS - 1, left = count - sizes.reduce((a, b) => a + b, 0); left > 0; r = (r + MAX_ORBITS - 1) % MAX_ORBITS, left -= 1) sizes[r] += 1;
  return sizes;
}

/** Which orbit the k-th light sits on, its slot there, and how many share that orbit. */
export function orbitSlot(index: number, count: number): { ring: number; slot: number; slots: number } {
  const sizes = orbitSizes(count);
  let start = 0;
  for (let ring = 0; ring < sizes.length; ring += 1) {
    if (index < start + sizes[ring]) return { ring, slot: index - start, slots: sizes[ring] };
    start += sizes[ring];
  }
  return { ring: 0, slot: 0, slots: 1 };
}

/** How many orbits a crowd of `count` fills. */
export function orbitCount(count: number): number {
  return orbitSizes(count).length;
}

/** The radius of each orbit for a crowd, in pixels, innermost first. */
export function orbitRadii(count: number, spacingPx = 6): number[] {
  return Array.from({ length: orbitCount(count) }, (_, r) => spacingPx * ORBIT_STEP * (r + 1));
}

/**
 * Where the k-th of `count` lights sits around its place, in screen pixels,
 * on its orbit. Inner orbits turn faster, like planets. With `timeMs` held at
 * 0 (reduced motion) it is still.
 */
export function orbitOffset(index: number, count: number, timeMs: number, spacingPx = 6): [number, number] {
  if (count <= 1) return [0, 0];
  const { ring, slot, slots } = orbitSlot(index, count);
  const r = spacingPx * ORBIT_STEP * (ring + 1);
  const turn = (timeMs / 1000) * (0.28 / Math.pow(ring + 1, 1.5));
  const a = (slot / slots) * Math.PI * 2 + ring * 0.7 + turn;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

/*
 * The swarm (ruling A25, Adrian, 16 December 2026: "How can these orbits feel
 * more like clusters than circles? Right now they feel like rings. How can
 * they be almost amorphous clustering?"). It replaces the drawn orbits. A
 * crowd at one place is a loose cloud: the lights sit on a sunflower spread,
 * densest at the middle and thinning outward, each nudged off the pattern by
 * its own seeded jitter, and each drifts on its own small tilted loop with its
 * own speed and phase, so the group moves like a swarm and never turns as one
 * wheel. Lights still gather round one point (G30), loosely. Rank 0 sits
 * nearest the middle, so the caller ranks the bigger pieces first.
 */

/** A steady number in [0, 1) for a light and a purpose, the same every frame. */
export function seeded(index: number, salt: number): number {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** How far the cloud reaches for `count` lights at a spacing, in pixels (before the loops). */
export function swarmRadius(count: number, spacingPx = 6): number {
  return count <= 1 ? 0 : spacingPx * 1.15 * Math.sqrt(count);
}

/** Where the k-th of `count` lights sits in its cloud at a time, in screen pixels. Still at `timeMs` 0. */
export function swarmOffset(index: number, count: number, timeMs: number, spacingPx = 6): [number, number] {
  if (count <= 1) return [0, 0];
  // The sunflower spread, loosened: radius and angle each pushed off the pattern.
  const r0 = spacingPx * 1.15 * Math.sqrt(index + 0.5) * (0.78 + 0.44 * seeded(index, 1));
  const a0 = index * GOLDEN + (seeded(index, 2) - 0.5) * 0.9;
  const bx = Math.cos(a0) * r0;
  const by = Math.sin(a0) * r0;
  // Its own small tilted loop: size, flatness, tilt, speed and phase all its own.
  const t = timeMs / 1000;
  const ax = spacingPx * (0.45 + 0.75 * seeded(index, 3));
  const ay = ax * (0.3 + 0.5 * seeded(index, 4));
  const tilt = seeded(index, 5) * Math.PI;
  const speed = (0.18 + 0.42 * seeded(index, 6)) * (seeded(index, 7) < 0.5 ? -1 : 1);
  const ph = seeded(index, 8) * Math.PI * 2 + t * speed;
  const ex = Math.cos(ph) * ax;
  const ey = Math.sin(ph) * ay;
  // The whole cloud breathes a little, slower at the edge.
  const breathe = 1 + 0.06 * Math.sin(t * 0.35 + r0 * 0.05);
  return [
    bx * breathe + ex * Math.cos(tilt) - ey * Math.sin(tilt),
    by * breathe + ex * Math.sin(tilt) + ey * Math.cos(tilt),
  ];
}
