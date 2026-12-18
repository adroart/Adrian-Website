import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { cutoutFor } from '../../../data/v2/cutouts';
import { CUT_LAYERS, TOGETHER_LOOK, type ElementKey } from '../../../data/v2/making';
import type { Artwork } from '../../../types';
import { imageSrc, img } from '../../../utils/media';
import { traceOutline } from '../../../utils/v2/outline';
import { useCapability } from '../foundation/useCapability';
import { useReducedMotion } from '../foundation/useReducedMotion';
import type { DissectionSet } from '../piece/dissection/types';
import { frameFor, smooth } from '../three/explode';
import { altFor } from '../workDisplay';

const TakeApart3D = lazy(() => import('../three/TakeApart3D'));

/**
 * One piece coming into form (P29 to P32, P35, P36). It stands free on its side of the
 * page, with no frame around it. The sketch: a pencil render of the piece
 * (data/v2/making.ts SKETCH_RENDERS), or until one exists its outline traced
 * from the photograph in the visitor's browser. The sketch fades into the
 * piece: bare cut wood, then in colour. Then its real layers stand apart and
 * the reader's own scrolling brings them together (the 3D sheets on a capable
 * device, pictures baked from the same scene on the rest). Then finished, and
 * at the wall the view draws back and it hangs in a room. The look of each
 * step lives in master.css (.v2-forming[data-phase]).
 */
const SIZE = 640;

/** How far apart the layers stand for a scroll progress through the gluing step: apart at first, together well before the end. */
export function togetherSpread(progress: number): number {
  return 1 - smooth((progress - 0.08) / 0.72);
}

const PieceForming: React.FC<{
  art: Artwork;
  phase: ElementKey;
  className?: string;
  room?: string;
  /** The pencil render of this piece, when it has one. */
  sketch?: string;
  /** The piece's real layers, for the step where they come together. */
  layers?: DissectionSet;
  /** How far the reader has scrolled through the current step, 0 to 1. */
  progress?: number;
}> = ({ art, phase, className = '', room, sketch, layers, progress = 0 }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const tier = useCapability();
  const [failed, setFailed] = useState(false);
  const [near, setNear] = useState(false);
  const [traced, setTraced] = useState(false);
  const cut = cutoutFor(art);
  const src = cut ? imageSrc(cut, { w: 1200 }) : img(art.coverImage, { w: 1200 });

  useEffect(() => {
    if (sketch) return undefined;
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
        // A soft pencil line on the dark ground, as strong as the edge it follows.
        for (let i = 0; i < edge.length; i += 1) {
          data.data[i * 4] = 232;
          data.data[i * 4 + 1] = 220;
          data.data[i * 4 + 2] = 200;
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
  }, [src, sketch]);

  // The layers load once the reader is a step away from them, never on arrival.
  const closing = phase === 'assembling';
  useEffect(() => {
    if (phase === 'painting' || phase === 'assembling') setNear(true);
  }, [phase]);

  const apart = !!layers && !reduced && (layers.model || (layers.baked?.frames ?? 0) > 0);
  const draw: 'model' | 'baked' | 'none' = !apart || !near
    ? 'none'
    : layers!.model && tier === 'full' && !failed ? 'model' : layers!.baked ? 'baked' : 'none';
  const spread = closing ? togetherSpread(progress) : phase === 'painting' ? 1 : 0;
  const look = TOGETHER_LOOK[art.id];
  const baked = look?.baked ?? layers?.baked;
  const frame = baked ? `frame-${String(frameFor(spread, baked.frames)).padStart(2, '0')}.webp` : null;
  const cutLayer = CUT_LAYERS[art.id];
  // The moment the last sheet seats: a small press and a warm breath of light.
  const seated = closing && spread <= 0.001;

  return (
    <div
      className={`v2-forming ${className}`}
      data-forming
      data-phase={phase}
      data-traced={traced || sketch ? 'true' : undefined}
      data-hung={room ? 'room' : undefined}
      data-apart={closing && draw !== 'none' ? draw : undefined}
      data-seated={seated ? 'true' : undefined}
      data-cut-layer={cutLayer ? 'true' : undefined}
    >
      <div className="v2-forming-wall" aria-hidden="true" />
      {room && <div className="v2-forming-room" aria-hidden="true"><div style={{ backgroundImage: `url("${room}")` }} /></div>}
      <div className="v2-forming-piece">
        <img src={src} alt={altFor(art)} className="v2-forming-photo" data-cutout={cut ? '' : undefined} />
      </div>
      {/* The cutting: one sheet of the piece alone, in bare wood, drawn in as the laser would cut it. */}
      {cutLayer && (
        <div className="v2-forming-cut" aria-hidden="true">
          <div><img src={cutLayer} alt="" loading="lazy" /></div>
        </div>
      )}
      {draw !== 'none' && (
        <div className="v2-forming-together" aria-hidden="true" data-forming-together={draw} data-spread={Math.round(spread * 100)}>
          {/* Drawn a little smaller while the sheets stand forward, so they never cover the words; full size as they seat. */}
          <div style={{ '--v2-apart': Math.min(1, spread * 2.5).toFixed(3) } as React.CSSProperties}>
            {draw === 'model' ? (
              <Suspense fallback={null}>
                <TakeApart3D model={layers!.model!} spread={spread * 100} active={null} themeOverrides={look?.theme} onFail={() => setFailed(true)} />
              </Suspense>
            ) : (
              frame && <img src={`${baked!.base}/${frame}`} alt="" data-baked-frame={frame} />
            )}
          </div>
        </div>
      )}
      {/* The sketch. It fades into the piece after the first step and slides back in, small, at the wall. */}
      <div className="v2-forming-sketch" aria-hidden="true" data-sketch={sketch ? 'render' : 'outline'}>
        <div className="v2-forming-piece">
          {sketch ? <img src={sketch} alt="" className="v2-forming-outline" /> : <canvas ref={canvas} className="v2-forming-outline" />}
        </div>
      </div>
    </div>
  );
};

export default PieceForming;
