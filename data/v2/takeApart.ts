import type { DissectionSet } from '../../components/v2/piece/dissection/types';

/**
 * Take-apart sets made from Adrian's own layer files.
 *
 * Each layer is a softened picture (WebP, about 1400 px wide, lightly blurred)
 * rendered from his Illustrator file by scripts outside this repo. The cut
 * file itself never enters the repo or the public bucket
 * (dissection-and-light.md, "Protecting the cut files").
 *
 * mandala-six: Creation Unfolding (SIG-105), from the six-layer file Adrian
 * sent on 16 December 2026. Sheets are 5 mm each, no spacers; the back board
 * is the full solid layer with no holes. Made to order in several sizes.
 *
 * The take-apart is a rare feature, not a template (Adrian, 16 December:
 * "I don't want every single piece to be doing this... gimmicky"). Only the
 * pieces listed in TAKE_APART_BY_PIECE get one, and for now that is one piece.
 */
const base = '/v2/take-apart/mandala-six';

export const MANDALA_SIX: DissectionSet = {
  viewBox: '0 0 1416 1160',
  placeholder: false,
  layers: [
    { id: 'm6-1', name: 'Back board', url: `${base}/layer-1.webp`, thicknessMm: 5 },
    { id: 'm6-2', name: 'Deep ground', url: `${base}/layer-2.webp`, thicknessMm: 5 },
    { id: 'm6-3', name: 'Ground', url: `${base}/layer-3.webp`, thicknessMm: 5 },
    { id: 'm6-4', name: 'Pattern', url: `${base}/layer-4.webp`, thicknessMm: 5 },
    { id: 'm6-5', name: 'Lattice', url: `${base}/layer-5.webp`, thicknessMm: 5 },
    { id: 'm6-6', name: 'Front frame', url: `${base}/layer-6.webp`, thicknessMm: 5 },
  ],
};

/** The pieces that have a take-apart, by catalogue id. One for now. */
export const TAKE_APART_BY_PIECE: Readonly<Record<string, DissectionSet>> = {
  'SIG-105': MANDALA_SIX,
};

export function takeApartFor(id: string): DissectionSet | undefined {
  return TAKE_APART_BY_PIECE[id];
}

export const TAKE_APART_SETS: Record<string, DissectionSet> = {
  'mandala-six': MANDALA_SIX,
};
