/**
 * Where each sheet sits as the take-apart opens, in millimetres, and how the
 * stack turns. Pure: the 3D scene, the baked frames and the tests all read it,
 * so every tier shows the same parting.
 *
 * spread 0 is the finished piece, every sheet at its true depth with no
 * spacers. spread 1 is fully open: the stack stands about `openDepth` times the
 * piece's width deep, and turns so the layers read as layers. A layer brought
 * forward moves out of the stack toward the viewer by a fifth of the width.
 */
export interface ExplodeInput {
  /** Back face of each sheet in mm when closed, back board first. */
  z0: number[];
  /** The piece's width in mm. */
  widthMm: number;
  spread: number;
  active: number | null;
  /** Open depth as a share of the width. Theme setting; default 1.1. */
  openDepth?: number;
  /** How far the open stack turns, in degrees, about x and y. Theme settings. */
  turnX?: number;
  turnY?: number;
}

export interface ExplodePose {
  /** Extra z per sheet in mm, added to its closed position. */
  dz: number[];
  /** Turn of the whole stack, in radians. */
  rotX: number;
  rotY: number;
  /** 0 to 1 per sheet: how present it is (others fade when one is forward). */
  presence: number[];
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** Ease in and out, so the parting starts and lands softly. */
export const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

export function explodePose({ z0, widthMm, spread, active, openDepth = 1.1, turnX = 12, turnY = -28 }: ExplodeInput): ExplodePose {
  const s = smooth(spread);
  const n = z0.length;
  const gap = n > 1 ? (widthMm * openDepth) / (n - 1) : 0;
  const dz = z0.map((_, i) => i * gap * s + (active === i ? widthMm * 0.2 : 0));
  const presence = z0.map((_, i) => (active === null || active === i ? 1 : 0.22));
  return { dz, rotX: (turnX * Math.PI / 180) * s, rotY: (turnY * Math.PI / 180) * s, presence };
}

/** The frame of a baked sequence that stands for a spread, 0 to count - 1. */
export function frameFor(spread: number, count: number): number {
  return Math.round(clamp01(spread) * (count - 1));
}

/**
 * Spread from where a section sits in the viewport, for the scroll linked
 * parting on desktop: closed while its centre is at the bottom edge, fully open
 * when its centre reaches `openAt` of the height from the top.
 */
export function scrollSpread(centreY: number, viewportH: number, openAt = 0.42): number {
  if (viewportH <= 0) return 0;
  return clamp01((viewportH - centreY) / (viewportH * (1 - openAt)));
}
