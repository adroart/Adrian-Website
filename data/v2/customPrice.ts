/**
 * What a size of the visitor's own costs, and when it becomes a conversation (Adrian, 29 December 2026, H38).
 *
 * The figure follows the area of both sides, and is always a range ("I dont wat to underquote and let someone
 * down", "always a range"). It starts from the rate of Doorways of the Unknown at 90 cm, or from the piece's own
 * listed prices where those are higher. Light Codes are single engraved layers priced far below that rate, so
 * they show no figure and Adrian replies with it.
 *
 * A piece that does not fit on one sheet of plywood, turned either way, or whose range reaches about $10,000,
 * shows no figure: the visitor arranges a call or contacts Adrian.
 */
import type { Artwork } from '../../types';
import { offersFinish, STAINED_LESS, stainedPrice, type Finish } from '../../utils/finish';
import { formatPrice } from '../../utils/formatPrice';
import { FULL_ARCHIVE } from '../mockData';
import { physicalFor } from './experience';
import { CUSTOM_SIZE, sizeChoicesFor } from './sizes';

/** The piece and size whose price for its area every range starts from, at the least. */
const FLOOR = { id: 'UL-102', size: '90 cm' } as const;
/** How far above the worked-out price the range ends: a quarter more. Adrian has not named the width yet. */
export const RANGE_UP = 0.25;
/** When the top of the range, extras included, reaches this, a size of the visitor's own is priced in conversation ("over ten thousand dollars or so"). */
export const TALK_FROM_USD = 10_000;
/** One sheet of plywood in cm. The common standard size; Adrian has not confirmed it yet. */
export const SHEET_CM = { short: 122, long: 244 } as const;
/** Both ends land on a round number, always upward. */
const ROUND_TO = 50;
const up = (n: number) => Math.ceil(n / ROUND_TO - 1e-9) * ROUND_TO;

export interface PriceRange { low: number; high: number }

export interface CustomQuote {
  widthCm: number;
  heightCm: number;
  /** The range before extras; both ends are the same at a size the piece already lists. Null when it is a conversation, or Adrian replies with it. */
  range: PriceRange | null;
  /** Past the sheet or past the price: no figure, a call or a letter instead. */
  talk: boolean;
}

export const fitsSheet = (widthCm: number, heightCm: number): boolean =>
  Math.min(widthCm, heightCm) <= SHEET_CM.short && Math.max(widthCm, heightCm) <= SHEET_CM.long;

interface Listed { widthCm: number; heightCm: number; area: number; price: number }

/** The piece's own published prices at sizes it has a measure for, smallest first. */
export function listedPrices(art: Artwork): Listed[] {
  const variants = art.sizeVariants ?? art.madeToOrderSizes;
  return sizeChoicesFor(art)
    .filter((c) => c.origin === 'own')
    .flatMap((c) => {
      const p = physicalFor(art, c.size);
      const price = variants?.find((v) => v.size === c.size)?.price ?? art.price;
      return p && price ? [{ widthCm: p.widthCm, heightCm: p.heightCm, area: p.widthCm * p.heightCm, price }] : [];
    })
    .sort((a, b) => a.area - b.area);
}

/** Dollars for each square centimetre, read from the catalogue so it follows the piece's price. */
export const floorRate = (() => {
  const l = listedPrices(FULL_ARCHIVE.find((a) => a.id === FLOOR.id)!).find((p) => `${p.widthCm} cm` === FLOOR.size)!;
  return l.price / l.area;
})();

function priceAt(listed: Listed[], area: number): number {
  const first = listed[0];
  const last = listed[listed.length - 1];
  if (area <= first.area) return (first.price * area) / first.area;
  if (area >= last.area) return (last.price * area) / last.area;
  const i = listed.findIndex((l) => l.area >= area);
  const a = listed[i - 1];
  const b = listed[i];
  return a.price + ((area - a.area) / (b.area - a.area)) * (b.price - a.price);
}

/** The piece at a chosen width, its height following its own proportions (A43). Null when its shape is not known. */
export function customQuote(art: Artwork, widthCm: number, finish: Finish = 'painted'): CustomQuote | null {
  const shape = sizeChoicesFor(art).filter((c) => c.size !== CUSTOM_SIZE).map((c) => physicalFor(art, c.size)).filter(Boolean).pop();
  if (!shape || !(widthCm > 0)) return null;
  const heightCm = Math.round((shape.heightCm * widthCm) / shape.widthCm);
  const listed = listedPrices(art);
  const exact = listed.find((l) => Math.round(l.widthCm) === Math.round(widthCm));
  const area = widthCm * heightCm;
  const stained = finish === 'stained' && offersFinish(art);
  const painted = art.series === 'Light Codes' ? null : Math.max(floorRate * area, listed.length ? priceAt(listed, area) : 0);
  const low = painted !== null && stained ? painted * (1 - STAINED_LESS) : painted;
  const set = exact ? (stained ? stainedPrice(exact.price) : exact.price) : 0;
  const range = exact ? { low: set, high: set } : low !== null ? { low: up(low), high: up(low * (1 + RANGE_UP)) } : null;
  const talk = !exact && (!fitsSheet(widthCm, heightCm) || (range !== null && range.high >= TALK_FROM_USD));
  return { widthCm, heightCm, range: talk ? null : range, talk };
}

/** Both sides, always ("your only calculating one side", H38): "120 × 120 cm". */
export const customLabel = (q: Pick<CustomQuote, 'widthCm' | 'heightCm'>): string => `${q.widthCm} × ${q.heightCm} cm`;
/** Extras are priced by the longest side, so a tall piece never gets a small piece's frame. */
export const longestSide = (q: Pick<CustomQuote, 'widthCm' | 'heightCm'>): string => `${Math.max(q.widthCm, q.heightCm)} cm`;

/** The width a size in an address names: "150 cm" or "120 × 188 cm". */
export function widthIn(size: string | null | undefined): number | null {
  const m = (size ?? '').match(/^(\d{1,4}(?:\.\d+)?)(?:\s*(?:by|x|×)\s*\d{1,4}(?:\.\d+)?)?\s*cm$/i);
  return m ? Number(m[1]) : null;
}

/** "$5,350 to $6,700", or the one set price at a listed size. */
export const rangeWords = (r: PriceRange): string => (r.high > r.low ? `${formatPrice(r.low)} to ${formatPrice(r.high)}` : formatPrice(r.low));

/** The studio's record of what the visitor saw. */
export const quoteLine = (size: string, r: PriceRange): string => `${r.high > r.low ? 'Price range' : 'Price'} shown for ${size}: ${rangeWords(r)}`;
