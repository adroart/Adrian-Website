import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { cutoutFor } from '../../../data/v2/cutouts';
import { makingFor, makingPath } from '../../../data/v2/making';
import type { Artwork } from '../../../types';
import { imageSrc } from '../../../utils/media';
import { piecePath, pieceSlug } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import HonestLabel from '../foundation/HonestLabel';
import { useReducedMotion } from '../foundation/useReducedMotion';
import ChapterFilm from '../making/ChapterFilm';
import PieceSketch from '../making/PieceSketch';
import { altFor } from '../workDisplay';

/**
 * Ruling P24 (Adrian, 16 December 2026): "the thing on the left is how it's
 * created. So it should go from the sketch to the cutting, to the painting, to
 * the gluing and suddenly into the wall with crystal gluing as well." His
 * order, his step names. The steps a piece shows come from its own material
 * line (makingFor in data/v2/making.ts, P28), each with his own sentence. The
 * pictures are real: the sketch is this piece with its drawing around it, the
 * middle steps are chapters of his studio film (P27, never a computer
 * picture), and the last step is this piece itself, on the wall. The whole
 * frame opens the piece's own making page (P25).
 */

/** Which step a reading position stands on, 0 to 1 through the stage. */
export function stepAt(progress: number, count: number): number {
  return Math.max(0, Math.min(count - 1, Math.floor(Math.max(0, Math.min(1, progress)) * count * 0.999)));
}

/** This piece hung: its clean cut-out when it has one, else its photograph. */
export const Hung: React.FC<{ art: Artwork }> = ({ art }) => {
  const cut = cutoutFor(art);
  return (
    <div className="v2-making-wall">
      {cut
        ? <div><img src={imageSrc(cut, { w: 900 })} alt={altFor(art)} className="v2-making-hung" data-cutout /></div>
        : <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" className="v2-making-hung" />}
    </div>
  );
};

const MakingSteps: React.FC<{ art: Artwork; stageRef: React.RefObject<HTMLElement | null> }> = ({ art, stageRef }) => {
  const reduced = useReducedMotion();
  const steps = useMemo(() => makingFor(art), [art]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [scrolled, setScrolled] = useState(0);

  useEffect(() => setChosen(null), [art.id]);

  // The steps follow the reading: scrolling down the piece walks from the
  // sketch to the wall. A touch on a step name holds that step.
  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = stageRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const run = Math.max(1, r.height - window.innerHeight * 0.6);
      setScrolled(stepAt(-r.top / run, steps.length));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, [reduced, stageRef, steps.length]);

  const at = Math.min(chosen ?? scrolled, steps.length - 1);
  const step = steps[at];
  const open = makingPath(piecePath(art));

  return (
    <section aria-labelledby="made-heading" className="flex flex-col gap-4" data-making-steps data-step={step.key}>
      <h2 id="made-heading" className="v2-heading">How it is made</h2>
      <Link to={`${open}#${step.key}`} className="v2-making-frame block" data-step-frame={step.key} aria-label={`How it is made, ${step.name.toLowerCase()}: open the making of this piece`}>
        {step.key === 'wall' ? (
          <Hung art={art} key="wall" />
        ) : step.key === 'sketch' ? (
          <PieceSketch art={art} key="sketch" className="absolute inset-0 v2-making-in" />
        ) : step.film ? (
          <ChapterFilm film={step.film} key={step.key} plain className="w-full h-full object-cover v2-making-in" />
        ) : (
          <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" className="w-full h-full object-contain v2-making-in" key={step.key} />
        )}
      </Link>
      {step.film && <HonestLabel kind="photograph">Film · {step.film.label}</HonestLabel>}
      <ol className="flex flex-col">
        {steps.map((s, i) => (
          <li key={s.key} className="border-t border-v2-line">
            <button
              type="button"
              aria-pressed={i === at}
              onClick={() => setChosen(i === chosen ? null : i)}
              className={`w-full text-left py-2.5 flex items-baseline gap-3 ${i === at ? 'text-v2-ink' : 'text-v2-ink-muted hover:text-v2-ink'}`}
              data-step-name={s.key}
            >
              <span className="v2-data v2-data-small tabular-nums text-v2-brass">{i + 1}</span>
              <span className="font-body text-sm">{s.name}</span>
            </button>
            {i === at && (
              <p className="font-body text-sm text-v2-ink-muted pb-3 pl-6">{s.line}</p>
            )}
          </li>
        ))}
      </ol>
      <span className="flex flex-wrap gap-x-5 gap-y-2">
        <Link to={open} className="v2-link font-body text-sm" data-open-making>Open how this piece is made</Link>
        {steps.some((s) => s.key === 'wall') && <Link to={`/room/${pieceSlug(art)}`} className="v2-link font-body text-sm">See it on your wall</Link>}
      </span>
    </section>
  );
};

export default MakingSteps;
