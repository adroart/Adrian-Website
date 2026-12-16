import type { Artwork } from '../../../types';
import { hasAvailableOriginal, type PublicOriginal } from '../../../utils/originals';

/** How many related pieces the row holds, however many works there are (A34: it must hold with thousands). */
export const RELATED_MAX = 6;

/**
 * The pieces related to this one, for the plain row under the globe (A34,
 * option D). Same family first, those ready now before the rest; then, to
 * fill the row, other pieces ready now, then pieces of the same kind. Never more than RELATED_MAX, so the
 * row stays one quiet line whatever the size of the archive.
 */
export function relatedFor<T extends Pick<Artwork, 'id' | 'series' | 'coverImage' | 'category'>>(
  art: Pick<Artwork, 'id' | 'series' | 'category'>,
  all: readonly T[],
  originals: PublicOriginal[] | null,
): T[] {
  const ready = (a: T) => hasAvailableOriginal(a.id, originals);
  const pool = all.filter((a) => a.id !== art.id && a.coverImage);
  const family = art.series ? pool.filter((a) => a.series === art.series) : [];
  const byReady = (list: T[]) => [...list].sort((x, y) => Number(ready(y)) - Number(ready(x)));
  const out = byReady(family).slice(0, RELATED_MAX);
  if (out.length < RELATED_MAX) {
    const seen = new Set(out.map((a) => a.id));
    out.push(...pool.filter((a) => !seen.has(a.id) && ready(a)).slice(0, RELATED_MAX - out.length));
  }
  // Still room: pieces of the same kind, so a piece outside any family still has its row.
  if (out.length < RELATED_MAX) {
    const seen = new Set(out.map((a) => a.id));
    out.push(...pool.filter((a) => !seen.has(a.id) && a.category === art.category).slice(0, RELATED_MAX - out.length));
  }
  return out;
}
