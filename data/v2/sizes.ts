/**
 * Sizes a visitor can choose (Adrian, 16 December 2026: "the goal is for
 * people to pick their size"). Stock is only what is on hand. Every piece
 * offers its own sizes, then every size its series has been made in, made to
 * order, then the visitor's own size. Pieces can be made and painted custom.
 *
 * Prices: a piece's own catalogue sizes keep their published price (ruling
 * S1). A series size the piece has no price for reads price on request, never
 * a guessed number.
 */
import { FULL_ARCHIVE } from '../mockData';
import { physicalFor } from './experience';
import type { Artwork } from '../../types';
import { ONE_SIZE, sizesOf } from '../../utils/originals';

/** The visitor's own size: made to their measure, by conversation. */
export const CUSTOM_SIZE = 'your size';

/** Series whose pieces are square or round, so "44 cm" is 44 by 44. */
export const SQUARE_SERIES = ['Universal Language', 'Mandala', 'Light Codes'] as const;

export type SizeOrigin = 'own' | 'series' | 'custom';

export interface SizeChoice {
  /** What goes in ?size= and in the inquiry. */
  size: string;
  /** What the size switch shows. */
  label: string;
  origin: SizeOrigin;
  /** Largest side in cm, when known, for ordering. */
  cm: number | null;
}

type Work = Pick<Artwork, 'id' | 'series' | 'dimensions' | 'sizeVariants' | 'madeToOrderSizes'>;

const cmLabel = (cm: number) => `${cm} cm`;

function ownCm(art: Work, size: string): number | null {
  const p = physicalFor(art, size);
  return p ? Math.max(p.widthCm, p.heightCm) : null;
}

/** Every size a series has been made in, in cm, from the catalogue itself. */
export function seriesSizes(series: string, works: Work[] = FULL_ARCHIVE): number[] {
  if (!(SQUARE_SERIES as readonly string[]).includes(series)) return [];
  const all = new Set<number>();
  for (const w of works) {
    if (w.series !== series) continue;
    for (const s of sizesOf(w)) {
      const cm = ownCm(w, s);
      if (cm) all.add(Math.round(cm));
    }
  }
  return [...all].sort((a, b) => a - b);
}

/** The size choices for one piece, smallest first, the visitor's own size last. */
export function sizeChoicesFor(art: Work, works: Work[] = FULL_ARCHIVE): SizeChoice[] {
  const own: SizeChoice[] = sizesOf(art).map((s) => {
    const cm = ownCm(art, s);
    return { size: s, label: s === ONE_SIZE ? (cm ? cmLabel(Math.round(cm)) : 'One size') : s, origin: 'own', cm };
  });
  const taken = new Set(own.map((o) => (o.cm ? Math.round(o.cm) : -1)));
  const series: SizeChoice[] = art.series
    ? seriesSizes(art.series, works).filter((cm) => !taken.has(cm)).map((cm) => ({ size: cmLabel(cm), label: cmLabel(cm), origin: 'series', cm }))
    : [];
  const sorted = [...own, ...series].sort((a, b) => (a.cm ?? 0) - (b.cm ?? 0));
  return [...sorted, { size: CUSTOM_SIZE, label: 'Your size', origin: 'custom', cm: null }];
}

export function choiceFor(art: Work, size: string, works: Work[] = FULL_ARCHIVE): SizeChoice | undefined {
  return sizeChoicesFor(art, works).find((c) => c.size === size);
}
