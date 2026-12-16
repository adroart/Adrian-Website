/**
 * Built now, or made on payment (rulings S10, S11). A size with a counted
 * original that is available is the actual piece: it can be bought now, and
 * it says where it physically is. Every other size, and Custom, is made for
 * the visitor once they pay. The split is shown by the choice itself, not by
 * explaining text. A size never counts as built without a counted original (S2).
 */

import type { Artwork } from '../../types';
import { availabilityFor, type PublicOriginal } from '../../utils/originals';
import type { SizeChoice } from './sizes';

/**
 * Where a built piece is, when Adrian has said so, keyed "ID|size". Without an
 * entry, the counted original's region is used, else the studio.
 */
export const WHERE_BUILT: Record<string, string> = {
  // Adrian, 16 December 00:43: the 90 cm Doorways is at a shop in Canggu, still his.
  'UL-102|90 cm': 'At a shop in Canggu, Bali',
};

export const AT_STUDIO = 'At the studio, Bali';

export interface BuiltChoice extends SizeChoice {
  where: string;
}

export interface SizeSplit {
  /** The actual pieces, here now. */
  now: BuiltChoice[];
  /** Made for the visitor on payment, Custom last. */
  onPayment: SizeChoice[];
}

type Art = Pick<Artwork, 'id' | 'availability' | 'sizeVariants' | 'madeToOrderSizes'>;

export function whereBuilt(art: Art, size: string, originals: PublicOriginal[] | null): string {
  const said = WHERE_BUILT[`${art.id}|${size}`];
  if (said) return said;
  const region = availabilityFor(art, size, originals).dispatchRegion;
  return region ? `In ${region}` : AT_STUDIO;
}

export function splitSizes(art: Art, choices: SizeChoice[], originals: PublicOriginal[] | null): SizeSplit {
  const now: BuiltChoice[] = [];
  const onPayment: SizeChoice[] = [];
  for (const c of choices) {
    if (c.origin !== 'custom' && availabilityFor(art, c.size, originals).kind === 'available') now.push({ ...c, where: whereBuilt(art, c.size, originals) });
    else onPayment.push(c);
  }
  return { now, onPayment };
}
