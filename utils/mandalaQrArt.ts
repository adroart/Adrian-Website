/**
 * Draws a mandala code (utils/mandalaQr.ts) as one SVG. The code is turned an
 * eighth so its eyes stand at the top, the left and the right like the points
 * of a mandala, and rings beyond its edge close it into a circle.
 *
 * What a reader needs is kept in every look: each dot stays on its true centre,
 * the eyes keep their proportions, dark sits on light, and a quiet margin runs
 * between the code and everything drawn around it.
 */
import type { MandalaQr } from './mandalaQr';

export type MandalaDot = 'round' | 'petal' | 'lace' | 'facet';
export type MandalaSurround = 'beads' | 'lotus' | 'rays' | 'field';

export interface MandalaLook {
  dot: MandalaDot;
  surround: MandalaSurround;
  /** Colours from the centre outward; the eyes take the last. */
  inks: string[];
  /** The colour behind the code. */
  ground: string;
  /** A pale wash drawn behind the dots, close in tone to the ground. */
  wash?: string;
  /** Fine seeds between the light dots, never on a dot's own centre. */
  seed?: string;
  /** How strongly the round dots swell and thin in rings, 0 to 1. */
  tide?: number;
  /** The colour around the circle, and the light the circle gives off. */
  night?: string;
  /** The lightest point, at the centre of a lit circle. */
  heartlight?: string;
  glow?: string;
}

/** Half the drawing's width, in modules. */
export const MANDALA_RADIUS = 34;
const EDGE = 22.5;
const QUIET = 1.3;
const EYE = 19 * Math.SQRT2;
const n = (v: number) => String(Math.round(v * 1000) / 1000);
const dot = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`;
const polar = (r: number, a: number): [number, number] => [r * Math.sin(a), -r * Math.cos(a)];

/** Clear of the code's edge and of its three eyes by the quiet margin. */
function clear(x: number, y: number, size: number): boolean {
  if ((Math.abs(x) + Math.abs(y)) / Math.SQRT2 < EDGE + QUIET + size) return false;
  return [[0, -EYE], [EYE, 0], [-EYE, 0]].every(([ex, ey]) => Math.hypot(x - ex, y - ey) > 5.7 + size);
}

function leaf(x: number, y: number, long: number, wide: number, angle: number): string {
  const c = Math.cos(angle); const s = Math.sin(angle);
  const p = (u: number, v: number) => `${n(x + u * s + v * c)} ${n(y - u * c + v * s)}`;
  return `M${p(-long, 0)}C${p(-long * 0.45, wide * 1.3)} ${p(long * 0.45, wide * 1.3)} ${p(long, 0)}C${p(long * 0.45, -wide * 1.3)} ${p(-long * 0.45, -wide * 1.3)} ${p(-long, 0)}z`;
}

function surround(kind: MandalaSurround): string {
  const out: string[] = [];
  const ring = (r: number, count: number, size: (a: number) => number, offset = 0) => {
    for (let i = 0; i < count; i += 1) {
      const a = ((i + offset) / count) * Math.PI * 2;
      const [x, y] = polar(r, a); const s = size(a);
      if (s > 0.08 && clear(x, y, s)) out.push(dot(x, y, s));
    }
  };
  // 1 on the four diagonals, 0 at the eyes.
  const swell = (a: number) => Math.abs(Math.sin(2 * a));
  if (kind === 'beads') {
    [25, 26.35, 27.7, 29.05, 30.4, 31.75].forEach((r, i) => ring(r, 104 + i * 8, (a) => 0.2 + 0.3 * swell(a) * (1 - i * 0.1), (i % 2) / 2));
    ring(33.1, 144, () => 0.2);
  } else if (kind === 'field') {
    for (let r = 25; r < 33; r += 1.2) ring(r, Math.round((r * 5.4) / 8) * 8, () => 0.44 - (r - 25) * 0.035, (Math.round(r) % 2) / 2);
  } else if (kind === 'rays') {
    for (let i = 0; i < 128; i += 1) {
      const a = ((i + 0.5) / 128) * Math.PI * 2;
      let from = 24;
      while (from < 32 && !clear(...polar(from, a), 0.3)) from += 0.1;
      const to = 31.4 - (i % 2) * 1.6;
      if (to - from > 0.9) { const m = (from + to) / 2; const [x, y] = polar(m, a); out.push(leaf(x, y, (to - from) / 2, 0.36, a)); }
    }
    ring(33, 128, () => 0.24, 0.5);
  } else {
    for (let q = 0; q < 4; q += 1) {
      const mid = Math.PI / 4 + (q * Math.PI) / 2;
      const petal = (a: number, base: number, tip: number, wide: number) => {
        const [x, y] = polar((base + tip) / 2, a);
        const steps = [base + 0.4, (base + tip) / 2, tip];
        if (steps.every((r) => clear(...polar(r, a), r === steps[1] ? wide * 0.9 : 0.1))) out.push(leaf(x, y, (tip - base) / 2, wide, a));
      };
      petal(mid, 24.6, 32.6, 1.35);
      for (const side of [-1, 1]) {
        petal(mid + side * 0.125, 25.2, 32.2, 1.1);
        petal(mid + side * 0.235, 26.4, 31.9, 0.9);
        petal(mid + side * 0.33, 27.6, 31.7, 0.7);
        petal(mid + side * 0.41, 28.9, 31.6, 0.5);
      }
    }
    ring(33.2, 120, () => 0.24, 0.5);
  }
  return out.join('');
}

/** The drawing itself, centred on 0 0, without an outer svg element. */
export function mandalaArt(qr: MandalaQr, look: MandalaLook, id = 'm'): string {
  const N = qr.size; const mid = (N - 1) / 2;
  const dark = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && qr.modules[y * N + x] === 1;
  const inks = look.inks; const last = inks[inks.length - 1];
  const layers = inks.map(() => [] as string[]);
  const joins = inks.map(() => [] as string[]);
  const place = (x: number, y: number): [number, number] => [((x - mid) - (y - mid)) / Math.SQRT2, ((x - mid) + (y - mid)) / Math.SQRT2];
  const eyes: string[] = [];
  // Soft cushions with a round heart. Fully round eyes read worse at this angle: in trials
  // ZXing lost them once tilted and ZBar read 1 in 5, against 5 in 5 with these. OpenCV's reader takes neither.
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) {
    const [x, y] = place(cx, cy);
    eyes.push(`<g transform="translate(${n(x)} ${n(y)}) rotate(45)"><rect x="-3" y="-3" width="6" height="6" rx="1.3" fill="none" stroke="${last}" stroke-width="1"/><circle r="1.62" fill="${last}"/></g>`);
  }
  const small = [[22, 6], [6, 22], [22, 22], [38, 22], [22, 38], [38, 38]];
  const inEye = (x: number, y: number) => (x < 7 && y < 7) || (x >= N - 7 && y < 7) || (x < 7 && y >= N - 7);
  const smallAt = (x: number, y: number) => small.some(([ax, ay]) => Math.max(Math.abs(x - ax), Math.abs(y - ay)) <= 2);
  const inkFor = (r: number) => Math.min(inks.length - 1, Math.floor((r / 30) * inks.length));
  small.forEach(([ax, ay]) => {
    const [x, y] = place(ax, ay); const ink = inks[inkFor(Math.hypot(x, y))];
    eyes.push(`<circle cx="${n(x)}" cy="${n(y)}" r="2.1" fill="none" stroke="${ink}" stroke-width="1"/><circle cx="${n(x)}" cy="${n(y)}" r="0.78" fill="${ink}"/>`);
  });
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    if (!dark(x, y) || inEye(x, y) || smallAt(x, y)) continue;
    const [px, py] = place(x, y); const r = Math.hypot(px, py); const k = inkFor(r);
    const a = Math.atan2(px, -py);
    const wave = 0.5 + 0.5 * Math.cos(((r - 2) * Math.PI * 2) / 4.7);
    const tide = look.tide ?? 0.5;
    if (look.dot === 'petal') layers[k].push(leaf(px, py, 0.8, 0.52, a));
    else if (look.dot === 'facet') { const s = 0.62 + 0.06 * wave; layers[k].push(`M${n(px)} ${n(py - s)}L${n(px + s)} ${n(py)}L${n(px)} ${n(py + s)}L${n(px - s)} ${n(py)}z`); }
    else if (look.dot === 'lace') {
      layers[k].push(dot(px, py, 0.43));
      for (const [ox, oy] of [[1, 0], [0, 1]]) if (dark(x + ox, y + oy) && !inEye(x + ox, y + oy) && !smallAt(x + ox, y + oy)) {
        const [qx, qy] = place(x + ox, y + oy); joins[k].push(`M${n(px)} ${n(py)}L${n(qx)} ${n(qy)}`);
      }
    } else layers[k].push(dot(px, py, 0.54 - 0.1 * tide * (1 - wave)));
  }
  const parts: string[] = [];
  if (look.night) {
    parts.push(`<defs><radialGradient id="${id}-light"><stop offset="0" stop-color="${look.heartlight ?? look.ground}"/><stop offset="0.9" stop-color="${look.ground}"/><stop offset="1" stop-color="${look.glow ?? look.ground}"/></radialGradient><radialGradient id="${id}-halo"><stop offset="0.84" stop-color="${look.glow ?? look.ground}" stop-opacity="0.75"/><stop offset="0.93" stop-color="${look.glow ?? look.ground}" stop-opacity="0.24"/><stop offset="1" stop-color="${look.glow ?? look.ground}" stop-opacity="0"/></radialGradient></defs>`);
    parts.push(`<circle r="40" fill="url(#${id}-halo)"/><circle r="${MANDALA_RADIUS + 0.8}" fill="url(#${id}-light)"/>`);
  } else parts.push(`<circle r="${MANDALA_RADIUS + 0.8}" fill="${look.ground}"/>`);
  if (look.wash) {
    const wash: string[] = [];
    for (const [count, base, tip, wide] of [[16, 13, 33.6, 3.2], [8, 9, 33.6, 5.6], [8, 0, 21, 4.2], [8, 0, 11.5, 2.3]] as const) for (let i = 0; i < count; i += 1) {
      const a = ((i + (count === 16 ? 0.5 : tip === 21 ? 0.5 : 0)) / count) * Math.PI * 2; const [x, y] = polar((base + tip) / 2, a);
      wash.push(leaf(x, y, (tip - base) / 2, wide, a));
    }
    parts.push(`<path d="${wash.join('')}" fill="${look.wash}" fill-opacity="0.32" stroke="${look.wash}" stroke-width="0.16"/>`);
  }
  // A pale round halo behind each eye: the eye is a circle to a person, and still has its corners to a reader.
  const halo = look.seed ?? look.wash;
  if (halo) {
    for (const [hx, hy, hr] of [[0, -EYE, 5.5], [EYE, 0, 5.5], [-EYE, 0, 5.5], [0, 16 * Math.SQRT2, 3.6]]) {
      parts.push(`<circle cx="${n(hx)}" cy="${n(hy)}" r="${hr}" fill="${look.ground}" fill-opacity="0.75" stroke="${halo}" stroke-width="0.22"/>`);
    }
  }
  parts.push(`<path d="${surround(look.surround)}" fill="${last}"/>`);
  if (look.seed) {
    const seeds: string[] = [];
    const quiet = (x: number, y: number) => x < 0 || y < 0 || x >= N || y >= N || (!dark(x, y) && !smallAt(x, y));
    const nearEye = (x: number, y: number) => (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
    for (let y = 1; y < N; y += 1) for (let x = 1; x < N; x += 1) {
      if (nearEye(x, y) || nearEye(x - 1, y - 1)) continue;
      if ([[0, 0], [-1, 0], [0, -1], [-1, -1]].every(([ox, oy]) => quiet(x + ox, y + oy))) { const [px, py] = place(x - 0.5, y - 0.5); seeds.push(dot(px, py, 0.17)); }
    }
    parts.push(`<path d="${seeds.join('')}" fill="${look.seed}"/>`);
  }
  joins.forEach((d, i) => { if (d.length) parts.push(`<path d="${d.join('')}" fill="none" stroke="${inks[i]}" stroke-width="0.5" stroke-linecap="round"/>`); });
  layers.forEach((d, i) => { if (d.length) parts.push(`<path d="${d.join('')}" fill="${inks[i]}"/>`); });
  parts.push(...eyes);
  return parts.join('');
}
