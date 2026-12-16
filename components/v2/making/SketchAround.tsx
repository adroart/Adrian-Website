import React, { useEffect, useMemo, useRef, useState } from 'react';

import type { Artwork } from '../../../types';
import type { StationMedia } from '../../../data/v2/making';
import { img, mediaUrl } from '../../../utils/media';
import { sketchLines } from '../../../utils/v2/sketchLines';
import ArtImage from '../../ArtImage';
import HonestLabel from '../foundation/HonestLabel';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor, displayTitle } from '../workDisplay';

/**
 * The finished piece with its drawing around it. The construction lines draw
 * themselves when the frame comes into view (all at once with reduced
 * motion). When Adrian's drawing time lapse exists (C36) it plays in the
 * centre instead of the photograph, and the lines stay as its frame.
 * Look lives in master.css (.v2-sketch); geometry in utils/v2/sketchLines.ts.
 */
const SketchAround: React.FC<{ work: Artwork; film: StationMedia | null }> = ({ work, film }) => {
  const lines = useMemo(() => sketchLines(12), []);
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    if (reduced || typeof IntersectionObserver === 'undefined') {
      setDrawn(true);
      return undefined;
    }
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setDrawn(true);
        io.disconnect();
      }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  const step = 0.09;
  return (
    <figure className="flex flex-col items-center gap-3">
      <div ref={ref} className="v2-sketch relative w-full max-w-[44rem] aspect-square" data-sketch data-drawn={drawn ? 'true' : undefined}>
        <svg viewBox="0 0 1000 1000" className="absolute inset-0 w-full h-full" aria-hidden="true">
          {lines.map((l) => (
            <path
              key={l.order}
              d={l.d}
              data-kind={l.kind}
              style={{ '--len': Math.ceil(l.length), '--delay': `${l.order * step}s` } as React.CSSProperties}
            />
          ))}
        </svg>
        <div className="absolute inset-[19%] rounded-full overflow-hidden">
          {film ? (
            <video className="w-full h-full object-cover" autoPlay={!reduced} muted loop playsInline preload="metadata" poster={film.poster ? img(film.poster, { w: 900 }) : undefined}>
              <source src={mediaUrl(film.src)} type="video/mp4" />
            </video>
          ) : (
            <ArtImage publicId={work.coverImage} alt={altFor(work)} variant="gallery" className="w-full h-full object-cover" />
          )}
        </div>
      </div>
      <figcaption>
        {film ? (
          <HonestLabel kind="photograph">Film · {film.label}</HonestLabel>
        ) : (
          <HonestLabel kind="photograph">{displayTitle(work)} · finished, inside its construction lines</HonestLabel>
        )}
      </figcaption>
    </figure>
  );
};

export default SketchAround;
