/**
 * Where each layer sits for a given spread. Pure, so the guard test can check
 * that moving the slider really pulls the stack apart.
 *
 * spread 0 is closed (every layer at its true stacked depth, scaled from
 * millimetres), 1 is fully parted: the stack stands open about 1.2 times the
 * stage width deep, as dissection-and-light.md describes.
 */
export function layerOffsets(
  thicknessMm: number[],
  spread: number,
  stagePx: number,
): { z: number[]; rotateX: number; rotateY: number } {
  const s = Math.min(1, Math.max(0, spread));
  const n = thicknessMm.length;
  const mmToPx = stagePx / 900; // a 90 cm piece fills the stage
  const gap = n > 1 ? (stagePx * 1.2) / (n - 1) : 0;
  let depth = 0;
  const z = thicknessMm.map((t, i) => {
    const closed = depth * mmToPx;
    depth += t;
    return Math.round((closed + i * gap * s) * 100) / 100;
  });
  return { z, rotateX: Math.round(12 * s * 100) / 100, rotateY: Math.round(-28 * s * 100) / 100 };
}
