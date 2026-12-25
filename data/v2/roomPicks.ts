/**
 * Which take of each rendered place the preview shows, across rounds 8, 9 and 10 (R46). The design
 * thread's starting picks (24 December 2026), not yet Adrian's choice: swap a place by changing its
 * round or letter here. Every take stays in roomRenders8.ts, roomRenders9.ts and roomRenders10.ts.
 */
import { ROUND_8, ROUND_8_PLACES, type Round8Place, type Round8Take, type Take } from './roomRenders8';
import { ROUND_9, ROUND_9_PLACES, type Round9Place } from './roomRenders9';
import { ROUND_10, ROUND_10_PLACES, type Round10Place } from './roomRenders10';

export type RenderedRoom = Round8Place | Round9Place | Round10Place;
export const RENDERED_ROOMS: readonly RenderedRoom[] = [...new Set<RenderedRoom>([...ROUND_8_PLACES, ...ROUND_9_PLACES, ...ROUND_10_PLACES])];

export type Pick = { round: 8 | 9 | 10; take: Take };

export const ROOM_PICKS: Record<RenderedRoom, Pick> = {
  kitchen: { round: 8, take: 'A' },
  entrance: { round: 8, take: 'A' },
  library: { round: 8, take: 'A' },
  loft: { round: 8, take: 'B' },
  gallery: { round: 8, take: 'B' },
  lounge: { round: 8, take: 'A' },
  restaurant: { round: 8, take: 'A' },
  boardroom: { round: 8, take: 'A' },
  meditation: { round: 8, take: 'A' },
  ceremony: { round: 8, take: 'A' },
  // Adrian, 24 December: "the beds are a little bit off". Round 9 remade them.
  veranda: { round: 9, take: 'A' },
  spa: { round: 9, take: 'A' },
  // Adrian, 24 December: "lobby reception for hotels and retreat centers and other stuff like that".
  hotelreception: { round: 9, take: 'B' }, // A's red marble pulls the eye from the art
  retreatreception: { round: 9, take: 'A' }, // B's board wall competes with wooden pieces
  suite: { round: 9, take: 'A' },
  yoga: { round: 9, take: 'A' },
  villa: { round: 9, take: 'A' },
  privatedining: { round: 9, take: 'A' },
  landing: { round: 9, take: 'A' },
  clinic: { round: 9, take: 'B' },
  tasting: { round: 9, take: 'A' }, // the tea room; B is a wine bar
  // Round 10 (25 December): the terrace, garden wall and tea house remade, and six new places.
  terrace: { round: 10, take: 'A' }, // plaster; B's stone courses are busy behind a piece
  garden: { round: 10, take: 'A' }, // limewashed brick; B's rough stone competes with fine work
  teahouse: { round: 10, take: 'A' }, // clay plaster; B is dark timber boards
  cafe: { round: 10, take: 'A' }, // plaster; B is painted brick
  boutique: { round: 10, take: 'A' },
  companyreception: { round: 10, take: 'B' }, // A is oak panels
  soundhealing: { round: 10, take: 'A' },
  bathroom: { round: 10, take: 'B' },
  study: { round: 10, take: 'A' }, // B is a slate blue wall
};

/** The take a place shows. */
export function picked(place: RenderedRoom): Round8Take {
  const p = ROOM_PICKS[place];
  if (p.round === 8) return ROUND_8[place as Round8Place][p.take];
  return p.round === 9 ? ROUND_9[place as Round9Place][p.take] : ROUND_10[place as Round10Place][p.take];
}
