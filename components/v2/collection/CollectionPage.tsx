import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import GlobeFoot from '../foundation/GlobeFoot';
import TextSwitch from '../foundation/TextSwitch';
import { readFilters, readScreen, readView, WORKS_VIEWS, type CollectionView } from './filters';
import SeeAllGrid from './SeeAllGrid';
import ThreeWays from './ThreeWays';
import WanderCanvas from './WanderCanvas';


/**
 * All works (spaces.md section 2): one page, one switch. Wander is for
 * wonder, See all is for finding and buying. Arriving from the menu opens
 * three pieces first (A47), and Wander is one touch further; arriving with any filter, or from "Available originals", opens See all.
 */
const CollectionPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const { originals, loaded } = useOriginals();
  const view = readView(params);
  const three = readScreen(params) === 'three';
  const filters = readFilters(params);

  useMetaTags({
    title: 'All works',
    description: 'Original multi-dimensional wooden sculptures by Adrian Rasmussen. Wander all works, or see every work with filters for series, size and what is available now.',
  });

  const navigate = useNavigate();
  const setView = (next: CollectionView | 'globe') => {
    if (next === 'globe') {
      navigate('/atlas');
      return;
    }
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('view', next);
      return p;
    });
  };

  const toggleAvailable = () =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('view', 'all');
      if (filters.available) p.delete('available');
      else p.set('available', '1');
      return p;
    });

  const seeAllParams = new URLSearchParams(params);
  seeAllParams.set('view', 'all');

  if (three) {
    return (
      <div data-collection-view="three">
        <ThreeWays />
        <GlobeFoot />
      </div>
    );
  }

  return (
    <div className={view === 'wander' ? 'flex flex-col h-[calc(100svh-3.5rem)]' : ''} data-collection-view={view}>
      {view === 'wander' ? (
        // Wander is the art and nothing else (A22): the title is kept for screen readers, the list is one seed away in the dock.
        <h1 className="sr-only">All works</h1>
      ) : (
        <div className="max-w-7xl w-full mx-auto px-5 md:px-8 pt-6 pb-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
          <div className="flex items-center gap-6">
            {/* On a phone the three words are the heading; the title stays for readers. */}
            <h1 className="v2-caps text-sm text-v2-ink whitespace-nowrap max-sm:sr-only">All works</h1>
            <TextSwitch options={WORKS_VIEWS} value={view} onChange={setView} label="View" />
          </div>
          <button type="button" className="v2-word text-sm" aria-pressed={filters.available} onClick={toggleAvailable}>
            Available
          </button>
        </div>
      )}
      {view === 'wander' ? (
        <WanderCanvas originals={originals} loaded={loaded} seeAllHref={`/creations?${seeAllParams.toString()}`} />
      ) : (
        <>
          <div className="max-w-7xl mx-auto px-5 md:px-8 pb-16">
            <SeeAllGrid originals={originals} loaded={loaded} />
          </div>
          <GlobeFoot />
        </>
      )}
    </div>
  );
};

export default CollectionPage;
