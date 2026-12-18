import React, { useEffect, useRef, useState } from 'react';

import { cutoutFor } from '../../../data/v2/cutouts';
import { ASTRA_SKETCHES, type ElementKey, type StationMedia } from '../../../data/v2/making';
import type { Artwork } from '../../../types';
import { imageSrc, img } from '../../../utils/media';
import { traceOutline } from '../../../utils/v2/outline';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor } from '../workDisplay';

/**
 * One piece coming into form (P29, P30). The actual piece, from its own
 * photograph, shown the way it stood at each step. The sketch: its outline in
 * pencil, drawn onto paper from the centre outward. Then a sweep crosses the
 * page and the drawing becomes the piece: bare cut wood, stained, in colour,
 * finished. While the layers are glued, a piece with a 3D model is shown split
 * apart and coming together (his render). At the wall the little sketch slides over and becomes the piece,
 * hung; then the wall opens into a room. Nothing here is a new picture of the
 * piece: the outline is traced from the photograph in the visitor's browser
 * (utils/v2/outline.ts) and the bare and stained wood are the same photograph
 * with its colour held back. The look of each step lives in master.css
 * (.v2-forming[data-phase]).
 */
const SIZE = 640;

const PieceForming: React.FC<{
  art: Artwork;
  phase: ElementKey;
  className?: string;
  room?: string;
  /** The piece split apart and coming together, from his 3D model of it; shown while the layers are glued. */
  together?: StationMedia;
}> = ({ art, phase, className = '', room, together }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();

  // Entering the gluing, the layers start apart and come together once, then rest whole.
  useEffect(() => {
    const v = film.current;
    if (!v || phase !== 'assembling') return;
    try {
      v.currentTime = 0;
      if (!reduced) void v.play()?.catch(() => undefined);
    } catch {
      // A film that cannot play leaves its still.
    }
  }, [phase, reduced]);

  const [traced, setTraced] = useState(false);
  const cut = cutoutFor(art);
  // Astra's pencil sketch, when the piece has one and the cutout it is framed on (preview only, like every render).
  const drawn = cut && room !== undefined ? ASTRA_SKETCHES[art.id] : undefined;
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
        // Pencil on paper: a soft graphite line, as strong as the edge it follows.
        for (let i = 0; i < edge.length; i += 1) {
          data.data[i * 4] = 58;
          data.data[i * 4 + 1] = 50;
          data.data[i * 4 + 2] = 44;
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
    <div className={`v2-forming ${className}`} data-forming data-phase={phase} data-traced={traced ? 'true' : undefined} data-hung={room ? 'room' : undefined} data-drawn={drawn ? 'astra' : undefined}>
      <div className="v2-forming-wall" aria-hidden="true" />
      {room && <div className="v2-forming-room" style={{ backgroundImage: `url("${room}")` }} aria-hidden="true" />}
      <div className="v2-forming-piece">
        <img src={src} alt={altFor(art)} className="v2-forming-photo" data-cutout={cut ? '' : undefined} />
        {drawn && (
          <img src={drawn.src} alt="" aria-hidden="true" className="v2-forming-sketch" style={{ transform: `scale(${1 + 2 * drawn.margin})` }} data-forming-sketch />
        )}
      </div>
      {together && (
        <div className="v2-forming-together" aria-hidden="true" data-forming-together>
          <video ref={film} src={together.src} poster={together.poster} muted playsInline preload="metadata" />
        </div>
      )}
      {/* The paper the piece is drawn on. It sweeps away after the sketch and slides back in, small, at the wall. */}
      <div className="v2-forming-paper" aria-hidden="true">
        <div className="v2-forming-piece">
          <canvas ref={canvas} className="v2-forming-outline" />
        </div>
      </div>
    </div>
  );
};

export default PieceForming;
