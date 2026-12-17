import React, { useRef } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { makingFor, SKETCH_WORK, type StationMedia } from '../../../data/v2/making';
import type { Artwork } from '../../../types';

export interface PieceFeature {
  key: string;
  name: string;
  film: StationMedia;
  /** Where the thumbnail leads: that step of the making. */
  to: string;
}

/** The one making (P33): his process, always told on Creation Unfolding at /making. */
export const MAKING_DOOR = '/making';

/** The steps with studio footage, in the order he works, and what each thumbnail is called. */
const STEP_NAMES: Record<string, string> = {
  cutting: 'Cut',
  engraving: 'Engraved',
  painting: 'Airbrushed',
  assembling: 'Layered',
  crystals: 'Crystals set',
  finished: 'Finished',
};

/**
 * How it is made, as small moving thumbnails that walk through the process
 * (Adrian, 16 December 2026, H14 and R24: "the how it's made should be a link
 * that could lead you somewhere as well as some thumbnails on the left side
 * that depict the process"). Only the steps this piece's material line names
 * (makingFor) and only where studio footage exists, in his order. Each opens
 * that step of the making.
 */
/** The steps /making tells (always on Creation Unfolding): a thumbnail only links to a step that is there. */
const ON_MAKING = new Set(makingFor(FULL_ARCHIVE.find((a) => a.id === SKETCH_WORK) ?? { material: '', category: '' }).map((e) => e.key));

export function featuresOf(work: Artwork): PieceFeature[] {
  return makingFor(work)
    .filter((e) => e.film && STEP_NAMES[e.key] && ON_MAKING.has(e.key))
    .map((e) => ({ key: e.key, name: STEP_NAMES[e.key], film: e.film!, to: `${MAKING_DOOR}#${e.key}` }));
}

const Thumb: React.FC<{ f: PieceFeature; n: number; autoPlay?: boolean }> = ({ f, n, autoPlay = false }) => {
  const video = useRef<HTMLVideoElement>(null);
  const play = () => { void video.current?.play().catch(() => undefined); };
  const stop = () => { video.current?.pause(); };
  return (
    <li>
      <Link to={f.to} className="v2-feature group" data-feature={f.key} onMouseEnter={play} onMouseLeave={stop} onFocus={play} onBlur={stop}>
        <span className="v2-feature-frame">
          <video ref={video} muted loop playsInline autoPlay={autoPlay} preload={autoPlay ? 'metadata' : 'none'} poster={f.film.poster} aria-hidden="true" className="absolute inset-0 w-full h-full object-cover">
            <source src={f.film.src} type="video/mp4" />
          </video>
        </span>
        <span className="v2-feature-name"><span className="v2-feature-n">{n}</span>{f.name}</span>
      </Link>
    </li>
  );
};

/** autoPlay: the clips play on their own (the framed looks beside the piece, where they are part of the wall). */
const PieceFeatures: React.FC<{ work: Artwork; className?: string; autoPlay?: boolean }> = ({ work, className = '', autoPlay = false }) => (
  <nav aria-label="How it is made" className={`v2-process ${className}`} data-piece-features data-forming-clear>
    <Link to={MAKING_DOOR} className="v2-process-door" data-feature="made">
      <span className="v2-process-title">How it is made</span>
      <span className="v2-process-go" aria-hidden="true">→</span>
    </Link>
    <ol className="v2-features">
      {featuresOf(work).map((f, i) => <Thumb key={f.key} f={f} n={i + 1} autoPlay={autoPlay} />)}
    </ol>
  </nav>
);

export default PieceFeatures;
