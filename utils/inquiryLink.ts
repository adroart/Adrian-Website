/**
 * The inquiry selection as a URL, so "Ask about this original" survives a
 * refresh, a share and a cross-site arrival. Only public catalogue facts go in
 * the URL: the catalogue id, the size and the kind of request. Title and price
 * are looked up again from the catalogue, never taken from the address bar.
 */
import { FULL_ARCHIVE } from '../data/mockData';
import type { Artwork } from '../types';
import { offersFinish, readFinish, STAINED_ASKED, stainedPrice } from './finish';
import { formatPrice } from './formatPrice';
import { addOnsFor, readAddOns, type AddOnKey } from './addOns';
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

export function inquiryHref(input: { pieceId: string; size?: string; purchase: boolean; availability?: string; addOns?: AddOnKey[] }): string {
  const params = new URLSearchParams({ piece: input.pieceId });
  if (input.size) params.set('size', input.size);
  if (input.addOns?.length) params.set('addons', input.addOns.join(','));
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
  if (card === undefined) return href;
  const [address, place] = href.split('#');
  return `${address}${address.includes('?') ? '&' : '?'}from=mandalacodes&card=${card}${place ? `#${place}` : ''}`;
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
  // Crystals, frame and light: named in the address, priced again from the catalogue (utils/addOns.ts).
  const painted = variant ? variant.price : art.price ?? null;
  const stained = purchase && !!variant && status === 'Made to order' && offersFinish(art) && readFinish(params.get('finish')) === 'stained';
  const base = stained && painted != null ? stainedPrice(painted) : painted;
  const wanted = readAddOns(params.get('addons'));
  const extras = purchase && (size || base != null) ? addOnsFor(art, size ?? art.dimensions ?? '').filter((a) => wanted.includes(a.key)) : [];
  return {
    piece: art.title,
    pieceId: art.id,
    ...(mandalaCard !== undefined ? { mandalaCard } : {}),
    ...(purchase ? { mode: 'purchase' as const } : {}),
    ...(size ? { size } : {}),
    ...(purchase && base != null ? { price: formatPrice(base + extras.reduce((t, a) => t + a.price, 0)) } : {}),
    ...(purchase && (stained || extras.length) ? { addOns: [...(stained ? [STAINED_ASKED] : []), ...extras.map((a) => a.asked)] } : {}),
    ...(status && AVAILABILITY_WORDS.has(status) ? { availability: status } : {}),
  };
}
