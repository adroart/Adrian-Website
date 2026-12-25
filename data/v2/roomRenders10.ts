/**
 * Rooms round 10 (25 December 2026): a terrace, garden wall and tea house that replace the round 7
 * pictures, and six new places (cafe, boutique, company reception, sound healing room, bathroom,
 * study), two takes each, rendered by Codex on Adrian's Mac (R46). Every evening shows its lamp or
 * lantern. Every take is kept with its measurements; which take shows is chosen in roomPicks.ts.
 * Pictures in public/v2/renders/rooms/R10-*; the set, sheets and notes on branch
 * claude/rooms-round-8 (todo/plans/rebuild/mockups/rooms-10/). Preview only, like every render.
 *
 * Wall widths are the brief's numbers; each reference line sits 150 cm above the floor at that
 * scale. The bath counts as a table and the floor mats as a bench, so a piece hangs clear of them.
 */
import type { Round8Take, Take } from './roomRenders8';
import type { Furniture } from './rooms';

export const ROUND_10_PLACES = ['terrace', 'garden', 'teahouse', 'cafe', 'boutique', 'companyreception', 'soundhealing', 'bathroom', 'study'] as const;
export type Round10Place = (typeof ROUND_10_PLACES)[number];

/** File names say gardenwall where the room is garden. */
const take = (file: string, t: Take, wallWidthCm: number, wallHeightCm: number, floorPx: number, wallLeftPx: number, a: [number, number], b: [number, number], furniture: Furniture[]): Round8Take => ({
  day: `/v2/renders/rooms/R10-${file}-${t}-day.jpg`,
  evening: `/v2/renders/rooms/R10-${file}-${t}-evening.jpg`,
  kind: 'render',
  imageW: 2400,
  imageH: 1600,
  ref: { aPx: a, bPx: b, distanceCm: wallWidthCm },
  floorPx,
  wallLeftPx,
  wallHeightCm,
  furniture,
});

export const ROUND_10: Record<Round10Place, Record<Take, Round8Take>> = {
  terrace: {
    A: take('terrace', 'A', 500, 309, 1377, 132, [132, 737], [2266, 737], [{ kind: 'sofa', xCm: 239, widthCm: 385, heightCm: 100 }]),
    B: take('terrace', 'B', 500, 320, 1459, 125, [125, 816], [2270, 816], [{ kind: 'bench', xCm: 246, widthCm: 230, heightCm: 48 }]),
  },
  garden: {
    A: take('gardenwall', 'A', 600, 247, 1284, 41, [41, 703], [2364, 703], [{ kind: 'bench', xCm: 222, widthCm: 188, heightCm: 45 }]),
    B: take('gardenwall', 'B', 600, 281, 1311, 79, [79, 745], [2343, 745], [{ kind: 'bench', xCm: 344, widthCm: 293, heightCm: 52 }]),
  },
  teahouse: {
    A: take('teahouse', 'A', 360, 230, 1298, 231, [231, 484], [2185, 484], [{ kind: 'table', xCm: 178, widthCm: 110, heightCm: 34 }]),
    B: take('teahouse', 'B', 360, 233, 1213, 286, [286, 460], [2094, 460], [{ kind: 'table', xCm: 94, widthCm: 122, heightCm: 31 }]),
  },
  cafe: {
    A: take('cafe', 'A', 500, 289, 1258, 236, [236, 636], [2311, 636], [{ kind: 'bench', xCm: 255, widthCm: 490, heightCm: 80 }]),
    B: take('cafe', 'B', 500, 260, 1184, 223, [223, 528], [2315, 528], [{ kind: 'bench', xCm: 234, widthCm: 445, heightCm: 40 }]),
  },
  boutique: {
    A: take('boutique', 'A', 450, 309, 1428, 199, [199, 742], [2256, 742], [{ kind: 'console', xCm: 155, widthCm: 258, heightCm: 49 }]),
    B: take('boutique', 'B', 450, 260, 1328, 74, [74, 618], [2204, 618], [{ kind: 'console', xCm: 306, widthCm: 250, heightCm: 59 }]),
  },
  companyreception: {
    A: take('companyreception', 'A', 600, 284, 1154, 132, [132, 616], [2283, 616], [{ kind: 'desk', xCm: 190, widthCm: 310, heightCm: 98 }]),
    B: take('companyreception', 'B', 600, 311, 1181, 221, [221, 679], [2227, 679], [{ kind: 'desk', xCm: 317, widthCm: 435, heightCm: 102 }]),
  },
  soundhealing: {
    A: take('soundhealing', 'A', 500, 286, 1257, 174, [174, 611], [2327, 611], [{ kind: 'bench', xCm: 183, widthCm: 330, heightCm: 22 }]),
    B: take('soundhealing', 'B', 500, 255, 1136, 97, [97, 500], [2218, 500], [{ kind: 'bench', xCm: 265, widthCm: 265, heightCm: 24 }]),
  },
  bathroom: {
    A: take('bathroom', 'A', 350, 222, 1322, 210, [210, 448], [2250, 448], [{ kind: 'table', xCm: 168, widthCm: 170, heightCm: 62 }]),
    B: take('bathroom', 'B', 350, 216, 1330, 127, [127, 439], [2207, 439], [{ kind: 'table', xCm: 178, widthCm: 175, heightCm: 64 }]),
  },
  study: {
    A: take('study', 'A', 350, 229, 1361, 261, [261, 487], [2301, 487], [{ kind: 'desk', xCm: 156, widthCm: 172, heightCm: 74 }]),
    B: take('study', 'B', 350, 224, 1398, 100, [100, 483], [2236, 483], [{ kind: 'desk', xCm: 178, widthCm: 170, heightCm: 74 }]),
  },
};
