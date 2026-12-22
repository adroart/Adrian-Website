/**
 * Looking into a piece's details (Adrian, 19 December 2026: zooming in to the
 * works "directly to the details of the works" was full of glitches). The
 * picture in its frame has one view: how far in it is (`s`, 1 is the whole
 * piece) and which point of the picture sits in the middle of the frame
 * (`cx`, `cy`, shares of the picture from its top left). Everything here is
 * pure, so it is tested without a browser (tests/v2-art-zoom.test.ts).
 */
export interface ArtView {
  s: number;
  cx: number;
  cy: number;
}

export const WHOLE: ArtView = { s: 1, cx: 0.5, cy: 0.5 };

/** The closest a visitor can go in. The close-up tiles stop at DETAIL_SCALE (CloseUps.tsx). */
export const MAX_SCALE = 6;

/** Below this the picture counts as the whole piece again. */
const AT_WHOLE = 1.01;

export const isWhole = (v: ArtView) => v.s <= AT_WHOLE;

/** Keeps the picture filling its frame: no empty band ever shows at an edge. */
export function clampView(v: ArtView): ArtView {
  const s = Math.min(MAX_SCALE, Math.max(1, v.s));
  if (s <= AT_WHOLE) return { ...WHOLE };
  const half = 1 / (2 * s);
  return {
    s,
    cx: Math.min(1 - half, Math.max(half, v.cx)),
    cy: Math.min(1 - half, Math.max(half, v.cy)),
  };
}

/**
 * The view a close-up tile names. A tile is a CSS background at
 * `background-position: at` and the same scale, so the middle of what it shows
 * is where that position puts it: p(1 - 1/s) + 1/(2s), on each axis.
 */
export function presetView(at: string, s: number): ArtView {
  const [px, py] = at.split(/\s+/).map((p) => parseFloat(p) / 100);
  const mid = (p: number) => p * (1 - 1 / s) + 1 / (2 * s);
  return clampView({ s, cx: mid(px), cy: mid(py ?? px) });
}

/**
 * Zooms by `factor` about a point of the frame (`u`, `v`, shares of the frame
 * from its top left), so the part of the picture under the hand stays under it.
 */
export function zoomAbout(v: ArtView, factor: number, u: number, w: number): ArtView {
  const s = Math.min(MAX_SCALE, Math.max(1, v.s * factor));
  const px = v.cx + (u - 0.5) / v.s;
  const py = v.cy + (w - 0.5) / v.s;
  return clampView({ s, cx: px - (u - 0.5) / s, cy: py - (w - 0.5) / s });
}

/** Moves the picture with the hand: `dx`, `dy` in shares of the frame. */
export function panBy(v: ArtView, dx: number, dy: number): ArtView {
  return clampView({ s: v.s, cx: v.cx - dx / v.s, cy: v.cy - dy / v.s });
}

/** The CSS transform for a view, on a layer the size of the frame with its origin at the top left. */
export function transformFor(v: ArtView, w: number, h: number): string {
  const tx = w / 2 - v.cx * w * v.s;
  const ty = h / 2 - v.cy * h * v.s;
  return `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${v.s.toFixed(4)})`;
}

const ease = (t: number) => 1 - (1 - t) ** 3;

/**
 * A point on the one move from `a` to `b` (R25: one move, one direction). The
 * scale changes evenly to the eye (by its logarithm), and the middle of the
 * view travels in step with it, so a move in never swings out on its way.
 */
export function between(a: ArtView, b: ArtView, t: number): ArtView {
  const k = ease(Math.min(1, Math.max(0, t)));
  const s = Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * k);
  return { s, cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k };
}
