/**
 * Going closer to, and back from, the picture in Spaces (S16). A view is how close (`z`, 1 is the room as it
 * opens) and which point of the room stands in the middle of the stage (shares of the room picture; null is
 * wherever the page itself centres it). Pure, so it is tested without a browser (tests/v2-room-zoom.test.ts).
 */
export interface RoomView {
  z: number;
  cx: number | null;
  cy: number | null;
}
export interface Box { width: number; height: number; left: number; top: number }
export interface Stage { width: number; height: number }

export const AT_REST: RoomView = { z: 1, cx: null, cy: null };
export const MAX_ROOM_ZOOM = 5;

/** The furthest out: the whole room in sight. A room that is only trimmed by a sliver stays as it opens. */
export function minZoom(base: Box, stage: Stage): number {
  const whole = Math.min(stage.width / base.width, stage.height / base.height);
  return whole < 0.9 ? whole : 1;
}

/** One axis: centred when the room is smaller than the stage, else never past its own edge. */
const along = (stage: number, size: number, middle: number) =>
  size <= stage ? (stage - size) / 2 : Math.min(0, Math.max(stage - size, stage / 2 - middle * size));

const middleOf = (view: RoomView, base: Box, stage: Stage) => ({
  cx: view.cx ?? (stage.width / 2 - base.left) / base.width,
  cy: view.cy ?? (stage.height / 2 - base.top) / base.height,
});

/** Where the room picture stands on the stage, at its true proportions. */
export function placeRoom(view: RoomView, base: Box, stage: Stage): Box {
  const { cx, cy } = middleOf(view, base, stage);
  const width = base.width * view.z;
  const height = base.height * view.z;
  return { width, height, left: along(stage.width, width, cx), top: along(stage.height, height, cy) };
}

/** The view a placed picture amounts to. */
const viewOf = (z: number, p: Box, stage: Stage): RoomView => ({
  z,
  cx: (stage.width / 2 - p.left) / p.width,
  cy: (stage.height / 2 - p.top) / p.height,
});

/** Zooms about a point of the stage, so what is under the hand stays under it. */
export function zoomRoom(view: RoomView, base: Box, stage: Stage, factor: number, x: number, y: number): RoomView {
  const min = minZoom(base, stage);
  const z = Math.min(MAX_ROOM_ZOOM, Math.max(min, view.z * factor));
  // Back where the page opened it, the page centres the room again.
  if (min === 1 && z <= 1.005) return AT_REST;
  const p = placeRoom(view, base, stage);
  const k = z / view.z;
  const left = x - (x - p.left) * k;
  const top = y - (y - p.top) * k;
  const free = { width: p.width * k, height: p.height * k, left, top };
  return viewOf(z, placeRoom(viewOf(z, free, stage), base, stage), stage);
}

/** Moves the room with the hand. */
export function panRoom(view: RoomView, base: Box, stage: Stage, dx: number, dy: number): RoomView {
  const p = placeRoom(view, base, stage);
  const moved = viewOf(view.z, { ...p, left: p.left + dx, top: p.top + dy }, stage);
  return viewOf(view.z, placeRoom(moved, base, stage), stage);
}

/** A point on the one move from `a` to `b`: even to the eye, eased at the end. */
export function betweenRooms(a: RoomView, b: RoomView, base: Box, stage: Stage, t: number): RoomView {
  if (t >= 1) return b;
  const k = 1 - (1 - Math.max(0, t)) ** 3;
  const ma = middleOf(a, base, stage);
  const mb = middleOf(b, base, stage);
  return {
    z: Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * k),
    cx: ma.cx + (mb.cx - ma.cx) * k,
    cy: ma.cy + (mb.cy - ma.cy) * k,
  };
}
