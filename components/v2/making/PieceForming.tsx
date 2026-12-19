import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { cutoutFor } from '../../../data/v2/cutouts';
import { CRYSTAL_POINTS, CUT_LAYERS, TOGETHER_LOOK, type ElementKey } from '../../../data/v2/making';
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
 * One piece coming into form (P29 to P32, P35 to P38). It stands free on its
 * side of the page, with no frame around it, and every change in it follows
 * the reader's own scrolling, never a clock (Adrian, 19 December 2026: "This
 * should look like a state-of-the-art almost Apple commercial").
 *
 * The journey, each part as long as the next:
 *   the sketch       a pencil render of the piece (SKETCH_RENDERS), or its traced outline;
 *   the cutting      a line of light crosses it: the sketch is cut away and one bare sheet stands where it was;
 *   the painting     colour opens from the centre, and every sheet is there, painted, standing apart;
 *   glued together   the sheets seat one after another, back board first, slowly, with no shadows;
 *   the crystals     points of light arrive one by one;
 *   the wall         the view draws back and the piece hangs in a room.
 *
 * `stage` says, for each step, how far the reader has scrolled into it
 * (`in`, 0 to 1) and through it (`hold`, 0 to 1); MakingScroll reads both from
 * the page. With reduced motion the steps simply change places.
 */
const SIZE = 640;

export interface StepStage {
  /** 0 the step has not begun to arrive; 1 it has taken over the stage. */
  in: number;
  /** 0 it has just taken over; 1 the next step is about to begin. */
  hold: number;
}
export type Stages = Partial<Record<ElementKey, StepStage>>;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const REST: StepStage = { in: 0, hold: 0 };

/** How closed the layers are (0 apart, 1 seated) for the gluing step's own scroll: slow, and home a little before the step ends. */
export function togetherClosing(stage: StepStage | undefined): number {
  if (!stage) return 1;
  return clamp01(stage.in * 0.12 + stage.hold * 1.02);
}

const PieceForming: React.FC<{
  art: Artwork;
  /** The step being read. */
  phase: ElementKey;
  stage: Stages;
  className?: string;
  room?: string;
  /** The pencil render of this piece, when it has one. */
  sketch?: string;
  /** The piece's real layers, for the step where they come together. */
  layers?: DissectionSet;
}> = ({ art, phase, stage, className = '', room, sketch, layers }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const tier = useCapability();
  const [failed, setFailed] = useState(false);
  const [near, setNear] = useState(false);
  const [traced, setTraced] = useState(false);
  const [ratio, setRatio] = useState(1.23);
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

  const cutting = stage.cutting ?? stage.engraving ?? REST;
  const painting = stage.painting ?? cutting;
  const gluing = stage.assembling;
  const crystals = stage.crystals ?? REST;
  const wall = stage.wall ?? stage.finished ?? REST;

  // The layers load once the reader is a step away from them, never on arrival.
  useEffect(() => {
    if (cutting.in > 0.3) setNear(true);
  }, [cutting.in]);

  const look = TOGETHER_LOOK[art.id];
  const baked = look?.baked ?? layers?.baked;
  const hasLayers = !!layers && !!gluing && !reduced && (!!layers.model || (baked?.frames ?? 0) > 0);
  const draw: 'model' | 'baked' | 'none' = !hasLayers || !near
    ? 'none'
    : layers!.model && tier === 'full' && !failed ? 'model' : baked ? 'baked' : 'none';
  const apart = draw !== 'none';
  const cutLayer = CUT_LAYERS[art.id];
  const points = stage.crystals ? CRYSTAL_POINTS[art.id] ?? [] : [];

  // The line of light: from the left edge of the stage to the right, with the cutting's arrival.
  const line = 4 + cutting.in * 92;
  // Colour opens from the centre, with the painting's arrival.
  const open = painting.in * 118;
  const closing = togetherClosing(gluing);
  const spread = 1 - closing;
  const frame = baked ? `frame-${String(frameFor(spread, baked.frames)).padStart(2, '0')}.webp` : null;
  // The whole photograph takes over from the seated sheets as the crystals arrive.
  const whole = apart ? clamp01(crystals.in * 3) : 1;
  const seated = apart && closing >= 1 && crystals.in <= 0;
  const hung = smooth(wall.in);
  const lit = clamp01(crystals.in * 0.15 + crystals.hold * 1.05);

  const reveal = (inside: boolean): React.CSSProperties => {
    if (painting.in <= 0) return inside ? { visibility: 'hidden' } : {};
    if (painting.in >= 1) return inside ? {} : { visibility: 'hidden' };
    const a = `${Math.max(0, open - 10).toFixed(2)}%`;
    const b = `${open.toFixed(2)}%`;
    const mask = inside
      ? `radial-gradient(circle farthest-corner at 50% 50%, #000 ${a}, transparent ${b})`
      : `radial-gradient(circle farthest-corner at 50% 50%, transparent ${a}, #000 ${b})`;
    return { WebkitMaskImage: mask, maskImage: mask };
  };
  const leftOfLine: React.CSSProperties = cutting.in >= 1 ? {} : { clipPath: `inset(0 ${(100 - line).toFixed(2)}% 0 0)` };
  const rightOfLine: React.CSSProperties = cutting.in >= 1 ? { visibility: 'hidden' } : cutting.in <= 0 ? {} : { clipPath: `inset(0 0 0 ${line.toFixed(2)}%)` };

  // The photograph: the finished piece. With layers it waits for the crystals; without, it is the piece at every step after the sketch.
  const photoStyle: React.CSSProperties = apart
    ? { opacity: whole, visibility: whole > 0 ? 'visible' : 'hidden' }
    : cutLayer && !reduced
      ? reveal(true)
      : leftOfLine;

  return (
    <div
      className={`v2-forming ${className}`}
      data-forming
      data-phase={phase}
      data-traced={traced || sketch ? 'true' : undefined}
      data-hung={room ? 'room' : undefined}
      data-apart={apart && painting.in > 0 && whole < 1 ? draw : undefined}
      data-seated={seated ? 'true' : undefined}
      data-cut-layer={cutLayer ? 'true' : undefined}
      style={{ '--v2-hung': hung.toFixed(4), '--v2-piece-ratio': ratio.toFixed(4) } as React.CSSProperties}
    >
      <div className="v2-forming-wall" aria-hidden="true" style={{ opacity: room ? 0 : hung }} />
      {room && (
        <div className="v2-forming-room" aria-hidden="true" style={{ opacity: clamp01(wall.in * 1.5) }}>
          <div style={{ backgroundImage: `url("${room}")` }} />
        </div>
      )}
      {/* The sketch, cut away from the left as the line of light crosses it. */}
      <div className="v2-forming-sketch" aria-hidden="true" data-sketch={sketch ? 'render' : 'outline'} style={rightOfLine}>
        <div className="v2-forming-piece">
          {sketch ? <img src={sketch} alt="" className="v2-forming-outline" /> : <canvas ref={canvas} className="v2-forming-outline" />}
        </div>
      </div>
      {/* The cutting: one sheet of the piece alone, in bare wood, standing where the line has passed. */}
      {cutLayer && !reduced && (
        <div className="v2-forming-cut" aria-hidden="true" style={{ ...leftOfLine, ...reveal(false), ...(cutting.in <= 0 ? { visibility: 'hidden' as const } : {}) }}>
          <div><img src={cutLayer} alt="" /></div>
        </div>
      )}
      {cutting.in > 0 && cutting.in < 1 && !reduced && (
        <div className="v2-forming-laser" aria-hidden="true" style={{ left: `${line.toFixed(2)}%`, opacity: Math.min(1, cutting.in * 8, (1 - cutting.in) * 8) }} />
      )}
      {/* Every sheet, painted, standing apart; then seated one after another by the scroll. */}
      {apart && (
        <div
          className="v2-forming-together"
          aria-hidden="true"
          data-forming-together={draw}
          data-spread={Math.round(spread * 100)}
          style={{ ...reveal(true), opacity: 1 - whole, ...(whole >= 1 ? { visibility: 'hidden' as const } : {}) }}
        >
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
      <div className="v2-forming-piece" data-forming-piece>
        <img
          src={src}
          alt={altFor(art)}
          className="v2-forming-photo"
          data-cutout={cut ? '' : undefined}
          style={photoStyle}
          onLoad={(e) => {
            const el = e.currentTarget;
            if (el.naturalWidth && el.naturalHeight) setRatio(el.naturalWidth / el.naturalHeight);
          }}
        />
        {/* The crystals: points of light that arrive one by one and stay. */}
        {points.map(([x, y], i) => {
          const t = reduced ? (lit > 0 ? 1 : 0) : clamp01((lit * 1.12 - i / points.length) * points.length * 0.8);
          return (
            <span
              key={`${x}-${y}`}
              className="v2-forming-stone"
              aria-hidden="true"
              data-stone={t >= 1 ? 'set' : t > 0 ? 'arriving' : undefined}
              style={{ '--v2-stone-x': x, '--v2-stone-y': y, '--v2-stone-in': t.toFixed(3) } as React.CSSProperties}
            />
          );
        })}
      </div>
    </div>
  );
};

export default PieceForming;
