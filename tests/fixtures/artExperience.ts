/**
 * SYNTHETIC FIXTURES for the art experience rebuild (todo/plans/art-experience.md, B0).
 *
 * Nothing in this file is live inventory, a real keeper, a real city or an
 * approved price. Every id starts with FIXTURE- so it can never collide with a
 * catalogue id, a registry public code or a QR number. Tests may import this
 * file; app code (components/, functions/, data/, utils/) must not, and
 * tests/art-experience-fixtures.test.ts fails if it does.
 *
 * Shape: design (one catalogue record) → variant (a size) → physical original
 * (one object). The current site has no physical-original layer: the catalogue
 * stops at sizeVariants with one availability each (data/mockData.ts, UL-102).
 * These fixtures model the layer the plan needs so B1 can be built against it.
 */

export type FixtureOriginalStatus = 'available' | 'reserved' | 'collected' | 'uncertain';

export interface FixtureVariant {
  size: string;
  /** How a new one is made. Not a stock claim. */
  mode: 'made_to_order' | 'one_off';
}

export interface FixtureOriginal {
  /** Synthetic physical id. Real ones would come from the registry. */
  id: string;
  designId: string;
  size: string;
  status: FixtureOriginalStatus;
  /** A public placement, only ever for a collected piece whose keeper chose to share it. */
  publicCity: { name: string; lat: number; lng: number } | null;
}

export interface FixtureDesign {
  id: string;
  /** The real catalogue record this fixture borrows its shape from. Never its stock. */
  modelledOn: string;
  title: string;
  series: string;
  /** Universal Language code, the id kinship and mandalacodes cards use. */
  code: number | null;
  variants: FixtureVariant[];
}

/** Fixture B. Universal Language 48, shaped after catalogue UL-102. */
export const FIXTURE_UL48: FixtureDesign = {
  id: 'FIXTURE-UL48',
  modelledOn: 'UL-102',
  title: 'Fixture design 48 (synthetic)',
  series: 'Universal Language',
  code: 48,
  variants: [
    { size: '29 cm', mode: 'made_to_order' },
    { size: '58 cm', mode: 'made_to_order' },
    { size: '90 cm', mode: 'one_off' },
  ],
};

export const FIXTURE_UL48_ORIGINALS: FixtureOriginal[] = [
  {
    // UL48-placed: already collected, keeper shared a city. Never available.
    id: 'FIXTURE-UL48-placed',
    designId: FIXTURE_UL48.id,
    size: '90 cm',
    status: 'collected',
    publicCity: { name: 'Fixture City', lat: 0, lng: 0 },
  },
  {
    // UL48-ready: a different 90 cm original, unplaced. The only available object.
    id: 'FIXTURE-UL48-ready',
    designId: FIXTURE_UL48.id,
    size: '90 cm',
    status: 'available',
    publicCity: null,
  },
];

/** Fixture A. A signature original, behaviour only. No media, no real piece chosen yet. */
export const FIXTURE_SIGNATURE: FixtureDesign = {
  id: 'FIXTURE-SIG-A',
  modelledOn: 'none (Adrian has not chosen the signature work)',
  title: 'Fixture signature original (synthetic)',
  series: 'Signature Pieces',
  code: null,
  variants: [{ size: 'one size', mode: 'one_off' }],
};

export const FIXTURE_SIGNATURE_ORIGINALS: FixtureOriginal[] = [
  { id: 'FIXTURE-SIG-A-1', designId: FIXTURE_SIGNATURE.id, size: 'one size', status: 'available', publicCity: null },
];

/** Fallback cases the B1 selector must handle. */
export const FIXTURE_FALLBACK_ORIGINALS: FixtureOriginal[] = [
  { id: 'FIXTURE-UL48-reserved', designId: FIXTURE_UL48.id, size: '58 cm', status: 'reserved', publicCity: null },
  { id: 'FIXTURE-UL48-uncertain', designId: FIXTURE_UL48.id, size: '29 cm', status: 'uncertain', publicCity: null },
  // Sold before registration: collected, no public city, no registry entry. Must not read as unsold.
  { id: 'FIXTURE-UL48-sold-unregistered', designId: FIXTURE_UL48.id, size: '90 cm', status: 'collected', publicCity: null },
];

/** Fixture C. Photo-only work: one still, no film, no model. */
export const FIXTURE_PHOTO_ONLY: FixtureDesign = {
  id: 'FIXTURE-PHOTO-C',
  modelledOn: 'any single-photo catalogue record',
  title: 'Fixture photo-only work (synthetic)',
  series: 'Mandala',
  code: null,
  variants: [{ size: 'one size', mode: 'one_off' }],
};

export const ALL_FIXTURE_DESIGNS = [FIXTURE_UL48, FIXTURE_SIGNATURE, FIXTURE_PHOTO_ONLY];
export const ALL_FIXTURE_ORIGINALS = [
  ...FIXTURE_UL48_ORIGINALS,
  ...FIXTURE_SIGNATURE_ORIGINALS,
  ...FIXTURE_FALLBACK_ORIGINALS,
];
