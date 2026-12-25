/**
 * The two values that dress a light in the Resonant Grid, as Adrian ruled
 * them on 16 December 2026 (canon/system/grid.md,
 * "Ruled. Do not reopen"):
 *
 *   "the size of the piece and the cost of the piece determines the size of
 *    the dot. The brightness of the glow is determined by how much someone
 *    interacts with the piece. And feeds it."
 *
 * SIZE comes from the piece: its physical size and its public catalogue
 * price, folded into one continuous, soft capped scale. It never reads what a
 * caretaker paid; that amount is private and nothing here can see it.
 *
 * GLOW comes from feeding: what has been placed in the piece. It is a warm,
 * soft capped scale that starts at a beautiful base, so a new light is never
 * weak and nobody is behind. It moves in a few coarse steps so that no one
 * can read a count back out of it, and it is rendered as continuous light.
 *
 * Pure and dependency free, so the public feed (functions/api/_lib/collectorField.js),
 * the piece page and the globes all share one definition.
 */

/** The dim ember of a work nobody has registered yet. */
export const GRID_EMBER_GLOW = 0.24;
/** Where every registered light starts: already beautiful, never weak. */
export const GRID_BASE_GLOW = 0.6;
/** The soft cap of the glow. */
export const GRID_FULL_GLOW = 1;

/** The smallest and largest a light's marker can be, and the neutral middle. */
export const GRID_MIN_SIZE = 0.8;
export const GRID_MAX_SIZE = 1.6;
export const GRID_NEUTRAL_SIZE = 1;

/**
 * How many acts of feeding open each step of the glow. Only the caretaker's
 * own acts count (see feedingActs), so the steps are low: a caretaker who
 * plants a dream and lets it shine reaches the second step, and two yearly
 * rituals on top of that the third. Each step holds at least two counts and
 * the last is open ended, which is the soft cap, so a step never says how
 * many were placed. Lowered from [0, 3, 6, 10] on 16 December 2026, when
 * letters stopped counting as feeding (canon/rulings.md, G2 and G4).
 */
const FEEDING_THRESHOLDS = [0, 2, 4, 7] as const;

/**
 * Every glow a registered light can carry, lowest first: the base for a new
 * light, then two warm steps, to the soft cap. Fixed values
 * so the light reads the same whatever the thresholds above.
 */
export const GRID_GLOW_STEPS: readonly number[] = [GRID_BASE_GLOW, 0.83, 0.94, GRID_FULL_GLOW];

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * The glow of a registered light from how many times it has been fed.
 * Feeding is counted by the caller (see feedingActs). The result is one of
 * GRID_GLOW_STEPS: the base for a new light, rising softly to 1.
 */
export function feedingGlow(acts: number): number {
  const n = Number.isFinite(acts) ? Math.max(0, Math.floor(acts)) : 0;
  let step = 0;
  for (let index = 0; index < FEEDING_THRESHOLDS.length; index += 1) {
    if (n >= FEEDING_THRESHOLDS[index]) step = index;
  }
  return GRID_GLOW_STEPS[step];
}

/**
 * What counts as feeding a piece. Only the caretaker's own acts of placing
 * or sharing, never a visit, a click or a word count, and each is already
 * bounded by the registry itself:
 *
 * - dreamPlaced: the garden's answer, a dream standing in the piece
 * - dreamShared: that dream chosen to shine for others
 * - rituals: each birthday ritual completed with the piece, once a year at most
 * - gardenQuestions: how many distinct questions of the garden have been
 *   answered in the piece, in any home (utils/gardenQuestions.ts). Answering
 *   the same question again, or writing more, adds nothing (G5). "The more
 *   questions answered, the brighter the light" (WORDING section 6).
 *
 * Letters are NOT feeding. They are written by the registry, not placed by
 * the caretaker: kin letters come from other people's claims and exist only
 * for the 64, so they would leave a painting dimmer, and anniversary letters
 * are years held, which deepen the GROUND, never the LIGHT
 * (collector-screen-wording.md, "Growth has no ceiling, and runs on two
 * axes"; canon/rulings.md G4). Nobody is behind.
 *
 * - guests: people other than the caretaker whose words stand on the piece's
 *   fire, the wall its QR opens (migration 064). Adrian, 20 December 2026:
 *   "their friends and family can really share their impact and feed the
 *   energy of it". People, never posts or words (G5), and at most
 *   GUEST_FEEDING_CAP of them, so a piece with few visitors is never behind
 *   (G3) and the caretaker's own acts stay the heart of the light (G2).
 *
 * Lineage events are NOT feeding either: they are the studio's record of the
 * object (issued, activated, shipped, corrected, bound, passed on). A piece
 * fresh from the studio starts at the base glow, and only its caretaker's own
 * acts warm it (Adrian, 16 December 2026: "how much someone interacts with
 * the piece. And feeds it.").
 */
export type FeedingInputs = {
  dreamPlaced?: boolean;
  dreamShared?: boolean;
  rituals?: number;
  gardenQuestions?: number;
  guests?: number;
};

/** The most a piece's guests can add to its light, however many come (G3, G5). */
export const GUEST_FEEDING_CAP = 2;

function count(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export function feedingActs(inputs: FeedingInputs): number {
  return (inputs.dreamPlaced ? 1 : 0)
    + (inputs.dreamShared ? 1 : 0)
    + count(inputs.rituals)
    + count(inputs.gardenQuestions)
    + Math.min(GUEST_FEEDING_CAP, count(inputs.guests));
}

/**
 * How warm a work nobody holds yet has become (Adrian, 25 December 2026: "if
 * you have a piece that has a lot of things being entered into it in the wall
 * that is not purchased yet maybe on the website it starts to glow brighter").
 * Counted in people, never words (G5), in coarse steps so nobody reads a count
 * back out of it (G20), and always short of the fullest light, which only a
 * keeper can give (G2).
 */
export const UNCLAIMED_WARMTH: readonly number[] = [0.42, 0.6, 0.83];
const WARMTH_PEOPLE = [1, 3, 6] as const;

export function unclaimedWarmth(people: number | undefined): number | null {
  const step = WARMTH_PEOPLE.filter((n) => count(people) >= n).length;
  return step ? UNCLAIMED_WARMTH[step - 1] : null;
}

/** True when a value is a glow the feed may carry for a registered light. */
export function isGridGlowStep(value: unknown): value is number {
  return typeof value === 'number' && GRID_GLOW_STEPS.includes(value);
}

/** True when a value is a marker size the feed may carry. */
export function isGridMarkerSize(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
    && value >= GRID_MIN_SIZE && value <= GRID_MAX_SIZE
    && round2(value) === value;
}

const CM_PER_INCH = 2.54;
const SANE_CM = (cm: number) => Number.isFinite(cm) && cm >= 3 && cm <= 600;

/**
 * The longest side of a piece in centimetres, read from a catalogue size
 * label ('58 cm', '16"') or a dimensions line ('28x23 Inches (71cm x 58cm)',
 * '38 in by 81 in'). Centimetres win when both are written. Null when the
 * text holds no measurement.
 */
export function longestSideCm(text: string | null | undefined): number | null {
  if (typeof text !== 'string' || !text.trim()) return null;
  const cm = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:cm|centimet)/gi)].map((m) => Number(m[1])).filter(SANE_CM);
  if (cm.length) return Math.max(...cm);
  const inches = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:"|in\b|inch)/gi)]
    .map((m) => Number(m[1]) * CM_PER_INCH).filter(SANE_CM);
  if (inches.length) return Math.max(...inches);
  return null;
}

/** The public catalogue facts a marker size is made from. */
export type CatalogueSizing = {
  dimensions?: string;
  price?: number;
  sizeVariants?: Array<{ size: string; price: number; editionNumber?: number }>;
  madeToOrderSizes?: Array<{ size: string; price: number; editionNumber?: number }>;
};

/**
 * The physical size and catalogue price of the piece a light stands for.
 * The size actually held wins when the catalogue knows it (a size variant
 * that names this edition). Otherwise the size the catalogue describes the
 * work at, with that size's catalogue price. Never what anyone paid.
 */
export function pieceSizing(
  art: CatalogueSizing | null | undefined,
  editionNumber?: number | null,
): { cm: number | null; price: number | null } {
  if (!art) return { cm: null, price: null };
  const variants = art.sizeVariants ?? art.madeToOrderSizes ?? [];
  const positivePrice = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null);
  const edition = Number(editionNumber ?? 0);
  const held = edition > 0 ? variants.find((variant) => variant.editionNumber === edition) : undefined;
  if (held) return { cm: longestSideCm(held.size), price: positivePrice(held.price) };
  const described = longestSideCm(art.dimensions);
  if (described !== null && variants.length) {
    const match = variants.find((variant) => {
      const cm = longestSideCm(variant.size);
      return cm !== null && Math.abs(cm - described) <= 1;
    });
    if (match) return { cm: described, price: positivePrice(match.price) ?? positivePrice(art.price) };
  }
  return { cm: described, price: positivePrice(art.price) };
}

/** Below these a piece adds nothing to its marker; each doubling adds one step. */
const SIZE_FLOOR_CM = 30;
const PRICE_FLOOR = 300;
/** How quickly the marker approaches its cap. */
const SIZE_SOFTNESS = 1.6;

/**
 * The marker size of a light, from 0.8 for the smallest, least costly works
 * to a soft cap of 1.6. Size and price each count on a doubling scale above
 * a floor, averaged, then eased toward the cap. A work the catalogue cannot
 * describe sits at the neutral 1.
 */
export function markerSizeFor(sizing: { cm: number | null; price: number | null }): number {
  const terms: number[] = [];
  if (sizing.cm !== null && sizing.cm > 0) terms.push(Math.max(0, Math.log2(sizing.cm / SIZE_FLOOR_CM)));
  if (sizing.price !== null && sizing.price > 0) terms.push(Math.max(0, Math.log2(sizing.price / PRICE_FLOOR)));
  if (!terms.length) return GRID_NEUTRAL_SIZE;
  const x = terms.reduce((a, b) => a + b, 0) / terms.length;
  return round2(GRID_MIN_SIZE + (GRID_MAX_SIZE - GRID_MIN_SIZE) * (1 - Math.exp(-x / SIZE_SOFTNESS)));
}
