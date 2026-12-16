import React, { useEffect, useMemo } from 'react';

import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import { useZoomNavigate } from '../foundation/zoomNavigate';
import { altFor, displayTitle } from '../workDisplay';
import { neighboursOf } from './neighbours';
import ZoomOut from './ZoomOut';

/**
 * Where the piece sits on the infinite canvas, and the ways out of it
 * (Adrian, 16 December 2026: "integrating it into the grid system should be
 * easier and more effortless ... how to zoom around and navigate, and how to
 * maybe zoom back out to the infinite canvas"). One quiet line above the work:
 * Zoom out (ZoomOut.tsx) lands on this piece in the grid and eases back; its family and
 * place in it; the works either side as small pictures. Arrow keys step to
 * the neighbours, Escape zooms out.
 */
const PieceWayfinder: React.FC<{ art: Artwork; onOut: () => void }> = ({ art, onOut }) => {
  const zoom = useZoomNavigate();
  const near = useMemo(() => neighboursOf(art), [art]);
  const from = '/creations?view=wander';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      // A dialog that is open owns the keys. The cart stays in the page slid off screen, so only one on screen counts.
      const dialogs = [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')];
      const onScreen = (d: HTMLElement) => {
        const r = d.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.left < window.innerWidth && r.right > 0 && r.top < window.innerHeight && r.bottom > 0;
      };
      if (dialogs.some(onScreen)) return;
      if (e.key === 'Escape') onOut();
      else if (e.key === 'ArrowLeft' && near?.prev) zoom(piecePath(near.prev), { state: { from } });
      else if (e.key === 'ArrowRight' && near?.next) zoom(piecePath(near.next), { state: { from } });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [near, from, zoom, onOut]);

  const step = (a: Artwork | null, side: 'prev' | 'next') =>
    a && (
      <a
        href={piecePath(a)}
        onClick={(e) => {
          e.preventDefault();
          zoom(piecePath(a), { state: { from } });
        }}
        className="v2-way-step group"
        aria-label={`${side === 'prev' ? 'Previous' : 'Next'}: ${displayTitle(a)}`}
        data-way={side}
      >
        <ArtImage publicId={a.coverImage} alt={altFor(a)} variant="tile" className="v2-way-thumb object-contain" />
      </a>
    );

  return (
    <nav aria-label="Where this piece sits" className="v2-way" data-piece-way>
      <ZoomOut onOut={onOut} />
      {near && (
        <div className="flex items-center gap-3">
          {step(near.prev, 'prev')}
          <span className="v2-data text-[0.7rem] text-v2-ink-muted whitespace-nowrap" data-way-place>
            {near.group}{near.count > 1 ? ` · ${near.index} of ${near.count}` : ''}
          </span>
          {step(near.next, 'next')}
        </div>
      )}
    </nav>
  );
};

export default PieceWayfinder;
