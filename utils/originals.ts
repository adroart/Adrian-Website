/**
 * Physical originals and what a visitor may be told about them.
 *
 * The rule this file exists for: the site never says a piece is available unless
 * Adrian has counted that exact object (a row in physical_originals). Everything
 * else is either a fact from the catalogue ("made to order") or an honest
 * "confirm availability". See todo/plans/rebuild/v2-next.md, step VN1.
 */
import type { Artwork } from '../types';

export type OriginalStatus = 'available' | 'reserved' | 'collected' | 'withdrawn';

/** The public projection served by GET /api/originals. No notes, no names. */
export interface PublicOriginal {
  id: string;
  artworkId: string;
  size: string;
  status: Exclude<OriginalStatus, 'withdrawn'>;
  dispatchRegion: string | null;
}

export type AvailabilityKind =
  | 'available'
  | 'reserved'
  | 'made_to_order'
  | 'collected'
  | 'confirm';

export interface Availability {
  kind: AvailabilityKind;
  /** One line, always true, shown as words (never an icon or badge). */
  label: string;
  /** How many counted originals of this size are available right now. */
  availableCount: number;
  dispatchRegion: string | null;
}

/** Sizes a visitor can choose, in catalogue order. A work without variants has one. */
export function sizesOf(art: Pick<Artwork, 'sizeVariants' | 'madeToOrderSizes' | 'dimensions'>): string[] {
  const variants = art.sizeVariants ?? art.madeToOrderSizes;
  if (variants?.length) return variants.map((v) => v.size);
  return [ONE_SIZE];
}

export const ONE_SIZE = 'one size';

function normalizeSize(size: string): string {
  return size.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * What to say about one size of one work.
 *
 * `originals` is null when the stock record could not be read. That is treated
 * exactly like "not counted": the page says confirm availability, never available.
 */
export function availabilityFor(
  art: Pick<Artwork, 'id' | 'availability' | 'sizeVariants' | 'madeToOrderSizes'>,
  size: string,
  originals: PublicOriginal[] | null,
): Availability {
  const wanted = normalizeSize(size);
  const rows = (originals ?? []).filter(
    (o) => o.artworkId === art.id && (wanted === ONE_SIZE || normalizeSize(o.size) === wanted),
  );
  const available = rows.filter((o) => o.status === 'available');
  if (available.length) {
    const regions = [...new Set(available.map((o) => o.dispatchRegion).filter(Boolean))] as string[];
    return {
      kind: 'available',
      label: available.length === 1 ? 'Original available now' : `${available.length} originals available now`,
      availableCount: available.length,
      dispatchRegion: regions.length === 1 ? regions[0] : null,
    };
  }
  if (rows.some((o) => o.status === 'reserved')) {
    return { kind: 'reserved', label: 'Reserved', availableCount: 0, dispatchRegion: null };
  }

  const variants = art.sizeVariants ?? art.madeToOrderSizes;
  const variant = variants?.find((v) => normalizeSize(v.size) === wanted);
  // A size the piece is not catalogued in (a larger size from its series, or
  // the visitor's own): pieces are made and painted to order, so it is made
  // to order. Stock only says what is on hand.
  const own = variants?.length ? variants.map((v) => normalizeSize(v.size)) : [ONE_SIZE];
  if (wanted !== ONE_SIZE && !own.includes(wanted)) {
    return { kind: 'made_to_order', label: 'Made to order', availableCount: 0, dispatchRegion: null };
  }
  if (variant?.availability === 'MADE_TO_ORDER') {
    return { kind: 'made_to_order', label: 'Made to order', availableCount: 0, dispatchRegion: null };
  }
  if (!variants?.length && art.availability === 'MADE_TO_ORDER') {
    return { kind: 'made_to_order', label: 'Made to order', availableCount: 0, dispatchRegion: null };
  }
  if (art.availability === 'SOLD' || (!variant && rows.some((o) => o.status === 'collected'))) {
    return { kind: 'collected', label: 'In a private collection', availableCount: 0, dispatchRegion: null };
  }
  // In stock according to the catalogue, but nobody has counted the object yet,
  // or every counted one has gone to a collector.
  return { kind: 'confirm', label: 'Confirm availability', availableCount: 0, dispatchRegion: null };
}

/** True when at least one counted original of any size is available. Drives the Available filter. */
export function hasAvailableOriginal(artworkId: string, originals: PublicOriginal[] | null): boolean {
  return (originals ?? []).some((o) => o.artworkId === artworkId && o.status === 'available');
}

/** Server and client share this shape check for rows coming back from the API. */
export function parsePublicOriginals(value: unknown): PublicOriginal[] | null {
  if (!Array.isArray(value)) return null;
  const out: PublicOriginal[] = [];
  for (const raw of value) {
    const row = raw as Record<string, unknown>;
    if (
      typeof row?.id === 'string'
      && typeof row.artworkId === 'string'
      && typeof row.size === 'string'
      && (row.status === 'available' || row.status === 'reserved' || row.status === 'collected')
    ) {
      out.push({
        id: row.id,
        artworkId: row.artworkId,
        size: row.size,
        status: row.status,
        dispatchRegion: typeof row.dispatchRegion === 'string' ? row.dispatchRegion : null,
      });
    }
  }
  return out;
}
