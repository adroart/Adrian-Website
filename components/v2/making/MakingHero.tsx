import React, { useEffect, useMemo, useRef, useState } from 'react';

import type { StationMedia } from '../../../data/v2/making';
import type { Artwork } from '../../../types';
import { img, mediaUrl } from '../../../utils/media';
import { sketchLinesWide } from '../../../utils/v2/sketchLines';
import ArtImage from '../../ArtImage';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor } from '../workDisplay';

/**
 * The Making's opening, look B (round 7, ruling R15): the finished piece lit
 * on black, its drawing running out to both edges and drawing itself in. When
 * the drawing time lapse exists (C36) it plays where the piece stands. Real
 * page, real photograph, lines drawn by the page (H12): never a picture of a
 * screen. Look lives in master.css (.v2-sketch, .v2-making-hero).
 */
const MakingHero: React.FC<{ work: Artwork; film: StationMedia | null; children?: React.ReactNode }> = ({ work, film, children }) => {
  const lines = useMemo(() => sketchLinesWide(), []);
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    if (reduced) {
      setDrawn(true);
      return undefined;
    }
    // Start drawing as soon as the page has painted once.
    const t = window.setTimeout(() => setDrawn(true), 120);
    return () => window.clearTimeout(t);
  }, [reduced]);

  return (
    <div ref={ref} className="v2-making-hero v2-sketch relative w-full overflow-hidden" data-making-hero data-sketch data-drawn={drawn ? 'true' : undefined}>
      <svg viewBox="0 0 2000 1000" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
        {lines.map((l) => (
          <path key={l.order} d={l.d} data-kind={l.kind} style={{ '--len': Math.ceil(l.length), '--delay': `${0.25 + l.order * 0.07}s` } as React.CSSProperties} />
        ))}
      </svg>
      <div className="relative flex flex-col items-center justify-center gap-8 py-14 md:py-20 px-5">
        {children}
        <div className="v2-making-piece relative w-[min(78vw,30rem)] aspect-square">
          {film ? (
            <video className="w-full h-full object-cover" autoPlay={!reduced} muted loop playsInline preload="metadata" poster={film.poster ? img(film.poster, { w: 900 }) : undefined}>
              <source src={mediaUrl(film.src)} type="video/mp4" />
            </video>
          ) : (
            <ArtImage publicId={work.coverImage} alt={altFor(work)} variant="gallery" className="w-full h-full object-contain" />
          )}
        </div>
      </div>
    </div>
  );
};

export default MakingHero;
