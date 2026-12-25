import { useEffect, useState } from 'react';

import { fetchCollectorField, type CollectorFieldState } from '../../../utils/collectorField';

/** One public placement: a work whose caretaker chose to place it, at city level only. */
export interface Placement {
  /** the original's public code */
  key?: string;
  /** the number it was claimed under, below zero for a legacy piece (G82) */
  number?: number | null;
  legacy?: boolean;
  commission?: boolean;
  artworkId: string;
  title: string;
  series: string | null;
  city: string;
  country: string;
  lat: number;
  lng: number;
  /** The dot's size: the piece's physical size and catalogue price (utils/resonantGrid.ts). */
  markerSize: number;
  /** The dot's glow: how much the piece has been fed (utils/resonantGrid.ts). */
  glow: number;
}

let fieldCache: Promise<CollectorFieldState | null> | null = null;
let cache: Promise<Placement[] | null> | null = null;

/** The whole public field from /api/atlas, read once per page load and shared. null when it cannot be read. */
export function loadCollectorField(): Promise<CollectorFieldState | null> {
  if (!fieldCache) fieldCache = fetchCollectorField().catch(() => null);
  return fieldCache;
}

function load(): Promise<Placement[] | null> {
  if (!cache) {
    cache = loadCollectorField()
      .then((state) => {
        if (!state) return null;
        const out: Placement[] = [];
        for (const art of state.lights) {
          for (const identity of art.identity) {
            if (identity.status !== 'registered' || !identity.city) continue;
            out.push({
              key: identity.publicCode ?? art.artworkId,
              number: identity.number ?? identity.ordinal,
              legacy: identity.legacy === true,
              commission: identity.commission === true,
              artworkId: art.artworkId,
              title: art.title,
              series: art.series,
              city: identity.city.label,
              country: identity.city.country,
              lat: identity.city.lat,
              lng: identity.city.lng,
              markerSize: identity.markerSize,
              glow: identity.brightness,
            });
          }
        }
        return out;
      })
      .catch(() => null);
  }
  return cache;
}

/** The registry's public placements from /api/atlas. null while loading or when it cannot be read. */
export function useAtlasField(): { placements: Placement[] | null; loaded: boolean; field: CollectorFieldState | null } {
  const [state, setState] = useState<{ placements: Placement[] | null; loaded: boolean; field: CollectorFieldState | null }>({ placements: null, loaded: false, field: null });
  useEffect(() => {
    let current = true;
    Promise.all([load(), loadCollectorField()]).then(([placements, field]) => {
      if (current) setState({ placements, loaded: true, field });
    });
    return () => {
      current = false;
    };
  }, []);
  return state;
}

/** The works nobody holds yet that people have left words with, by catalogue id (G84). */
export function warmthOf(state: CollectorFieldState | null): Map<string, number> {
  const out = new Map<string, number>();
  for (const art of state?.lights ?? []) {
    for (const identity of art.identity) if (identity.warmth !== undefined) out.set(art.artworkId, identity.warmth);
  }
  return out;
}

/** "3 works placed in 2 cities." with true numbers, or null when there is nothing to say. */
export function placementSentence(placements: Placement[] | null): string | null {
  if (!placements || placements.length === 0) return null;
  const cities = new Set(placements.map((p) => `${p.city}|${p.country}`)).size;
  const works = placements.length === 1 ? 'One work placed' : `${placements.length} works placed`;
  return `${works} in ${cities === 1 ? 'one city' : `${cities} cities`}.`;
}
