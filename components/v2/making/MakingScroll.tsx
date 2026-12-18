import React, { useEffect, useMemo, useRef, useState } from 'react';

import { activeStation, CUT_LAYERS, makingFor, SKETCH_RENDERS, type ElementKey, type MakingElement } from '../../../data/v2/making';
import { takeApartFor } from '../../../data/v2/takeApart';
import type { Artwork } from '../../../types';
import { ROOM_RENDERS } from '../../../data/v2/roomRenders';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import Placeholder from '../foundation/Placeholder';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { displayTitle } from '../workDisplay';
import ChapterFilm from './ChapterFilm';
import PieceForming from './PieceForming';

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
  assembling: 'One roll of the layers being glued can sit here. Beside these words the real layers come together as you scroll.',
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
  const [progress, setProgress] = useState(0);
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const refs = useRef<Array<HTMLElement | null>>([]);
  const ratios = useRef<number[]>([]);

  useEffect(() => {
    setActive(0);
    ratios.current = steps.map(() => 0);
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = Number((e.target as HTMLElement).dataset.stepIndex);
          ratios.current[i] = e.isIntersecting ? e.intersectionRatio : 0;
        }
        setActive((prev) => activeStation(ratios.current, prev));
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1], rootMargin: '-30% 0px -20% 0px' },
    );
    refs.current.slice(0, steps.length).forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [steps]);

  // The step where the layers come together follows the scroll itself (P36): how far its words have risen.
  const scrolled = steps[Math.min(active, steps.length - 1)]?.together ? active : -1;
  useEffect(() => {
    if (scrolled < 0 || reduced) return undefined;
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = refs.current[scrolled];
      if (!el) return;
      const vh = window.innerHeight;
      // Apart as the step takes over (its top near the middle of the screen), together as it reaches the top.
      const p = (vh * 0.55 - el.getBoundingClientRect().top) / (vh * 0.6);
      setProgress(Math.max(0, Math.min(1, p)));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [scrolled, reduced]);

  const goTo = (i: number) => refs.current[i]?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  const at = steps[Math.min(active, steps.length - 1)];
  // Room pictures are computer studies, shown on the preview only until a real wall is photographed (C26).
  const room = isPreview() ? ROOM_RENDERS.garden?.evening : undefined;

  return (
    <section aria-label={`How ${displayTitle(art)} is made, step by step`} className="v2-making-scroll" data-making-scroll data-step={at.key}>
      <div className="v2-making-stage" data-making-stage>
        {back && <div className="pb-2">{back}</div>}
        <PieceForming art={art} phase={at.key} className="flex-1 min-h-0" room={room} sketch={SKETCH_RENDERS[art.id]} layers={takeApartFor(art.id)} progress={progress} />
        <ol className="flex flex-wrap gap-x-5 gap-y-1 pt-3" aria-label="The steps">
          {steps.map((s, i) => (
            <li key={s.key}>
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-current={i === active ? 'step' : undefined}
                className={`v2-caps text-xs py-1 border-b ${i === active ? 'text-v2-title border-v2-brass' : 'text-v2-ink-muted border-transparent hover:text-v2-ink'}`}
                data-step-word={s.key}
              >
                {s.name}
              </button>
            </li>
          ))}
        </ol>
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
            className="v2-making-step"
          >
            <p className="v2-caps text-sm text-v2-brass">{i + 1} of {steps.length}</p>
            <h2 className="v2-heading">{s.name}</h2>
            {s.line && <p className="font-display text-2xl md:text-3xl leading-snug text-v2-title" data-element-line>{s.line}</p>}
            {s.material && <p className="v2-data text-v2-ink-muted" data-element-material>In this piece · {s.material}</p>}
            {s.film && (
              <figure className="flex flex-col gap-2" data-roll={s.key}>
                <ChapterFilm film={s.film} className="w-full aspect-[4/3] object-cover bg-v2-raised" />
                <figcaption>
                  {s.film.rendered
                    ? <HonestLabel kind="render">Film · {s.film.label}</HonestLabel>
                    : <HonestLabel kind="photograph">Film · {s.film.label}</HonestLabel>}
                </figcaption>
              </figure>
            )}
            {s.key === 'cutting' && CUT_LAYERS[art.id] && <HonestLabel kind="render">Beside these words · one layer of this piece, from its own layer files</HonestLabel>}
            {s.together && takeApartFor(art.id) && <HonestLabel kind="render">Beside these words · the layers of this piece, from its own layer files</HonestLabel>}
            {s.key === 'sketch' && SKETCH_RENDERS[art.id] && <HonestLabel kind="render">Beside these words · a pencil study rendered from the finished piece</HonestLabel>}
            {s.key === 'wall' && room && <HonestLabel kind="render">Room study, until a real wall is photographed (C26)</HonestLabel>}
            {s.waitsFor && !(s.key === 'sketch' && SKETCH_RENDERS[art.id]) && (
              <Placeholder
                items={[s.waitsFor]}
                what={WAITING[s.key] ?? 'One roll of this step, filmed for the site, takes the place of the short clip from the studio film.'}
                size="min-h-16"
              />
            )}
            {extra?.(s)}
          </li>
        ))}
      </ol>
    </section>
  );
};

export default MakingScroll;
