/**
 * The inquiry selection as a URL, so "Ask about this original" survives a
 * refresh, a share and a cross-site arrival. Only public catalogue facts go in
 * the URL: the catalogue id, the size and the kind of request. Title and price
 * are looked up again from the catalogue, never taken from the address bar.
 */
import { FULL_ARCHIVE } from '../data/mockData';
import type { Artwork } from '../types';
import { formatPrice } from './formatPrice';
import { contextualCardReturn, ulCardNumber } from './universalLanguage';

export interface InquiryRouterState {
  piece?: string;
  pieceId?: string;
  mandalaCard?: number;
  mode?: 'purchase';
  price?: string;
  size?: string;
  addOns?: string[];
  availability?: string;
}

const AVAILABILITY_WORDS = new Set([
  'Original available now',
  'Reserved',
  'Made to order',
  'In a private collection',
  'Confirm availability',
]);

export function inquiryHref(input: { pieceId: string; size?: string; purchase: boolean; availability?: string }): string {
  const params = new URLSearchParams({ piece: input.pieceId });
  if (input.size) params.set('size', input.size);
  if (input.purchase) params.set('mode', 'purchase');
  if (input.availability && AVAILABILITY_WORDS.has(input.availability)) params.set('status', input.availability);
  return `/inquire?${params.toString()}`;
}

/** The Mandala Codes card a visitor came from, only when the address names this piece's own card. */
export function cardInSearch(art: Pick<Artwork, 'series' | 'coverImage'>, search: string): number | undefined {
  return contextualCardReturn(art, search) ? ulCardNumber(art.coverImage) ?? undefined : undefined;
}

/** Keeps that card on the way to the request, so the studio still reads where it began. */
export function withCard(href: string, card: number | undefined): string {
  return card === undefined ? href : `${href}${href.includes('?') ? '&' : '?'}from=mandalacodes&card=${card}`;
}

export function inquiryStateFromSearch(search: string): InquiryRouterState | null {
  const params = new URLSearchParams(search);
  const art = FULL_ARCHIVE.find((a) => a.id === params.get('piece'));
  if (!art) return null;
  const variants = art.sizeVariants ?? art.madeToOrderSizes;
  const requested = params.get('size') ?? undefined;
  const variant = requested ? variants?.find((v) => v.size === requested) : undefined;
  const size = variant?.size;
  const status = params.get('status');
  const purchase = params.get('mode') === 'purchase';
  const mandalaCard = cardInSearch(art, search);
  return {
    piece: art.title,
    pieceId: art.id,
    ...(mandalaCard !== undefined ? { mandalaCard } : {}),
    ...(purchase ? { mode: 'purchase' as const } : {}),
    ...(size ? { size } : {}),
    ...(purchase && variant ? { price: formatPrice(variant.price) } : {}),
    ...(purchase && !variant && art.price != null ? { price: formatPrice(art.price) } : {}),
    ...(status && AVAILABILITY_WORDS.has(status) ? { availability: status } : {}),
  };
}
