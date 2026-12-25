/**
 * Match a piece against a free-text query.
 *
 * 173 pieces and no way to search them: someone who remembered "the frog one" or came
 * looking for "Communion" had to scroll the archive until they found it. Everything
 * needed is already in the browser, so this needs no index and no request.
 *
 * Every term must match somewhere (AND, not OR), which is what makes narrowing feel
 * like it is working: "wood 2024" gets pieces that are both, not everything that is
 * either. Shared by the live Creations page and version 2's See all.
 */
import type { Artwork } from '../types';

export function pieceHaystack(a: Pick<Artwork, 'title' | 'series' | 'category' | 'material' | 'year' | 'dimensions' | 'description'>): string {
  return [a.title, a.series, a.category, a.material, a.year, a.dimensions, a.description]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export function matchesQuery(haystack: string, query: string): boolean {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  return terms.every((t) => haystack.includes(t));
}
