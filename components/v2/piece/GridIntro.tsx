import React from 'react';
import { Link } from 'react-router-dom';

import { GRID_WORDS } from '../../../data/v2/gridWords';

/**
 * The grid, introduced under the Atlas reveal (ruling P25, Adrian, 16
 * December 2026: "this should be introducing the concept of what this grid is
 * and the dreams and bring you into it"). Only his words, from the settled
 * collector wording (data/v2/gridWords.ts).
 */
const GridIntro: React.FC<{ workId: string }> = ({ workId }) => (
  <section aria-labelledby="grid-intro-heading" className="max-w-3xl mx-auto px-5 md:px-8 py-16 md:py-24 flex flex-col gap-6 text-center items-center" data-grid-intro>
    <h2 id="grid-intro-heading" className="v2-heading">{GRID_WORDS.heading}</h2>
    <p className="font-display text-2xl md:text-3xl leading-snug text-v2-title">{GRID_WORDS.line}</p>
    <p className="font-body text-base md:text-lg leading-prose text-v2-ink-muted text-left md:text-center">{GRID_WORDS.pillar}</p>
    <span className="flex flex-wrap justify-center gap-x-6 gap-y-2">
      <Link to="/atlas#board-heading" className="v2-link font-body text-sm">Read the dreams</Link>
      <Link to={`/atlas?light=${encodeURIComponent(workId)}`} className="v2-link font-body text-sm">Find this piece on the Atlas</Link>
    </span>
  </section>
);

export default GridIntro;
