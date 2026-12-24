/**
 * Rooms round 8 (24 December 2026): twelve places, two takes each (A and B),
 * rendered by Codex on Adrian's Mac (his rule, 24 December: new rooms come
 * through Codex only). Every take is kept here with its measurements, so a
 * pick is swapped by changing one letter (roomPicks.ts; ROUND_8_PICKS is round 8's own first pick). Pictures are in
 * public/v2/renders/rooms/R8-*; the full set with both evenings, contact
 * sheets and notes is on branch claude/rooms-round-8
 * (todo/plans/rebuild/mockups/rooms-8/). Preview only, like every render.
 *
 * Wall widths are the brief's numbers, not measured; each reference line sits
 * 150 cm above the floor at that scale. Furniture is the main piece below the
 * wall, its size estimated allowing for perspective.
 */
import type { Furniture, RoomPhoto } from './rooms';

export const ROUND_8_PLACES = ['kitchen', 'entrance', 'library', 'loft', 'gallery', 'lounge', 'restaurant', 'boardroom', 'spa', 'meditation', 'ceremony', 'veranda'] as const;
export type Round8Place = (typeof ROUND_8_PLACES)[number];
export type Take = 'A' | 'B';

export interface Round8Take extends RoomPhoto {
  wallHeightCm: number;
  furniture: Furniture[];
}

/**
 * The takes on the preview: the design thread's starting picks (24 December),
 * not yet Adrian's choice. boardroom B is a dark walnut wall, so A.
 */
export const ROUND_8_PICKS: Record<Round8Place, Take> = {
  kitchen: 'A', entrance: 'A', library: 'A', loft: 'B', gallery: 'B', lounge: 'A',
  restaurant: 'A', boardroom: 'A', spa: 'A', meditation: 'A', ceremony: 'A', veranda: 'A',
};

/**
 * Evenings are shown only where the light has a source you can see (lounge A
 * has a lamp). The others are a warm wash or window light with dark outside,
 * which reads as staged; those rooms dim instead.
 */
const EVENINGS = new Set(['lounge-A']);

const take = (place: Round8Place, t: Take, wallWidthCm: number, wallHeightCm: number, floorPx: number, wallLeftPx: number, a: [number, number], b: [number, number], furniture: Furniture[]): Round8Take => ({
  day: `/v2/renders/rooms/R8-${place}-${t}-day.jpg`,
  ...(EVENINGS.has(`${place}-${t}`) ? { evening: `/v2/renders/rooms/R8-${place}-${t}-evening.jpg` } : {}),
  kind: 'render',
  imageW: 2400,
  imageH: 1600,
  ref: { aPx: a, bPx: b, distanceCm: wallWidthCm },
  floorPx,
  wallLeftPx,
  wallHeightCm,
  furniture,
});

export const ROUND_8: Record<Round8Place, Record<Take, Round8Take>> = {
  kitchen: {
    A: take('kitchen', 'A', 450, 276, 1309, 299, [299, 710], [2096, 710], [{ kind: 'table', xCm: 223, widthCm: 307, heightCm: 75 }]),
    B: take('kitchen', 'B', 450, 283, 1337, 234, [234, 660], [2266, 660], [{ kind: 'table', xCm: 209, widthCm: 260, heightCm: 75 }]),
  },
  entrance: {
    A: take('entrance', 'A', 400, 282, 1440, 242, [242, 711], [2185, 711], [{ kind: 'console', xCm: 199, widthCm: 170, heightCm: 75 }]),
    B: take('entrance', 'B', 400, 275, 1452, 135, [135, 667], [2228, 667], [{ kind: 'console', xCm: 198, widthCm: 215, heightCm: 66 }]),
  },
  library: {
    A: take('library', 'A', 300, 220, 1383, 283, [283, 467], [2116, 467], []),
    B: take('library', 'B', 300, 220, 1416, 297, [297, 487], [2154, 487], [{ kind: 'chair', xCm: 256, widthCm: 79, heightCm: 78 }]),
  },
  loft: {
    A: take('loft', 'A', 500, 329, 1383, 173, [173, 767], [2228, 767], [{ kind: 'sofa', xCm: 248, widthCm: 330, heightCm: 78 }]),
    B: take('loft', 'B', 500, 282, 1329, 157, [157, 692], [2280, 692], [{ kind: 'sofa', xCm: 252, widthCm: 340, heightCm: 68 }]),
  },
  gallery: {
    A: take('gallery', 'A', 600, 345, 1357, 150, [150, 824], [2282, 824], [{ kind: 'bench', xCm: 297, widthCm: 285, heightCm: 42 }]),
    B: take('gallery', 'B', 600, 339, 1262, 152, [152, 757], [2173, 757], [{ kind: 'bench', xCm: 186, widthCm: 175, heightCm: 42 }]),
  },
  lounge: {
    A: take('lounge', 'A', 700, 494, 1389, 226, [226, 969], [2185, 969], [{ kind: 'sofa', xCm: 349, widthCm: 670, heightCm: 88 }]),
    B: take('lounge', 'B', 700, 469, 1341, 240, [240, 930], [2158, 930], [{ kind: 'sofa', xCm: 353, widthCm: 655, heightCm: 81 }]),
  },
  restaurant: {
    A: take('restaurant', 'A', 600, 349, 1390, 102, [102, 829], [2347, 829], [{ kind: 'bench', xCm: 300, widthCm: 600, heightCm: 100 }]),
    B: take('restaurant', 'B', 600, 345, 1380, 44, [44, 803], [2354, 803], [{ kind: 'bench', xCm: 301, widthCm: 598, heightCm: 98 }]),
  },
  boardroom: {
    A: take('boardroom', 'A', 500, 292, 1297, 286, [286, 694], [2295, 694], [{ kind: 'table', xCm: 224, widthCm: 130, heightCm: 75 }]),
    B: take('boardroom', 'B', 500, 268, 1245, 152, [152, 640], [2170, 640], [{ kind: 'table', xCm: 257, widthCm: 124, heightCm: 75 }]),
  },
  spa: {
    A: take('spa', 'A', 450, 273, 1350, 202, [202, 672], [2237, 672], [{ kind: 'bench', xCm: 224, widthCm: 222, heightCm: 73 }]),
    B: take('spa', 'B', 450, 276, 1358, 89, [89, 650], [2212, 650], [{ kind: 'bench', xCm: 171, widthCm: 213, heightCm: 82 }]),
  },
  meditation: {
    A: take('meditation', 'A', 400, 238, 1364, 263, [263, 597], [2309, 597], [{ kind: 'bench', xCm: 182, widthCm: 222, heightCm: 15 }]),
    B: take('meditation', 'B', 400, 210, 1295, 65, [65, 460], [2291, 460], [{ kind: 'bench', xCm: 199, widthCm: 230, heightCm: 13 }]),
  },
  ceremony: {
    A: take('ceremony', 'A', 600, 311, 1240, 219, [219, 728], [2266, 728], [{ kind: 'bench', xCm: 288, widthCm: 55, heightCm: 13 }]),
    B: take('ceremony', 'B', 600, 325, 1288, 114, [114, 777], [2157, 777], [{ kind: 'bench', xCm: 304, widthCm: 60, heightCm: 13 }]),
  },
  veranda: {
    A: take('veranda', 'A', 500, 268, 1374, 94, [94, 711], [2304, 711], [{ kind: 'bed', xCm: 245, widthCm: 275, heightCm: 52 }]),
    B: take('veranda', 'B', 500, 263, 1360, 95, [95, 687], [2338, 687], [{ kind: 'bed', xCm: 221, widthCm: 232, heightCm: 78 }]),
  },
};

/** The picked take of a place. */
export const round8 = (place: Round8Place): Round8Take => ROUND_8[place][ROUND_8_PICKS[place]];
