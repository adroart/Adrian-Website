/**
 * The endless field behind Wander (features.md FS6; backlog 2D.3). Pure, so it
 * is tested directly and can carry any layout: the hang repeats in every
 * direction like a tiled floor, so panning never reaches an edge, and only
 * the copies near the view are ever mounted.
 *
 * The camera is a canvas point at the centre of the viewport and a scale. It
 * may wander anywhere; `normalise` folds it back into the first tile for
 * storage, which shows exactly the same view.
 */

export interface Camera {
  x: number;
  y: number;
  scale: number;
}

export interface FieldSpot {
  id: string;
  x: number;
  y: number;
  w: number;
  /** Height when the spot is not square. */
  h?: number;
}

export interface Tile {
  /** The size of one repeat of the hang, including the gap to the next. */
  w: number;
  h: number;
}

export interface Copy<S extends FieldSpot> {
  spot: S;
  /** Canvas position of this copy. */
  x: number;
  y: number;
  /** Stable React key: the work and which repeat it is. */
  key: string;
}

/** Every copy of every spot within the view (plus a margin in screen pixels). */
export function visibleCopies<S extends FieldSpot>(
  spots: S[],
  cam: Camera,
  view: { w: number; h: number },
  tile: Tile,
  marginPx = 0,
): Array<Copy<S>> {
  const halfW = (view.w / 2 + marginPx) / cam.scale;
  const halfH = (view.h / 2 + marginPx) / cam.scale;
  const out: Array<Copy<S>> = [];
  for (const s of spots) {
    const r = Math.max(s.w, s.h ?? s.w) / 2;
    const i0 = Math.ceil((cam.x - halfW - r - s.x) / tile.w);
    const i1 = Math.floor((cam.x + halfW + r - s.x) / tile.w);
    const j0 = Math.ceil((cam.y - halfH - r - s.y) / tile.h);
    const j1 = Math.floor((cam.y + halfH + r - s.y) / tile.h);
    for (let i = i0; i <= i1; i += 1) {
      for (let j = j0; j <= j1; j += 1) {
        out.push({ spot: s, x: s.x + i * tile.w, y: s.y + j * tile.h, key: `${s.id}@${i},${j}` });
      }
    }
  }
  return out;
}

/** The same view, folded into the first tile. */
export function normalise(cam: Camera, tile: Tile): Camera {
  const mod = (v: number, m: number) => ((v % m) + m) % m;
  return { x: mod(cam.x, tile.w), y: mod(cam.y, tile.h), scale: cam.scale };
}

/** Zoom by `factor` about a screen point, keeping that point still. */
export function zoomAbout(cam: Camera, view: { w: number; h: number }, px: number, py: number, factor: number, min: number, max: number): Camera {
  const cx = (px - view.w / 2) / cam.scale + cam.x;
  const cy = (py - view.h / 2) / cam.scale + cam.y;
  const scale = Math.min(max, Math.max(min, cam.scale * factor));
  return { scale, x: cx - (px - view.w / 2) / scale, y: cy - (py - view.h / 2) / scale };
}

/**
 * The nearest copy in a direction, for the arrow keys: ahead of the camera,
 * weighted against straying sideways. Stable, so the order is the same on
 * every visit.
 */
export function nextInDirection<S extends FieldSpot>(copies: Array<Copy<S>>, cam: Camera, dir: [number, number]): Copy<S> | null {
  let best: Copy<S> | null = null;
  let bestScore = Infinity;
  for (const c of copies) {
    const dx = c.x - cam.x;
    const dy = c.y - cam.y;
    const along = dx * dir[0] + dy * dir[1];
    if (along < 20) continue;
    const across = Math.abs(dx * dir[1] - dy * dir[0]);
    const score = along + across * 2;
    if (score < bestScore || (score === bestScore && best && c.key < best.key)) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/** Image widths Wander asks for: sharper pictures as you come closer. */
export const IMAGE_STEPS = [100, 200, 400, 800, 1600] as const;

/** The smallest step that covers a box of `cssPx` at this pixel ratio. */
export function imageStep(cssPx: number, dpr = 1): number {
  const need = cssPx * Math.min(dpr, 2);
  return IMAGE_STEPS.find((s) => s >= need) ?? IMAGE_STEPS[IMAGE_STEPS.length - 1];
}

/**
 * One step of momentum after a drag is let go: the velocity in canvas pixels
 * per millisecond decays by `friction` each 16 ms. Returns the moved camera
 * and the slowed velocity; at rest the velocity is zero.
 */
export function coast(cam: Camera, v: { x: number; y: number }, dtMs: number, friction = 0.92): { cam: Camera; v: { x: number; y: number } } {
  const decay = Math.pow(friction, dtMs / 16);
  const next = { x: v.x * decay, y: v.y * decay };
  const rest = Math.hypot(next.x, next.y) * cam.scale < 0.02;
  return {
    cam: { ...cam, x: cam.x + v.x * dtMs, y: cam.y + v.y * dtMs },
    v: rest ? { x: 0, y: 0 } : next,
  };
}
