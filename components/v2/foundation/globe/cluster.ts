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

/** One place per distinct city, each with its lights. Deterministic. */
export function places(points: ClusterPoint[]): Array<{ members: number[]; lat: number; lng: number; vec: Vec3 }> {
  const out: Array<{ members: number[]; lat: number; lng: number; vec: Vec3 }> = [];
  points.forEach((p, i) => {
    const v = toVec(p.lat, p.lng);
    const at = out.find((o) => angle(o.vec, v) < SAME_PLACE_RAD);
    if (at) at.members.push(i);
    else out.push({ members: [i], lat: p.lat, lng: p.lng, vec: v });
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
  for (const p of ps) {
    const near = clusters.find((c) => angle(c.vec, p.vec) < thresholdRad);
    if (near) near.members.push(...p.members);
    else clusters.push({ members: [...p.members], lat: p.lat, lng: p.lng, vec: p.vec, order: p.order });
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
