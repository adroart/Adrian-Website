/**
 * Which prices sell a piece that already exists: a ready-to-ship piece, or a size
 * marked in stock. A made-to-order size is made for its buyer and never runs out.
 */
import { FULL_ARCHIVE } from '../../../data/mockData.ts';
import { catalogueSizes } from './physicalOriginals.js';

const isRealPrice = (id) => typeof id === 'string' && id.startsWith('price_') && !id.includes('REPLACE');

/** Price id -> the existing piece it sells. Made-to-order prices are absent. */
const existingPieces = new Map(FULL_ARCHIVE.flatMap((art) => {
  const variants = art.sizeVariants ?? art.madeToOrderSizes;
  const sold = variants?.length
    ? variants.filter((variant) => variant.availability === 'IN_STOCK')
    : [art].filter((piece) => piece.availability !== 'MADE_TO_ORDER')
      .map((piece) => ({ stripePriceId: piece.stripePriceId, size: catalogueSizes(piece.id)[0] }));
  return sold.filter((item) => isRealPrice(item.stripePriceId))
    .map((item) => [item.stripePriceId, { artworkId: art.id, size: item.size, title: art.title }]);
}));

/** The existing pieces in a cart, with how many of each. */
export function existingPiecesIn(items) {
  return items.flatMap(({ stripePriceId, quantity }) => {
    const piece = existingPieces.get(stripePriceId);
    return piece ? [{ ...piece, quantity }] : [];
  });
}
