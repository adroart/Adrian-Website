/**
 * The only static source of globe lights (structure.md, Placements for the
 * globe). Caretaker placements never live here: they come from the registry
 * through /api/atlas. This list holds works Adrian himself placed in public
 * venues, each with his confirmation (creation list C33), and the one studio
 * ember. Empty until Adrian sends C33.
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

export const PUBLIC_VENUES: PublicVenue[] = [];

/** The studio in Bali, one symbolic ember labelled STUDIO. Ubud, at city level. */
export const STUDIO_EMBER = { label: 'Studio', city: 'Bali', lat: -8.51, lng: 115.26 } as const;
