import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { cutoutFor } from '../../../data/v2/cutouts';
import { CRYSTAL_POINTS, MAKING_LAYERS, TOGETHER_LOOK, type ElementKey } from '../../../data/v2/making';
import type { Artwork } from '../../../types';
import { imageSrc, img } from '../../../utils/media';
import { traceOutline } from '../../../utils/v2/outline';
import { useCapability } from '../foundation/useCapability';
import { useReducedMotion } from '../foundation/useReducedMotion';
import type { DissectionSet } from '../piece/dissection/types';
import { frameFor, smooth } from '../three/explode';
import { altFor } from '../workDisplay';
import CutTrace from './CutTrace';

const TakeApart3D = lazy(() => import('../three/TakeApart3D'));

/**
 * One piece coming into form (P29 to P32, P35 to P39). It stands free on its
 * side of the page, with no frame around it, and every change in it follows
 * the reader's own scrolling, never a clock.
 *
 * It is one piece the whole way and it never leaves its place (Adrian, 19
 * December 2026: "At no point is it coming out of connection"):
 *   the sketch       a pencil render of the piece (SKETCH_RENDERS), or its traced outline;
 *   the cutting      the drawing does not move: a blank of wood stands on it, the laser traces each opening of the top sheet and the cut-outs drop away;
 *   the painting     the other sheets join beneath it in bare wood, then each is painted in turn;
 *   glued together   the painted stack splits apart, so every sheet is seen, then seats, slowly, with no shadows;
 *   the crystals     eight cut gemstones are set around the centre, then one in the centre;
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

/**
 * How far apart the layers stand (0 seated, 1 fully apart) through the gluing step, paced like a film cut
 * (Adrian, 19 December 2026: "splitting apart animation is not fully there speed-wise and time-wise"):
 * the stack parts slowly over nearly the first half of the step, rests apart, then seats more slowly still,
 * easing in and out, and is home a little before the step ends.
 */
export const SPLIT_PACE = { openEnd: 0.42, restEnd: 0.58, closeEnd: 0.94 };
const ease = (v: number) => smooth(v);
export function layersApart(stage: StepStage | undefined): number {
  if (!stage) return 0;
  // One measure for the whole step: its arrival is only the first tenth of it.
  const u = clamp01(stage.in) * 0.1 + clamp01(stage.hold) * 0.9;
  if (u <= SPLIT_PACE.openEnd) return ease(u / SPLIT_PACE.openEnd);
  if (u <= SPLIT_PACE.restEnd) return 1;
  return 1 - ease((u - SPLIT_PACE.restEnd) / (SPLIT_PACE.closeEnd - SPLIT_PACE.restEnd));
}

/** How far the laser has cut the first sheet (0 a whole blank, 1 every opening cut free), from the cutting step's own scroll: slowly, and done before the step ends. The blank itself arrives with the step. */
export function cuttingAt(stage: StepStage | undefined): number {
  if (!stage) return 0;
  return clamp01(stage.hold * 1.04);
}

/** How far the painting has come (0 one bare sheet, 1 the whole stack painted), from the painting step's own scroll. */
export function paintingAt(stage: StepStage | undefined): number {
  if (!stage) return 0;
  return clamp01(stage.in * 0.14 + stage.hold * 0.9);
}

/**
 * One sheet of the stack through the painting: how far it has arrived and how far it is painted, 0 to 1 each.
 * The whole piece stands first in bare wood (Adrian, 23 December 2026: "the vector with the basic wood color on it
 * and then each one being painted till it comes more and more into focus"): every sheet is in place early, and
 * then each is painted in turn, so there is never a dark gap where a sheet has yet to come.
 */
export function sheetAt(q: number, place: number): { land: number; paint: number } {
  const land = place === 0 ? 1 : clamp01((q - 0.015 * place) / 0.07);
  return { land, paint: clamp01((q - (0.15 + place * 0.14)) / 0.14) };
}

/** A cut gemstone seen from above: girdle, table and the facets between them, drawn as a vector. */
const GEM_RING = (r: number, turn: number) => Array.from({ length: 8 }, (_, i) => {
  const a = ((i + turn) / 8) * 2 * Math.PI;
  return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r] as const;
});
const GEM_OUT = GEM_RING(48, 0.5);
const GEM_MID = GEM_RING(34, 0);
const GEM_TABLE = GEM_RING(21, 0.5);
const pts = (list: ReadonlyArray<readonly [number, number]>) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
/* The facet tones live in master.css (.v2-gem-0 to .v2-gem-7, -girdle, -table, -line). */
const GEM = (
  <svg viewBox="0 0 100 100" data-gem>
    <polygon points={pts(GEM_OUT)} className="v2-gem-girdle" />
    {GEM_OUT.map((p, i) => (
      <React.Fragment key={i}>
        {/* Girdle facets: two triangles from each corner of the girdle to the star points. */}
        <polygon points={pts([p, GEM_MID[i], GEM_MID[(i + 1) % 8]])} className={`v2-gem-${i}`} />
        <polygon points={pts([p, GEM_MID[(i + 1) % 8], GEM_OUT[(i + 1) % 8]])} className={`v2-gem-${(i + 3) % 8}`} />
        {/* Star and kite facets, up to the table. */}
        <polygon points={pts([GEM_MID[i], GEM_TABLE[(i + 7) % 8], GEM_TABLE[i]])} className={`v2-gem-${(i + 5) % 8}`} />
        <polygon points={pts([GEM_MID[i], GEM_TABLE[i], GEM_MID[(i + 1) % 8]])} className={`v2-gem-${(i + 2) % 8}`} />
      </React.Fragment>
    ))}
    <polygon points={pts(GEM_TABLE)} className="v2-gem-table" />
    <polygon points={pts([GEM_TABLE[4], GEM_TABLE[5], GEM_TABLE[6], [50, 50]])} className="v2-gem-0" />
    <polygon points={pts(GEM_OUT)} className="v2-gem-line" strokeWidth="1.5" />
    <polygon points={pts(GEM_MID)} className="v2-gem-line" strokeWidth="0.6" opacity="0.6" />
    <polygon points={pts(GEM_TABLE)} className="v2-gem-line" strokeWidth="0.8" opacity="0.7" />
  </svg>
);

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
  // With flat sheets, the photograph is their own full-size cut-out, so nothing softens when it takes their place.
  const src = (reduced ? undefined : MAKING_LAYERS[art.id]?.piece) ?? (cut ? imageSrc(cut, { w: 1200 }) : img(art.coverImage, { w: 1200 }));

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
    const gluing = stage.assembling;
  const crystals = stage.crystals ?? REST;
  const wall = stage.wall ?? stage.finished ?? REST;

  // The layers load once the reader is a step away from them, never on arrival.
  useEffect(() => {
    if (cutting.in > 0.3) setNear(true);
  }, [cutting.in]);

  const look = TOGETHER_LOOK[art.id];
  const baked = look?.baked ?? layers?.baked;
  const hasLayers = !!layers && !!gluing && !reduced && !MAKING_LAYERS[art.id] && (!!layers.model || (baked?.frames ?? 0) > 0);
  const draw: 'model' | 'baked' | 'none' = !hasLayers || !near
    ? 'none'
    : layers!.model && tier === 'full' && !failed && !look?.bakedOnly ? 'model' : baked ? 'baked' : 'none';
  const apart = draw !== 'none';
  const flat = reduced ? undefined : MAKING_LAYERS[art.id];
  const points = stage.crystals ? CRYSTAL_POINTS[art.id] ?? [] : [];

  // The line of light: from the left edge of the stage to the right, with the cutting's arrival.
  const line = 4 + cutting.in * 92;
  // With the piece's own layers, the cutting is the top sheet traced in by the laser (P40), not a line crossing the stage.
  const laser = flat ? cuttingAt(stage.cutting ?? stage.engraving) : cutting.in;
  const q = stage.painting ? paintingAt(stage.painting) : laser >= 1 ? 1 : 0;
  const spread = layersApart(gluing);
  const frame = baked ? `frame-${String(frameFor(spread, baked.frames)).padStart(2, '0')}.webp` : null;
  // The gluing has begun: the painted stack itself tilts back and its sheets lift apart (P44), or a rendered stack does.
  const split = (apart || !!flat) && (gluing?.in ?? 0) > 0;
  const home = !gluing || (gluing.hold > 0.5 && spread <= 0);
  // The whole photograph takes over once the sheets are home (flat sheets), or as the crystals arrive (rendered ones).
  const settle = apart && (gluing?.hold ?? 0) > 0.5 ? clamp01(1 - spread / 0.07) : 0;
  const whole = flat ? (q >= 1 && home ? 1 : 0) : apart ? Math.max(clamp01(crystals.in * 3), settle) : 1;
  const parting = apart && split ? clamp01(spread / 0.05) : 0;
  const seated = false;
  // The close look: the view moves in on the centre while the gemstones are set, and out again for the wall.
  const close = reduced ? 0 : smooth(crystals.in) * (1 - smooth(wall.in * 1.6));
  const hung = smooth(wall.in);
  const lit = clamp01(crystals.in * 0.15 + crystals.hold * 1.05);

  const leftOfLine: React.CSSProperties = cutting.in >= 1 ? {} : { clipPath: `inset(0 ${(100 - line).toFixed(2)}% 0 0)` };
  const rightOfLine: React.CSSProperties = cutting.in >= 1 ? { visibility: 'hidden' } : cutting.in <= 0 ? {} : { clipPath: `inset(0 0 0 ${line.toFixed(2)}%)` };
  // The drawing stays where it is under the sheet being cut, and goes as the sheets beneath cover it.
  const sketchStyle: React.CSSProperties = flat ? (q >= 0.3 ? { visibility: 'hidden' } : { opacity: 1 - clamp01((q - 0.1) / 0.2) }) : rightOfLine;
  // Colour crosses a sheet like a pass of the airbrush: a soft edge, on a slant.
  const sweep = (paint: number): React.CSSProperties => {
    if (paint >= 1) return {};
    if (paint <= 0) return { visibility: 'hidden' };
    const edge = paint * 112 - 6;
    const mask = `linear-gradient(100deg, #000 ${(edge - 5).toFixed(2)}%, transparent ${edge.toFixed(2)}%)`;
    return { WebkitMaskImage: mask, maskImage: mask };
  };

  // The photograph: the finished piece. With layers it waits for the crystals; without, it is the piece at every step after the sketch.
  const photoStyle: React.CSSProperties = flat
    ? { visibility: whole >= 1 ? 'visible' : 'hidden' }
    : apart
      ? { opacity: whole, visibility: whole > 0 ? 'visible' : 'hidden' }
      : leftOfLine;
  // Each sheet's own share of the parting: the front frame lifts first, the back board last.
  const count = flat ? flat.order.length + 1 : 0;
  const liftOf = (n: number) => (count > 1 ? ((n - 1) / (count - 1)) * smooth(clamp01(spread * 1.35 - (count - n) * 0.07)) : 0);
  const sheets = flat ? [flat.first, ...flat.order].map((n, place) => ({ n, ...sheetAt(q, place) })) : [];
  // The painting itself (P47): the photograph in the bare wood colour covers the stack, and colour comes to it softly,
  // one sheet's share at a time. Both are the same photograph, so nothing gaps; it gives way to the stack as the gluing begins.
  const woodIn = flat && stage.painting && laser >= 1 ? smooth(clamp01(q / 0.12)) : 0;
  const woodOut = 1 - clamp01((gluing?.in ?? 0) * 5);
  const painting = woodIn > 0 && woodOut > 0;
  const covered = woodIn >= 1 && woodOut >= 1;

  return (
    <div
      className={`v2-forming ${className}`}
      data-forming
      data-phase={phase}
      data-traced={traced || sketch ? 'true' : undefined}
      data-hung={room ? 'room' : undefined}
      data-apart={split && whole < 1 ? (flat ? 'sheets' : draw) : undefined}
      data-seated={seated ? 'true' : undefined}
      data-cut-layer={flat ? 'true' : undefined}
      style={{ '--v2-hung': hung.toFixed(4), '--v2-piece-ratio': ratio.toFixed(4), '--v2-close': close.toFixed(4) } as React.CSSProperties}
    >
      <div className="v2-forming-wall" aria-hidden="true" style={{ opacity: room ? 0 : hung }} />
      {room && (
        <div className="v2-forming-room" aria-hidden="true" style={{ opacity: clamp01(wall.in * 1.5) }}>
          <div style={{ backgroundImage: `url("${room}")` }} />
        </div>
      )}
      {/* The sketch, cut away from the left as the line of light crosses it. */}
      <div className="v2-forming-sketch" aria-hidden="true" data-sketch={sketch ? 'render' : 'outline'} style={sketchStyle}>
        <div className="v2-forming-piece">
          {sketch ? <img src={sketch} alt="" className="v2-forming-outline" /> : <canvas ref={canvas} className="v2-forming-outline" />}
        </div>
      </div>
      {/* The same place, the whole way: one bare sheet where the drawing was, then the stack growing on it, each sheet painted as it joins. */}
      {flat && (
        <div
          className="v2-forming-stack"
          aria-hidden="true"
          data-forming-stack
          data-sheets={sheets.filter((s) => s.land > 0).length}
          data-painted={sheets.filter((s) => s.paint >= 1).length}
          data-spread={Math.round(spread * 100)}
          style={cutting.in <= 0 || whole >= 1 ? { visibility: 'hidden' } : cutting.in < 1 ? { opacity: smooth(cutting.in) } : undefined}
        >
          <div style={{ '--v2-split': spread.toFixed(4) } as React.CSSProperties}>
            {[...sheets].sort((a, b) => a.n - b.n).map((s) => (
              <div
                key={s.n}
                className="v2-forming-sheet"
                data-sheet={s.n}
                data-landing={s.land < 1 ? 'true' : undefined}
                style={{ ...(s.land < 1 ? { opacity: s.land } : {}), '--v2-sheet-in': s.land.toFixed(3), '--v2-sheet-side': s.n > flat.first ? 1 : -1, '--v2-sheet-lift': liftOf(s.n).toFixed(4), ...(s.land <= 0 || covered ? { visibility: 'hidden' as const } : {}) } as React.CSSProperties}
              >
                {s.n === flat.first && laser < 1
                  ? <CutTrace src={`${flat.base}/bare-${s.n}.webp`} blank={`${flat.base}/blank.webp`} progress={laser} />
                  : s.paint < 1 && <img src={`${flat.base}/bare-${s.n}.webp`} alt="" />}
                {/* The thickness of the sheet, seen only while the stack stands apart. */}
                {split && spread > 0 && [3, 2, 1].map((k) => <img key={k} src={`${flat.base}/bare-${s.n}.webp`} alt="" className="v2-forming-edge" style={{ '--v2-edge': k } as React.CSSProperties} />)}
                <img src={`${flat.base}/painted-${s.n}.webp`} alt="" style={sweep(s.paint)} />
              </div>
            ))}
            {painting && flat && (
              <div className="v2-forming-sheet v2-forming-paint" data-forming-paint style={{ opacity: Math.min(woodIn, woodOut) }}>
                <img src={`${flat.base}/wood.webp`} alt="" />
                {sheets.map((s, place) => s.paint > 0 && (
                  <img
                    key={s.n}
                    src={`${flat.base}/photo.webp`}
                    alt=""
                    data-paint-sheet={s.n}
                    style={{
                      opacity: smooth(s.paint),
                      ...(place < sheets.length - 1 ? { WebkitMaskImage: `url("${flat.base}/mask-${s.n}.webp")`, maskImage: `url("${flat.base}/mask-${s.n}.webp")`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' } : {}),
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {!flat && cutting.in > 0 && cutting.in < 1 && !reduced && (
        <div className="v2-forming-laser" aria-hidden="true" style={{ left: `${line.toFixed(2)}%`, opacity: Math.min(1, cutting.in * 8, (1 - cutting.in) * 8) }} />
      )}
      {/* The painted stack splits apart, so every sheet is seen; then seats, one sheet after another, by the scroll. */}
      {apart && (
        <div
          className="v2-forming-together"
          aria-hidden="true"
          data-forming-together={draw}
          data-spread={Math.round(spread * 100)}
          style={{ opacity: Math.min(1 - whole, (gluing?.hold ?? 0) > 0.5 ? 1 : parting), ...(!split || whole >= 1 ? { visibility: 'hidden' as const } : {}) }}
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
            >
              {GEM}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export default PieceForming;
