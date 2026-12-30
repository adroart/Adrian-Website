/**
 * Where the lights of one place stand on its own land (Adrian, 30 December
 * 2026: "the lights are not actually on the planet"). A crowd used to be a
 * cloud of fixed size on screen, so from far away the works at the studio lay
 * over the sea from Java to Timor. Now every light has one fixed spot on real
 * land near its place, read from the same Earth picture the planet wears: from
 * far away a crowd is one small bright place, and coming closer opens it into
 * its lights. Pure, so it is tested directly (tests/v2-globe-network.test.ts).
 */
import { seeded } from './cluster';

/** How far from its place a light may ever stand, in degrees: Bali is about 1.4 across, and the next islands begin past this. */
export const LAND_REACH = 0.5;
/** The usual room between two lights of one place, in degrees; a large crowd stands closer. */
const ROOM = 0.045;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** How much of the ground at a place is land, 0 (sea) to 1. */
export type LandAt = (lat: number, lng: number) => number;

export interface LandSeats {
  /** One spot for each light, nearest the place first. */
  spots: Array<{ lat: number; lng: number }>;
  /** The room between them, in degrees. */
  room: number;
}

export function landSeats(lat: number, lng: number, count: number, land: LandAt | null): LandSeats {
  const wide = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  let room = ROOM;
  for (let tries = 0; tries < 24; tries += 1) {
    const spots: LandSeats['spots'] = [];
    for (let k = 0; spots.length < count; k += 1) {
      // A loose cloud, densest at its heart, never rings (A25).
      const r = k === 0 ? 0 : room * Math.sqrt(k) * (0.8 + 0.4 * seeded(k, 1));
      if (room * Math.sqrt(k) * 0.8 > LAND_REACH) break;
      if (r > LAND_REACH) continue;
      const a = k * GOLDEN + (seeded(k, 2) - 0.5) * 0.9;
      const spot = { lat: lat + Math.sin(a) * r, lng: lng + (Math.cos(a) * r) / wide };
      if (!land || land(spot.lat, spot.lng) > 0.6) spots.push(spot);
    }
    if (spots.length >= count) return { spots, room };
    // No land within reach at all (a very small island): they stand at the place itself.
    if (spots.length === 0 && tries > 4) break;
    room *= 0.86;
  }
  return { spots: Array.from({ length: count }, () => ({ lat, lng })), room: 0 };
}

/** Reads land from an Earth picture (its red channel, as the planet's own shader does), a small patch at a time. */
export function landReader(picture: CanvasImageSource & { width: number; height: number }): LandAt | null {
  if (typeof document === 'undefined') return null;
  const size = 32;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const { width: W, height: H } = picture;
  const patches = new Map<string, Uint8ClampedArray | null>();
  const pixel = (x: number, y: number) => {
    const px = ((x % W) + W) % W;
    const py = Math.max(0, Math.min(H - 1, y));
    const bx = Math.floor(px / size);
    const by = Math.floor(py / size);
    const key = `${bx},${by}`;
    let data = patches.get(key);
    if (data === undefined) {
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(picture, bx * size, by * size, size, size, 0, 0, size, size);
      try {
        data = ctx.getImageData(0, 0, size, size).data;
      } catch {
        data = null;
      }
      patches.set(key, data);
    }
    return data ? data[((py - by * size) * size + (px - bx * size)) * 4] / 255 : 1;
  };
  return (lat, lng) => {
    const x = (lng / 360 + 0.5) * W - 0.5;
    const y = ((90 - lat) / 180) * H - 0.5;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    return (pixel(x0, y0) * (1 - fx) + pixel(x0 + 1, y0) * fx) * (1 - fy) + (pixel(x0, y0 + 1) * (1 - fx) + pixel(x0 + 1, y0 + 1) * fx) * fy;
  };
}
