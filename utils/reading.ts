/**
 * The way between a card on Mandala Codes and the piece it is (canon/journeys.md,
 * journey 3). Someone who came from a reading arrives with
 * ?from=mandalacodes&card=N; that card is kept for the visit, in this tab only,
 * so the way back to the reading is there from every room, not just the first.
 * Nothing about the person or the reading itself is kept.
 */
import { FULL_ARCHIVE } from '../data/mockData';
import { COLLECTOR_UL_KINSHIP } from '../data/collectorKinship';
import type { Artwork } from '../types';
import { ulCardNumber } from './universalLanguage';

const KEPT = 'v2-reading';

const byCard = new Map<number, Artwork>();
for (const art of FULL_ARCHIVE) {
  if (art.series !== 'Universal Language') continue;
  const n = ulCardNumber(art.coverImage);
  if (n !== null && n >= 1 && n <= 64 && !byCard.has(n)) byCard.set(n, art);
}

/** The piece a card is, by its number. */
export function pieceOfCard(card: number): Artwork | null {
  return byCard.get(card) ?? null;
}

export function cardUrl(card: number): string {
  return `https://mandalacodes.com/universal-language/${card}`;
}

function cardIn(value: string | null): number | null {
  if (!value || !/^[1-9]\d?$/.test(value)) return null;
  const n = Number(value);
  return n <= 64 ? n : null;
}

/** The card named in an address that came from a reading, or null. */
export function readingIn(search: string): number | null {
  const params = new URLSearchParams(search);
  if (params.getAll('from').length !== 1 || params.get('from') !== 'mandalacodes' || params.getAll('card').length !== 1) return null;
  return cardIn(params.get('card'));
}

/** The reading this visit began from: the one in the address, else the one kept in this tab. */
export function currentReading(search: string): number | null {
  const named = readingIn(search);
  if (named !== null) return named;
  try { return cardIn(sessionStorage.getItem(KEPT)); } catch { return null; }
}

export function keepReading(search: string): void {
  const named = readingIn(search);
  if (named === null) return;
  try { sessionStorage.setItem(KEPT, String(named)); } catch { /* a private window keeps it for this page only */ }
}

/** Each trigram's three lines, from the bottom up: 1 whole, 0 broken. */
const TRIGRAM: Record<string, readonly [number, number, number]> = {
  Heaven: [1, 1, 1], Lake: [1, 1, 0], Fire: [1, 0, 1], Thunder: [1, 0, 0],
  Wind: [0, 1, 1], Water: [0, 1, 0], Mountain: [0, 0, 1], Earth: [0, 0, 0],
};

/** The six lines of a card's hexagram, from the bottom up, or null. */
export function hexagramLines(card: number): number[] | null {
  const art = byCard.get(card);
  const kin = art ? COLLECTOR_UL_KINSHIP[art.id] : undefined;
  if (!kin || !TRIGRAM[kin.lower] || !TRIGRAM[kin.upper]) return null;
  return [...TRIGRAM[kin.lower], ...TRIGRAM[kin.upper]];
}
