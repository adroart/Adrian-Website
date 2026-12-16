import type { Artwork } from '../../types';
import { ONE_SIZE } from '../../utils/originals';
import { HERO_WORK_IDS, physicalFor } from './experience';

/**
 * The works a visitor can swap onto the wall in "In your room" (Adrian, 16
 * December 2026: "try different art pieces"). The piece they came from first,
 * then the five hero pieces, then more of the same series, then any other
 * work, all only when the catalogue gives a size the room can hang at true
 * scale. Pure data so the picker's look can change without touching it.
 */
export function roomWorks(current: Artwork, archive: readonly Artwork[], limit = 12): Artwork[] {
  const hangable = (a: Artwork) => !!physicalFor(a, ONE_SIZE) || (a.sizeVariants?.length ?? 0) > 0;
  const out: Artwork[] = [current];
  const add = (a: Artwork | undefined) => {
    if (a && out.length < limit && !out.some((o) => o.id === a.id) && hangable(a) && a.coverImage) out.push(a);
  };
  for (const id of HERO_WORK_IDS) add(archive.find((a) => a.id === id));
  for (const a of archive) if (current.series && a.series === current.series) add(a);
  for (const a of archive) if (a.series || a.isSignaturePiece) add(a);
  return out;
}
