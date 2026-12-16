import React, { useEffect, useRef, useState } from 'react';

import { cutoutFor } from '../../../data/v2/cutouts';
import type { ElementKey } from '../../../data/v2/making';
import type { Artwork } from '../../../types';
import { imageSrc, img } from '../../../utils/media';
import { traceOutline } from '../../../utils/v2/outline';
import { altFor } from '../workDisplay';

/**
 * One piece coming into form (P29). The actual piece, from its own photograph,
 * shown the way it stood at each step: first only its outline, drawn from the
 * centre outward; then the bare cut wood; then its colour; then finished and
 * lit; then on the wall. Nothing here is a new picture: the outline is traced
 * from the photograph in the visitor's browser (utils/v2/outline.ts) and the
 * bare wood is the same photograph without its colour. The look of each step
 * lives in master.css (.v2-forming[data-phase]).
 */
const SIZE = 640;

const PieceForming: React.FC<{ art: Artwork; phase: ElementKey; className?: string }> = ({ art, phase, className = '' }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [traced, setTraced] = useState(false);
  const cut = cutoutFor(art);
  const src = cut ? imageSrc(cut, { w: 1200 }) : img(art.coverImage, { w: 1200 });

  useEffect(() => {
    let live = true;
    setTraced(false);
    const image = new Image();
    image.onload = () => {
      const el = canvas.current;
      if (!live || !el) return;
      try {
        const scale = Math.min(SIZE / image.naturalWidth, SIZE / image.naturalHeight);
        const w = Math.max(2, Math.round(image.naturalWidth * scale));
        const h = Math.max(2, Math.round(image.naturalHeight * scale));
        el.width = w;
        el.height = h;
        const ctx = el.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(image, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h);
        const edge = traceOutline(data.data, w, h);
        // The line colour is the drawing's own warm pencil tone, set by its strength.
        for (let i = 0; i < edge.length; i += 1) {
          data.data[i * 4] = 236;
          data.data[i * 4 + 1] = 208;
          data.data[i * 4 + 2] = 160;
          data.data[i * 4 + 3] = edge[i];
        }
        ctx.putImageData(data, 0, 0);
        setTraced(true);
      } catch {
        // A photograph that cannot be read shows the piece without its outline.
      }
    };
    image.src = src;
    return () => {
      live = false;
    };
  }, [src]);

  return (
    <div className={`v2-forming ${className}`} data-forming data-phase={phase} data-traced={traced ? 'true' : undefined}>
      <div className="v2-forming-wall" aria-hidden="true" />
      <div className="v2-forming-piece">
        <img src={src} alt={altFor(art)} className="v2-forming-photo" data-cutout={cut ? '' : undefined} />
        <canvas ref={canvas} className="v2-forming-outline" aria-hidden="true" />
      </div>
    </div>
  );
};

export default PieceForming;
