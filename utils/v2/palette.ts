/**
 * The colours of a piece, read from its own photograph: the few colours that
 * cover the most of it, apart from the dark ground it was photographed on.
 * Pure numbers in, hex colours out, so the page can show "the colours in this
 * piece" without anyone choosing or inventing them.
 */
export function paletteFrom(rgba: ArrayLike<number>, count = 5): string[] {
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    if (rgba[i + 3] < 200) continue;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    // Leave out the ground: near black, and near white without colour.
    if (max < 38 || (min > 232 && max - min < 14)) continue;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bin = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bin.n += 1;
    bin.r += r;
    bin.g += g;
    bin.b += b;
    bins.set(key, bin);
  }
  const ranked = [...bins.values()]
    .map((v) => ({ n: v.n, r: v.r / v.n, g: v.g / v.n, b: v.b / v.n }))
    .sort((a, b) => b.n - a.n);
  const picked: typeof ranked = [];
  for (const c of ranked) {
    if (picked.length >= count) break;
    // Keep colours that are plainly different from the ones already kept.
    if (picked.every((p) => Math.hypot(p.r - c.r, p.g - c.g, p.b - c.b) > 46)) picked.push(c);
  }
  const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return picked.map((c) => `#${hex(c.r)}${hex(c.g)}${hex(c.b)}`);
}
