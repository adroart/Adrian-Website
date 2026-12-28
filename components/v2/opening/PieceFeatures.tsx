import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { CHAPTERS, makingFor, SKETCH_WORK, type StationMedia } from '../../../data/v2/making';
import { OPENING_MAKING } from '../../../data/v2/openingWords';
import type { Artwork } from '../../../types';
import { useReducedMotion } from '../foundation/useReducedMotion';

export interface PieceFeature {
  key: string;
  name: string;
  /** A few words beside the name: what the step is done with. */
  note?: string;
  /** Studio footage of the step. A step without footage is a row of words and shows no picture. */
  film?: StationMedia;
  /** Where the row leads: that step of the making. */
  to: string;
}

/** The one making (P35): his process, always told on Creation Unfolding at /making. */
export const MAKING_DOOR = '/making';

/** The steps with studio footage, in the order he works, and what each is called. */
const STEP_NAMES: Record<string, string> = {
  cutting: 'Cut',
  engraving: 'Engraved',
  painting: 'Airbrushed',
  assembling: 'Layered',
  crystals: 'Crystals set',
  finished: 'Finished',
};

/** The steps /making tells (always on Creation Unfolding): a row only links to a step that is there. */
const ON_MAKING = new Set<string>(makingFor(FULL_ARCHIVE.find((a) => a.id === SKETCH_WORK) ?? { material: '', category: '' }).map((e) => e.key));
const door = (key: string) => (ON_MAKING.has(key) ? `${MAKING_DOOR}#${key}` : MAKING_DOOR);

/** The steps a piece's own material line names, where studio footage exists, in his order (piece pages and other callers). */
export function featuresOf(work: Artwork): PieceFeature[] {
  return makingFor(work)
    .filter((e) => e.film && STEP_NAMES[e.key] && ON_MAKING.has(e.key))
    .map((e) => ({ key: e.key, name: STEP_NAMES[e.key], film: e.film!, to: `${MAKING_DOOR}#${e.key}` }));
}

/**
 * The opening's five steps, fixed, in Adrian's order (28 December 2026): drawn with his
 * hands, designed on the computer, cut, painted by airbrush, crystals. The panel exists
 * because "a lot of people think what I do could be AI generated, it's not physical,
 * it's not real". There is no footage yet of the designing or the drawing, so those
 * two are rows of words and show no picture: nothing here is invented.
 */
export const OPENING_STEPS: PieceFeature[] = [
  { key: 'drawn', ...OPENING_MAKING.steps.drawn, to: door('sketch') },
  { key: 'designed', ...OPENING_MAKING.steps.designed, to: MAKING_DOOR },
  { key: 'cutting', ...OPENING_MAKING.steps.cutting, film: CHAPTERS.cutting, to: door('cutting') },
  { key: 'painting', ...OPENING_MAKING.steps.painting, film: CHAPTERS.painting, to: door('painting') },
  { key: 'crystals', ...OPENING_MAKING.steps.crystals, film: CHAPTERS.crystals, to: door('crystals') },
];

/** How long each clip holds the picture before the next step takes it. */
const HOLD_MS = 6500;

/**
 * How it is made, as a small museum process panel: one moving picture of the studio
 * (the hand, the tool, the material) at a size that reads, and under it the steps in
 * order as a list. The picture walks through the steps that have footage; pointing at
 * a step shows its clip. Every row opens that step of the making.
 *
 * steps: a fixed list (the opening passes OPENING_STEPS); without it, the steps the
 * piece's own material line names. autoPlay: the picture plays and moves on by itself.
 */
const PieceFeatures: React.FC<{ work: Artwork; steps?: PieceFeature[]; className?: string; autoPlay?: boolean }> = ({ work, steps, className = '', autoPlay = false }) => {
  const reduced = useReducedMotion();
  const list = steps ?? featuresOf(work);
  const filmed = list.filter((s) => s.film);
  const [active, setActive] = useState(filmed[0]?.key ?? '');
  const [held, setHeld] = useState(false);
  const [seen, setSeen] = useState(false);
  const root = useRef<HTMLElement>(null);
  const videos = useRef<Record<string, HTMLVideoElement | null>>({});
  const moving = autoPlay && !reduced;

  // Only play while the panel is on screen.
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // One clip plays at a time: the step being shown.
  useEffect(() => {
    for (const [key, video] of Object.entries(videos.current)) {
      if (!video) continue;
      if (key === active && seen && (moving || held)) {
        // Short clips play slower, once, and rest on their last frame (05:52: a clip
        // under a second looping for six seconds flashes).
        if (video.ended) video.currentTime = 0;
        video.playbackRate = Number.isFinite(video.duration) && video.duration < 2 ? 0.5 : 1;
        void video.play().catch(() => undefined);
      } else {
        video.pause();
        video.currentTime = 0;
      }
    }
  }, [active, seen, moving, held]);

  // The picture moves on to the next filmed step, unless someone is pointing at one.
  useEffect(() => {
    if (!moving || held || !seen || filmed.length < 2) return undefined;
    const t = window.setTimeout(() => {
      const i = filmed.findIndex((s) => s.key === active);
      setActive(filmed[(i + 1) % filmed.length].key);
    }, HOLD_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moving, held, seen, active, filmed.length]);

  const show = (s: PieceFeature) => { if (s.film) { setActive(s.key); setHeld(true); } };
  const release = () => setHeld(false);
  const shown = filmed.find((s) => s.key === active);

  return (
    <nav ref={root} aria-label={OPENING_MAKING.title} className={`v2-made ${className}`} data-piece-features>
      <p className="v2-plate-head" data-forming-clear>{OPENING_MAKING.title}</p>
      {filmed.length > 0 && (
        <div className="v2-made-film" aria-hidden="true">
          {filmed.map((s) => (
            <video
              key={s.key}
              ref={(el) => { videos.current[s.key] = el; }}
              muted
              playsInline
              preload={autoPlay ? 'metadata' : 'none'}
              poster={s.film!.poster}
              data-on={s.key === active ? '' : undefined}
            >
              <source src={s.film!.src} type="video/mp4" />
            </video>
          ))}
        </div>
      )}
      {shown && <p className="v2-made-caption" data-making-caption data-forming-clear>{shown.film!.label}</p>}
      <ol className="v2-made-steps">
        {list.map((s, i) => (
          <li key={s.key}>
            <Link
              to={s.to}
              className="v2-made-step"
              data-forming-clear
              data-feature={s.key}
              data-on={s.key === active ? '' : undefined}
              onMouseEnter={() => show(s)}
              onMouseLeave={release}
              onFocus={() => show(s)}
              onBlur={release}
            >
              <span className="v2-made-n">{String(i + 1).padStart(2, '0')}</span>
              <span className="v2-made-name">{s.name}</span>
              {s.note && <span className="v2-made-note">{s.note}</span>}
            </Link>
          </li>
        ))}
      </ol>
      <Link to={MAKING_DOOR} className="v2-plate-go" data-feature="made" data-forming-clear>
        {OPENING_MAKING.go} <span aria-hidden="true">→</span>
      </Link>
    </nav>
  );
};

export default PieceFeatures;
