import React, { useEffect, useMemo } from 'react';

import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';
import { useZoomNavigate } from '../foundation/zoomNavigate';
import { neighboursOf } from './neighbours';

/**
 * Where the piece sits on the infinite canvas, and the ways out of it
 * (Adrian, 16 December 2026: "integrating it into the grid system should be
 * easier and more effortless ... how to zoom around and navigate, and how to
 * maybe zoom back out to the infinite canvas"). Its family and place in it,
 * above the title: touching it zooms out (ZoomOut.tsx) onto this piece in the
 * grid. Arrow keys step to the neighbours, Escape zooms out.
 */
const PieceWayfinder: React.FC<{ art: Artwork; onOut: () => void; keys?: boolean; className?: string; where?: string }> = ({ art, onOut, keys = true, className = '', where = 'title' }) => {
  const zoom = useZoomNavigate();
  const near = useMemo(() => neighboursOf(art), [art]);
  const from = '/creations?view=wander';

  useEffect(() => {
    if (!keys) return undefined;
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
      else if (e.key === 'ArrowLeft' && near?.prev) zoom(piecePath(near.prev), { state: { from }, way: 'step' });
      else if (e.key === 'ArrowRight' && near?.next) zoom(piecePath(near.next), { state: { from }, way: 'step' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [near, from, zoom, onOut, keys]);

  // H14 (Adrian, 16 December 2026): the bar above the piece "doesn't look very
  // good". No bar: the family line above the title is the way back out to
  // every work, and the arrow keys still step to the neighbours.
  return (
    <nav aria-label="Where this piece sits" className={`v2-way ${className}`} data-piece-way={where}>
      <button type="button" onClick={onOut} className="v2-data text-v2-ink-muted hover:text-v2-brass text-left" data-zoom-out data-way-place>
        {near ? `${near.group}${near.count > 1 ? ` · ${near.index} of ${near.count}` : ''}` : 'All works'}
      </button>
    </nav>
  );
};

export default PieceWayfinder;
