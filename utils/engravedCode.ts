/**
 * The code engraved in wood, drawn so it does not look like a QR.
 *
 * Adrian, 23 December 2026: "use as few dots as possible so it can be as small
 * as possible"; "we can not have the hard square edges"; "this is to be laser
 * engraved into wood, so colors and illumination does not matter at all";
 * the mandala should "follow the shape of the inner square to then turn into
 * something more beautiful" (canon/rulings.md D17, D18).
 *
 * The short address (/Q/<code>, functions/Q/[code].js) keeps the grid at 25 by
 * 25. It stands on its point, its eyes are circles, and what surrounds it
 * begins as the code's own soft square and ends as a circle or a flower.
 * One tone only. Strokes are real strokes: outline them before engraving.
 */
import QRCode from 'qrcode';

export const ENGRAVED_SHAPES = ['bloom', 'lotus', 'seedHead', 'growthRings', 'ripple'] as const;
export type EngravedShape = (typeof ENGRAVED_SHAPES)[number];

const SITE = 'HTTPS://ADRIANRASMUSSEN.COM/Q/'; // capitals pack tighter; a browser reads the same address
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE = /^[A-HJ-NP-Z2-9]{4}$/;
const N = 25;
const MID = 12;
const TURN = Math.PI * 2;
/** Half the drawing's width, in dots: at 1 mm a dot the drawing is 54 mm wide. */
export const ENGRAVED_HALF = 27;

type Grid = { mask: number; dark: Uint8Array; mirror: number };

export function shortLinkUrl(code: string): string {
  if (!CODE.test(code)) throw new Error('A short code is four characters, without I, O, 0 or 1');
  return SITE + code;
}

/** Of the eight ways the standard allows, the one whose halves agree most. */
function grid(code: string): Grid {
  const url = shortLinkUrl(code);
  let best: Grid | null = null;
  for (let mask = 0; mask < 8; mask += 1) {
    const { modules } = QRCode.create(url, { errorCorrectionLevel: 'M', maskPattern: mask as 0 });
    if (modules.size !== N) throw new Error('A short code must stay 25 by 25');
    const dark = modules.data as Uint8Array;
    let same = 0;
    for (let y = 0; y < N; y += 1) for (let x = y + 1; x < N; x += 1) if (dark[y * N + x] === dark[x * N + y]) same += 1;
    const mirror = same / ((N * (N - 1)) / 2);
    if (!best || mirror > best.mirror) best = { mask, dark, mirror };
  }
  return best!;
}

/** The candidate that draws the most even mandala. Offer it to the directory as the new link's code. */
export function fairestCode(tries = 500, random: () => number = Math.random): string {
  let best = ''; let score = -1;
  for (let i = 0; i < tries; i += 1) {
    const code = Array.from({ length: 4 }, () => ALPHABET[Math.floor(random() * 32)]).join('');
    const { mirror } = grid(code);
    if (mirror > score) { score = mirror; best = code; }
  }
  return best;
}

const f = (v: number) => String(Math.round(v * 1000) / 1000);
const disc = (x: number, y: number, r: number) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`;
const at = (r: number, a: number): [number, number] => [r * Math.sin(a), -r * Math.cos(a)];
const ringMark = (x: number, y: number, r: number, width: number, heart: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="black" stroke-width="${width}"/>${disc(x, y, heart)}`;

function leaf(x: number, y: number, long: number, wide: number, a: number): string {
  const c = Math.cos(a); const s = Math.sin(a);
  const p = (u: number, v: number) => `${f(x + u * s + v * c)} ${f(y - u * c + v * s)}`;
  return `<path d="M${p(-long, 0)}C${p(-long * 0.45, wide * 1.3)} ${p(long * 0.45, wide * 1.3)} ${p(long, 0)}C${p(long * 0.45, -wide * 1.3)} ${p(-long * 0.45, -wide * 1.3)} ${p(-long, 0)}z"/>`;
}

/** The code's own outline, softened: where every surround begins. */
function softSquare(a: number): number {
  return 13.9 / (Math.abs(Math.sin(a)) ** 5 + Math.abs(Math.cos(a)) ** 5) ** (1 / 5);
}

type Outline = (a: number) => number;
const between = (outer: Outline, a: number, t: number) => softSquare(a) * (1 - t) + outer(a) * t;

/** Closed lines stepping from the soft square to `outer`, thinner where they crowd. */
function lines(outer: Outline, count: number): string {
  const steps = 720;
  return Array.from({ length: count }, (_, k) => {
    const t = k / (count - 1); const out: string[] = []; const back: string[] = [];
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * TURN;
      const half = Math.min(0.72, ((outer(a) - softSquare(a)) / (count - 1)) * 0.5) / 2;
      const r = between(outer, a, t);
      out.push(at(r + half, a).map(f).join(' ')); back.push(at(r - half, a).map(f).join(' '));
    }
    return `<path fill-rule="evenodd" d="M${out.join('L')}zM${back.reverse().join('L')}z"/>`;
  }).join('');
}

function surround(shape: EngravedShape, dark: Uint8Array): string {
  const out: string[] = [];
  if (shape === 'bloom') return lines((a) => 21 + 2.2 * Math.abs(Math.cos(4 * a)), 6);
  if (shape === 'growthRings') return lines(() => 21, 5);
  if (shape === 'ripple') {
    for (let k = 0; k < 5; k += 1) for (let i = 0; i < 88; i += 1) {
      const a = ((i + (k % 2) / 2) / 88) * TURN;
      const size = Math.min(0.5, Math.max(0.17, ((20.5 - softSquare(a)) / 4) * 0.36));
      out.push(disc(...at(between(() => 20.5, a, k / 4), a), size));
    }
  } else if (shape === 'lotus') {
    for (let i = 0; i < 64; i += 1) {
      const a = ((i + 0.5) / 64) * TURN; const from = softSquare(a); const to = 20 - (i % 2 ? 0.9 : 0);
      out.push(leaf(...at((from + to) / 2, a), (to - from) / 2, 0.62, a));
    }
    for (let i = 0; i < 32; i += 1) { const a = (i / 32) * TURN; out.push(leaf(...at(22.4, a), 1.9, 1.05, a)); }
  } else {
    // Seeds laid in a sunflower's spiral, wherever the code leaves room: no outline at all.
    const taken: [number, number][] = [];
    dark.forEach((v, i) => { if (v) taken.push([(i % N) - MID, Math.floor(i / N) - MID]); });
    for (let i = 0; 0.62 * Math.sqrt(i) <= 20.6; i += 1) {
      const r = 0.62 * Math.sqrt(i); const [x, y] = at(r, i * Math.PI * (3 - Math.sqrt(5)));
      if (Math.max(Math.abs(x), Math.abs(y)) < 13.45 || taken.some(([u, v]) => Math.hypot(u - x, v - y) < 1.45)) continue;
      out.push(disc(x, y, 0.5 - 0.16 * Math.max(0, (r - 15) / 5.6)));
    }
  }
  return out.join('');
}

export function engravedCodeSvg(code: string, shape: EngravedShape, dotMm = 1): string {
  const { dark } = grid(code);
  const eye = (x: number, y: number) => (x < 7 && y < 7) || (x >= N - 7 && y < 7) || (x < 7 && y >= N - 7)
    || Math.max(Math.abs(x - 18), Math.abs(y - 18)) <= 2;
  const on = (x: number, y: number) => x < N && y < N && dark[y * N + x] === 1 && !eye(x, y);
  const joined = shape === 'bloom' || shape === 'growthRings';
  const marks: string[] = []; const joins: string[] = [];
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    if (!on(x, y)) continue;
    const px = x - MID; const py = y - MID;
    marks.push(shape === 'lotus' ? leaf(px, py, 0.78, 0.5, Math.atan2(px, -py)) : disc(px, py, joined ? 0.44 : 0.5));
    if (joined) for (const [i, j] of [[1, 0], [0, 1]]) if (on(x + i, y + j)) joins.push(`M${px} ${py}l${i} ${j}`);
  }
  const eyes = [[-9, -9], [9, -9], [-9, 9]].map(([x, y]) => ringMark(x, y, 3, 1.05, 1.62)).join('') + ringMark(6, 6, 2.05, 1, 0.8);
  const width = ENGRAVED_HALF * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(width * dotMm)}mm" height="${f(width * dotMm)}mm" viewBox="${-ENGRAVED_HALF} ${-ENGRAVED_HALF} ${width} ${width}">`
    + `<g transform="rotate(45)">${marks.join('')}`
    + (joins.length ? `<path d="${joins.join('')}" fill="none" stroke="black" stroke-width="0.72" stroke-linecap="round"/>` : '')
    + `${eyes}${surround(shape, dark)}</g></svg>`;
}
