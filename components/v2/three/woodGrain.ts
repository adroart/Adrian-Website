/**
 * A wood grain picture drawn in code, so no photo of Adrian's wood is needed
 * and nothing extra is downloaded. Near white with darker grain lines: the
 * sheet colour multiplies it, so the theme's wood tones still decide the
 * colour and this adds only the pattern. Pure pixel maths, tested directly.
 */

/** Smooth value noise on a wrapping lattice, 0 to 1. */
function makeNoise(seed: number, cells: number) {
  const lattice = new Float32Array(cells * cells);
  let s = seed >>> 0 || 1;
  for (let i = 0; i < lattice.length; i += 1) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    lattice[i] = ((s >>> 0) % 10000) / 10000;
  }
  const at = (x: number, y: number) => lattice[((y % cells) + cells) % cells * cells + (((x % cells) + cells) % cells)];
  return (u: number, v: number) => {
    const x = u * cells;
    const y = v * cells;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx;
    const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
    return a + (b - a) * sy;
  };
}

/**
 * Grain lightness for a texel, 0 to 1 (1 = untouched sheet colour). Lines run
 * along u; they wander with low noise and have fine fibre in them.
 */
export function grainAt(u: number, v: number, strength: number, lines = 14, seed = 7): number {
  const warp = makeNoiseCached(seed, 6);
  const fibre = makeNoiseCached(seed + 1, 64);
  const w = warp(u * 0.5, v) * 1.6 + warp(u, v * 2) * 0.4;
  const ring = 0.5 + 0.5 * Math.sin((v * lines + w) * Math.PI * 2);
  // Late wood: narrow dark bands; early wood: wide light ones.
  const band = Math.pow(ring, 6);
  const f = fibre(u * 0.25, v * 4);
  const dark = band * 0.75 + f * 0.25;
  return 1 - Math.max(0, Math.min(1, strength)) * dark * 0.6;
}

const noiseCache = new Map<string, (u: number, v: number) => number>();
function makeNoiseCached(seed: number, cells: number) {
  const k = `${seed}:${cells}`;
  let n = noiseCache.get(k);
  if (!n) {
    n = makeNoise(seed, cells);
    noiseCache.set(k, n);
  }
  return n;
}

/** RGBA pixels of a square grain tile that wraps on both axes. */
export function grainPixels(size: number, strength: number, seed = 7): Uint8ClampedArray {
  const px = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const g = grainAt(x / size, y / size, strength, 14, seed);
      const o = (y * size + x) * 4;
      // A touch warmer in the dark lines.
      px[o] = 255 * g;
      px[o + 1] = 255 * Math.pow(g, 1.08);
      px[o + 2] = 255 * Math.pow(g, 1.2);
      px[o + 3] = 255;
    }
  }
  return px;
}
