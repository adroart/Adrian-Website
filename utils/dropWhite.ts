/**
 * Drops the white out from behind a piece photographed on a white backdrop
 * (Adrian, 16 December 2026: "When there's white in the back, I think we can
 * drop it out"), so the piece sits on the dark canvas by its own outline and
 * casts its own shadow.
 *
 * It works on the pixels in the browser, so no photograph has to be remade:
 * if the rim of the picture is a pale, colourless backdrop, the backdrop is
 * followed inward from the rim (through its soft grey falloff too) and made
 * clear, and it stops at the piece. Pale parts inside the piece are never
 * touched, because they are not joined to the rim. A photograph without a
 * white backdrop is left exactly as it is.
 */

/** Pale and colourless enough to be backdrop. */
function isBackdrop(d: Uint8ClampedArray, i: number): boolean {
  const r = d[i];
  const g = d[i + 1];
  const b = d[i + 2];
  const lo = Math.min(r, g, b);
  return lo >= 168 && Math.max(r, g, b) - lo <= 16;
}

const lum = (d: Uint8ClampedArray, i: number) => (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;

/** True when most of the picture's rim is white backdrop. */
export function hasWhiteBackdrop(d: Uint8ClampedArray, w: number, h: number): boolean {
  let pale = 0;
  let total = 0;
  const look = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    total += 1;
    if (d[i + 3] > 250 && Math.min(d[i], d[i + 1], d[i + 2]) >= 215 && isBackdrop(d, i)) pale += 1;
  };
  const stepX = Math.max(1, Math.floor(w / 64));
  const stepY = Math.max(1, Math.floor(h / 64));
  for (let x = 0; x < w; x += stepX) {
    look(x, 0);
    look(x, h - 1);
  }
  for (let y = 0; y < h; y += stepY) {
    look(0, y);
    look(w - 1, y);
  }
  return total > 0 && pale / total >= 0.7;
}

/**
 * Clears the white backdrop in place (RGBA pixels). Returns false, changing
 * nothing, when the picture has no white backdrop.
 */
export function dropWhite(d: Uint8ClampedArray, w: number, h: number): boolean {
  if (w < 3 || h < 3 || !hasWhiteBackdrop(d, w, h)) return false;
  const n = w * h;
  const gone = new Uint8Array(n);
  const stack = new Int32Array(n);
  let top = 0;
  const seed = (p: number) => {
    if (!gone[p] && isBackdrop(d, p * 4)) {
      gone[p] = 1;
      stack[top++] = p;
    }
  };
  for (let x = 0; x < w; x += 1) {
    seed(x);
    seed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y += 1) {
    seed(y * w);
    seed(y * w + w - 1);
  }
  // Follow the backdrop inward. A step is only taken between two pixels of
  // nearly the same lightness, so a soft shadow is followed and an edge is not.
  const step = (from: number, to: number) => {
    if (gone[to] || !isBackdrop(d, to * 4)) return;
    if (Math.abs(lum(d, from * 4) - lum(d, to * 4)) > 7) return;
    gone[to] = 1;
    stack[top++] = to;
  };
  while (top > 0) {
    const p = stack[--top];
    const x = p % w;
    if (x > 0) step(p, p - 1);
    if (x < w - 1) step(p, p + 1);
    if (p >= w) step(p, p - w);
    if (p < n - w) step(p, p + w);
  }
  for (let p = 0; p < n; p += 1) if (gone[p]) d[p * 4 + 3] = 0;
  // Soften the outline: a pale pixel of the piece that touches the cleared
  // backdrop is mostly backdrop showing through, so it is thinned.
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const p = y * w + x;
      if (gone[p]) continue;
      const near = gone[p - 1] + gone[p + 1] + gone[p - w] + gone[p + w];
      if (!near) continue;
      const i = p * 4;
      const lo = Math.min(d[i], d[i + 1], d[i + 2]);
      if (lo > 150) d[i + 3] = Math.round(255 * Math.max(0.15, 1 - (lo - 150) / 105));
    }
  }
  return true;
}

const cache = new Map<string, Promise<string>>();

/**
 * The address the pixels are read from. It is asked for with permission to
 * read (CORS), under its own address, so a copy the browser kept from before
 * the pictures allowed reading is never reused.
 */
export function readableUrl(src: string): string {
  return `${src}${src.includes('?') ? '&' : '?'}cut=1`;
}

/** True for an address made by `readableUrl`: show it with crossOrigin set, so the browser reuses the copy it has. */
export function isReadableUrl(url: string): boolean {
  return /[?&]cut=1$/.test(url);
}

/**
 * The picture at `src` with any white backdrop dropped out, as a URL. It
 * resolves to the readable address when there is nothing to drop, and to
 * `src` itself when the pixels cannot be read (a preview whose pictures come
 * from another address that does not allow it). Each address is worked out once.
 */
export function dropWhiteUrl(src: string): Promise<string> {
  const known = cache.get(src);
  if (known) return known;
  const made = new Promise<string>((resolve) => {
    if (typeof document === 'undefined') {
      resolve(src);
      return;
    }
    const readable = readableUrl(src);
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.onerror = () => resolve(src);
    image.onload = () => {
      try {
        const w = image.naturalWidth;
        const h = image.naturalHeight;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx || !w || !h) {
          resolve(readable);
          return;
        }
        ctx.drawImage(image, 0, 0);
        const pixels = ctx.getImageData(0, 0, w, h);
        if (!dropWhite(pixels.data, w, h)) {
          resolve(readable);
          return;
        }
        ctx.putImageData(pixels, 0, 0);
        canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : readable), 'image/webp', 0.9);
      } catch {
        resolve(src);
      }
    };
    image.src = readable;
  });
  cache.set(src, made);
  return made;
}
