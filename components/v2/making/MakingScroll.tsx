import React, { useEffect, useMemo, useRef, useState } from 'react';

import { CRYSTAL_POINTS, MAKING_LAYERS, MAKING_WALL, makingFor, SKETCH_RENDERS, type ElementKey, type MakingElement } from '../../../data/v2/making';
import { takeApartFor } from '../../../data/v2/takeApart';
import type { Artwork } from '../../../types';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import Placeholder from '../foundation/Placeholder';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { displayTitle } from '../workDisplay';
import ChapterFilm from './ChapterFilm';
import PieceForming, { cuttingAt, layersApart, paintingAt, sheetAt, type Stages, type StepStage } from './PieceForming';

/**
 * The making as one scroll (P29; Adrian, 16 December 2026: "something that you
 * scroll through and you see all the steps that it takes to get to where
 * you're going"). The piece stays beside the reader and comes into form step
 * by step, from its own outline to the wall (PieceForming); each step is one
 * roll of footage and his sentence. The same scroll serves the studio page and
 * every piece's own page ("I don't see how one piece is being made being so
 * much different from the making"): only the piece changes, and with it the
 * steps its material supports (makingFor, P28).
 */
/** What each waiting step says on the preview, where it is not simply "one roll of this step". */
const WAITING: Partial<Record<ElementKey, string>> = {
  sketch: 'A pencil sketch of the piece, rendered by Astra from its photograph, goes beside these words and fades into the piece. Until then the page draws its outline.',
  assembling: 'One roll of the layers being glued can sit here. Beside these words the real layers split apart and come together as you scroll.',
  crystals: 'One roll of the stones being set takes the place of the short clip, and the points of light can then sit on the real stones.',
};

/** A step begins to arrive when its words are this far down the reading room, and has arrived this much further up. */
const ARRIVE_FROM = 0.92;
const ARRIVE_OVER = 0.62;
/** The steps the reader scrolls through for longer: the stack growing and painted, the layers splitting and seating, the gemstones arriving. */
const LONG: Partial<Record<ElementKey, 'longest' | 'longer'>> = { cutting: 'longer', painting: 'longest', assembling: 'longer', crystals: 'longer' };

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * What is happening to the piece right now, as a figure beside it (Adrian, 22 December 2026: "there's some periods
 * of time where on the right nothing is there properly"). It reads the same scroll the piece does, so the two never disagree.
 */
export function nowFor(key: ElementKey, st: StepStage | undefined, sheets: number, stones: number): { figure: string; says: string; done: number } | null {
  if (!st) return null;
  if (key === 'cutting') {
    const done = cuttingAt(st);
    return { figure: `${Math.round(done * 100)}%`, says: 'The top layer · cut', done };
  }
  if (key === 'painting') {
    const q = paintingAt(st);
    let joined = 1;
    for (let place = 1; place < sheets; place++) if (sheetAt(q, place).land >= 1) joined++;
    return { figure: `${joined} / ${sheets}`, says: 'Layers · joined and painted', done: q };
  }
  if (key === 'assembling') {
    return { figure: `${sheets}`, says: layersApart(st) > 0.5 ? 'Layers · apart' : 'Layers · together', done: clamp01(st.hold) };
  }
  if (key === 'crystals') {
    const lit = clamp01(st.in * 0.15 + st.hold * 1.05);
    return { figure: `${Math.min(stones, Math.floor(lit * stones + 0.001))} / ${stones}`, says: 'Gemstones · set', done: lit };
  }
  return null;
}
const same = (a: Stages, b: Stages) => {
  const keys = Object.keys(b) as ElementKey[];
  return keys.length === Object.keys(a).length && keys.every((k) => a[k] && Math.abs(a[k]!.in - b[k]!.in) < 0.002 && Math.abs(a[k]!.hold - b[k]!.hold) < 0.002);
};

const MakingScroll: React.FC<{
  art: Artwork;
  /** More for one step, under its roll: the piece's colours, its take-apart. */
  extra?: (step: MakingElement) => React.ReactNode;
  /** The way back to the piece the visitor came from; it stays in view the whole way down. */
  back?: React.ReactNode;
  /** The steps to walk, when they are not this piece's own (the process page walks his whole order). */
  steps?: MakingElement[];
}> = ({ art, extra, back, steps: given }) => {
  const steps = useMemo(() => given ?? makingFor(art), [art, given]);
  const reduced = useReducedMotion();
  const refs = useRef<Array<HTMLElement | null>>([]);
  const stageRef = useRef<HTMLDivElement>(null);
  const [read, setRead] = useState<{ active: number; stage: Stages }>({ active: 0, stage: {} });

  // Everything on the stage follows the page (P38): for each step, how far it has arrived and how far it has been read.
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const vh = window.innerHeight;
      // On a phone the stage holds the top of the screen and the words pass under it; beside it on a wide screen.
      const holder = stageRef.current?.getBoundingClientRect();
      const stacked = !!holder && holder.width > window.innerWidth * 0.8;
      const top = stacked && holder ? holder.bottom : 0;
      const room = Math.max(1, vh - top);
      let active = 0;
      const raw = steps.map((_, i) => {
        const r = refs.current[i]?.getBoundingClientRect();
        if (!r) return { in: i === 0 ? 1 : 0, hold: 0 };
        const arrived = i === 0 ? 1 : clamp01((top + room * ARRIVE_FROM - r.top) / (room * ARRIVE_OVER));
        const held = clamp01((top + room * (ARRIVE_FROM - ARRIVE_OVER) - r.top) / Math.max(1, r.height - room * ARRIVE_OVER));
        if (arrived > 0.5) active = i;
        return { in: arrived, hold: held };
      });
      const stage: Stages = {};
      steps.forEach((s, i) => {
        // With reduced motion the steps change places: nothing is scrubbed.
        stage[s.key] = reduced ? { in: i <= active ? 1 : 0, hold: i <= active ? 1 : 0 } : raw[i];
      });
      setRead((prev) => (prev.active === active && same(prev.stage, stage) ? prev : { active, stage }));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [steps, reduced]);

  const { active, stage } = read;
  const at = steps[Math.min(active, steps.length - 1)];
  // Room pictures are computer studies, shown on the preview only until a real wall is photographed (C26).
  const room = isPreview() ? MAKING_WALL : undefined;

  const flat = MAKING_LAYERS[art.id];
  const sheets = flat ? flat.order.length + 1 : 0;
  const stones = CRYSTAL_POINTS[art.id]?.length ?? 0;
  const now = (s: MakingElement) => (flat && LONG[s.key] ? nowFor(s.key, reduced ? { in: 1, hold: 1 } : stage[s.key], sheets, stones) : null);

  return (
    <section aria-label={`How ${displayTitle(art)} is made, step by step`} className="v2-making-scroll" data-making-scroll data-step={at.key}>
      <div className="v2-making-stage" data-making-stage ref={stageRef}>
        {back && <div className="pb-2">{back}</div>}
        <PieceForming art={art} phase={at.key} stage={stage} className="flex-1 min-h-0" room={room} sketch={SKETCH_RENDERS[art.id]} layers={takeApartFor(art.id)} />
        {/* The one thing that stays with the piece: the name of the step being read (P41). The steps carry the same name for readers who cannot see it. */}
        <p className="v2-heading v2-making-title" aria-hidden="true" data-step-title={at.key}>{at.name}</p>
      </div>
      <ol className="v2-making-steps">
        {steps.map((s, i) => (
          <li
            key={s.key}
            id={s.key}
            ref={(el) => { refs.current[i] = el; }}
            data-step-index={i}
            data-element={s.key}
            data-active={i === active ? 'true' : undefined}
            data-long={LONG[s.key]}
            className="v2-making-step"
            style={{ '--v2-hold': (stage[s.key]?.hold ?? 0).toFixed(3) } as React.CSSProperties}
          >
            <div className="v2-making-step-body">
              {/* Through a long step the words, the roll and the figure travel slowly with the reader, so the side is never empty. */}
              <div className="v2-making-step-pin">
                <div className="v2-making-step-lead">
                  <p className="v2-caps text-sm text-v2-brass">{i + 1} of {steps.length}</p>
                  <h2 className="sr-only">{s.name}</h2>
                  {s.line && <p className="font-display text-2xl md:text-3xl leading-snug text-v2-title" data-element-line>{s.line}</p>}
                  {s.material && <p className="v2-data text-v2-ink-muted" data-element-material>In this piece · {s.material}</p>}
                  {s.film && (
                    <figure className="flex flex-col gap-2" data-roll={s.key}>
                      <ChapterFilm film={s.film} className="v2-making-roll w-full aspect-[4/3] object-cover bg-v2-raised" />
                      <figcaption>
                        {s.film.rendered
                          ? <HonestLabel kind="render">Film · {s.film.label}</HonestLabel>
                          : <HonestLabel kind="photograph">Film · {s.film.label}</HonestLabel>}
                      </figcaption>
                    </figure>
                  )}
                </div>
                {now(s) && (
                  <div className="v2-making-now" aria-hidden="true" data-making-now={s.key} style={{ '--v2-done': now(s)!.done.toFixed(3) } as React.CSSProperties}>
                    <p className="v2-making-now-figure" data-now-figure>{now(s)!.figure}</p>
                    <p className="v2-caps text-sm text-v2-ink-muted">{now(s)!.says}</p>
                    <span className="v2-making-now-line" />
                  </div>
                )}
              </div>
            </div>
            <div className="v2-making-step-notes">
                {(s.key === 'cutting' || s.key === 'painting') && MAKING_LAYERS[art.id] && <HonestLabel kind="render">Beside these words · {s.key === 'cutting' ? 'the top layer of this piece' : 'the layers of this piece, one by one'}, from its own layer files</HonestLabel>}
                {s.together && takeApartFor(art.id) && <HonestLabel kind="render">Beside these words · the layers of this piece, from its own layer files and its photograph</HonestLabel>}
                {s.key === 'sketch' && SKETCH_RENDERS[art.id] && <HonestLabel kind="render">Beside these words · a pencil study rendered from the finished piece</HonestLabel>}
                {s.key === 'wall' && room && <HonestLabel kind="render">Room study, until a real wall is photographed (C26)</HonestLabel>}
                {s.key === 'crystals' && CRYSTAL_POINTS[art.id] && <HonestLabel kind="render">Beside these words · the gemstones are drawn, not photographed</HonestLabel>}
                {extra?.(s)}
                {s.waitsFor && !(s.key === 'sketch' && SKETCH_RENDERS[art.id]) && (
                  <Placeholder
                    items={[s.waitsFor]}
                    what={WAITING[s.key] ?? 'One roll of this step, filmed for the site, takes the place of the short clip from the studio film.'}
                    size="min-h-16"
                  />
                )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default MakingScroll;
