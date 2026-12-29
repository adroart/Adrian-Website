import React, { useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';

import { cutoutAt } from '../../../data/v2/cutouts';
import { CUTOUT_SHAPES } from '../../../data/v2/cutoutShapes';
import { THREE_ALL, THREE_HEADING, threeWays } from '../../../data/v2/threeWays';
import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';
import PieceImage from '../piece/PieceImage';
import MovingLight from '../piece/MovingLight';
import { hasMovingLight } from '../piece/movingLights';
import { useZoomNavigate } from '../foundation/zoomNavigate';
import { displayTitle } from '../workDisplay';

/**
 * The first thing Works says (A47): three pieces, each under one of his words
 * for what art does to a person. A stranger chooses by feeling, not from 173
 * at once. Each opens its own page; every work is one touch further.
 */
const ThreeWays: React.FC = () => {
  const [entering, setEntering] = useState<string | null>(null);
  const zoomTo = useZoomNavigate();
  const enter = (e: React.MouseEvent, art: Artwork) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    flushSync(() => setEntering(art.id));
    zoomTo(piecePath(art), { state: { from: '/creations' } });
  };
  return (
    <section className="v2-three" aria-labelledby="three-heading" data-three-ways>
      <h1 id="three-heading" className="v2-three-heading">{THREE_HEADING}</h1>
      <ul className="v2-three-row">
        {threeWays().map(({ word, art }, i) => {
          const shape = CUTOUT_SHAPES[art.id];
          return (
            <li key={art.id} style={{ '--i': i, '--shape': shape ?? 1 } as React.CSSProperties}>
              <Link to={piecePath(art)} state={{ from: '/creations' }} onClick={(e) => enter(e, art)} className="v2-three-way" data-three-way={art.id}>
                <span className="v2-three-art">
                  <span className="v2-three-lit">
                    <PieceImage art={art} px={800} alt="" variant="gallery" loading="eager" className={entering === art.id ? 'v2-zoom-art' : ''} width={shape ? Math.round(1000 * shape) : undefined} height={shape ? 1000 : undefined} />
                    {cutoutAt(art, 800) && hasMovingLight(art.id) && <MovingLight workId={art.id} after={1500} />}
                  </span>
                </span>
                <span className="v2-three-word">{word}</span>
                <span className="v2-three-name">{displayTitle(art)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link to="/creations?view=wander" className="v2-first-way v2-first-way-main v2-three-all" data-three-all>{THREE_ALL} <span aria-hidden="true">→</span></Link>
    </section>
  );
};

export default ThreeWays;
