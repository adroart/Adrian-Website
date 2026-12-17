import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import { featuresOf, MAKING_DOOR } from './PieceFeatures';

/**
 * Adrian 17 Dec, look "living": no frames. Beside the piece hang two tall moving
 * pictures. On the left the making plays, one step after another, with the steps
 * as its small plaque beneath. On the right a close look at the piece itself (a
 * crop of the existing photograph, never stretched) changes with each line, and
 * the words sit on a plaque beneath it, never over the art.
 */

/** Where each close look rests on the photograph (the point it enlarges about, x% y%), one per line. */
const LOOKS = ['50% 12%', '50% 46%', '18% 52%'];

export const LivingLeft: React.FC<{ work: Artwork }> = ({ work }) => {
  const steps = featuresOf(work);
  const [on, setOn] = useState(0);
  useEffect(() => {
    if (steps.length < 2) return undefined;
    const t = window.setInterval(() => setOn((n) => (n + 1) % steps.length), 4200);
    return () => window.clearInterval(t);
  }, [steps.length]);
  return (
    <nav aria-label="How it is made" className="v2-living" data-piece-features data-forming-clear>
      <Link to={MAKING_DOOR} className="v2-living-picture" data-feature="made" aria-label="How it is made">
        {steps.map((f, i) => (
          <video key={f.key} muted loop playsInline autoPlay preload="metadata" poster={f.film.poster} aria-hidden="true" className="v2-living-layer" data-on={i === on || undefined}>
            <source src={f.film.src} type="video/mp4" />
          </video>
        ))}
      </Link>
      <div className="v2-living-plaque">
        <Link to={MAKING_DOOR} className="v2-living-title">How it is made <span aria-hidden="true">→</span></Link>
        <ol className="v2-living-steps">
          {steps.map((f, i) => (
            <li key={f.key}>
              <Link to={f.to} data-feature={f.key} data-on={i === on || undefined} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)}>
                <span className="v2-feature-n">{i + 1}</span>{f.name}
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
};

export const LivingRight: React.FC<{ work: Artwork; lines: string[]; invite: string }> = ({ work, lines, invite }) => (
  <div className="v2-living v2-opening-enter" data-opening-enter>
    <Link to={piecePath(work)} className="v2-living-picture" aria-label={invite}>
      {lines.map((line, i) => (
        <span key={line} className="v2-living-layer v2-living-look" style={{ '--i': i, '--o': LOOKS[i % LOOKS.length] } as React.CSSProperties} aria-hidden="true">
          <ArtImage publicId={work.coverImage} alt="" variant="gallery" className="w-full h-full object-cover" />
        </span>
      ))}
    </Link>
    <div className="v2-living-plaque" data-invocation>
      <div className="v2-living-words">
        {lines.map((line, i) => (
          <p key={line} className="v2-living-line font-body text-lg" style={{ '--i': i } as React.CSSProperties}>{line}</p>
        ))}
      </div>
      <Link to={piecePath(work)} className="v2-link font-body">{invite} <span aria-hidden="true">→</span></Link>
    </div>
  </div>
);
