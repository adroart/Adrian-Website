import type { Artwork } from '../../types';
import { ONE_SIZE } from '../../utils/originals';
import { experienceFor, OPENING_WORK } from './experience';
import { catalogueSize } from './sizes';

/**
 * Spaces (Adrian, 16 December 2026, rulings R12 and R14): his art rendered
 * into beautiful rooms and outdoor places, swappable, at true size. No
 * walk-through gallery. Every room in data/v2/rooms.ts is a space; this file
 * only says which work hangs first and at which size.
 */
export const SPACES_WORK = OPENING_WORK;

/** The size a work hangs at when a space first shows it: its chosen room size, else the size the catalogue states for it. */
export function spaceSize(art: Artwork): string {
  return experienceFor(art.id)?.roomDefaultSize ?? catalogueSize(art) ?? ONE_SIZE;
}
