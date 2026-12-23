import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { useGlobeLights } from '../foundation/globe/GlobeCanvas';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { atlasLightPath } from '../foundation/v2Paths';
import { placeWords } from '../piece/PieceOnGlobe';
import { displayTitle } from '../workDisplay';

/**
 * Where the made piece goes (Adrian, 23 December 2026: the way to the Atlas "should kind of tell the story of the
 * atlas where it lives the resonance connections and start to zoom out to it having a home there and a star there").
 * After the wall the view keeps pulling back: the piece grows small, becomes one light, and settles toward the
 * horizon of the world that follows it on the page, where its own light faces the reader. The first line is
 * proposed; the other two are his own words (canon/why/atlas-record.md).
 */
export const HOME_LINES = [
  { words: 'Every piece has a place on the Atlas from the day it is made.', his: false },
  { words: 'My creations bring people together.', his: true },
  { words: 'The art is not the point. The connection between people is the point.', his: true },
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

const MakingHome: React.FC<{ art: Artwork; picture: string }> = ({ art, picture }) => {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [p, setP] = useState(0);
  const lights = useGlobeLights({ id: art.id, title: displayTitle(art) });
  const at = lights.lights[lights.focus];

  useEffect(() => {
    if (reduced) { setP(1); return; }
    let raf = 0;
    const measure = () => {
      raf = 0;
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const next = clamp01(-r.top / Math.max(1, r.height - window.innerHeight));
      setP((prev) => (Math.abs(prev - next) < 0.002 ? prev : next));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [reduced]);

  const away = smooth(clamp01(p / 0.8));
  const star = smooth(clamp01((p - 0.45) / 0.3));
  const style = { '--v2-away': away.toFixed(4), '--v2-star': star.toFixed(4) } as React.CSSProperties;

  return (
    <section ref={ref} className="v2-making-home" aria-label={`Where ${displayTitle(art)} lives on the Atlas`} data-making-home style={style}>
      <div className="v2-making-home-stage">
        <div className="v2-making-home-words">
          {HOME_LINES.map((line, i) => (
            <p
              key={line.words}
              className="font-display text-2xl md:text-3xl leading-snug text-v2-title"
              data-home-line={i}
              style={reduced ? undefined : { opacity: smooth(clamp01((p - 0.08 - i * 0.22) / 0.14)) }}
            >
              {line.words}
            </p>
          ))}
          <p className="v2-caps text-sm text-v2-ink-muted" data-home-place style={reduced ? undefined : { opacity: star }}>
            {displayTitle(art)} · {placeWords(at?.kind, at?.label)}
          </p>
          <Link to={atlasLightPath(art.id)} className="v2-first-way v2-first-way-main" data-home-atlas style={reduced ? undefined : { opacity: star }}>See its light on the Atlas</Link>
        </div>
        <div className="v2-making-home-piece" aria-hidden="true">
          <img src={picture} alt="" />
          <span className="v2-making-home-star" />
        </div>
      </div>
    </section>
  );
};

export default MakingHome;
