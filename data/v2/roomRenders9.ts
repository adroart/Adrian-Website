/**
 * Rooms round 9 (24 December 2026): the beds of the veranda and spa remade, and nine new places
 * for hotels, retreats and homes, two takes each, rendered by Codex on Adrian's Mac (R46). Every
 * evening shows the lamp that lights it, so every evening is kept. Every take is kept with its
 * measurements; which take shows is chosen in roomPicks.ts. Pictures in
 * public/v2/renders/rooms/R9-*; the set, sheets and notes on branch claude/rooms-round-8
 * (todo/plans/rebuild/mockups/rooms-9/). Preview only, like every render.
 *
 * Wall widths are the brief's numbers; each reference line sits 150 cm above the floor at that
 * scale. In both villa takes the tall wall is narrow in the frame, so a piece looks small there.
 */
import type { Furniture } from './rooms';
import type { Round8Take, Take } from './roomRenders8';

export const ROUND_9_PLACES = ['hotelreception', 'retreatreception', 'suite', 'yoga', 'villa', 'privatedining', 'landing', 'clinic', 'tasting', 'veranda', 'spa'] as const;
export type Round9Place = (typeof ROUND_9_PLACES)[number];

const take = (place: Round9Place, t: Take, wallWidthCm: number, wallHeightCm: number, floorPx: number, wallLeftPx: number, a: [number, number], b: [number, number], furniture: Furniture[]): Round8Take => ({
  day: `/v2/renders/rooms/R9-${place}-${t}-day.jpg`,
  evening: `/v2/renders/rooms/R9-${place}-${t}-evening.jpg`,
  kind: 'render',
  imageW: 2400,
  imageH: 1600,
  ref: { aPx: a, bPx: b, distanceCm: wallWidthCm },
  floorPx,
  wallLeftPx,
  wallHeightCm,
  furniture,
});

export const ROUND_9: Record<Round9Place, Record<Take, Round8Take>> = {
  hotelreception: {
    A: take('hotelreception', 'A', 600, 382, 1333, 200, [200, 833], [2202, 833], [{ kind: 'console', xCm: 299, widthCm: 460, heightCm: 105 }]),
    B: take('hotelreception', 'B', 600, 359, 1322, 141, [141, 791], [2265, 791], [{ kind: 'console', xCm: 300, widthCm: 395, heightCm: 102 }]),
  },
  retreatreception: {
    A: take('retreatreception', 'A', 450, 288, 1330, 204, [204, 677], [2164, 677], [{ kind: 'console', xCm: 217, widthCm: 320, heightCm: 80 }]),
    B: take('retreatreception', 'B', 450, 257, 1321, 158, [158, 626], [2243, 626], [{ kind: 'console', xCm: 228, widthCm: 310, heightCm: 78 }]),
  },
  suite: {
    A: take('suite', 'A', 400, 245, 1314, 296, [296, 538], [2365, 538], [{ kind: 'bed', xCm: 175, widthCm: 184, heightCm: 76 }]),
    B: take('suite', 'B', 400, 223, 1289, 80, [80, 454], [2308, 454], [{ kind: 'bed', xCm: 203, widthCm: 160, heightCm: 78 }]),
  },
  yoga: {
    A: take('yoga', 'A', 700, 396, 1231, 260, [260, 787], [2334, 787], [{ kind: 'plant', xCm: 53, widthCm: 71, heightCm: 84 }]),
    B: take('yoga', 'B', 700, 385, 1319, 54, [54, 850], [2241, 850], [{ kind: 'plant', xCm: 663, widthCm: 70, heightCm: 93 }]),
  },
  villa: {
    A: take('villa', 'A', 550, 600, 1286, 522, [522, 917], [1874, 917], [{ kind: 'sofa', xCm: 282, widthCm: 390, heightCm: 89 }]),
    B: take('villa', 'B', 550, 662, 1271, 713, [713, 1009], [1674, 1009], [{ kind: 'sofa', xCm: 277, widthCm: 250, heightCm: 80 }]),
  },
  privatedining: {
    A: take('privatedining', 'A', 400, 234, 1260, 248, [248, 468], [2360, 468], [{ kind: 'table', xCm: 178, widthCm: 115, heightCm: 75 }]),
    B: take('privatedining', 'B', 400, 250, 1172, 84, [84, 382], [2191, 382], [{ kind: 'table', xCm: 212, widthCm: 120, heightCm: 75 }]),
  },
  landing: {
    A: take('landing', 'A', 300, 222, 1434, 241, [241, 505], [2099, 505], [{ kind: 'bench', xCm: 155, widthCm: 167, heightCm: 40 }]),
    B: take('landing', 'B', 300, 203, 1389, 297, [297, 480], [2116, 480], []),
  },
  clinic: {
    A: take('clinic', 'A', 450, 286, 1377, 223, [223, 708], [2231, 708], [{ kind: 'bench', xCm: 234, widthCm: 285, heightCm: 78 }]),
    B: take('clinic', 'B', 450, 298, 1445, 179, [179, 768], [2211, 768], [{ kind: 'bench', xCm: 223, widthCm: 344, heightCm: 65 }]),
  },
  tasting: {
    A: take('tasting', 'A', 400, 239, 1281, 166, [166, 513], [2213, 513], [{ kind: 'table', xCm: 200, widthCm: 190, heightCm: 44 }]),
    B: take('tasting', 'B', 400, 246, 1350, 299, [299, 602], [2294, 602], [{ kind: 'table', xCm: 198, widthCm: 320, heightCm: 83 }]),
  },
  veranda: {
    A: take('veranda', 'A', 500, 281, 1371, 121, [121, 720], [2290, 720], [{ kind: 'bed', xCm: 237, widthCm: 255, heightCm: 60 }]),
    B: take('veranda', 'B', 500, 269, 1391, 96, [96, 733], [2288, 733], [{ kind: 'bed', xCm: 252, widthCm: 270, heightCm: 84 }]),
  },
  spa: {
    A: take('spa', 'A', 450, 232, 1283, 175, [175, 567], [2324, 567], [{ kind: 'bench', xCm: 210, widthCm: 185, heightCm: 60 }]),
    B: take('spa', 'B', 450, 254, 1302, 115, [115, 617], [2170, 617], [{ kind: 'bench', xCm: 206, widthCm: 180, heightCm: 57 }]),
  },
};
