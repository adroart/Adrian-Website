/**
 * The origin line on a piece (canon/rulings.md P13 to P15). Every physical
 * piece is an original, cut, layered and painted by hand; the word "edition"
 * never appears on a visitor screen. A Universal Language design is made at
 * most 50 times at 29 cm, 10 at 58 cm and 5 at 90 cm; much larger is possible
 * by commission. Mandalas are one-offs, not numbered. Until a piece's own
 * number is recorded (editionNumber), the line reads "One of ten at this size".
 */
import type { Artwork } from '../../types';

export const ORIGIN_SENTENCE = 'Original artwork. Cut, layered and painted by hand by Adrian Rasmussen.';

/** How many times one design is made at each size, by series. */
export const SIZE_LIMITS: Record<string, Record<string, number>> = {
  'Universal Language': { '29 cm': 50, '58 cm': 10, '90 cm': 5 },
};

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const ORDINALS = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const TENS: Record<number, string> = { 20: 'twenty', 30: 'thirty', 40: 'forty', 50: 'fifty' };

export function numberWord(n: number): string {
  if (n < WORDS.length) return WORDS[n];
  if (TENS[n]) return TENS[n];
  return String(n);
}

export function ordinalWord(n: number): string {
  if (n < ORDINALS.length) return ORDINALS[n];
  const mod10 = n % 10;
  const mod100 = n % 100;
  const suffix = mod10 === 1 && mod100 !== 11 ? 'st' : mod10 === 2 && mod100 !== 12 ? 'nd' : mod10 === 3 && mod100 !== 13 ? 'rd' : 'th';
  return `${n}${suffix}`;
}

/** The limit for one size of one work, or null when the work is a one-off or unlimited. */
export function sizeLimit(art: Pick<Artwork, 'series' | 'editionSize'>, size: string): number | null {
  const bySeries = art.series ? SIZE_LIMITS[art.series]?.[size] : undefined;
  return bySeries ?? art.editionSize ?? null;
}

/**
 * The same count for a registered piece, beside the word "Original": "The third
 * of ten". Used where a record or certificate once printed an edition label.
 */
export function countInWords(edition: { kind?: string | null; size?: number | null; number?: number | null }): string | null {
  if (edition.kind === 'unique') return 'One of a kind';
  const { size, number } = edition;
  if (size && number && number <= size) return `The ${ordinalWord(number)} of ${numberWord(size)}`;
  if (size) return `One of ${numberWord(size)}`;
  return number ? `The ${ordinalWord(number)} made` : null;
}

/** The full origin line for one size, e.g. "... The third of ten at this size." */
export function originLine(art: Pick<Artwork, 'series' | 'editionSize' | 'editionNumber'>, size: string): string {
  const limit = sizeLimit(art, size);
  if (!limit) return art.series === 'Mandala' ? `${ORIGIN_SENTENCE} One of a kind.` : ORIGIN_SENTENCE;
  const n = art.editionNumber;
  const count = n && n <= limit ? `The ${ordinalWord(n)} of ${numberWord(limit)} at this size.` : `One of ${numberWord(limit)} at this size.`;
  return `${ORIGIN_SENTENCE} ${count}`;
}
