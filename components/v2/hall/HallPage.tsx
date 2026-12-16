import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, useParams } from 'react-router-dom';

import {
  BUILT_SPACES,
  DEFAULT_HALL,
  HALL_LINES,
  HALL_NAMES,
  hangHalls,
  isHallId,
  openHalls,
  PROPOSED_WORK_IDS,
  type HallId,
} from '../../../data/v2/halls';
import { experienceFor, physicalFor } from '../../../data/v2/experience';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { sizesOf } from '../../../utils/originals';
import { pieceSlug as pieceSlugOf, piecePath } from '../../../utils/pieceSlug';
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

type Hung = { art: (typeof FULL_ARCHIVE)[number]; size: string; sizes: string[]; physical: NonNullable<ReturnType<typeof physicalFor>> };

/** Every proposed work at its largest size, split into the halls. */
function hangAll(): { byId: Map<string, Hung>; halls: Record<HallId, string[]> } {
  const byId = new Map<string, Hung>();
  for (const id of PROPOSED_WORK_IDS) {
    const art = FULL_ARCHIVE.find((a) => a.id === id);
    if (!art) continue;
    const sizes = sizesOf(art);
    const size = sizes.at(-1)!;
    const physical = physicalFor(art, size);
    if (physical) byId.set(id, { art, size, sizes, physical });
  }
  const halls = hangHalls([...byId.values()].map(({ art, physical }) => ({
    id: art.id,
    cm: Math.max(physical.widthCm, physical.heightCm),
    lit: !!experienceFor(art.id)?.light?.moods.lit,
  })));
  return { byId, halls };
}

/**
 * Spaces (spaces.md section 6), phase 1: the strip version of each hall, the
 * same works at their relative sizes along one drawn wall, walked with Forward
 * and Back, a sideways swipe or the arrow keys. Every stop is a real link, so a
 * hall is also a list. The plan shows where you stand. The switch CABINET ·
 * HALL · NAVE · DARK ROOM names only halls that have works. `/gallery` opens on
 * the Hall. The walk-in modelled halls are phase 2.
 */
const HallPage: React.FC = () => {
  const { hall: param } = useParams<{ hall?: string }>();
  const { byId, halls } = React.useMemo(hangAll, []);
  const open = openHalls(halls);
  const hallId: HallId | null = param === undefined ? DEFAULT_HALL : isHallId(param) ? param : null;
  const { originals, loaded } = useOriginals();
  const stripRef = useRef<HTMLDivElement>(null);
  const stopRefs = useRef<Array<HTMLElement | null>>([]);
  const [current, setCurrent] = useState(0);
  const [pxPerCm, setPxPerCm] = useState(1.6);

  useMetaTags({
    title: hallId && hallId !== DEFAULT_HALL ? `${HALL_NAMES[hallId]} · Spaces` : 'Spaces',
    description: 'Walk past the works of Adrian Rasmussen at their relative sizes, one after another, in a quiet modelled hall.',
  });

  useEffect(() => {
    const measure = () => setPxPerCm(Math.min(2.2, Math.max(1.2, (window.innerHeight * 0.5) / WALL_H_CM)));
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const works = (hallId ? halls[hallId] : []).map((id) => byId.get(id)!);
  const stops = works.length + 1; // the last stop is the globe

  // A step by Forward, Back or an arrow key scrolls smoothly; until it settles,
  // the scroll does not decide where you stand.
  const steppedAt = useRef(0);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return undefined;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (Date.now() - steppedAt.current < 900) return;
        const mid = strip.getBoundingClientRect().left + strip.clientWidth / 2;
        let best = 0;
        let bestD = Infinity;
        stopRefs.current.forEach((el, i) => {
          if (!el) return;
          const r = el.getBoundingClientRect();
          const d = Math.abs(r.left + r.width / 2 - mid);
          if (d < bestD) { bestD = d; best = i; }
        });
        setCurrent(best);
      });
    };
    strip.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      strip.removeEventListener('scroll', onScroll);
    };
  }, [stops]);

  const go = (i: number) => {
    const n = Math.max(0, Math.min(stops - 1, i));
    steppedAt.current = Date.now();
    stopRefs.current[n]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    setCurrent(n);
  };

  const wallH = WALL_H_CM * pxPerCm;

  // A hall that does not exist, or has no works yet, returns to /gallery.
  if (!hallId || !open.includes(hallId)) return <Navigate to="/gallery" replace />;

  // The work you last faced: the current stop, or the last work when you stand at the globe.
  const faced = works[Math.min(current, works.length - 1)];

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1); }
  };

  return (
    <div data-v2="hall" data-hall={hallId}>
      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-8 pb-6 flex flex-col gap-3">
        <h1 className="v2-caps text-2xl md:text-3xl text-v2-ink">Spaces</h1>
        {open.length > 1 && (
          <nav aria-label="Halls" className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {open.map((id, i) => (
              <React.Fragment key={id}>
                {i > 0 && <span aria-hidden="true" className="text-v2-line-strong">·</span>}
                <NavLink
                  to={id === DEFAULT_HALL ? '/gallery' : `/gallery/${id}`}
                  end
                  className="v2-word text-sm inline-flex items-center"
                >
                  {HALL_NAMES[id]}
                </NavLink>
              </React.Fragment>
            ))}
          </nav>
        )}
        <p className="font-body text-lg text-v2-ink-muted">Walk in.</p>
        <p className="font-body text-sm text-v2-ink-muted">{HALL_LINES[hallId]}</p>
        <HonestLabel kind="modelled">a drawn wall · works at their relative sizes</HonestLabel>
      </div>

      <div
        ref={stripRef}
        className="flex overflow-x-auto snap-x snap-mandatory bg-v2-raised border-y border-v2-line"
        tabIndex={0}
        role="region"
        aria-label={`The ${HALL_NAMES[hallId]}, one work at a time. Left and right arrow keys step between works.`}
        onKeyDown={onKeyDown}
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
        <svg viewBox={`0 0 ${stops * 30 + 10} 24`} className="w-full max-w-md h-8" role="group" aria-label={`The plan of the ${HALL_NAMES[hallId]}`}>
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
        <p className="font-body text-sm">
          <Link to={`/room/${pieceSlugOf(faced.art)}`} className="v2-link">View in your room</Link>
          {BUILT_SPACES.length > 0 && <> · <Link to="/gallery/built" className="v2-link">Built spaces</Link></>}
        </p>
        <Placeholder
          items={['C04']}
          what="Adrian chooses up to twelve works and their order, and says yes or no to the split: small works in the Cabinet, large works in the Nave, light works in the Dark Room. Then the walk-in halls, on a rail, in one modelled set."
          size="min-h-28"
        />
      </div>
      <GlobeFoot />
    </div>
  );
};

export default HallPage;
