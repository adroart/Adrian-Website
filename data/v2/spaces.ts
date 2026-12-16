import type { Artwork } from '../../types';
import { ONE_SIZE } from '../../utils/originals';
import { experienceFor, OPENING_WORK, physicalFor } from './experience';

/**
 * Spaces (Adrian, 16 December 2026, rulings R12 and R14): his art rendered
 * into beautiful rooms and outdoor places, swappable, at true size. No
 * walk-through gallery. Every room in data/v2/rooms.ts is a space; this file
 * only says which work hangs first and at which size.
 */
export const SPACES_WORK = OPENING_WORK;

/** The size a work hangs at when a space first shows it: its chosen room size, its first listed size, or its one size. */
export function spaceSize(art: Pick<Artwork, 'id' | 'series' | 'dimensions' | 'sizeVariants'>): string {
  const chosen = experienceFor(art.id)?.roomDefaultSize;
  if (chosen) return chosen;
  const first = art.sizeVariants?.find((v) => physicalFor(art, v.size))?.size;
  return first ?? ONE_SIZE;
}
