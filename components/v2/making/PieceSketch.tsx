import React, { useEffect, useMemo, useState } from 'react';

import { cutoutFor } from '../../../data/v2/cutouts';
import type { Artwork } from '../../../types';
import { imageSrc } from '../../../utils/media';
import { sketchLines } from '../../../utils/v2/sketchLines';
import ArtImage from '../../ArtImage';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor } from '../workDisplay';

/**
 * The sketch (P19: "a finished piece having a sketch around it"). This piece's
 * own photograph, with the construction lines of a mandala drawing laid out
 * around it by the page: rings, guides, the compass arcs. The lines are drawn
 * by the page, not traced from his drawing; when his drawing time lapse
 * arrives (C36) it plays here instead.
 */
const PieceSketch: React.FC<{ art: Artwork; className?: string }> = ({ art, className = '' }) => {
  const lines = useMemo(() => sketchLines(12, 0.6), []);
  const reduced = useReducedMotion();
  const [drawn, setDrawn] = useState(false);
  // The piece alone, without its photograph's ground, when a clean cut-out exists.
  const cut = cutoutFor(art);

  useEffect(() => {
    setDrawn(reduced);
    if (reduced) return undefined;
    const t = window.setTimeout(() => setDrawn(true), 120);
    return () => window.clearTimeout(t);
  }, [reduced, art.id]);

  return (
    <div className={`v2-sketch v2-piece-sketch ${className}`} data-sketch data-piece-sketch data-drawn={drawn ? 'true' : undefined}>
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        {lines.map((l) => (
          <path key={l.order} d={l.d} data-kind={l.kind} style={{ '--len': Math.ceil(l.length), '--delay': `${0.1 + l.order * 0.05}s` } as React.CSSProperties} />
        ))}
      </svg>
      {cut
        ? <div><img src={imageSrc(cut, { w: 900 })} alt={altFor(art)} className="v2-piece-sketch-art" data-cutout /></div>
        : <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" className="v2-piece-sketch-art" />}
    </div>
  );
};

export default PieceSketch;
