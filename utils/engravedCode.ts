/**
 * The dots of the code engraved in wood: its address, its grid, and which code is most even.
 *
 * Adrian chose the dandelion on 23 December 2026 (canon/rulings.md D18): separate
 * round dots in the middle, strands growing out of them. The drawing itself is
 * scripts/v2/gateway/draw_gateway.py, because laser files need clean joined outlines.
 *
 * The short address (/Q/<code>, functions/Q/[code].js) keeps the grid at 25 by 25.
 */
import QRCode from 'qrcode';

const SITE = 'HTTPS://ADRIANRASMUSSEN.COM/Q/'; // capitals pack tighter; a browser reads the same address
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE = /^[A-HJ-NP-Z2-9]{4}$/;
export const GRID = 25;

export function shortLinkUrl(code: string): string {
  if (!CODE.test(code)) throw new Error('A short code is four characters, without I, O, 0 or 1');
  return SITE + code;
}

/**
 * 1 is a dark place, row by row. The first three letters are packed as bytes and
 * the pattern is always 1: together they leave 15 of the 20 places around the
 * small circle dark, on every code, so its broken ring is always nearly whole.
 */
export function codeGrid(code: string): number[] {
  const url = shortLinkUrl(code);
  const { modules } = QRCode.create(
    [{ data: new TextEncoder().encode(url.slice(0, 3)), mode: 'byte' }, { data: url.slice(3), mode: 'alphanumeric' }],
    { errorCorrectionLevel: 'M', maskPattern: 1 },
  );
  if (modules.size !== GRID) throw new Error('A short code must stay 25 by 25');
  return Array.from(modules.data, Number);
}

/** How much the left half agrees with the right once the code stands on its point, 0 to 1. */
export function evenness(code: string): number {
  const dark = codeGrid(code);
  let same = 0;
  for (let y = 0; y < GRID; y += 1) for (let x = y + 1; x < GRID; x += 1) if (dark[y * GRID + x] === dark[x * GRID + y]) same += 1;
  return same / ((GRID * (GRID - 1)) / 2);
}

/** The candidate that draws the most even mandala. Offer it to the directory as the new link's code. */
export function fairestCode(tries = 500, random: () => number = Math.random): string {
  let best = ''; let score = -1;
  for (let i = 0; i < tries; i += 1) {
    const code = Array.from({ length: 4 }, () => ALPHABET[Math.floor(random() * 32)]).join('');
    const even = evenness(code);
    if (even > score) { score = even; best = code; }
  }
  return best;
}
