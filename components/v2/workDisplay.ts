/** Small display helpers shared by the version 2 screens. Pure, so they are tested directly. */
import type { Artwork } from '../../types';
import { ulAltText, ulCardNumber } from '../../utils/universalLanguage';

/** "Doorways Of The Unknown - 48" reads as "Doorways Of The Unknown"; the number goes in the meta line. */
export function displayTitle(art: Pick<Artwork, 'title'>): string {
  return art.title.replace(/\s*-\s*\d+$/, '');
}

export function altFor(art: Artwork): string {
  return art.series === 'Universal Language' ? ulAltText(art) : `${displayTitle(art)}, original artwork by Adrian Rasmussen.`;
}

/** Series and number, material, year, joined by middle dots. Absent parts are left out. */
export function metaLine(art: Artwork): string {
  const number = art.series === 'Universal Language' ? ulCardNumber(art.coverImage) : null;
  const series = art.series ? `${art.series}${number != null ? ` ${number}` : ''}` : art.category;
  return [series, art.material, art.year].filter(Boolean).join(' · ');
}

/** The largest size in centimetres that the record mentions, or null. */
export function largestCm(art: Pick<Artwork, 'sizeVariants' | 'madeToOrderSizes' | 'dimensions'>): number | null {
  const texts = [
    ...(art.sizeVariants ?? art.madeToOrderSizes ?? []).map((v) => v.size),
    art.dimensions ?? '',
  ];
  let best: number | null = null;
  for (const text of texts) {
    for (const match of text.matchAll(/(\d+(?:\.\d+)?)\s*cm/gi)) {
      const cm = Number(match[1]);
      if (best === null || cm > best) best = cm;
    }
  }
  return best;
}

export type SizeBand = 'small' | 'medium' | 'large';

export function sizeBand(art: Pick<Artwork, 'sizeVariants' | 'madeToOrderSizes' | 'dimensions'>): SizeBand | null {
  const cm = largestCm(art);
  if (cm === null) return null;
  if (cm < 40) return 'small';
  if (cm <= 80) return 'medium';
  return 'large';
}

/** "29 · 58 · 90 cm", or the catalogue dimensions for a work with one size. */
export function sizeSummary(art: Pick<Artwork, 'sizeVariants' | 'madeToOrderSizes' | 'dimensions'>): string {
  const variants = art.sizeVariants ?? art.madeToOrderSizes;
  if (variants?.length) {
    const cms = variants.map((v) => v.size.match(/^(\d+(?:\.\d+)?)\s*cm$/i)?.[1]);
    if (cms.every(Boolean)) return `${cms.join(' · ')} cm`;
    return variants.map((v) => v.size).join(' · ');
  }
  return art.dimensions ?? '';
}

/** The work that opens the site until Adrian chooses one. One constant, one line to change. */
export const OPENING_WORK_ID: string | null = null;

export function openingWork(archive: readonly Artwork[]): Artwork {
  return (
    (OPENING_WORK_ID ? archive.find((a) => a.id === OPENING_WORK_ID) : undefined)
    ?? archive.find((a) => a.featured && a.coverImage)
    ?? archive[0]
  );
}
