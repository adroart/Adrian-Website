import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { FIRST_HALL } from '../../../data/v2/halls';
import { physicalFor } from '../../../data/v2/experience';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { sizesOf } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import Globe from '../foundation/Globe';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';
import Placeholder from '../foundation/Placeholder';
import StatusLine from '../foundation/StatusLine';
import { altFor, displayTitle } from '../workDisplay';

const WALL_H_CM = 260;
const HANG_CENTRE_CM = 150;
const SPACE_CM = 140;
const FIGURE_CM = 178;

/**
 * The Hall (spaces.md section 6), phase 1: the strip version, the same works at
 * their relative sizes along one drawn wall, walked with Forward and Back or a
 * sideways swipe. Every stop is a real link, so the hall is also a list. The
 * plan shows where you stand. The walk-in 3D hall is phase 2.
 */
const HallPage: React.FC = () => {
  const { originals, loaded } = useOriginals();
  const stripRef = useRef<HTMLDivElement>(null);
  const stopRefs = useRef<Array<HTMLElement | null>>([]);
  const [current, setCurrent] = useState(0);
  const [pxPerCm, setPxPerCm] = useState(1.6);

  useMetaTags({
    title: 'The Hall',
    description: 'Walk past the works of Adrian Rasmussen at their relative sizes, one after another, as in a quiet gallery.',
  });

  useEffect(() => {
    const measure = () => setPxPerCm(Math.min(2.2, Math.max(1.2, (window.innerHeight * 0.5) / WALL_H_CM)));
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const works = FIRST_HALL.workIds
    .map((id) => FULL_ARCHIVE.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => !!a)
    .map((art) => {
      const sizes = sizesOf(art);
      const size = sizes.at(-1)!;
      return { art, size, sizes, physical: physicalFor(art, size) };
    })
    .filter((w) => w.physical);
  const stops = works.length + 1; // the last stop is the globe

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setCurrent(Number((e.target as HTMLElement).dataset.stop));
        }
      },
      { root: strip, threshold: 0.6 },
    );
    stopRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [stops]);

  const go = (i: number) => {
    const n = Math.max(0, Math.min(stops - 1, i));
    stopRefs.current[n]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    setCurrent(n);
  };

  const wallH = WALL_H_CM * pxPerCm;

  return (
    <div data-v2="hall">
      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-8 pb-6 flex flex-col gap-2">
        <h1 className="v2-caps text-2xl md:text-3xl text-v2-ink">The Hall</h1>
        <p className="font-body text-lg text-v2-ink-muted">Walk in.</p>
        <HonestLabel>Virtual hall · a drawn wall · works at their relative sizes</HonestLabel>
      </div>

      <div
        ref={stripRef}
        className="flex overflow-x-auto snap-x snap-mandatory bg-v2-raised border-y border-v2-line"
        tabIndex={0}
        role="region"
        aria-label="The hall, one work at a time"
      >
        <div className="shrink-0 w-[10vw]" aria-hidden="true" />
        {works.map(({ art, size, sizes, physical }, i) => (
          <figure
            key={art.id}
            ref={(el) => { stopRefs.current[i] = el; }}
            data-stop={i}
            className="snap-center shrink-0 flex flex-col items-center"
            style={{ paddingInline: (SPACE_CM / 2) * pxPerCm }}
          >
            <div className="relative" style={{ height: wallH, width: Math.max(physical!.widthCm * pxPerCm, i === 0 ? 60 : 0) + (i === 0 ? 30 : 0) }}>
              {i === 0 && (
                <div className="absolute bottom-0 left-0 w-px bg-v2-ink-muted" style={{ height: FIGURE_CM * pxPerCm }} title="178 cm" aria-hidden="true" />
              )}
              <Link
                to={piecePath(art)}
                className="absolute"
                style={{
                  width: physical!.widthCm * pxPerCm,
                  height: physical!.heightCm * pxPerCm,
                  right: 0,
                  bottom: (HANG_CENTRE_CM - physical!.heightCm / 2) * pxPerCm,
                }}
                aria-label={`Open this piece, ${displayTitle(art)}`}
              >
                <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="product" className="object-contain" />
              </Link>
            </div>
            <figcaption className="py-5 text-center flex flex-col gap-1 max-w-56">
              <span className="font-body text-sm text-v2-ink">{displayTitle(art)}</span>
              <span className="v2-data text-v2-ink-muted">{size === 'one size' ? `${physical!.widthCm} cm` : size}</span>
              <span className="font-body text-xs text-v2-ink-muted">
                <StatusLine art={art} size={size} originals={originals} loaded={loaded} prefix={sizes.length > 1 ? `${size} · ` : ''} />
              </span>
              <Link to={piecePath(art)} className="v2-link font-body text-sm">Open this piece</Link>
            </figcaption>
          </figure>
        ))}
        <figure
          ref={(el) => { stopRefs.current[works.length] = el; }}
          data-stop={works.length}
          className="snap-center shrink-0 flex flex-col items-center justify-center px-16"
          style={{ height: wallH + 120 }}
        >
          <Globe lights={[]} size={Math.min(260, wallH * 0.8)} title="The end wall: the globe" />
          <Link to="/atlas" className="v2-caps text-xs text-v2-brass mt-4">Explore the Atlas</Link>
        </figure>
        <div className="shrink-0 w-[10vw]" aria-hidden="true" />
      </div>

      <div className="max-w-7xl mx-auto px-5 md:px-8 py-6 flex flex-col gap-6">
        <div className="flex items-center gap-6">
          <button type="button" className="v2-word text-sm" onClick={() => go(current - 1)} disabled={current === 0}>Back</button>
          <button type="button" className="v2-word text-sm" onClick={() => go(current + 1)} disabled={current === stops - 1}>Forward</button>
          <span className="v2-data text-v2-ink-muted">{current + 1} of {stops}</span>
        </div>
        <svg viewBox={`0 0 ${stops * 30 + 10} 24`} className="w-full max-w-md h-8" role="group" aria-label="The plan of the hall">
          <line x1={5} x2={stops * 30 + 5} y1={12} y2={12} style={{ stroke: 'var(--color-v2-line-strong)' }} strokeWidth={1} />
          {Array.from({ length: stops }, (_, i) => (
            <circle
              key={i}
              cx={20 + i * 30}
              cy={12}
              r={i === current ? 5 : 3}
              style={{ fill: i === current ? 'var(--color-v2-brass)' : 'var(--color-v2-ink-muted)', cursor: 'pointer' }}
              onClick={() => go(i)}
              data-plan-stop={i}
            >
              <title>{i < works.length ? displayTitle(works[i].art) : 'The globe'}</title>
            </circle>
          ))}
        </svg>
        <Placeholder
          items={['C04']}
          what="Adrian chooses up to twelve works for the first hall and the order he would hang them. Then the walk-in hall, on a rail, in 3D."
          size="min-h-28"
        />
      </div>
      <GlobeFoot />
    </div>
  );
};

export default HallPage;
