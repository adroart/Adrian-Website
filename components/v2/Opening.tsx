import React from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../data/mockData';
import { piecePath } from '../../utils/pieceSlug';
import ArtImage from '../ArtImage';
import CollectionGrid from './CollectionGrid';
import { altFor, displayTitle, openingWork } from './workDisplay';

/**
 * Version 2 opening (todo/plans/rebuild/v2-next.md, step S4).
 * One real work on the dark wood ground, then the three ways in, then the
 * collection. No autoplay, no intro, no floating menu. The work is set by
 * OPENING_WORK_ID in workDisplay.ts.
 */
const Opening: React.FC = () => {
  const work = openingWork(FULL_ARCHIVE);
  return (
    <>
      <section className="dark-preserve bg-wood-900 pt-20 md:pt-24" aria-label="Opening" data-v2="opening">
        <Link to={piecePath(work)} className="block relative h-[50svh] md:h-[72svh]">
          <ArtImage publicId={work.coverImage} alt={altFor(work)} variant="cover" className="object-contain" loading="eager" />
        </Link>
        <div className="max-w-6xl mx-auto px-5 md:px-6 py-6">
          <p className="font-body text-sm text-paper-200">
            <Link to={piecePath(work)} className="underline underline-offset-4 decoration-1">{displayTitle(work)}</Link>
            {' · '}Adrian Rasmussen
          </p>
          <nav aria-label="Ways in" className="mt-5 flex flex-col sm:flex-row gap-3">
            <Link to="/collection?available=1" className="btn btn-primary">Available originals</Link>
            <Link to="/inquire" className="btn btn-outline">Commission a piece</Link>
            <Link to="/atlas" className="btn btn-outline">Explore the Atlas</Link>
          </nav>
        </div>
      </section>
      <CollectionGrid embedded limit={8} />
    </>
  );
};

export default Opening;
