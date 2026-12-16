/**
 * How large each work stands on the Wander canvas (A42; Adrian, 16 December
 * 2026: "some of these pieces are significantly bigger, but they're shown to
 * be quite small... this rectangular one should be way wider. It's very big.").
 *
 * Every work is drawn from its real width and height on one shared scale, so
 * a piece twice as wide stands twice as wide, and a wide piece is wide.
 * A work made in several sizes stands at its largest. Signature pieces are
 * drawn larger again on top of that (A38). Pure, so it is tested directly.
 */
import type { Artwork } from '../../../types';
import { physicalFor } from '../../../data/v2/experience';
import { ONE_SIZE, sizesOf } from '../../../utils/originals';
import type { SizeBand } from '../workDisplay';

/** Canvas pixels for one centimetre of the real piece. */
export const PX_PER_CM = 5;
/** Signature pieces stand this much larger than their real size alone gives them (A38). */
export const SIGNATURE_BOOST = 1.5;
/** A work with no size on record stands as a square of this many centimetres until Adrian gives its size. */
export const UNMEASURED_CM = 50;
export const UNMEASURED_OBJECT_CM = 30;

type Sized = Pick<Artwork, 'id' | 'series' | 'dimensions' | 'sizeVariants' | 'madeToOrderSizes'>;

/** The real width and height of a work at its largest size, in centimetres, or null when the record gives none. */
export function realSize(art: Sized): { widthCm: number; heightCm: number } | null {
  let best: { widthCm: number; heightCm: number } | null = null;
  for (const size of [...sizesOf(art), ONE_SIZE]) {
    const p = physicalFor(art, size);
    if (p && (!best || Math.max(p.widthCm, p.heightCm) > Math.max(best.widthCm, best.heightCm))) best = { widthCm: p.widthCm, heightCm: p.heightCm };
  }
  return best;
}

/** The drawn box of a work on the canvas, in canvas pixels. */
export function canvasBox(art: Sized & Pick<Artwork, 'isSignaturePiece' | 'category'>): { w: number; h: number } {
  const fallback = art.category === 'Objects' ? UNMEASURED_OBJECT_CM : UNMEASURED_CM;
  const real = realSize(art) ?? { widthCm: fallback, heightCm: fallback };
  const k = PX_PER_CM * (art.isSignaturePiece ? SIGNATURE_BOOST : 1);
  return { w: Math.round(real.widthCm * k), h: Math.round(real.heightCm * k) };
}

/** The size filter's band from a largest side in centimetres. */
export function bandOf(cm: number | null): SizeBand | null {
  if (cm === null) return null;
  if (cm < 40) return 'small';
  if (cm <= 80) return 'medium';
  return 'large';
}
