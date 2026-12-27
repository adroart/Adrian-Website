import React from 'react';
import { Link } from 'react-router-dom';

import { GRID_WORDS } from '../../../data/v2/gridWords';
import type { Artwork } from '../../../types';
import FourMoments from '../foundation/FourMoments';

/**
 * The grid, introduced under the Atlas reveal (ruling P25, Adrian, 16
 * December 2026: "this should be introducing the concept of what this grid is
 * and the dreams and bring you into it"). Told in four pictures with this very
 * piece in them, each with one sentence of his from the settled collector
 * wording (data/v2/gridWords.ts), in place of the long paragraph they come from.
 */
const GridIntro: React.FC<{ art: Pick<Artwork, 'id' | 'coverImage'> }> = ({ art }) => (
  <section aria-labelledby="grid-intro-heading" className="max-w-6xl mx-auto px-5 md:px-8 py-16 md:py-24 flex flex-col gap-10 md:gap-12 text-center items-center" data-grid-intro>
    <h2 id="grid-intro-heading" className="v2-heading">{GRID_WORDS.heading}</h2>
    <FourMoments art={art} />
    <Link to="/atlas#board-heading" className="v2-link v2-hit font-body text-sm">Read the dreams</Link>
  </section>
);

export default GridIntro;
