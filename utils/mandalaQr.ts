/**
 * A QR code whose own dots are a mandala.
 *
 * Adrian, 23 December 2026: "I want to create the most beautiful looking QRs
 * on the planet for this project... so it looks like a center of a mandala."
 *
 * An ordinary QR looks computerized because its dots fall at random. These do
 * not. An address may carry anything after a "#" and still open the same page,
 * so the code carries a run of digits there, and the digits are solved for:
 * the ones that make the dots mirror each other, and bloom eight ways around
 * the centre. The error correction is computed for those digits, so nothing is
 * broken or spent: every dot is true. (The method is Russ Cox's QArt codes,
 * https://research.swtch.com/qart, aimed at symmetry instead of a picture.)
 *
 * Version 7 always, 45 by 45: the only small size with one of its own round
 * marks at the exact centre and four more evenly around it.
 */

export const MANDALA_QR_SIZE = 45;
const N = MANDALA_QR_SIZE;
const VERSION = 7;
const ALIGN = [6, 22, 38];

export type MandalaLevel = 'L' | 'M';
const LEVELS = {
  L: { bits: 1, ec: 20, blocks: 2, data: 78 },
  M: { bits: 0, ec: 18, blocks: 4, data: 31 },
} as const;

export interface MandalaQr {
  size: number;
  /** Row by row, 1 is dark. */
  modules: Uint8Array;
  /** 1 where the QR standard fixes the module (eyes, timing, format). */
  fixed: Uint8Array;
  /** The full text the code carries: the address, "#", and the digits. */
  text: string;
  mask: number;
  /** Share of dots whose left and right halves agree, 0 to 1. */
  mirror: number;
}

/** 1 dark, 0 light, null free: how the heart should look at (dx, dy) from the centre. */
export type HeartPattern = (dx: number, dy: number) => 0 | 1 | null;

export interface MandalaQrOptions {
  level?: MandalaLevel;
  heart?: HeartPattern;
  mask?: number;
}

// Reed-Solomon over GF(256), polynomial 0x11d.
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i += 1) {
  EXP[i] = x; EXP[i + 255] = x; LOG[x] = i;
  x = x & 128 ? (x << 1) ^ 0x11d : x << 1;
}
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function generator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    poly.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]); });
    poly = next;
  }
  return poly;
}

function remainder(data: Uint8Array, gen: number[]): Uint8Array {
  const ec = gen.length - 1;
  const work = new Uint8Array(data.length + ec);
  work.set(data);
  for (let i = 0; i < data.length; i += 1) {
    const lead = work[i];
    if (lead) for (let j = 1; j <= ec; j += 1) work[i + j] ^= mul(gen[j], lead);
  }
  return work.slice(data.length);
}

const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

function push(bits: number[], value: number, length: number) {
  for (let i = length - 1; i >= 0; i -= 1) bits.push((value >> i) & 1);
}

/**
 * The scheme and host are written in capitals, which every browser reads as the
 * same address and a QR packs tighter; the path keeps its exact letters.
 */
function prefixBits(url: string): { bits: number[]; text: string } {
  const parsed = /^(https:\/\/[^/?#]+\/)([^#]*)$/.exec(url);
  if (!parsed) throw new Error('A mandala code needs an https address without a fragment');
  const head = parsed[1].toUpperCase();
  const tail = `${parsed[2]}#`;
  if ([...head].some((c) => !ALNUM.includes(c)) || /[^\x21-\x7e]/.test(tail)) throw new Error('Unsupported address');
  const bits: number[] = [];
  push(bits, 0b0010, 4); push(bits, head.length, 9);
  for (let i = 0; i < head.length; i += 2) {
    if (i + 1 < head.length) push(bits, ALNUM.indexOf(head[i]) * 45 + ALNUM.indexOf(head[i + 1]), 11);
    else push(bits, ALNUM.indexOf(head[i]), 6);
  }
  push(bits, 0b0100, 4); push(bits, tail.length, 8);
  for (const c of tail) push(bits, c.charCodeAt(0), 8);
  return { bits, text: head + tail };
}

const at = (x: number, y: number) => y * N + x;

/** The modules the standard fixes, the same for every version 7 code. */
function skeleton(level: MandalaLevel, mask: number) {
  const value = new Uint8Array(N * N);
  const fixed = new Uint8Array(N * N);
  const set = (x: number, y: number, dark: boolean | number) => { value[at(x, y)] = dark ? 1 : 0; fixed[at(x, y)] = 1; };
  for (let i = 0; i < N; i += 1) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) {
    for (let dy = -4; dy <= 4; dy += 1) for (let dx = -4; dx <= 4; dx += 1) {
      const x = cx + dx; const y = cy + dy;
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(x, y, d <= 1 || d === 3);
    }
  }
  for (const cx of ALIGN) for (const cy of ALIGN) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === 38) || (cx === 38 && cy === 6)) continue;
    for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  let rem = (LEVELS[level].bits << 3) | mask;
  const seed = rem;
  for (let i = 0; i < 10; i += 1) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
  const format = ((seed << 10) | rem) ^ 0x5412;
  const f = (i: number) => (format >> i) & 1;
  for (let i = 0; i <= 5; i += 1) set(8, i, f(i));
  set(8, 7, f(6)); set(8, 8, f(7)); set(7, 8, f(8));
  for (let i = 9; i < 15; i += 1) set(14 - i, 8, f(i));
  for (let i = 0; i < 8; i += 1) set(N - 1 - i, 8, f(i));
  for (let i = 8; i < 15; i += 1) set(8, N - 15 + i, f(i));
  set(8, N - 8, 1);
  let v = VERSION;
  for (let i = 0; i < 12; i += 1) v = (v << 1) ^ ((v >> 11) * 0x1f25);
  const info = (VERSION << 12) | v;
  for (let i = 0; i < 18; i += 1) {
    const a = N - 11 + (i % 3); const b = Math.floor(i / 3);
    set(a, b, (info >> i) & 1); set(b, a, (info >> i) & 1);
  }
  return { value, fixed };
}

/** Where each bit of the stream lands. */
function path(fixed: Uint8Array): number[] {
  const cells: number[] = [];
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < N; v += 1) for (let j = 0; j < 2; j += 1) {
      const x = right - j;
      const y = ((right + 1) & 2) === 0 ? N - 1 - v : v;
      if (!fixed[at(x, y)]) cells.push(at(x, y));
    }
  }
  return cells;
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function encode(bits: Uint8Array, level: MandalaLevel): Uint8Array {
  const { ec, blocks, data } = LEVELS[level];
  const gen = generator(ec);
  const words = new Uint8Array(blocks * data);
  bits.forEach((b, i) => { if (b) words[i >> 3] |= 128 >> (i & 7); });
  const parts = Array.from({ length: blocks }, (_, b) => words.slice(b * data, (b + 1) * data));
  const checks = parts.map((p) => remainder(p, gen));
  const out: number[] = [];
  for (let i = 0; i < data; i += 1) for (const p of parts) out.push(p[i]);
  for (let i = 0; i < ec; i += 1) for (const c of checks) out.push(c[i]);
  const stream = new Uint8Array(out.length * 8);
  out.forEach((w, i) => { for (let j = 0; j < 8; j += 1) stream[i * 8 + j] = (w >> (7 - j)) & 1; });
  return stream;
}

/** Linear equations over single bits, taken in order of how much the eye would miss them. */
class Solver {
  private rows: Uint32Array[] = [];
  private pivots: number[] = [];
  readonly unknowns: number;
  readonly words: number;

  constructor(unknowns: number) { this.unknowns = unknowns; this.words = (unknowns >> 5) + 1; }

  /** Adds "this sum of unknowns is `rhs`"; false when earlier equations already forbid it. */
  add(row: Uint32Array, rhs: number): boolean {
    const r = row.slice();
    const last = this.unknowns;
    if (rhs) r[last >> 5] ^= 1 << (last & 31);
    for (let i = 0; i < this.rows.length; i += 1) {
      const p = this.pivots[i];
      if ((r[p >> 5] >>> (p & 31)) & 1) { const q = this.rows[i]; for (let w = 0; w < this.words; w += 1) r[w] ^= q[w]; }
    }
    for (let p = 0; p < last; p += 1) if ((r[p >> 5] >>> (p & 31)) & 1) { this.rows.push(r); this.pivots.push(p); return true; }
    return !((r[last >> 5] >>> (last & 31)) & 1);
  }

  solve(): Uint8Array {
    const x = new Uint8Array(this.unknowns);
    for (let i = this.rows.length - 1; i >= 0; i -= 1) {
      const r = this.rows[i];
      let v = (r[this.unknowns >> 5] >>> (this.unknowns & 31)) & 1;
      for (let c = 0; c < this.unknowns; c += 1) if (c !== this.pivots[i] && x[c] && (r[c >> 5] >>> (c & 31)) & 1) v ^= 1;
      x[this.pivots[i]] = v;
    }
    return x;
  }
}

const MID = (N - 1) / 2;

function compose(url: string, level: MandalaLevel, mask: number, heart?: HeartPattern): MandalaQr {
  const { bits: prefix, text } = prefixBits(url);
  const capacity = LEVELS[level].blocks * LEVELS[level].data * 8;
  const groups = Math.floor((capacity - prefix.length - 14) / 10);
  if (groups < 20) throw new Error('The address is too long for a mandala code');
  const start = prefix.length + 14;
  const base = [...prefix];
  push(base, 0b0001, 4); push(base, groups * 3, 10);
  const zero = new Uint8Array(capacity); zero.set(base);
  const unknowns = groups * 10;
  const words = (unknowns >> 5) + 1;

  const origin = encode(zero, level);
  const { value, fixed } = skeleton(level, mask);
  const cells = path(fixed);
  // Every free module as a sum of the unknown bits, plus a constant.
  const rowOf = new Map<number, Uint32Array>();
  const constant = new Uint8Array(N * N);
  cells.forEach((cell, i) => {
    rowOf.set(cell, new Uint32Array(words));
    constant[cell] = (origin[i] ?? 0) ^ (MASKS[mask](cell % N, Math.floor(cell / N)) ? 1 : 0);
  });
  for (let k = 0; k < unknowns; k += 1) {
    const probe = zero.slice(); probe[start + k] = 1;
    const seen = encode(probe, level);
    for (let i = 0; i < seen.length; i += 1) if (seen[i] !== origin[i]) rowOf.get(cells[i])![k >> 5] |= 1 << (k & 31);
  }

  const none = new Uint32Array(words);
  const row = (cell: number) => rowOf.get(cell) ?? none;
  const known = (cell: number) => (fixed[cell] ? value[cell] : constant[cell]);
  const sum = (a: Uint32Array, b: Uint32Array) => a.map((w, i) => w ^ b[i]);

  type Wish = { weight: number; a: number; b: number | null; rhs: number };
  const wishes: Wish[] = [];
  const rim = 9.6; // how far the eight petals reach, in modules
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    const dx = x - MID; const dy = y - MID; const r = Math.hypot(dx, dy);
    const cell = at(x, y);
    const wanted = heart && !fixed[cell] ? heart(dx, dy) : null;
    if (wanted !== null) wishes.push({ weight: r - 200, a: cell, b: null, rhs: wanted });
    else if (r <= rim) {
      for (const [ex, ey] of [[dy, dx], [-dx, dy], [dx, -dy]]) {
        const other = at(MID + ex, MID + ey);
        if (other > cell && !(fixed[cell] && fixed[other])) wishes.push({ weight: r - 100, a: cell, b: other, rhs: 0 });
      }
    }
    if (x > y && r > rim) wishes.push({ weight: r, a: cell, b: at(y, x), rhs: 0 });
  }
  wishes.sort((p, q) => p.weight - q.weight);

  // Three digits fill ten bits but stop at 999, so a group that runs over is held down and solved again.
  const held = new Set<number>();
  for (let round = 0; round < 40; round += 1) {
    const solver = new Solver(unknowns);
    for (const g of held) { const r = new Uint32Array(words); r[(g * 10) >> 5] |= 1 << ((g * 10) & 31); solver.add(r, 0); }
    for (const w of wishes) {
      solver.add(w.b === null ? row(w.a) : sum(row(w.a), row(w.b)), w.rhs ^ known(w.a) ^ (w.b === null ? 0 : known(w.b)));
    }
    const answer = solver.solve();
    let digits = ''; let over = false;
    for (let g = 0; g < groups; g += 1) {
      let n = 0;
      for (let j = 0; j < 10; j += 1) n = n * 2 + answer[g * 10 + j];
      if (n > 999) { held.add(g); over = true; }
      digits += String(n).padStart(3, '0');
    }
    if (over) continue;
    const final = zero.slice(); final.set(answer, start);
    const stream = encode(final, level);
    const modules = value.slice();
    cells.forEach((cell, i) => { modules[cell] = (stream[i] ?? 0) ^ (MASKS[mask](cell % N, Math.floor(cell / N)) ? 1 : 0); });
    let same = 0; let pairs = 0;
    for (let y = 0; y < N; y += 1) for (let x = y + 1; x < N; x += 1) { pairs += 1; if (modules[at(x, y)] === modules[at(y, x)]) same += 1; }
    return { size: N, modules, fixed, text: text + digits, mask, mirror: same / pairs };
  }
  throw new Error('No digits found for this address');
}

/** The mandala code for an address: the same address always gives the same mandala. */
export function createMandalaQr(url: string, options: MandalaQrOptions = {}): MandalaQr {
  const level = options.level ?? 'L';
  if (options.mask !== undefined) return compose(url, level, options.mask, options.heart);
  let best: MandalaQr | null = null;
  for (let mask = 0; mask < 8; mask += 1) {
    const made = compose(url, level, mask, options.heart);
    if (!best || made.mirror > best.mirror) best = made;
  }
  return best!;
}
