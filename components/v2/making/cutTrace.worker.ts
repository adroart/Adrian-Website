/// <reference lib="webworker" />
/**
 * Reads one laser-cut sheet into its openings off the page (CutTrace.tsx), so the making never stalls on an
 * ordinary phone. Answers { sheet } or { error }; the page then does the work itself.
 */
import { prepare } from './cutTracePrepare';

const pixels = async (url: string) => {
  const bitmap = await createImageBitmap(await (await fetch(url)).blob());
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no 2d');
  ctx.drawImage(bitmap, 0, 0);
  return { data: ctx.getImageData(0, 0, bitmap.width, bitmap.height).data, w: bitmap.width, h: bitmap.height };
};

self.onmessage = async (e: MessageEvent<{ src: string; blank: string }>) => {
  try {
    const [a, b] = await Promise.all([pixels(e.data.src), pixels(e.data.blank)]);
    const sheet = prepare(a.data, b.data, a.w, a.h);
    const moved = [sheet.wood.buffer, sheet.board.buffer, sheet.solid.buffer, sheet.outer.buffer, ...sheet.rims.map((r) => r.buffer), ...sheet.holes.flatMap((h) => [h.pixels.buffer, h.edge.buffer])];
    (self as unknown as Worker).postMessage({ sheet }, [...new Set(moved)] as ArrayBuffer[]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ error: String(err) });
  }
};
