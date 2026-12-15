import React, { useEffect, useMemo } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../data/mockData';
import { useOriginals } from '../../hooks/useOriginals';
import { useMetaTags } from '../../hooks/useMetaTags';
import { hasAvailableOriginal } from '../../utils/originals';
import { piecePath } from '../../utils/pieceSlug';
import ArtImage from '../ArtImage';
import { altFor, displayTitle, sizeBand, sizeSummary, type SizeBand } from './workDisplay';

const SIZE_LABELS: Record<SizeBand, string> = { small: 'Under 40 cm', medium: '40 to 80 cm', large: 'Over 80 cm' };
const SCROLL_KEY = 'v2-collection-scroll:';

/**
 * Version 2 collection grid (todo/plans/rebuild/v2-next.md, step S3).
 * Every filter lives in the URL, so Back, refresh and a shared link all land
 * on the same view. Available means a counted physical original, nothing less.
 */
const CollectionGrid: React.FC<{ embedded?: boolean; limit?: number }> = ({ embedded = false, limit }) => {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const { originals, loaded } = useOriginals();

  const availableOnly = !embedded && params.get('available') === '1';
  const series = embedded ? null : params.get('series');
  const band = embedded ? null : (params.get('size') as SizeBand | null);

  useMetaTags({
    title: embedded ? undefined : 'The collection',
    description: embedded ? undefined : 'Original multi-dimensional wooden sculptures by Adrian Rasmussen. Filter by series, size and what is available now.',
  });

  const seriesList = useMemo(
    () => [...new Set(FULL_ARCHIVE.map((a) => a.series).filter(Boolean))] as string[],
    [],
  );

  const works = useMemo(() => {
    let list = FULL_ARCHIVE.filter((a) => a.coverImage);
    if (series) list = list.filter((a) => a.series === series);
    if (band) list = list.filter((a) => sizeBand(a) === band);
    if (availableOnly) list = list.filter((a) => hasAvailableOriginal(a.id, originals));
    return limit ? list.slice(0, limit) : list;
  }, [series, band, availableOnly, originals, limit]);

  // Return to the same place after opening a work and coming Back.
  const scrollKey = SCROLL_KEY + location.search;
  useEffect(() => {
    if (embedded) return undefined;
    const saved = Number(sessionStorage.getItem(scrollKey));
    if (saved > 0 && (!availableOnly || loaded)) window.scrollTo(0, saved);
    return () => sessionStorage.setItem(scrollKey, String(window.scrollY));
  }, [embedded, scrollKey, availableOnly, loaded]);

  const setFilter = (key: string, value: string | null) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === null) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );
  };

  const from = `${location.pathname}${location.search}`;

  let summary: string;
  if (availableOnly && !loaded) summary = 'Checking which originals are here';
  else if (availableOnly && originals === null) summary = 'Availability could not be checked right now. Ask about any work and Adrian will confirm.';
  else if (availableOnly) summary = works.length === 1 ? '1 work with an original available now' : `${works.length} works with an original available now`;
  else summary = works.length === 1 ? '1 work' : `${works.length} works`;

  return (
    <section
      className={embedded ? 'bg-surface-page px-5 md:px-6 py-10' : 'bg-surface-page min-h-screen pt-24 md:pt-28 pb-16 px-5 md:px-6'}
      aria-labelledby="collection-heading"
      data-v2="collection"
    >
      <div className="max-w-6xl mx-auto">
        {React.createElement(
          embedded ? 'h2' : 'h1',
          { id: 'collection-heading', className: `font-display text-wood-900 ${embedded ? 'text-2xl' : 'text-4xl'}` },
          'The collection',
        )}

        {!embedded && (
          <div className="mt-4 flex flex-col gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
              <button type="button" className="chip" aria-pressed={availableOnly} onClick={() => setFilter('available', availableOnly ? null : '1')}>
                Available now
              </button>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Series">
              <button type="button" className="chip" aria-pressed={!series} onClick={() => setFilter('series', null)}>All series</button>
              {seriesList.map((s) => (
                <button key={s} type="button" className="chip" aria-pressed={series === s} onClick={() => setFilter('series', series === s ? null : s)}>
                  {s}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Size">
              <button type="button" className="chip" aria-pressed={!band} onClick={() => setFilter('size', null)}>Any size</button>
              {(Object.keys(SIZE_LABELS) as SizeBand[]).map((b) => (
                <button key={b} type="button" className="chip" aria-pressed={band === b} onClick={() => setFilter('size', band === b ? null : b)}>
                  {SIZE_LABELS[b]}
                </button>
              ))}
            </div>
            <p className="font-body text-sm text-wood-600" aria-live="polite">{summary}</p>
          </div>
        )}

        <ul className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-x-3 gap-y-6">
          {works.map((a) => (
            <li key={a.id}>
              <Link to={piecePath(a)} state={{ from }} className="block group">
                <ArtImage publicId={a.coverImage} alt={altFor(a)} variant="tile" />
                <span className="block font-body text-sm text-wood-900 mt-2 leading-snug">{displayTitle(a)}</span>
                <span className="block font-body text-xs text-wood-600 mt-0.5">{sizeSummary(a)}</span>
              </Link>
            </li>
          ))}
        </ul>

        {availableOnly && loaded && works.length === 0 && (
          <p className="font-body text-base text-wood-700 mt-6 max-w-[62ch]">
            No counted original matches these filters yet. <Link to="/inquire" className="underline underline-offset-4">Ask Adrian</Link> what is in the studio,
            or <button type="button" className="underline underline-offset-4" onClick={() => setFilter('available', null)}>see every work</button>.
          </p>
        )}

        {embedded && (
          <Link to="/collection" className="btn btn-outline mt-8">See the whole collection</Link>
        )}
      </div>
    </section>
  );
};

export default CollectionGrid;
