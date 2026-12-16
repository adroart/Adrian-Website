/**
 * Vector outlines to clean, simplified contours: the geometry half of the
 * layer model pipeline (backlog 2C.4). Pure and dependency free, so it runs in
 * the build script and in the unit tests alike. Nothing here runs in the
 * visitor's browser: the browser only gets the packed display mesh.
 *
 * Steps: parse SVG path data, flatten curves, simplify past cutting accuracy
 * (a display mesh, never a cut file), then sort the rings into outer shapes
 * and the holes inside them.
 */

export type Pt = [number, number];
export type Ring = Pt[];

/** One filled region: an outer ring and the holes cut out of it. */
export interface Region {
  outer: Ring;
  holes: Ring[];
}

const NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;

function tokens(d: string): Array<string | number> {
  const out: Array<string | number> = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d))) out.push(m[1] ?? Number(m[2]));
  return out;
}

function cubic(a: Pt, b: Pt, c: Pt, d: Pt, tol: number, out: Ring) {
  // Adaptive flattening by control polygon length against chord length.
  const chord = Math.hypot(d[0] - a[0], d[1] - a[1]);
  const poly = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(d[0] - c[0], d[1] - c[1]);
  const n = Math.max(1, Math.min(64, Math.ceil(Math.sqrt((poly - chord + 1e-9) / tol) * 2 + poly / (tol * 40))));
  for (let i = 1; i <= n; i += 1) {
    const t = i / n;
    const u = 1 - t;
    out.push([
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
    ]);
  }
}

/**
 * SVG path data to closed rings of points, curves flattened to within `tol`.
 * Handles every command Illustrator and pdftocairo write (M L H V C S Q T Z,
 * absolute and relative). An arc is taken as a straight line to its end point.
 */
export function parsePath(d: string, tol = 0.5): Ring[] {
  const t = tokens(d);
  const rings: Ring[] = [];
  let ring: Ring = [];
  let cur: Pt = [0, 0];
  let start: Pt = [0, 0];
  let lastCtrl: Pt | null = null;
  let lastQuad: Pt | null = null;
  let cmd = '';
  let i = 0;
  const num = () => t[i++] as number;
  const close = () => {
    if (ring.length > 2) rings.push(ring);
    ring = [];
  };
  while (i < t.length) {
    if (typeof t[i] === 'string') cmd = t[i++] as string;
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? cur[0] : 0;
    const oy = rel ? cur[1] : 0;
    switch (cmd.toUpperCase()) {
      case 'M': {
        close();
        cur = [ox + num(), oy + num()];
        start = cur;
        ring.push(cur);
        cmd = rel ? 'l' : 'L';
        lastCtrl = lastQuad = null;
        break;
      }
      case 'L':
        cur = [ox + num(), oy + num()];
        ring.push(cur);
        lastCtrl = lastQuad = null;
        break;
      case 'H':
        cur = [(rel ? cur[0] : 0) + num(), cur[1]];
        ring.push(cur);
        lastCtrl = lastQuad = null;
        break;
      case 'V':
        cur = [cur[0], (rel ? cur[1] : 0) + num()];
        ring.push(cur);
        lastCtrl = lastQuad = null;
        break;
      case 'C': {
        const b: Pt = [ox + num(), oy + num()];
        const c: Pt = [ox + num(), oy + num()];
        const e: Pt = [ox + num(), oy + num()];
        cubic(cur, b, c, e, tol, ring);
        lastCtrl = c;
        lastQuad = null;
        cur = e;
        break;
      }
      case 'S': {
        const b: Pt = lastCtrl ? [2 * cur[0] - lastCtrl[0], 2 * cur[1] - lastCtrl[1]] : cur;
        const c: Pt = [ox + num(), oy + num()];
        const e: Pt = [ox + num(), oy + num()];
        cubic(cur, b, c, e, tol, ring);
        lastCtrl = c;
        lastQuad = null;
        cur = e;
        break;
      }
      case 'Q':
      case 'T': {
        const q: Pt = cmd.toUpperCase() === 'Q'
          ? [ox + num(), oy + num()]
          : lastQuad ? [2 * cur[0] - lastQuad[0], 2 * cur[1] - lastQuad[1]] : cur;
        const e: Pt = [ox + num(), oy + num()];
        const b: Pt = [cur[0] + (2 / 3) * (q[0] - cur[0]), cur[1] + (2 / 3) * (q[1] - cur[1])];
        const c: Pt = [e[0] + (2 / 3) * (q[0] - e[0]), e[1] + (2 / 3) * (q[1] - e[1])];
        cubic(cur, b, c, e, tol, ring);
        lastQuad = q;
        lastCtrl = null;
        cur = e;
        break;
      }
      case 'A': {
        i += 5;
        cur = [ox + num(), oy + num()];
        ring.push(cur);
        lastCtrl = lastQuad = null;
        break;
      }
      case 'Z':
        cur = start;
        close();
        lastCtrl = lastQuad = null;
        // A Z with no following command letter: stop if the next token is a number.
        if (typeof t[i] === 'number') cmd = rel ? 'l' : 'L';
        break;
      default:
        i += 1;
    }
  }
  close();
  return rings;
}

export function signedArea(r: Ring): number {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i, i += 1) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return a / 2;
}

function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/** Douglas and Peucker on a closed ring. */
export function simplify(r: Ring, tol: number): Ring {
  if (r.length < 4) return r;
  // Drop a duplicated closing point.
  const ring = Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 1e-9 ? r.slice(0, -1) : r;
  // Split at the point farthest from the first, so both halves are open chains.
  let far = 0;
  let fd = -1;
  for (let i = 1; i < ring.length; i += 1) {
    const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]);
    if (d > fd) {
      fd = d;
      far = i;
    }
  }
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[far] = 1;
  const stack: Array<[number, number]> = [[0, far], [far, ring.length]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const pb = ring[b % ring.length];
    let idx = -1;
    let md = tol;
    for (let i = a + 1; i < b; i += 1) {
      const d = segDist(ring[i], ring[a], pb);
      if (d > md) {
        md = d;
        idx = i;
      }
    }
    if (idx >= 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return ring.filter((_, i) => keep[i]);
}

/** Snap to a grid of `step` and drop points that collapse onto their neighbour. */
export function quantise(r: Ring, step: number): Ring {
  const out: Ring = [];
  for (const p of r) {
    const q: Pt = [Math.round(p[0] / step) * step, Math.round(p[1] / step) * step];
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== q[0] || prev[1] !== q[1]) out.push(q);
  }
  if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  return out;
}

export function pointInRing(p: Pt, r: Ring): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i, i += 1) {
    const [xi, yi] = r[i];
    const [xj, yj] = r[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Sort rings into filled regions by nesting depth: a ring inside an even
 * number of others is an outer shape, inside an odd number it is a hole of the
 * smallest ring around it. Laser cut layers never self-overlap, so this reads
 * both even-odd and non-zero files the same way. Outer rings come back
 * counter-clockwise (in y-up space) and holes clockwise.
 */
export function toRegions(rings: Ring[]): Region[] {
  const items = rings
    .filter((r) => r.length >= 3 && Math.abs(signedArea(r)) > 1e-6)
    .map((r) => ({ r, area: Math.abs(signedArea(r)) }))
    .sort((a, b) => b.area - a.area);
  const parent: number[] = items.map(() => -1);
  const depth: number[] = items.map(() => 0);
  for (let i = 0; i < items.length; i += 1) {
    // The smallest earlier (larger) ring that contains this one.
    for (let j = i - 1; j >= 0; j -= 1) {
      if (pointInRing(items[i].r[0], items[j].r) && pointInRing(items[i].r[Math.floor(items[i].r.length / 2)], items[j].r)) {
        parent[i] = j;
        depth[i] = depth[j] + 1;
        break;
      }
    }
  }
  const regions = new Map<number, Region>();
  const orient = (r: Ring, ccw: boolean) => ((signedArea(r) < 0) === ccw ? r : [...r].reverse());
  items.forEach((it, i) => {
    if (depth[i] % 2 === 0) regions.set(i, { outer: orient(it.r, true), holes: [] });
  });
  items.forEach((it, i) => {
    if (depth[i] % 2 === 1) regions.get(parent[i])?.holes.push(orient(it.r, false));
  });
  return [...regions.values()];
}

/** Bounds of a set of rings. */
export function bounds(rings: Ring[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rings) {
    for (const [x, y] of r) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return { minX, minY, maxX, maxY };
}

export { NUM };
