/**
 * Codex room renders (round 6, batch 4, 16 December 2026), one per room type,
 * by day and evening, with the wall measured in pixels. Placeholders for the
 * v2 preview only: they stand in until Adrian photographs real walls (C26),
 * which go in `photo` in rooms.ts and win over these. Files in
 * public/v2/renders/rooms/; sources and measurements in
 * todo/plans/rebuild/mockups/round-6/ on claude/codex-round-6.
 */
import type { RoomPhoto, RoomType } from './rooms';
import { picked, RENDERED_ROOMS } from './roomPicks';

/**
 * Round 7 places (R12, R14), offered as rooms in rooms.ts (terrace, garden,
 * teahouse). Their round 7 pictures were replaced by round 10 (roomRenders10.ts);
 * the numbers below are round 7's, kept for the record.
 * Measured sizes: terrace wall
 * 500 by 300 cm, bench 220 wide and 45 high; garden wall 600 by 260 cm,
 * planting 90 wide and up to 120 high at each end; teahouse wall 360 by
 * 250 cm, table 140 wide and 35 high.
 */
export type RenderedPlace = 'terrace' | 'garden' | 'teahouse';

export const ROOM_RENDERS: Partial<Record<RoomType | RenderedPlace, RoomPhoto>> = {
  living: {
    day: '/v2/renders/rooms/R-living-day.jpg',
    evening: '/v2/renders/rooms/R-living-evening.jpg',
    kind: 'render',
    imageW: 2400,
    imageH: 1600,
    ref: { aPx: [114, 614], bPx: [2284, 614], distanceCm: 420 },
    floorPx: 1389,
    wallLeftPx: 114,
  },
  bedroom: {
    day: '/v2/renders/rooms/R-bedroom-day.jpg',
    evening: '/v2/renders/rooms/R-bedroom-evening.jpg',
    kind: 'render',
    imageW: 2400,
    imageH: 1600,
    ref: { aPx: [111, 530], bPx: [2288, 530], distanceCm: 380 },
    floorPx: 1389,
    wallLeftPx: 111,
  },
  dining: {
    day: '/v2/renders/rooms/R-dining-day.jpg',
    evening: '/v2/renders/rooms/R-dining-evening.jpg',
    kind: 'render',
    imageW: 2400,
    imageH: 1600,
    ref: { aPx: [112, 572], bPx: [2286, 572], distanceCm: 400 },
    floorPx: 1388,
    wallLeftPx: 112,
  },
  hallway: {
    day: '/v2/renders/rooms/R-hallway-day.jpg',
    evening: '/v2/renders/rooms/R-hallway-evening.jpg',
    kind: 'render',
    imageW: 2400,
    imageH: 1600,
    ref: { aPx: [114, 307], bPx: [2284, 307], distanceCm: 300 },
    floorPx: 1392,
    wallLeftPx: 114,
  },
  office: {
    day: '/v2/renders/rooms/R-office-day.jpg',
    evening: '/v2/renders/rooms/R-office-evening.jpg',
    kind: 'render',
    imageW: 2400,
    imageH: 1600,
    ref: { aPx: [114, 486], bPx: [2286, 486], distanceCm: 360 },
    floorPx: 1391,
    wallLeftPx: 114,
  },
  lobby: {
    day: '/v2/renders/rooms/R-lobby-day.jpg',
    evening: '/v2/renders/rooms/R-lobby-evening.jpg',
    kind: 'render',
    imageW: 2400,
    imageH: 1600,
    ref: { aPx: [114, 1026], bPx: [2294, 1026], distanceCm: 900 },
    floorPx: 1389,
    wallLeftPx: 114,
  },
  // Rooms rounds 8, 9 and 10 (terrace, garden and tea house remade there): the picked take of each place (roomPicks.ts).
  ...Object.fromEntries(RENDERED_ROOMS.map((p) => [p, picked(p)])),
};
