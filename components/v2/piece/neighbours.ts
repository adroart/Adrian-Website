import { FULL_ARCHIVE } from '../../../data/mockData';
import type { Artwork } from '../../../types';
import { ulCardNumber } from '../../../utils/universalLanguage';
import { groupOf } from '../collection/filters';
import { sortItems, type GridItem } from '../collection/gridField';
import { displayTitle, largestCm } from '../workDisplay';

export interface Neighbours {
  /** The family the piece sits in on the grid: its series, or its kind. */
  group: string;
  /** Its place in that family, from 1. */
  index: number;
  count: number;
  prev: Artwork | null;
  next: Artwork | null;
}

/**
 * A piece's place in the infinite grid, in the grid's own order (series, then
 * title): which family it sits in, where, and the works either side. Previous
 * and next wrap within the family, the way the grid itself never ends.
 */
export function neighboursOf(art: Pick<Artwork, 'id'>, works: Artwork[] = FULL_ARCHIVE): Neighbours | null {
  const shown = works.filter((a) => a.coverImage);
  const me = shown.find((a) => a.id === art.id);
  if (!me) return null;
  const group = groupOf(me);
  const items: GridItem[] = shown
    .filter((a) => groupOf(a) === group)
    .map((a) => ({ id: a.id, group, title: displayTitle(a), cm: largestCm(a) }));
  // The 64 have an order of their own: their number, so "48 of 64" and "Universal Language 48" agree (journeys J15).
  const numbered = group === 'Universal Language' ? new Map(shown.map((a) => [a.id, ulCardNumber(a.coverImage) ?? Infinity])) : null;
  const order = numbered ? items.sort((a, b) => numbered.get(a.id)! - numbered.get(b.id)!) : sortItems(items, 'series');
  const at = order.findIndex((it) => it.id === me.id);
  const byId = new Map(shown.map((a) => [a.id, a]));
  const n = order.length;
  const pick = (i: number) => (n > 1 ? byId.get(order[(i + n) % n].id) ?? null : null);
  return { group, index: at + 1, count: n, prev: pick(at - 1), next: pick(at + 1) };
}
