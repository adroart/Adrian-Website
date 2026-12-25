/**
 * Which lights the globe shows, and the words that describe them. Pure, so it
 * is tested directly (tests/v2-globe-network.test.ts).
 *
 * Only public data (atlas-woven.md): a work's city only where its caretaker
 * placed it, works Adrian himself placed in public venues (C33), and the one
 * studio ember. Never a name, a price paid or an address. On the v2 preview,
 * and only there, a short sample set fills an empty globe so the grid lines can
 * be judged; it is always labelled Placeholder and never reaches the live host.
 */
import { PUBLIC_VENUES, STUDIO_EMBER, type PublicVenue } from '../../../../data/v2/globe/venues';
import { GRID_BASE_GLOW, GRID_EMBER_GLOW, GRID_GLOW_STEPS, GRID_NEUTRAL_SIZE } from '../../../../utils/resonantGrid';
import type { StudioEmber } from '../../../../utils/studioEmbers';
import { type Arrival, numberText } from '../../../../utils/arrivals';
import type { Placement } from '../useAtlasField';

/** The planet's radius on the Atlas as a share of its box: a little smaller on a wide one, so the numbers curve in open dark below it. */
export function atlasShare(w: number, h: number): number {
  return 0.46 - 0.07 * Math.max(0, Math.min(1, (w / Math.max(1, h) - 1) / 0.25));
}

export interface GlobeLightPoint {
  lat: number;
  lng: number;
  kind: 'placed' | 'venue' | 'studio' | 'placeholder';
  /** City level only. */
  label: string;
  /** The public work this light is (one light per work; never merged, G30). */
  artworkIds: string[];
  /** The dot's size, about 0.8 to 1.6: the piece's physical size and catalogue price. */
  size: number;
  /** The dot's glow, 0.24 to 1: how much the piece has been fed. */
  glow: number;
  /** An original's public code (or a stand-in's key), so a number on the line finds its light. */
  key?: string;
  /** The number it was claimed under, as people read it (G82). */
  mark?: string;
  /** From before the grid: a light of another colour (G81). */
  legacy?: boolean;
  /** A signature piece or one made for one person: a rarer light (G85). */
  rare?: 'signature' | 'commission';
}

/** Sample cities for the preview only. Not placements: nothing here says a work is there. */
const PREVIEW_SAMPLE: Array<[string, number, number]> = [
  ['Sample · Sydney', -33.87, 151.21],
  ['Sample · Singapore', 1.35, 103.82],
  ['Sample · Tokyo', 35.68, 139.69],
  ['Sample · Los Angeles', 34.05, -118.24],
  ['Sample · New York', 40.71, -74.0],
  ['Sample · Mexico City', 19.43, -99.13],
  ['Sample · Lisbon', 38.72, -9.14],
  ['Sample · London', 51.51, -0.13],
  ['Sample · Copenhagen', 55.68, 12.57],
  ['Sample · Berlin', 52.52, 13.4],
  ['Sample · Cape Town', -33.92, 18.42],
  ['Sample · Dubai', 25.2, 55.27],
  ['Sample · Mumbai', 19.08, 72.88],
  ['Sample · Auckland', -36.85, 174.76],
  ['Sample · Byron Bay', -28.64, 153.61],
  ['Sample · São Paulo', -23.55, -46.63],
  ['Sample · Vancouver', 49.28, -123.12],
  ['Sample · Tulum', 20.21, -87.46],
  // Crowds at one place, so the orbit and the zoom can be judged (G30, G31).
  ['Sample · Ubud', -8.51, 115.26],
  ['Sample · Ubud', -8.51, 115.26],
  ['Sample · Ubud', -8.51, 115.26],
  ['Sample · Ubud', -8.51, 115.26],
  ['Sample · Ubud', -8.51, 115.26],
  ['Sample · Canggu', -8.65, 115.13],
  ['Sample · Canggu', -8.65, 115.13],
  ['Sample · Canggu', -8.65, 115.13],
  ['Sample · Seminyak', -8.69, 115.17],
  ['Sample · Sanur', -8.69, 115.26],
  ['Sample · Sanur', -8.69, 115.26],
  ['Sample · Uluwatu', -8.83, 115.09],
  ['Sample · Amed', -8.35, 115.65],
  ['Sample · Byron Bay', -28.64, 153.61],
  ['Sample · Byron Bay', -28.64, 153.61],
  ['Sample · Byron Bay', -28.64, 153.61],
  ['Sample · Lisbon', 38.72, -9.14],
  ['Sample · Lisbon', 38.72, -9.14],
];

export interface ComposedLights {
  lights: GlobeLightPoint[];
  /** True when the sample set is showing (preview only). */
  sample: boolean;
  /** Public works counted on the globe, excluding the sample. */
  works: number;
}

export function composeLights(
  placements: Placement[] | null,
  preview: boolean,
  venues: PublicVenue[] = PUBLIC_VENUES,
  /**
   * The works resting at the studio (utils/studioEmbers.ts). Each is its own
   * dim light at the studio, and the renderer spirals them round it (G30).
   * None given, one studio light stands for them all.
   */
  embers: readonly StudioEmber[] = [],
  /** Which works are signature pieces, by catalogue id. */
  signature: ReadonlySet<string> = new Set(),
  /** Stand-in arrivals for the preview, shown only with the rest of the sample. */
  sampleArrivals: readonly Arrival[] = [],
): ComposedLights {
  // One light per work (canon/rulings.md G30): many lights at one city are never
  // merged into one dot; the renderer spirals them around that one place
  // (globe/cluster.ts) and zooming in shows where they sit (G31).
  const rareOf = (artworkId: string, commission = false) => (commission ? { rare: 'commission' as const } : signature.has(artworkId) ? { rare: 'signature' as const } : {});
  const real: GlobeLightPoint[] = [];
  for (const p of placements ?? []) {
    real.push({ lat: p.lat, lng: p.lng, kind: 'placed', label: `${p.city}, ${p.country}`, artworkIds: [p.artworkId], size: p.markerSize, glow: p.glow, ...(p.key ? { key: p.key } : {}), ...(p.number ? { mark: numberText(p.number) } : {}), ...(p.legacy ? { legacy: true } : {}), ...rareOf(p.artworkId, p.commission) });
  }
  for (const v of venues) {
    // A venue work has no caretaker feeding it: it rests at the base glow and the neutral size.
    real.push({ lat: v.lat, lng: v.lng, kind: 'venue', label: `${v.venue}, ${v.city}`, artworkIds: [v.workId], size: GRID_NEUTRAL_SIZE, glow: GRID_BASE_GLOW, ...rareOf(v.workId) });
  }
  const works = real.reduce((n, l) => n + l.artworkIds.length, 0);
  // Unregistered works rest at the studio as a dim ember (canon/rulings.md G6). The
  // renderer still draws it: a 0.24 glow keeps a visible core and a short halo.
  const studio: GlobeLightPoint[] = embers.length
    ? embers.map((e) => ({ lat: e.lat, lng: e.lng, kind: 'studio' as const, label: 'The studio, Bali', artworkIds: [e.artworkId], size: e.size, glow: e.glow, ...rareOf(e.artworkId) }))
    : [{ lat: STUDIO_EMBER.lat, lng: STUDIO_EMBER.lng, kind: 'studio', label: 'The studio, Bali', artworkIds: [], size: GRID_NEUTRAL_SIZE, glow: GRID_EMBER_GLOW }];
  const lights: GlobeLightPoint[] = [...studio, ...real];
  const sample = preview && real.length < 3;
  if (sample) {
    for (const a of sampleArrivals) {
      if (!a.place) continue;
      lights.push({
        lat: a.place.lat, lng: a.place.lng, kind: 'placeholder', label: `Sample · ${a.place.city}`, artworkIds: [],
        size: a.size, glow: a.glow, key: a.key, mark: numberText(a.number),
        ...(a.legacy ? { legacy: true } : {}), ...rareOf(a.artworkId, a.commission),
      });
    }
    // Samples spread across the range of size and glow, so both can be judged on the preview.
    PREVIEW_SAMPLE.forEach(([label, lat, lng], i) => {
      lights.push({
        lat, lng, kind: 'placeholder', label, artworkIds: [],
        size: [0.8, 1, 1.27, 1.41, 1.6][i % 5],
        glow: GRID_GLOW_STEPS[i % GRID_GLOW_STEPS.length],
      });
    });
  }
  return { lights, sample, works };
}

/** The light a work belongs to: its public place, or the studio where it was made. */
export function focusIndex(lights: GlobeLightPoint[], artworkId: string | undefined): number {
  if (artworkId) {
    const i = lights.findIndex((l) => l.kind !== 'placeholder' && l.artworkIds.includes(artworkId));
    if (i >= 0) return i;
  }
  return Math.max(0, lights.findIndex((l) => l.kind === 'studio'));
}

/**
 * The words a screen reader hears for the globe: where this work lives and how
 * many works the grid lines join. Counts works and places, never people.
 */
export function describeGlobe(composed: ComposedLights, work?: { id: string; title: string }): string {
  const { lights, sample, works } = composed;
  const parts: string[] = ['A dark globe, with a light for each place a work lives. Where people tend their pieces, the land around them glows.'];
  if (work) {
    const at = lights[focusIndex(lights, work.id)];
    parts.push(
      at && at.kind === 'venue'
        ? `${work.title} is at ${at.label.charAt(0).toLowerCase()}${at.label.slice(1)}.`
        : at && at.kind !== 'studio'
        ? `${work.title} lives in ${at.label}.`
        : `${work.title} is not placed on the globe by a keeper yet, so its light is at the studio in Bali, where it was made.`,
    );
  }
  const places = new Set(lights.filter((l) => l.kind === 'placed' || l.kind === 'venue').map((l) => l.label)).size;
  if (works === 0) parts.push(sample ? 'No work has been placed on the globe by a keeper yet.' : 'No work has been placed on the globe yet, so only the studio is lit.');
  else parts.push(`${works === 1 ? 'One work' : `${works} works`} in ${places === 1 ? 'one place' : `${places} places`} ${works === 1 ? 'is' : 'are'} on the globe.`);
  if (sample) parts.push(`On this preview, ${lights.filter((l) => l.kind === 'placeholder').length} sample lights stand in for placements. They are not real.`);
  if (lights.length > 1) parts.push('Touch a light and the lines to its kindred lights rise.');
  return parts.join(' ');
}
