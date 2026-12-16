/**
 * The outline of a piece, traced from its own photograph (Adrian, 16 December
 * 2026: "just do an outline of what the actual art piece looks like and then
 * you can see it kind of drawn and then coming into form"). Pure numbers: the
 * pixels of the photograph in, a strength from 0 to 255 per pixel out, high
 * where the picture changes sharply (an edge of the wood, the piece's own
 * silhouette) and zero on flat ground. The page draws that strength as a line.
 */
export function traceOutline(rgba: ArrayLike<number>, width: number, height: number): Uint8ClampedArray {
  const lum = new Float32Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    const a = rgba[i * 4 + 3] / 255;
    // A transparent ground reads as black, so the silhouette of a cut-out is an edge too.
    lum[i] = (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) * a;
  }
  const out = new Uint8ClampedArray(width * height);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const gx = lum[i - width + 1] + 2 * lum[i + 1] + lum[i + width + 1] - lum[i - width - 1] - 2 * lum[i - 1] - lum[i + width - 1];
      const gy = lum[i + width - 1] + 2 * lum[i + width] + lum[i + width + 1] - lum[i - width - 1] - 2 * lum[i - width] - lum[i - width + 1];
      const mag = Math.hypot(gx, gy);
      // Quiet texture drops away; a real edge reads as a full line.
      out[i] = mag < 48 ? 0 : Math.min(255, (mag - 48) * 1.6);
    }
  }
  return out;
}
