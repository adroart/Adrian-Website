/**
 * The gathered embers (canon/why/totality.md 8.5, ticket G5; canon/rulings.md G6).
 *
 * "The moment that piece is created, regardless of if it's owned or not, it
 * should be on the map somewhere." Every work Adrian has made that is not yet a
 * placed light rests at the studio in Bali as a dim ember. In the early days,
 * when few caretakers have arrived, the embers carry the scale of the grid.
 *
 * Rules this keeps:
 * - An ember carries nothing: no caretaker, no sale, no dream, no city but the
 *   studio. Only the public catalogue id and the size the catalogue gives it
 *   (the dot's size is the piece, G1).
 * - Its glow is GRID_EMBER_GLOW, until people leave words with the work: then it
 *   warms in a few coarse steps, before anyone holds it (G84, 25 December 2026,
 *   in place of "nobody feeds an ember").
 * - One ember per work, never merged. Many embers at one place orbit it in the
 *   slow spiral the core mechanics thread draws (G30,
 *   components/v2/foundation/globe/cluster.ts), so the studio reads as many
 *   works gathered at one point.
 * - A work that becomes a placed light leaves the studio. A caretaker who keeps
 *   placement off changes nothing on the globe (8.2), so their work stays an
 *   ember like any other.
 *
 * Pure, so it is tested directly (tests/studio-embers.test.ts).
 */
import { GRID_EMBER_GLOW, markerSizeFor, pieceSizing, type CatalogueSizing } from './resonantGrid';

/** The studio, at city level. Mirrors data/v2/globe/venues.ts STUDIO_EMBER. */
export const STUDIO = { lat: -8.51, lng: 115.26, label: 'The studio, Bali' } as const;

/**
 * Which catalogue categories are physical works that rest as embers. Objects,
 * writing and practice entries are not. Adrian can widen this list.
 */
export const EMBER_CATEGORIES: ReadonlySet<string> = new Set(['Multidimensional Art']);

export interface EmberSource extends CatalogueSizing {
  id: string;
  category: string;
}

export interface StudioEmber {
  kind: 'ember';
  /** the public catalogue id: which work, never whose */
  artworkId: string;
  lat: number;
  lng: number;
  size: number;
  glow: number;
}

/**
 * The embers for every work in the catalogue that is not already a lit
 * public light. `lit` is the set of artwork ids placed on the globe.
 * Order follows the catalogue, so the spiral is stable between visits.
 */
export function studioEmbers(
  catalogue: readonly EmberSource[],
  lit: ReadonlySet<string> | readonly string[],
  /** works warmed by the words people left with them, by catalogue id (G84) */
  warmth: ReadonlyMap<string, number> = new Map(),
): StudioEmber[] {
  const placed = lit instanceof Set ? lit : new Set(lit as readonly string[]);
  const seen = new Set<string>();
  const out: StudioEmber[] = [];
  for (const work of catalogue) {
    if (!EMBER_CATEGORIES.has(work.category) || placed.has(work.id) || seen.has(work.id)) continue;
    seen.add(work.id);
    out.push({
      kind: 'ember',
      artworkId: work.id,
      lat: STUDIO.lat,
      lng: STUDIO.lng,
      size: markerSizeFor(pieceSizing(work)),
      glow: warmth.get(work.id) ?? GRID_EMBER_GLOW,
    });
  }
  return out;
}

/** The words a screen reader hears for the gathered embers. Counts works, never people. */
export function describeEmbers(embers: readonly StudioEmber[]): string {
  if (embers.length === 0) return '';
  return embers.length === 1
    ? 'One work rests at the studio in Bali as a dim ember, waiting to become a light.'
    : `${embers.length} works rest at the studio in Bali as dim embers, each waiting to become a light.`;
}
