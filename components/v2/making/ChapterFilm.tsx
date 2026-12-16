import React, { useEffect, useRef } from 'react';

import type { StationMedia } from '../../../data/v2/making';
import { useReducedMotion } from '../foundation/useReducedMotion';

/**
 * One chapter of the studio film: a short, silent piece of real footage that
 * plays while it is in view and rests when it is not. With reduced motion it
 * is its still frame, with controls for anyone who wants to play it (`plain`
 * leaves the controls off, for a film that sits inside a link).
 */
const ChapterFilm: React.FC<{ film: StationMedia; className?: string; plain?: boolean }> = ({ film, className = '', plain = false }) => {
  const ref = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void el.play().catch(() => undefined);
      else el.pause();
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [reduced, film.src]);

  return (
    <video
      ref={ref}
      key={film.src}
      className={className}
      muted
      loop
      playsInline
      controls={reduced && !plain}
      preload="metadata"
      poster={film.poster}
      aria-label={film.label}
      data-chapter-film={film.src}
    >
      <source src={film.src} type="video/mp4" />
    </video>
  );
};

export default ChapterFilm;
