import React, { useRef } from 'react';
import { Link } from 'react-router-dom';

import { CHAPTERS, MAKING_PATH, makingFor, type StationMedia } from '../../../data/v2/making';
import type { Artwork } from '../../../types';

export interface PieceFeature {
  key: string;
  name: string;
  film: StationMedia;
  /** Where the thumbnail leads: the act on the piece's own making page. */
  to: string;
}

/**
 * What sets this piece apart, as small moving thumbnails (Adrian, 16 December
 * 2026, H14: "the left side kind of shows what the art piece features like how
 * it's made as one of the things... gemstones, airbrushing, LEDs, all these
 * different aspects can just be small little thumbnails, but they can be
 * videos eventually"). Only acts this piece's material line names, and only
 * where studio footage exists. Each opens that act in the making, his process.
 * LEDs and projection mapping join when their footage does.
 */
export function featuresOf(work: Artwork): PieceFeature[] {
  // The making is one page, his process, not a page of this piece (P33).
  const making = MAKING_PATH;
  const out: PieceFeature[] = [{ key: 'made', name: 'How it is made', film: CHAPTERS.cutting, to: making }];
  for (const e of makingFor(work)) {
    if (e.key === 'painting') out.push({ key: e.key, name: 'Airbrushed by hand', film: CHAPTERS.painting, to: `${making}#painting` });
    if (e.key === 'crystals') out.push({ key: 'crystals', name: 'Crystals', film: CHAPTERS.crystals, to: `${making}#crystals` });
    if (e.key === 'assembling') out.push({ key: 'gluing', name: 'Layers set by hand', film: CHAPTERS.gluing, to: `${making}#assembling` });
  }
  return out;
}

const Thumb: React.FC<{ f: PieceFeature }> = ({ f }) => {
  const video = useRef<HTMLVideoElement>(null);
  const play = () => { void video.current?.play().catch(() => undefined); };
  const stop = () => { video.current?.pause(); };
  return (
    <li>
      <Link to={f.to} className="v2-feature group" data-feature={f.key} onMouseEnter={play} onMouseLeave={stop} onFocus={play} onBlur={stop}>
        <span className="v2-feature-frame">
          <video ref={video} muted loop playsInline preload="none" poster={f.film.poster} aria-hidden="true" className="absolute inset-0 w-full h-full object-cover">
            <source src={f.film.src} type="video/mp4" />
          </video>
        </span>
        <span className="v2-feature-name">{f.name}</span>
      </Link>
    </li>
  );
};

const PieceFeatures: React.FC<{ work: Artwork; className?: string }> = ({ work, className = '' }) => (
  <ul aria-label="What sets it apart" className={`v2-features ${className}`} data-piece-features>
    {featuresOf(work).map((f) => <Thumb key={f.key} f={f} />)}
  </ul>
);

export default PieceFeatures;
