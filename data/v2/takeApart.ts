import type { DissectionSet } from '../../components/v2/piece/dissection/types';

/**
 * Take-apart sets made from Adrian's own layer files.
 *
 * Each layer is a softened picture (WebP, about 1400 px wide, lightly blurred)
 * rendered from his Illustrator file by scripts outside this repo. The cut
 * file itself never enters the repo or the public bucket
 * (dissection-and-light.md, "Protecting the cut files").
 *
 * mandala-six: the six-layer mandala Adrian sent on 16 December 2026
 * ("Untitled-1.ai"). Sheets are 5 mm each, his figure. Which catalogue piece it
 * is has not been confirmed yet, so it is shown on Coming into form rather
 * than on a piece page.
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

export const TAKE_APART_SETS: Record<string, DissectionSet> = {
  'mandala-six': MANDALA_SIX,
};
