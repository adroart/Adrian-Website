import React, { useEffect, useRef, useState } from 'react';

/**
 * One sheet traced into being, as the laser cuts it (P40; Adrian, 19 December
 * 2026: "a slowly coming in tracing as if the laser was cutting it revealing
 * like a mask where it starts coming in to form"). The sheet's own picture is
 * the mask: the point of light walks round it, ring by ring from the centre
 * out, and the wood stands only where the light has been. `progress` (0 to 1)
 * comes from the reader's scroll; nothing here runs on a clock.
 */
export const TRACE_RINGS = 6;
/** The piece's half width and half height in the layer frame, as shares of the frame. */
const RX = 0.39;
const RY = 0.43;

/** Where the light is at `progress`: its ring, and how far round that ring it has walked (0 at the top, clockwise). */
export function tracePoint(progress: number): { ring: number; turn: number } {
  const at = Math.max(0, Math.min(1, progress)) * TRACE_RINGS;
  const ring = Math.min(TRACE_RINGS - 1, Math.floor(at));
  return { ring, turn: Math.min(1, at - ring) };
}

/** When a point of the frame is reached (0 first, 1 last); x and y are shares of the frame. */
export function traceOrder(x: number, y: number): number {
  const dx = (x - 0.5) / RX;
  const dy = (y - 0.5) / RY;
  const ring = Math.min(TRACE_RINGS - 1, Math.floor(Math.min(0.9999, Math.hypot(dx, dy)) * TRACE_RINGS));
  const turn = (Math.atan2(dy, dx) / (2 * Math.PI) + 1.25) % 1;
  return (ring + turn) / TRACE_RINGS;
}

const CutTrace: React.FC<{ src: string; progress: number }> = ({ src, progress }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const data = useRef<{ w: number; h: number; rgba: Uint8ClampedArray; order: Float32Array } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    const image = new Image();
    image.onload = () => {
      if (!live) return;
      try {
        const w = image.naturalWidth;
        const h = image.naturalHeight;
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const ctx = off.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(image, 0, 0);
        const rgba = ctx.getImageData(0, 0, w, h).data;
        const order = new Float32Array(w * h);
        for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) order[y * w + x] = traceOrder((x + 0.5) / w, (y + 0.5) / h);
        data.current = { w, h, rgba, order };
        setReady(true);
      } catch {
        // A picture that cannot be read leaves the sheet to arrive whole.
      }
    };
    image.src = src;
    return () => { live = false; };
  }, [src]);

  useEffect(() => {
    const el = ref.current;
    const d = data.current;
    if (!el || !d || !ready) return;
    if (el.width !== d.w) { el.width = d.w; el.height = d.h; }
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const out = ctx.createImageData(d.w, d.h);
    const px = out.data;
    const p = Math.max(0, Math.min(1, progress));
    // The wood just behind the light still glows from the cut.
    const hot = 0.012;
    for (let i = 0; i < d.order.length; i += 1) {
      const a = d.rgba[i * 4 + 3];
      if (!a) continue;
      const behind = p - d.order[i];
      if (behind <= 0 && p < 1) continue;
      const glow = p >= 1 ? 0 : Math.max(0, 1 - behind / hot);
      px[i * 4] = Math.min(255, d.rgba[i * 4] + 120 * glow);
      px[i * 4 + 1] = Math.min(255, d.rgba[i * 4 + 1] + 70 * glow);
      px[i * 4 + 2] = Math.min(255, d.rgba[i * 4 + 2] + 10 * glow);
      px[i * 4 + 3] = a;
    }
    ctx.putImageData(out, 0, 0);
    if (p > 0 && p < 1) {
      // The light itself: a short bright line across the ring it is cutting, and its halo.
      const { ring, turn } = tracePoint(p);
      const angle = (turn - 0.25) * 2 * Math.PI;
      const at = (r: number): [number, number] => [(0.5 + Math.cos(angle) * RX * r) * d.w, (0.5 + Math.sin(angle) * RY * r) * d.h];
      const [x0, y0] = at(ring / TRACE_RINGS);
      const [x1, y1] = at((ring + 1) / TRACE_RINGS);
      const fade = Math.min(1, p * 40, (1 - p) * 40);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade;
      ctx.lineCap = 'round';
      ctx.shadowColor = '#ff8a2a';
      ctx.shadowBlur = d.w * 0.03;
      ctx.strokeStyle = '#ffb45a';
      ctx.lineWidth = d.w * 0.006;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.shadowBlur = d.w * 0.01;
      ctx.strokeStyle = '#fff0d2';
      ctx.lineWidth = d.w * 0.0025;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.restore();
    }
  }, [progress, ready]);

  return <canvas ref={ref} data-cut-trace={Math.round(Math.max(0, Math.min(1, progress)) * 100)} />;
};

export default CutTrace;
