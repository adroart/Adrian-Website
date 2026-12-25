import React, { useEffect, useMemo } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import type { PublicOriginal } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import { cutoutAt, cutoutFor, SMALL_CUTOUT_PX } from '../../../data/v2/cutouts';
import ArtImage from '../../ArtImage';
import type { SizeBand } from '../workDisplay';
import { altFor, displayTitle, metaLine, sizeSummary } from '../workDisplay';
import { applyFilters, groupOf, readFilters, SIZE_LABELS } from './filters';

const SCROLL_KEY = 'v2-see-all-scroll:';

/**
 * See all (spaces.md, All works): a filter row in words, then the grid,
 * two columns on a phone and four on desktop. Available means a counted
 * physical original, nothing less; while the stock record is down nothing is
 * shown as available.
 */
const SeeAllGrid: React.FC<{ originals: PublicOriginal[] | null; loaded: boolean }> = ({ originals, loaded }) => {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const filters = readFilters(params);

  const seriesList = useMemo(() => [...new Set(FULL_ARCHIVE.filter((a) => a.coverImage).map(groupOf))], []);
  const works = useMemo(() => applyFilters(FULL_ARCHIVE, filters, originals), [filters.available, filters.series, filters.size, filters.light, filters.category, filters.q, originals]); // eslint-disable-line react-hooks/exhaustive-deps
  const anyLight = useMemo(() => FULL_ARCHIVE.some((a) => a.illuminated && a.coverImage), []);

  const scrollKey = SCROLL_KEY + location.search;
  useEffect(() => {
    const saved = Number(sessionStorage.getItem(scrollKey));
    if (saved > 0 && (!filters.available || loaded)) window.scrollTo(0, saved);
    return () => sessionStorage.setItem(scrollKey, String(window.scrollY));
  }, [scrollKey, filters.available, loaded]);

  const setFilter = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('view', 'all');
        if (value === null) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  const from = `${location.pathname}${location.search}`;
  let summary: string;
  if (filters.available && !loaded) summary = 'Checking which originals are here';
  else if (filters.available && originals === null) summary = 'Availability could not be checked right now. Ask about any work and Adrian will confirm.';
  else if (filters.available) summary = works.length === 1 ? '1 original available now' : `${works.length} originals available now`;
  else summary = works.length === 1 ? '1 work' : `${works.length} works`;

  return (
    <section aria-label="See all" data-v2="collection">
      <div className="flex flex-col gap-3 border-b border-v2-line pb-5">
        {/* Search, as on the live Creations page and in its words: a name, a number, a series, a wood. In the address, so it can be shared. */}
        <div role="search" className="flex items-center gap-3">
          <label htmlFor="v2-piece-search" className="sr-only">Search pieces</label>
          <input
            id="v2-piece-search"
            type="search"
            value={filters.q}
            onChange={(e) => setFilter('q', e.target.value ? e.target.value : null)}
            placeholder="Search"
            autoComplete="off"
            className="v2-input w-full max-w-xs text-sm"
            data-see-all-search
          />
          {filters.q && (
            <button type="button" className="v2-word text-xs" onClick={() => setFilter('q', null)}>Clear search</button>
          )}
        </div>
        <div role="group" aria-label="Series" className="flex flex-wrap gap-x-5 gap-y-1">
          <button type="button" className="v2-word text-xs" aria-pressed={!filters.series} onClick={() => setFilter('series', null)}>All series</button>
          {seriesList.map((s) => (
            <button key={s} type="button" className="v2-word text-xs" aria-pressed={filters.series === s} onClick={() => setFilter('series', filters.series === s ? null : s)}>
              {s}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Size" className="flex flex-wrap gap-x-5 gap-y-1">
          <button type="button" className="v2-word text-xs" aria-pressed={!filters.size} onClick={() => setFilter('size', null)}>Any size</button>
          {(Object.keys(SIZE_LABELS) as SizeBand[]).map((b) => (
            <button key={b} type="button" className="v2-word text-xs" aria-pressed={filters.size === b} onClick={() => setFilter('size', filters.size === b ? null : b)}>
              {SIZE_LABELS[b]}
            </button>
          ))}
          {anyLight && (
            <button type="button" className="v2-word text-xs" aria-pressed={filters.light} onClick={() => setFilter('light', filters.light ? null : '1')}>With light</button>
          )}
        </div>
        {filters.category && (
          <p className="font-body text-sm text-v2-ink-muted">
            {filters.category} · <button type="button" className="v2-link" onClick={() => setFilter('category', null)}>show every category</button>
          </p>
        )}
        <p className="font-body text-sm text-v2-ink-muted" aria-live="polite">{summary}</p>
      </div>

      <ul className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-x-4 md:gap-x-10 gap-y-10">
        {works.map((a) => (
          <li key={a.id}>
            <Link to={piecePath(a)} state={{ from }} className="block group">
              {cutoutFor(a) ? (
                // The baked cut-out (A33): no white behind the piece. A small file for small tiles, the full one when the tile is large or the screen dense.
                <img
                  src={cutoutFor(a)!}
                  srcSet={`${cutoutAt(a, SMALL_CUTOUT_PX)} ${SMALL_CUTOUT_PX}w, ${cutoutFor(a)} 780w`}
                  sizes="(max-width: 768px) 50vw, 25vw"
                  alt={altFor(a)}
                  loading="lazy"
                  decoding="async"
                  className="w-full aspect-square object-contain"
                  data-cutout
                />
              ) : (
                <ArtImage publicId={a.coverImage} alt={altFor(a)} variant="tile" className="object-contain" />
              )}
              <span className="block font-body text-sm text-v2-ink mt-3 leading-snug group-hover:underline underline-offset-4">{displayTitle(a)}</span>
              {/* The series and its number on one line, the sizes on the next, so "32" never reads as a size (audit, 25 December). */}
              <span className="block v2-data text-v2-ink-muted mt-1 whitespace-nowrap overflow-hidden text-ellipsis">{metaLine(a).split(' · ')[0]}</span>
              {sizeSummary(a) && <span className="block v2-data text-v2-ink-muted">{sizeSummary(a)}</span>}
            </Link>
          </li>
        ))}
      </ul>

      {filters.available && loaded && works.length === 0 && (
        <p className="font-body text-base text-v2-ink-muted mt-6 max-w-[62ch]">
          No counted original matches these filters yet. <Link to="/commission/personal" className="v2-link">Ask Adrian</Link> what is in the studio,
          or <button type="button" className="v2-link" onClick={() => setFilter('available', null)}>see every work</button>.
        </p>
      )}
    </section>
  );
};

export default SeeAllGrid;
