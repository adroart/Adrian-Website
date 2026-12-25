/**
 * The order people joined the grid (canon/rulings.md G81 to G85), pure, shared
 * by the server, the globe and the dream board.
 *
 * Adrian, 25 December 2026: "So before this is zero. First pushing the claim,
 * minus one, minus two, minus three... After this is 1, 2, 3". Zero is the day
 * the grid opened: pieces from before it count down as they are claimed, pieces
 * after it count up, so the line grows outward from the middle on both sides.
 */
import type { Artwork } from '../types';
import type { CollectorFieldState } from './collectorField';
import { GRID_GLOW_STEPS, longestSideCm, markerSizeFor, pieceSizing } from './resonantGrid';

export type ClaimNumber = { number: number; legacy: boolean };

/** Each claimed piece's number, from the permanent claim order. */
export function claimNumbers(claims: ReadonlyArray<{ id: string; ordinal: number; legacy: boolean }>): Map<string, ClaimNumber> {
  const out = new Map<string, ClaimNumber>();
  let down = 0;
  let up = 0;
  for (const claim of [...claims].sort((a, b) => a.ordinal - b.ordinal)) {
    out.set(claim.id, { number: claim.legacy ? (down -= 1) : (up += 1), legacy: claim.legacy });
  }
  return out;
}

/** The number alone, with no sign: a legacy piece is told apart by its light, its side of zero and its name (Adrian, 25 December 2026: "minus isn't quite right"). */
export function numberText(n: number): string {
  return String(Math.abs(n));
}

/** The number in words, so colour is never the only clue: "Legacy 3", "Light 47". */
export function claimName(n: number): string {
  return `${n < 0 ? 'Legacy' : 'Light'} ${numberText(n)}`;
}

/* ─── What kind of piece it is, and how big ─────────────────────────────── */

export type PieceKind = 'legacy' | 'new' | 'signature' | 'commission';

export const KIND_OPTIONS: ReadonlyArray<{ value: PieceKind | 'all'; label: string }> = [
  { value: 'all', label: 'Everyone' },
  { value: 'legacy', label: 'Legacy' },
  { value: 'new', label: 'New' },
  { value: 'signature', label: 'Signature' },
  { value: 'commission', label: 'Commissions' },
];

export type SizeBand = 'small' | 'medium' | 'large';

/** The one set of size bands of the whole site. */
export function bandOf(cm: number | null): SizeBand | null {
  if (cm === null) return null;
  if (cm < 40) return 'small';
  return cm <= 80 ? 'medium' : 'large';
}

export const isPieceKind = (value: unknown): value is PieceKind => KIND_OPTIONS.some((o) => o.value === value && value !== 'all');
export const isSizeBand = (value: unknown): value is SizeBand => value === 'small' || value === 'medium' || value === 'large';

export type Sorted = { legacy: boolean; claimed: boolean; signature: boolean; commission: boolean; band: SizeBand | null };

export function matchesKind(piece: Sorted, kind: PieceKind | undefined, size: SizeBand | undefined): boolean {
  if (size && piece.band !== size) return false;
  if (!kind) return true;
  if (kind === 'legacy') return piece.legacy;
  if (kind === 'new') return piece.claimed && !piece.legacy;
  return piece[kind];
}

/* ─── The arrivals ──────────────────────────────────────────────────────── */

export type Arrival = Sorted & {
  /** the original's public code; `sample:n` for a stand-in on the preview */
  key: string;
  ordinal: number;
  number: number;
  artworkId: string;
  title: string;
  /** only what its keeper chose to share */
  who: string | null;
  place: { city: string; country: string; lat: number; lng: number } | null;
  when: string | null;
  where: string | null;
  photo: string | null;
  /** the dot's size and glow, as the globe draws them */
  size: number;
  glow: number;
  sample?: true;
};

export const legacyPhotoUrl = (publicCode: string) => `/api/atlas/legacy-photo?code=${encodeURIComponent(publicCode)}`;

/** Everyone who has joined, in the order they came. */
export function arrivalsOf(field: CollectorFieldState | null, archive: readonly Artwork[]): Arrival[] {
  const byId = new Map(archive.map((art) => [art.id, art]));
  const out: Arrival[] = [];
  for (const work of field?.lights ?? []) {
    const art = byId.get(work.artworkId);
    for (const piece of work.identity) {
      if (piece.ordinal === null || !piece.publicCode) continue;
      const edition = Number(/\d+$/.exec(piece.editionLabel ?? '')?.[0] ?? 0);
      out.push({
        key: piece.publicCode,
        ordinal: piece.ordinal,
        number: piece.number ?? piece.ordinal,
        artworkId: work.artworkId,
        title: work.title.replace(/\s*-\s*\d+$/, ''),
        who: piece.placedBy ?? null,
        place: piece.city
          ? { city: piece.city.label.split(',')[0].trim(), country: piece.city.country, lat: piece.city.lat, lng: piece.city.lng }
          : null,
        when: piece.came?.when ?? null,
        where: piece.came?.where ?? null,
        photo: piece.came?.photo ? legacyPhotoUrl(piece.publicCode) : null,
        size: piece.markerSize,
        glow: piece.brightness,
        legacy: piece.legacy === true,
        claimed: true,
        signature: art?.isSignaturePiece === true,
        commission: piece.commission === true,
        band: bandOf(longestSideCm(piece.came?.size) ?? pieceSizing(art, edition).cm),
      });
    }
  }
  return out.sort((a, b) => a.ordinal - b.ordinal);
}

/** Whether this was the first light in its country. */
export function firstInCountry(arrival: Arrival, all: readonly Arrival[]): string | null {
  const country = arrival.place?.country;
  if (!country) return null;
  return all.some((a) => a.ordinal < arrival.ordinal && a.place?.country === country) ? null : country;
}

/** The number waiting at each end of the line. */
export function nextNumbers(all: readonly Arrival[]): { legacy: number; new: number } {
  return {
    legacy: Math.min(0, ...all.map((a) => a.number)) - 1,
    new: Math.max(0, ...all.map((a) => a.number)) + 1,
  };
}

/* Stand-ins for the preview only, always stamped Sample. Real works, invented keepers and places. */
type Row = [legacy: 0 | 1, city: string, country: string, lat: number, lng: number, artworkId: string, title: string, who: string | null, when: string | null, where: string | null, commission?: 1];
const SAMPLE_ROWS: Row[] = [
  [1, 'Santa Cruz', 'United States', 36.97, -122.03, 'UL-150', 'Sample piece', 'Rowan', '2014', 'A studio visit'],
  [1, 'Lisbon', 'Portugal', 38.72, -9.14, 'UL-100', 'Sample piece', null, '2018', 'A festival'],
  [0, 'Denpasar', 'Indonesia', -8.65, 115.22, 'UL-102', 'Sample piece', 'Miriam', null, null],
  [1, 'Sacramento', 'United States', 38.58, -121.49, 'MAN-004', 'Sample piece', 'Ellis', 'About 2012', 'A market'],
  [0, 'Kyoto', 'Japan', 35.01, 135.77, 'SIG-107', 'Path of the Ordinary', 'Kenji', null, null],
  [1, 'Sydney', 'Australia', -33.87, 151.21, 'UL-103', 'Sample piece', null, '2019', 'A friend'],
  [0, 'Bergen', 'Norway', 60.39, 5.32, 'LC-100', 'Sample piece', 'Ingrid', null, null],
  [0, 'Reykjavik', 'Iceland', 64.15, -21.94, 'UL-145', 'Sample piece', null, null, null, 1],
  [1, 'Vancouver', 'Canada', 49.28, -123.12, 'LC-101', 'Sample piece', 'June', 'Summer 2016', 'A gallery'],
  [0, 'Cape Town', 'South Africa', -33.92, 18.42, 'UL-110', 'Sample piece', null, null, null],
  [1, 'Berlin', 'Germany', 52.52, 13.4, 'MAN-010', 'Sample piece', 'Anouk', '2020', 'By letter', 1],
  [0, 'Mumbai', 'India', 19.08, 72.88, 'UL-120', 'Sample piece', 'Dev', null, null],
  [0, 'New York', 'United States', 40.71, -74, 'SIG-112', 'Metamorphosis', null, null, null],
  [1, 'Auckland', 'New Zealand', -36.85, 174.76, 'UL-130', 'Sample piece', 'Tess', '2017', 'A market'],
  [0, 'São Paulo', 'Brazil', -23.55, -46.63, 'UL-140', 'Sample piece', 'Caio', null, null],
];

export function sampleArrivals(archive: readonly Artwork[]): Arrival[] {
  const byId = new Map(archive.map((art) => [art.id, art]));
  const numbers = claimNumbers(SAMPLE_ROWS.map((row, i) => ({ id: String(i), ordinal: i + 1, legacy: row[0] === 1 })));
  return SAMPLE_ROWS.map(([legacy, city, country, lat, lng, artworkId, title, who, when, where, commission], i) => {
    const art = byId.get(artworkId);
    return {
      key: `sample:${i + 1}`, ordinal: i + 1, number: numbers.get(String(i))!.number, artworkId,
      title: (art?.title ?? title).replace(/\s*-\s*\d+$/, ''),
      who, place: { city, country, lat, lng }, when, where, photo: null,
      size: markerSizeFor(pieceSizing(art)), glow: GRID_GLOW_STEPS[commission ? 3 : [3, 1, 2, 0][i % 4]],
      legacy: legacy === 1, claimed: true, signature: art?.isSignaturePiece === true, commission: commission === 1,
      band: bandOf(pieceSizing(art).cm), sample: true as const,
    };
  });
}

/** Fewer real arrivals than this and the preview shows the stand-ins. */
export const ENOUGH_ARRIVALS = 3;
