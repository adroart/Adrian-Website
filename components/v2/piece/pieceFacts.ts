import type { Artwork } from '../../../types';
import { CUSTOM_SIZE, sizeChoicesFor } from '../../../data/v2/sizes';
import { availabilityFor, type PublicOriginal } from '../../../utils/originals';

/**
 * The facts a buyer weighs, for one piece at one size: the size's label, the
 * one true status, and the published price. Shared by the details plate and
 * the store tag on the globe, so the two never disagree. A published price
 * only for the piece's own sizes (S1); other sizes are made to order, price on
 * request.
 */
export function pieceFacts(art: Artwork, size: string, originals: PublicOriginal[] | null, loaded: boolean) {
  const variants = art.sizeVariants ?? art.madeToOrderSizes;
  const variant = variants?.find((v) => v.size === size);
  const choices = sizeChoicesFor(art);
  const choice = choices.find((c) => c.size === size);
  const ownSize = !choice || choice.origin === 'own';
  const custom = size === CUSTOM_SIZE;
  const status = availabilityFor(art, size, loaded ? originals : null);
  const price = ownSize ? (variant?.price ?? (art.availability !== 'SOLD' ? art.price : undefined)) : undefined;
  return { choices, choice, ownSize, custom, status, price, sizeLabel: choice?.label ?? art.dimensions ?? null };
}
