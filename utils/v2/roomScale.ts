/**
 * The placement engine for "In your room" (backlog 2F.1). Pure functions, in
 * centimetres, shared by the drawn walls and the photographed ones, so a work
 * always hangs at its true scale and never through the furniture.
 */
import type { Furniture, Room, RoomPhoto } from '../../data/v2/rooms';

/** Space kept above furniture and from the wall's edges. */
export const CLEARANCE_CM = 20;
export const EDGE_CM = 15;
export const CEILING_CM = 20;

export interface WorkSize {
  widthCm: number;
  heightCm: number;
}

export interface Hang {
  /** Centre along the wall, after clamping. */
  xCm: number;
  /** Bottom edge of the work above the floor. */
  bottomCm: number;
  /** Centre above the floor. */
  centreCm: number;
  /** The furniture the work hangs over, if any. */
  over: Furniture | null;
  fits: boolean;
}

/** True when the work fits the wall at all: inside both edges and below the ceiling. */
export function fitsWall(room: Pick<Room, 'wallWidthCm' | 'wallHeightCm'>, work: WorkSize): boolean {
  return work.widthCm <= room.wallWidthCm - 2 * EDGE_CM && work.heightCm <= room.wallHeightCm - CEILING_CM - 20;
}

/** Keeps a work's centre on the wall, the whole work inside the edges. */
export function clampX(room: Pick<Room, 'wallWidthCm'>, work: WorkSize, xCm: number): number {
  const half = work.widthCm / 2 + EDGE_CM;
  if (half * 2 >= room.wallWidthCm) return room.wallWidthCm / 2;
  return Math.min(room.wallWidthCm - half, Math.max(half, xCm));
}

/** Tall furniture (doors, lamps, plants) is walked past, not hung over. */
const HANG_OVER: ReadonlySet<Furniture['kind']> = new Set(['sofa', 'bed', 'table', 'console', 'desk', 'bench', 'chair']);

/**
 * Where a work hangs: centred at gallery height, raised to clear whatever
 * furniture it overlaps, lowered if the ceiling would cut it.
 */
export function hangWork(room: Room, work: WorkSize, xCm: number = room.wallWidthCm / 2): Hang {
  const x = clampX(room, work, xCm);
  const left = x - work.widthCm / 2;
  const right = x + work.widthCm / 2;
  const below = room.furniture.filter(
    (f) => HANG_OVER.has(f.kind) && f.xCm + f.widthCm / 2 > left && f.xCm - f.widthCm / 2 < right,
  );
  const tallest = below.reduce<Furniture | null>((m, f) => (!m || f.heightCm > m.heightCm ? f : m), null);

  let bottom = room.hangCentreCm - work.heightCm / 2;
  if (tallest) bottom = Math.max(bottom, tallest.heightCm + CLEARANCE_CM);
  bottom = Math.max(bottom, 0);
  const ceiling = room.wallHeightCm - CEILING_CM;
  if (bottom + work.heightCm > ceiling) bottom = Math.max(tallest ? tallest.heightCm + 5 : 0, ceiling - work.heightCm);

  return {
    xCm: Math.round(x * 10) / 10,
    bottomCm: Math.round(bottom),
    centreCm: Math.round(bottom + work.heightCm / 2),
    over: tallest,
    fits: fitsWall(room, work) && bottom + work.heightCm <= room.wallHeightCm,
  };
}

/** Space between pieces hung side by side. */
export const GROUP_GAP_CM = 20;

/**
 * Several pieces on one wall (ruling R16), each at its true size: the first
 * in the middle, the next to its right, then left, and so on, a gap between
 * them, all sharing one centre line that clears every piece of furniture
 * under any of them. The group is kept on the wall; `fits` is false for a
 * piece that runs off it or under the ceiling.
 */
export function hangGroup(room: Room, works: WorkSize[], centreX: number = room.wallWidthCm / 2): Hang[] {
  if (works.length === 0) return [];
  const order: number[] = [];
  works.forEach((_, i) => {
    if (i === 0) order.push(i);
    else if (i % 2 === 1) order.push(i);
    else order.unshift(i);
  });
  const total = works.reduce((t, w) => t + w.widthCm, 0) + GROUP_GAP_CM * (works.length - 1);
  const half = total / 2 + EDGE_CM;
  const cx = half * 2 >= room.wallWidthCm ? room.wallWidthCm / 2 : Math.min(room.wallWidthCm - half, Math.max(half, centreX));
  let left = cx - total / 2;
  const xs: number[] = new Array(works.length);
  for (const i of order) {
    xs[i] = left + works[i].widthCm / 2;
    left += works[i].widthCm + GROUP_GAP_CM;
  }
  // Each alone first, then one shared centre line high enough for all of them.
  const alone = works.map((w, i) => {
    const h = hangWork(room, w, xs[i]);
    return { ...h, xCm: Math.round(xs[i] * 10) / 10 };
  });
  const centre = Math.max(...alone.map((h) => h.centreCm));
  const ceiling = room.wallHeightCm - CEILING_CM;
  return alone.map((h, i) => {
    const w = works[i];
    const bottom = Math.max(0, Math.round((centre - w.heightCm / 2) * 10) / 10);
    const onWall = xs[i] - w.widthCm / 2 >= EDGE_CM - 0.5 && xs[i] + w.widthCm / 2 <= room.wallWidthCm - EDGE_CM + 0.5;
    return { ...h, bottomCm: bottom, centreCm: centre, fits: h.fits && onWall && bottom + w.heightCm <= ceiling };
  });
}

/** Only the sizes that fit this wall may be hung on it. */
export function validSizes<T>(sizes: T[], sizeOf: (s: T) => WorkSize | null, room: Room): T[] {
  return sizes.filter((s) => {
    const w = sizeOf(s);
    return !!w && hangWork(room, w).fits;
  });
}

/**
 * Centimetres to pixels. Drawn walls fill the frame, so the scale is the frame
 * width over the wall width. A photographed wall reads its scale from its two
 * reference points, then from the displayed width of the image.
 */
export function pxPerCm(room: Room, displayWidthPx: number): number {
  if (room.photo) {
    const { aPx, bPx, distanceCm } = room.photo.ref;
    const sourcePx = Math.hypot(bPx[0] - aPx[0], bPx[1] - aPx[1]);
    return (sourcePx / distanceCm) * (displayWidthPx / room.photo.imageW);
  }
  return displayWidthPx / room.wallWidthCm;
}

/** The frame height for a room at a given displayed width. */
export function frameHeightPx(room: Room, displayWidthPx: number): number {
  if (room.photo) return displayWidthPx * (room.photo.imageH / room.photo.imageW);
  return room.wallHeightCm * pxPerCm(room, displayWidthPx);
}

/** Pixel box of a hung work in the frame, from the frame's top left. */
export function workBoxPx(room: Room, displayWidthPx: number, work: WorkSize, hang: Hang) {
  const s = pxPerCm(room, displayWidthPx);
  const photo: RoomPhoto | undefined = room.photo;
  const k = photo ? displayWidthPx / photo.imageW : 1;
  const originX = photo ? photo.wallLeftPx * k : 0;
  const floorY = photo ? photo.floorPx * k : frameHeightPx(room, displayWidthPx);
  return {
    left: originX + (hang.xCm - work.widthCm / 2) * s,
    top: floorY - (hang.bottomCm + work.heightCm) * s,
    width: work.widthCm * s,
    height: work.heightCm * s,
  };
}
