/**
 * The only static source of globe lights (structure.md, Placements for the
 * globe). Caretaker placements never live here: they come from the registry
 * through /api/atlas. This list holds works Adrian himself placed in public
 * venues, each with his confirmation (creation list C33), and the one studio
 * ember. Grows as Adrian confirms each place (C33).
 */
export interface PublicVenue {
  workId: string;
  venue: string;
  city: string;
  lat: number;
  lng: number;
  placedOn: string;
  confirmedBy: 'Adrian';
}

export const PUBLIC_VENUES: PublicVenue[] = [
  // Adrian, 16 December 2026, 00:43: "The Doorways piece is in a shop in Canggu. I still own it."
  // Same fact as data/v2/builtSizes.ts WHERE_BUILT, so the globe and the buying agree.
  { workId: 'UL-102', venue: 'A shop in Canggu', city: 'Bali', lat: -8.65, lng: 115.13, placedOn: '2026-12-16', confirmedBy: 'Adrian' },
];

/** The studio in Bali, one symbolic ember labelled STUDIO. Ubud, at city level. */
export const STUDIO_EMBER = { label: 'Studio', city: 'Bali', lat: -8.51, lng: 115.26 } as const;

/** The public place a work stands in, when Adrian placed it in one (its wall's QR stands beside it). */
export function publicVenueFor(workId: string): PublicVenue | null {
  return PUBLIC_VENUES.find((v) => v.workId === workId) ?? null;
}
