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
  /**
   * 0 to under 1: how far apart in time the sheets seat as the stack closes.
   * 0 (default) moves them all as one; higher, the back sheets seat first and
   * the front frame last, one after another.
   */
  stagger?: number;
  /** How present the other sheets stay when one is brought forward. Default 0.22; 0 shows that sheet alone. */
  dim?: number;
  /** How far a sheet brought forward leaves the stack, as a share of the width. Default 0.2; 0 leaves it in its place. */
  forward?: number;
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

export function explodePose({ z0, widthMm, spread, active, openDepth = 1.1, turnX = 12, turnY = -28, stagger = 0, dim = 0.22, forward = 0.2 }: ExplodeInput): ExplodePose {
  const s = smooth(spread);
  const n = z0.length;
  const gap = n > 1 ? (widthMm * openDepth) / (n - 1) : 0;
  const k = Math.max(0, Math.min(0.9, stagger));
  // Each sheet's own share of the parting: with a stagger, sheet i is home once the spread falls to k * (1 - i / (n - 1)).
  const own = (i: number) => (k > 0 && n > 1 ? smooth((clamp01(spread) - k * (1 - i / (n - 1))) / (1 - k)) : s);
  const dz = z0.map((_, i) => i * gap * own(i) + (active === i ? widthMm * forward : 0));
  const presence = z0.map((_, i) => (active === null || active === i ? 1 : dim));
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

/** Adrian, 16 December 2026: every sheet is at least 5 mm thick. */
export const MIN_SHEET_MM = 5;

/** A sheet's drawn thickness: its own, never under the 5 mm floor. */
export const sheetThickness = (mm: number | undefined) => Math.max(MIN_SHEET_MM, Number.isFinite(mm) ? (mm as number) : MIN_SHEET_MM);

/**
 * The scroll journey (Adrian, 16 December 2026: "the pieces come apart and
 * maybe kind of rotate ... coming back together ... it clicks in and moves
 * onto the wall and the wall kind of lights up and it's there").
 *
 * One number, 0 to 1, from the scroll, becomes the whole sequence. Pure, so the
 * scene, the baked frames and the tests agree. The phase edges are settings
 * (JOURNEY_PHASES) so the pacing can change without touching the scene.
 */
export interface JourneyPose {
  /** 0 closed to 1 open, as in explodePose. */
  spread: number;
  /** Extra turn about the vertical axis while apart, in turns (1 = 360 degrees). */
  spin: number;
  /** 0 in the air in front of the viewer, 1 hung flat on the wall. */
  toWall: number;
  /** The small press as it seats on the wall: 0, up to 1 at the click, back to 0. */
  click: number;
  /** 0 dark wall to 1 the wall fully lit around the piece. */
  wallLight: number;
}

export const JOURNEY_PHASES = {
  /** Whole and still, facing you. */
  restEnd: 0.08,
  /** Coming apart while it starts to turn. */
  openEnd: 0.34,
  /** Apart, turning. */
  holdEnd: 0.5,
  /** Back together, the turn finishing so it faces you again. */
  closeEnd: 0.68,
  /** Moving back onto the wall; it clicks in at the end. */
  wallEnd: 0.84,
  /** The wall lights up. After this it simply hangs there. */
  lightEnd: 0.96,
  /**
   * Extra turn while apart, in whole turns. 0: the front stays in front and you
   * look through the open sheets (Adrian, 05:07: "the front should be in the
   * front ... it looks better if you kind of see the design through it, not
   * just the side"). Any whole number still lands facing you.
   */
  spinTurns: 0,
};

const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));

export function journey(progress: number, phases = JOURNEY_PHASES): JourneyPose {
  const p = clamp01(progress);
  const opening = smooth(span(p, phases.restEnd, phases.openEnd));
  const closing = smooth(span(p, phases.holdEnd, phases.closeEnd));
  const spread = opening * (1 - closing);
  // One continuous turn from the start of opening to the end of closing, so
  // it faces you whole at both ends; slow at the ends, fastest while apart.
  const spin = phases.spinTurns * smooth(span(p, phases.restEnd, phases.closeEnd));
  const toWall = smooth(span(p, phases.closeEnd, phases.wallEnd));
  // The click: a short press in the last tenth of the move and a release.
  const c = span(p, phases.wallEnd - (phases.wallEnd - phases.closeEnd) * 0.12, phases.wallEnd + 0.03);
  const click = c > 0 && c < 1 ? Math.sin(c * Math.PI) : 0;
  const wallLight = smooth(span(p, phases.wallEnd, phases.lightEnd));
  return { spread, spin, toWall, click, wallLight };
}
