import React from 'react';
import { Link } from 'react-router-dom';

import { CUTOUTS, cutoutFor } from '../../../data/v2/cutouts';
import { CUTOUT_SHAPES } from '../../../data/v2/cutoutShapes';
import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';
import { altFor, displayTitle } from '../../v2/workDisplay';
import { useZoomNavigate } from '../foundation/zoomNavigate';
import PieceImage from '../piece/PieceImage';

/**
 * Asking for a piece happens in front of the piece (Adrian, 23 December 2026: the way from a work into the
 * commission and the quote "should be fifty times better"). The work stands whole on the dark ground with its
 * name, the size chosen and its price; the asking is the espresso panel beside it. Buying one and commissioning
 * one in another size share this one stage. The picture carries the same name as the piece page's own picture
 * (`v2-piece`), so it travels here and back instead of the page being swapped (zoomNavigate.ts).
 */
const AskStage: React.FC<{ art: Artwork; size?: string; price?: string; children: React.ReactNode }> = ({ art, size, price, children }) => {
  const zoom = useZoomNavigate();
  const back = piecePath(art);
  const goBack = (e: React.MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    zoom(back, { way: 'step' });
  };
  // The picture's own shape before it loads, so nothing jumps and nothing is ever stretched (A43).
  const shape = cutoutFor(art) === CUTOUTS[art.id] ? CUTOUT_SHAPES[art.id] : undefined;
  return (
    <div className="v2a-stage" data-ask-stage={art.id}>
      <div className="v2a-piece">
        <Link to={back} onClick={goBack} className="v2-piece-art v2a-art" aria-label={`Back to ${displayTitle(art)}`} data-ask-art>
          <PieceImage
            art={art}
            px={1600}
            alt={altFor(art)}
            variant="gallery"
            className="block w-auto h-auto max-w-full object-contain v2a-img"
            width={shape ? Math.round(1000 * shape) : undefined}
            height={shape ? 1000 : undefined}
            draggable={false}
            loading="eager"
          />
        </Link>
        <div className="v2a-name">
          <h1 className="v2-title">{displayTitle(art)}</h1>
          {(size || price) && <p className="v2a-facts" data-ask-facts>{[size, price].filter(Boolean).join(' · ')}</p>}
          <Link to={back} onClick={goBack} className="v2-link v2-hit font-body" data-back-to-piece>Back to the piece</Link>
        </div>
      </div>
      <section id="conversation" aria-labelledby="ask-heading" className="v2c-ask v2-paper v2a-panel" data-ask>{children}</section>
    </div>
  );
};

export default AskStage;
