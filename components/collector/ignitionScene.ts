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
