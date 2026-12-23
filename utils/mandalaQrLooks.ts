/**
 * The six looks drawn for Adrian on 23 December 2026. None is chosen yet.
 * Dark on light in every one, because light dots on a dark ground fail in
 * some readers; "lit" gets its night from what surrounds the circle instead.
 */
import type { HeartPattern } from './mandalaQr';
import type { MandalaLook } from './mandalaQrArt';

const PAPER = '#f4efe6';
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
  lit: { dot: 'round', surround: 'field', inks: ['#4a2206', '#2a1608', '#1c1009'], ground: '#f3d999', glow: '#c98a35', night: '#14100c', tide: 0.8, seed: '#a86f2a', heart: MANDALA_HEARTS.rings },
  colours: { dot: 'petal', surround: 'beads', inks: ['#8a2432', '#5b2a63', '#25356e', '#10454c'], ground: PAPER, wash: '#d8c6a4', seed: '#b39a6e', heart: MANDALA_HEARTS.bloom },
  lotus: { dot: 'petal', surround: 'lotus', inks: ['#6b2014', '#4a2416', '#2b221b'], ground: PAPER, wash: '#dcb979', seed: '#b98a45', heart: MANDALA_HEARTS.rays },
  still: { dot: 'round', surround: 'beads', inks: ['#2b221b'], ground: PAPER, tide: 1, seed: '#a08a6c', heart: MANDALA_HEARTS.rings },
  lace: { dot: 'lace', surround: 'rays', inks: ['#2b221b'], ground: PAPER, seed: '#b98a45', heart: MANDALA_HEARTS.bloom },
  woven: { dot: 'facet', surround: 'rays', inks: ['#6b2014', '#2b221b'], ground: PAPER, seed: '#b98a45', heart: MANDALA_HEARTS.lattice },
} satisfies Record<string, MandalaLook & { heart: HeartPattern }>;
