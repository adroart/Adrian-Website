/**
 * Two finishes for a piece made for the visitor: painted, or stained and left unpainted for about a quarter less
 * (Adrian, 29 December 2026, H39). For the Universal Language's made sizes and sizes of the visitor's own; an
 * original is what it is. Originals and painted prices do not change. "Painted" and "Stained" wait for his yes.
 */
import type { Artwork } from '../types';

export type Finish = 'painted' | 'stained';
export const FINISHES: readonly { value: Finish; label: string }[] = [
  { value: 'painted', label: 'Painted' },
  { value: 'stained', label: 'Stained' },
];
/** How much less stained costs than painted. */
export const STAINED_LESS = 0.25;
/** How the request names it. */
export const STAINED_ASKED = 'Finish: Stained, not painted';

export const offersFinish = (art: Pick<Artwork, 'series'>): boolean => art.series === 'Universal Language';
export const readFinish = (param: string | null): Finish => (param === 'stained' ? 'stained' : 'painted');
/** A listed size, stained: $225, $825 and $1,875 for the three he was shown. */
export const stainedPrice = (painted: number): number => Math.round((painted * (1 - STAINED_LESS)) / 25) * 25;
