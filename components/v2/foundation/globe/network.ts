/**
 * The web of grid lines between the works' lights (Adrian, 16 December 2026:
 * "there should be grid lines where all of the artworks connect to each
 * other"). Pure, so it is tested directly (tests/v2-globe-network.test.ts).
 *
 * The web is built so it reads as one connected net over the planet and never
 * as a hub and spokes: a minimum spanning tree joins every light, each light
 * then reaches its nearest neighbours, and a sparse set of long arcs crosses
 * the oceans.
 */

const RAD = Math.PI / 180;

export type Vec3 = [number, number, number];

/** A point on the unit sphere. y is north; z faces longitude 0. */
export function toVec(lat: number, lng: number): Vec3 {
  const la = lat * RAD;
  const lo = lng * RAD;
  return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** The angle between two points on the sphere, in radians. */
export function angle(a: Vec3, b: Vec3): number {
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
}

/** Points along the great circle from a to b (slerp), each on the unit sphere. */
export function greatCircle(a: Vec3, b: Vec3, steps = 32): Vec3[] {
  const om = angle(a, b);
  if (om < 1e-6) return [a, b];
  const s = Math.sin(om);
  const out: Vec3[] = [];
  for (let k = 0; k <= steps; k += 1) {
    const t = k / steps;
    const p = Math.sin((1 - t) * om) / s;
    const q = Math.sin(t * om) / s;
    out.push([p * a[0] + q * b[0], p * a[1] + q * b[1], p * a[2] + q * b[2]]);
  }
  return out;
}

export interface NetworkPoint {
  lat: number;
  lng: number;
}

/** Index pairs, smaller index first, each pair once. */
export type Edge = [number, number];

/**
 * The web between the points. Points closer than about 1 degree count as the
 * same place and are joined to the rest through their first point.
 */
export function buildNetwork(points: NetworkPoint[], neighbours = 2): Edge[] {
  const n = points.length;
  if (n < 2) return [];
  const v = points.map((p) => toVec(p.lat, p.lng));
  const seen = new Set<string>();
  const edges: Edge[] = [];
  const add = (i: number, j: number) => {
    if (i === j) return;
    const a = Math.min(i, j);
    const b = Math.max(i, j);
    if (angle(v[a], v[b]) < 0.017) return; // the same city: nothing to draw
    const key = `${a}-${b}`;
    if (seen.has(key)) return;
    seen.add(key);
    edges.push([a, b]);
  };

  // 1. A minimum spanning tree (Prim), so every light is joined to the web.
  const inTree = new Array<boolean>(n).fill(false);
  const best = new Array<number>(n).fill(Infinity);
  const from = new Array<number>(n).fill(-1);
  best[0] = 0;
  for (let step = 0; step < n; step += 1) {
    let u = -1;
    for (let i = 0; i < n; i += 1) if (!inTree[i] && (u === -1 || best[i] < best[u])) u = i;
    inTree[u] = true;
    if (from[u] >= 0) add(from[u], u);
    for (let i = 0; i < n; i += 1) {
      if (inTree[i]) continue;
      const d = angle(v[u], v[i]);
      if (d < best[i]) {
        best[i] = d;
        from[i] = u;
      }
    }
  }

  // 2. Each light to its nearest neighbours, so the tree becomes a mesh.
  for (let i = 0; i < n; i += 1) {
    const order = v
      .map((w, j) => ({ j, d: angle(v[i], w) }))
      .filter((o) => o.j !== i && o.d >= 0.017)
      .sort((a, b) => a.d - b.d);
    for (const o of order.slice(0, neighbours)) add(i, o.j);
  }

  // 3. A sparse set of long arcs: every fourth light reaches the light closest
  // to a quarter of the way round the world from it.
  for (let i = 0; i < n; i += 4) {
    let pick = -1;
    let gap = Infinity;
    for (let j = 0; j < n; j += 1) {
      if (j === i) continue;
      const g = Math.abs(angle(v[i], v[j]) - Math.PI / 2);
      if (g < gap) {
        gap = g;
        pick = j;
      }
    }
    if (pick >= 0 && angle(v[i], v[pick]) > 0.6) add(i, pick);
  }

  return edges;
}

/** True when every point is reachable from the first through the edges. Points at the same place count as joined. */
export function isConnected(points: NetworkPoint[], edges: Edge[]): boolean {
  const n = points.length;
  if (n < 2) return true;
  const v = points.map((p) => toVec(p.lat, p.lng));
  const parent = points.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const join = (a: number, b: number) => {
    parent[find(a)] = find(b);
  };
  for (const [a, b] of edges) join(a, b);
  for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) if (angle(v[i], v[j]) < 0.017) join(i, j);
  const root = find(0);
  return points.every((_, i) => find(i) === root);
}
