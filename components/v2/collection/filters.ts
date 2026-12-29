/**
 * The See all filters, all in the URL so Back, refresh and a shared link land
 * on the same view. Moved from PR 180's CollectionGrid. The old Creations
 * parameters keep working: ?view=archive&available=1 and ?category= both open
 * See all with the same meaning.
 */
import type { Artwork } from '../../../types';
import { hasAvailableOriginal, type PublicOriginal } from '../../../utils/originals';
import { sizeBand, type SizeBand } from '../workDisplay';
import { matchesQuery, pieceHaystack } from '../../../utils/pieceSearch';

export const SIZE_LABELS: Record<SizeBand, string> = { small: 'Under 40 cm', medium: '40 to 80 cm', large: 'Over 80 cm' };

export interface CollectionFilters {
  available: boolean;
  series: string | null;
  size: SizeBand | null;
  light: boolean;
  category: string | null;
  /** Free text, every word must match (utils/pieceSearch.ts). In the address, so a search can be shared. */
  q: string;
}

export type CollectionView = 'wander' | 'all';
/** What the page shows: three pieces to begin with (ThreeWays.tsx), the canvas, or the list. */
export type CollectionScreen = 'three' | CollectionView;

const FILTER_KEYS = ['available', 'series', 'size', 'light', 'category', 'q'];

export function readFilters(params: URLSearchParams): CollectionFilters {
  const size = params.get('size');
  return {
    available: params.get('available') === '1',
    series: params.get('series'),
    size: size === 'small' || size === 'medium' || size === 'large' ? size : null,
    light: params.get('light') === '1',
    category: params.get('category'),
    q: params.get('q') ?? '',
  };
}

/** Wander unless asked for See all, or unless any filter is set (old links included). */
export function readView(params: URLSearchParams): CollectionView {
  const view = params.get('view');
  if (view === 'wander') return 'wander';
  if (view === 'all' || view === 'archive') return 'all';
  return FILTER_KEYS.some((k) => params.has(k)) ? 'all' : 'wander';
}

/** What an advert or a shared link adds to an address says nothing about what to show. */
const PASSING_KEYS = /^(utm_\w+|fbclid|gclid|igshid|mc_\w+|ref|notes)$/;

/** The plain address opens the three pieces (A47); any address that asks for something opens what it asks for. */
export function readScreen(params: URLSearchParams): CollectionScreen {
  return [...params.keys()].every((k) => PASSING_KEYS.test(k)) ? 'three' : readView(params);
}

/** The series a work belongs to on this page: its series, Signature Pieces, or its category. */
export function groupOf(art: Pick<Artwork, 'series' | 'isSignaturePiece' | 'category'>): string {
  return art.series ?? (art.isSignaturePiece ? 'Signature Pieces' : art.category);
}

export function applyFilters(list: Artwork[], f: CollectionFilters, originals: PublicOriginal[] | null): Artwork[] {
  let out = list.filter((a) => a.coverImage);
  if (f.category) out = out.filter((a) => a.category === f.category);
  if (f.series) out = out.filter((a) => groupOf(a) === f.series);
  if (f.size) out = out.filter((a) => sizeBand(a) === f.size);
  if (f.light) out = out.filter((a) => a.illuminated);
  if (f.available) out = out.filter((a) => hasAvailableOriginal(a.id, originals));
  if (f.q.trim()) out = out.filter((a) => matchesQuery(pieceHaystack(a), f.q));
  return out;
}

/**
 * The third word is the globe: the catalogue and the planet are one place seen
 * three ways (ruling R4; canon/journeys.md, gap J4). The Atlas carries the
 * same three words, so the way back is the same switch.
 */
export const WORKS_VIEWS: ReadonlyArray<{ value: CollectionView | 'globe'; label: string }> = [
  { value: 'wander', label: 'Wander' },
  { value: 'all', label: 'See all' },
  { value: 'globe', label: 'Globe' },
];
