import type { DissectionSet } from '../../components/v2/piece/dissection/types';

/**
 * Take-apart sets made from Adrian's own layer files.
 *
 * mandala-six: Creation Unfolding (SIG-105), from the six-layer file Adrian
 * sent on 16 December 2026. Sheets are 5 mm each, no spacers; the back board
 * is the full solid layer with no holes. Made to order in several sizes; the
 * model is built at the catalogue size, 71 x 58 cm.
 *
 * What reaches the browser (backlog 2C.6, "lock it down"):
 *   - model: a packed display mesh (scripts/v2/build-layer-model.ts), outlines
 *     simplified past cutting accuracy (1 mm), scrambled, in no 3D format, and
 *     served only to this site's own pages (functions/v2/model/[name].js);
 *   - baked: pictures of the assembled stack drawn from that same scene
 *     (scripts/v2/bake-layer-frames.ts), for phones and reduced motion.
 * The single layer pictures that were public before are gone from public/.
 * The cut file never enters the repo or the public bucket.
 *
 * The take-apart is a rare feature, not a template (Adrian, 16 December:
 * "I don't want every single piece to be doing this... gimmicky"). Only the
 * pieces listed in TAKE_APART_BY_PIECE get one, and for now that is one piece.
 */
export const MANDALA_SIX: DissectionSet = {
  viewBox: '0 0 1416 1160',
  placeholder: false,
  model: { url: '/v2/model/12ac830bb6bd168b.bin', key: 'SIG-105-layers', skins: 6 },
  baked: { base: '/v2/take-apart/creation-unfolding', frames: 24, journeyFrames: 36 },
  // The Mac's studio film, 16 December 2026 (14 s, 24 fps). Times in it:
  // whole to 1.5 s, opens to 5.7, held apart to 7.7, closed by 10.6, onto the
  // wall 10.1 to 11.75, wall fully lit by 12.9.
  film: {
    src: '/v2/film/creation-unfolding/film.mp4',
    small: '/v2/film/creation-unfolding/film-720.mp4',
    poster: '/v2/film/creation-unfolding/poster.webp',
    durationSec: 14,
    stills: [
      { src: '/v2/film/creation-unfolding/1-whole.webp', label: 'Whole' },
      { src: '/v2/film/creation-unfolding/2-opening.webp', label: 'Opening' },
      { src: '/v2/film/creation-unfolding/3-apart.webp', label: 'Apart' },
      { src: '/v2/film/creation-unfolding/4-on-the-wall.webp', label: 'On the wall' },
    ],
  },
  layers: [
    { id: 'm6-1', name: 'Back board', thicknessMm: 5 },
    { id: 'm6-2', name: 'Deep ground', thicknessMm: 5 },
    { id: 'm6-3', name: 'Ground', thicknessMm: 5 },
    { id: 'm6-4', name: 'Pattern', thicknessMm: 5 },
    { id: 'm6-5', name: 'Lattice', thicknessMm: 5 },
    { id: 'm6-6', name: 'Front frame', thicknessMm: 5 },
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
