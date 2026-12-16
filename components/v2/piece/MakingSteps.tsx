import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { STATIONS, type Stage, type StationMedia } from '../../../data/v2/making';
import type { Artwork } from '../../../types';
import { pieceSlug } from '../../../utils/pieceSlug';
import { img } from '../../../utils/media';
import ArtImage from '../../ArtImage';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor } from '../workDisplay';

/**
 * Ruling P24 (Adrian, 16 December 2026): "the thing on the left is how it's
 * created. So it should go from the sketch to the cutting, to the painting, to
 * the gluing and suddenly into the wall with crystal gluing as well." His
 * order, his step names; each step carries his own sentence from the station
 * it stands for (data/v2/making.ts). A step shows its real photograph or film
 * once he sends it (the station's `media`); until then the preview shows the
 * labelled stand-in render and the live site shows the words alone. The last
 * step is this piece itself, on the wall.
 */
export const MAKING_STEPS: ReadonlyArray<{ key: string; name: string; stage: Stage | null }> = [
  { key: 'sketch', name: 'The sketch', stage: 'Drawn' },
  { key: 'cutting', name: 'The cutting', stage: 'Cut' },
  { key: 'painting', name: 'The painting', stage: 'Painted' },
  { key: 'gluing', name: 'The gluing, crystals too', stage: 'Assembled' },
  { key: 'wall', name: 'On the wall', stage: null },
];

/** Which step a reading position stands on, 0 to 1 through the stage. */
export function stepAt(progress: number, count = MAKING_STEPS.length): number {
  return Math.max(0, Math.min(count - 1, Math.floor(Math.max(0, Math.min(1, progress)) * count * 0.999)));
}

const pictureFor = (stage: Stage | null, preview: boolean): StationMedia | undefined => {
  const station = STATIONS.find((s) => s.stage === stage);
  if (!station) return undefined;
  return station.media ?? (preview ? station.previewMedia : undefined);
};

const MakingSteps: React.FC<{ art: Artwork; stageRef: React.RefObject<HTMLElement | null> }> = ({ art, stageRef }) => {
  const preview = isPreview();
  const reduced = useReducedMotion();
  const [chosen, setChosen] = useState<number | null>(null);
  const [scrolled, setScrolled] = useState(0);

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
      setScrolled(stepAt(-r.top / run));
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
  }, [reduced, stageRef]);

  const at = chosen ?? scrolled;
  const step = MAKING_STEPS[at];
  const pic = pictureFor(step.stage, preview);
  const line = step.stage ? STATIONS.find((s) => s.stage === step.stage)?.line : undefined;

  return (
    <section aria-labelledby="made-heading" className="flex flex-col gap-4" data-making-steps data-step={step.key}>
      <h2 id="made-heading" className="v2-heading">How it is made</h2>
      <div className="v2-making-frame" data-step-frame={step.key}>
        {step.key === 'wall' ? (
          // Suddenly on the wall: this piece, hung.
          <div className="v2-making-wall" key="wall">
            <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" className="v2-making-hung" />
          </div>
        ) : pic ? (
          <img key={pic.src} src={pic.kind === 'photograph' ? img(pic.src, { w: 900 }) : pic.src} alt="" className="w-full h-full object-cover v2-making-in" />
        ) : (
          <p key={step.key} className="font-body text-sm text-v2-ink-muted p-4 v2-making-in">{line}</p>
        )}
      </div>
      {pic && step.key !== 'wall' && (
        <HonestLabel kind={pic.kind === 'render' ? 'placeholder' : 'photograph'}>
          {pic.kind === 'render' ? `Stand-in render, ${pic.label}` : pic.label}
        </HonestLabel>
      )}
      <ol className="flex flex-col">
        {MAKING_STEPS.map((s, i) => (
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
            {i === at && s.stage && line && pic && (
              <p className="font-body text-sm text-v2-ink-muted pb-3 pl-6">{line}</p>
            )}
          </li>
        ))}
      </ol>
      <span className="flex flex-wrap gap-x-5 gap-y-2">
        <Link to="/making" className="v2-link font-body text-sm">See the studio at work</Link>
        <Link to={`/room/${pieceSlug(art)}`} className="v2-link font-body text-sm">See it on your wall</Link>
      </span>
    </section>
  );
};

export default MakingSteps;
