/**
 * The six looks drawn for Adrian on 23 December 2026. None is chosen yet.
 * Dark on light in every one, because light dots on a dark ground fail in
 * some readers; "lit" gets its night from what surrounds the circle instead.
 */
import { MANDALA_INKS } from '../data/v2/mandalaInks';
import type { HeartPattern } from './mandalaQr';
import type { MandalaLook } from './mandalaQrArt';

const REACH = 6.6; // the heart is prescribed this far out, in modules

const within = (draw: (a: number, b: number, r: number) => boolean): HeartPattern => (dx, dy) => {
  const r = Math.hypot(dx, dy);
  return r > REACH ? null : draw(Math.abs(dx), Math.abs(dy), r) ? 1 : 0;
};

export const MANDALA_HEARTS = {
  rings: within((_a, _b, r) => (r >= 3.7 && r < 4.6) || r >= 5.6),
  rays: within((a, b) => Math.min(a, b) <= 0.5 || a === b),
  lattice: within((a, b) => (a + b) % 2 === 0),
  bloom: within((a, b, r) => r >= 3.3 && (Math.min(a, b) <= 1 || Math.abs(a - b) <= 1)),
} satisfies Record<string, HeartPattern>;

export const MANDALA_LOOKS = {
  lit: { ...MANDALA_INKS.lit, dot: 'round', surround: 'field', tide: 0.8, heart: MANDALA_HEARTS.rings },
  colours: { ...MANDALA_INKS.colours, dot: 'petal', surround: 'beads', heart: MANDALA_HEARTS.bloom },
  lotus: { ...MANDALA_INKS.lotus, dot: 'petal', surround: 'lotus', heart: MANDALA_HEARTS.rays },
  still: { ...MANDALA_INKS.still, dot: 'round', surround: 'beads', tide: 1, heart: MANDALA_HEARTS.rings },
  lace: { ...MANDALA_INKS.lace, dot: 'lace', surround: 'rays', heart: MANDALA_HEARTS.bloom },
  woven: { ...MANDALA_INKS.woven, dot: 'facet', surround: 'rays', heart: MANDALA_HEARTS.lattice },
} satisfies Record<string, MandalaLook & { heart: HeartPattern }>;
