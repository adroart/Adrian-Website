/**
 * The globe a caretaker sees at ignition (canon/why/totality.md 8.2, ticket
 * G4), read from the public Atlas feed alone. Pure, tested in
 * tests/ignition-scene.test.ts.
 *
 * - The true lights of today: every registered piece its caretaker placed, at
 *   city level, at its own size and glow.
 * - The embers: every unregistered physical piece, dim at the studio (G6).
 *   They carry nothing but where the studio is and the piece's size.
 * - Their own light: their piece, at the city they chose, only if placement is
 *   on. With placement off this returns `light: null` and the caller shows no
 *   globe change at all ("nothing on the globe changes").
 * - Kin: for one of the 64, every lit piece sharing a trigram (G29), the same
 *   rule that writes the kin letters (functions/api/_lib/collectorLetters.js).
 *
 * Nothing here reads a name, an email, a price paid or an address: the feed
 * has none of those, and this keeps only coordinates, size and glow.
 */
import { COLLECTOR_UL_KINSHIP, type CollectorKinship } from '../../data/collectorKinship';
import type { CollectorFieldState } from '../../utils/collectorField';
import { GRID_EMBER_GLOW } from '../../utils/resonantGrid';
import { STUDIO } from '../../utils/studioEmbers';

export interface IgnitionSceneLight {
  lat: number;
  lng: number;
  size: number;
  glow: number;
}

export interface IgnitionScene {
  lights: IgnitionSceneLight[];
  light: IgnitionSceneLight | null;
  kin: number[];
}

export function sharesTrigram(a: CollectorKinship | undefined, b: CollectorKinship | undefined): boolean {
  if (!a || !b) return false;
  return a.upper === b.upper || a.upper === b.lower || a.lower === b.upper || a.lower === b.lower;
}

export function ignitionScene(state: CollectorFieldState, publicCode: string): IgnitionScene {
  const lights: IgnitionSceneLight[] = [];
  const litArtwork: string[] = [];
  let light: IgnitionSceneLight | null = null;
  let ownArtwork: string | null = null;
  for (const art of state.lights) {
    for (const identity of art.identity) {
      if (identity.publicCode === publicCode) {
        ownArtwork = art.artworkId;
        if (identity.status === 'registered' && identity.city) {
          light = { lat: identity.city.lat, lng: identity.city.lng, size: identity.markerSize, glow: identity.brightness };
        }
        continue;
      }
      if (identity.status === 'registered' && identity.city) {
        lights.push({ lat: identity.city.lat, lng: identity.city.lng, size: identity.markerSize, glow: identity.brightness });
        litArtwork.push(art.artworkId);
      } else if (identity.status === 'unregistered') {
        lights.push({ lat: STUDIO.lat, lng: STUDIO.lng, size: identity.markerSize, glow: GRID_EMBER_GLOW });
        litArtwork.push('');
      }
    }
  }
  const own = ownArtwork ? COLLECTOR_UL_KINSHIP[ownArtwork] : undefined;
  const kin = own
    ? litArtwork.flatMap((id, i) => (id && id !== ownArtwork && sharesTrigram(own, COLLECTOR_UL_KINSHIP[id]) ? [i] : []))
    : [];
  return { lights, light, kin };
}

/**
 * A stand-in grid for the review shell (CollectorShell, demo mode), so the
 * ignition can be seen without a backend: a handful of lit cities, embers
 * resting at the studio, and the new light in Lisbon. Invented places, never
 * anyone's real piece; the wired journey always uses the real field.
 */
export const DEMO_IGNITION_SCENE: IgnitionScene & { light: IgnitionSceneLight } = {
  lights: [
    { lat: -8.65, lng: 115.14, size: 1.3, glow: 0.9 },
    { lat: 40.71, lng: -74.0, size: 1.1, glow: 0.7 },
    { lat: 34.05, lng: -118.24, size: 1.0, glow: 0.55 },
    { lat: 51.5, lng: -0.12, size: 1.2, glow: 0.8 },
    { lat: 52.52, lng: 13.4, size: 0.9, glow: 0.45 },
    { lat: -33.87, lng: 151.21, size: 1.0, glow: 0.6 },
    { lat: 35.68, lng: 139.69, size: 0.9, glow: 0.5 },
    { lat: 19.43, lng: -99.13, size: 1.1, glow: 0.65 },
    { lat: STUDIO.lat + 0.3, lng: STUDIO.lng + 0.2, size: 0.9, glow: GRID_EMBER_GLOW },
    { lat: STUDIO.lat - 0.2, lng: STUDIO.lng - 0.3, size: 1.0, glow: GRID_EMBER_GLOW },
  ],
  light: { lat: 38.72, lng: -9.14, size: 1.2, glow: 0.6 },
  /* London and Berlin stand in for kindred pieces among the sixty four */
  kin: [3, 4],
};
