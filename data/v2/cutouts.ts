import type { Artwork } from '../../types';
import { experienceFor } from './experience';

/**
 * Clean cut-outs for hanging a piece in a room (Adrian, 16 December 2026: some
 * pieces, like Path of the Ordinary and Mystic's Journey, were "not properly
 * cut out"). A cut-out is the piece alone on a transparent ground, made from
 * the existing photograph, saved as public/v2/cutouts/<work id>.webp and
 * listed here. Until a piece has one, rooms crop its photograph to its true
 * outline (object-cover in the true-size box) so background never shrinks it.
 */
export const CUTOUTS: Record<string, string> = {};

export function cutoutFor(art: Pick<Artwork, 'id'>): string | null {
  return experienceFor(art.id)?.cutout ?? CUTOUTS[art.id] ?? null;
}
