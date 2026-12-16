/**
 * How large each work stands on the Wander canvas (A42; Adrian, 16 December
 * 2026: "some of these pieces are significantly bigger, but they're shown to
 * be quite small... this rectangular one should be way wider. It's very big.").
 *
 * Every work is drawn from its real size on one shared scale, in the shape of
 * its own picture, so a piece twice as large stands twice as large, a wide
 * piece is wide, and nothing is ever stretched (A43).
 * A work made in several sizes stands at its largest. Signature pieces are
 * drawn larger again on top of that (A38). Pure, so it is tested directly.
 */
import type { Artwork } from '../../../types';
import { CUTOUT_SHAPES } from '../../../data/v2/cutoutShapes';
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
/** Signature pieces with no size on record are large works (Adrian: "much bigger"); this stands in until he gives the numbers. */
export const UNMEASURED_SIGNATURE_CM = 150;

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

/**
 * The drawn box of a work on the canvas, in canvas pixels. Its longest side is
 * the work's real longest side on the shared scale; its shape is the shape of
 * the work's own picture, so the art is never stretched or squeezed (A43).
 */
/**
 * Works Adrian has said are much bigger than their record shows, with no number yet (A43, and 15:17 UTC 16 December
 * 2026: "the metamorphosis is much bigger"). Longest side in centimetres, a stand-in until he gives the real size.
 */
export const STAND_IN_CM: Readonly<Record<string, number>> = { 'SIG-112': 300, 'SIG-113': 200 };

export function canvasBox(art: Sized & Pick<Artwork, 'isSignaturePiece' | 'category'>): { w: number; h: number } {
  const fallback = art.isSignaturePiece ? UNMEASURED_SIGNATURE_CM : art.category === 'Objects' ? UNMEASURED_OBJECT_CM : UNMEASURED_CM;
  const real = realSize(art);
  const longest = (STAND_IN_CM[art.id] ?? (real ? Math.max(real.widthCm, real.heightCm) : fallback)) * PX_PER_CM * (art.isSignaturePiece ? SIGNATURE_BOOST : 1);
  const shape = CUTOUT_SHAPES[art.id] ?? (real ? real.widthCm / real.heightCm : 1);
  return shape >= 1 ? { w: Math.round(longest), h: Math.round(longest / shape) } : { w: Math.round(longest * shape), h: Math.round(longest) };
}

/** The size filter's band from a largest side in centimetres. */
export function bandOf(cm: number | null): SizeBand | null {
  if (cm === null) return null;
  if (cm < 40) return 'small';
  if (cm <= 80) return 'medium';
  return 'large';
}
