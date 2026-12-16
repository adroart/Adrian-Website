import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { useCapability } from '../../foundation/useCapability';
import { useReducedMotion } from '../../foundation/useReducedMotion';
import { journey as journeyPose } from '../../three/explode';
import type { DissectionSet } from '../dissection/types';

const TakeApart3D = lazy(() => import('../../three/TakeApart3D'));

/** How much scrolling the journey takes, in screen heights. A setting. */
export const JOURNEY_SCREENS = 3.2;

/** Scroll progress through a tall section whose stage sticks: 0 as it reaches the top, 1 as it leaves. */
export function journeyProgress(top: number, height: number, viewportH: number): number {
  const run = height - viewportH;
  if (run <= 0) return top <= 0 ? 1 : 0;
  return Math.max(0, Math.min(1, -top / run));
}

/** The baked frame standing for a progress, for the tiers without the 3D scene. */
export function journeyFrame(progress: number, count: number): number {
  return Math.round(Math.max(0, Math.min(1, progress)) * (count - 1));
}

/**
 * The scroll journey (Adrian, 16 December 2026): as you scroll the piece comes
 * apart, turns, comes back together, moves onto the wall, clicks in, and the
 * wall lights up around it. One number drives it (explode.ts journey).
 *
 *   full tier: the real sheets in 3D with wood grain, on a wall.
 *   light tier: the same sequence as baked pictures, chosen by scroll.
 *   reduced motion: the last picture only, the piece lit on the wall.
 */
const TakeApartJourney: React.FC<{ set: DissectionSet; title: string; caption?: React.ReactNode }> = ({ set, title, caption }) => {
  const reduced = useReducedMotion();
  const tier = useCapability();
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  // Load the 3D scene (about 600 KB with three.js) or the baked frames only once the
  // journey is within a screen of view, so they never compete with the opening film on a phone.
  const [near, setNear] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const frames = set.baked?.journeyFrames ?? 0;
  const draw: 'model' | 'baked' | 'none' = set.model && tier === 'full' && !failed && !reduced ? 'model' : frames > 0 ? 'baked' : 'none';

  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setProgress(journeyProgress(r.top, r.height, window.innerHeight));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [reduced]);

  useEffect(() => {
    const el = ref.current;
    if (near || !el) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return undefined;
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setNear(true);
    }, { rootMargin: '100% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near, draw]);

  // Warm the baked sequence once it is in use.
  useEffect(() => {
    if (!near || draw !== 'baked' || !set.baked) return;
    for (let f = 0; f < frames; f += 1) {
      const im = new Image();
      im.src = `${set.baked.base}/journey-${String(f).padStart(2, '0')}.webp`;
    }
  }, [near, draw, frames, set.baked]);

  if (draw === 'none') return null;
  const shown = reduced ? 1 : progress;
  const pose = journeyPose(shown);
  const phase = pose.wallLight > 0.5 ? 'lit' : pose.toWall > 0.02 ? 'wall' : pose.spread > 0.02 ? 'apart' : 'whole';
  const frameSrc = set.baked ? `${set.baked.base}/journey-${String(journeyFrame(shown, frames)).padStart(2, '0')}.webp` : '';

  const stage = (
    <div className="relative w-full h-full flex items-center justify-center bg-v2-ground">
      {draw === 'model' ? (
        !near ? null : <Suspense fallback={null}>
          <TakeApart3D model={set.model!} spread={0} active={null} journey={shown} onFail={() => setFailed(true)} />
        </Suspense>
      ) : (
        <img
          src={frameSrc}
          alt=""
          loading="lazy"
          draggable={false}
          onContextMenu={(e) => e.preventDefault()}
          className="max-h-full max-w-full object-contain select-none"
          data-journey-frame={frameSrc.split('/').pop()}
        />
      )}
    </div>
  );

  return (
    <section
      ref={ref}
      aria-label={`${title}, coming apart and onto the wall`}
      data-journey={draw}
      data-journey-phase={phase}
      className="relative"
      style={reduced ? undefined : { height: `${JOURNEY_SCREENS * 100}svh` }}
    >
      <div className={reduced ? 'h-[70svh]' : 'sticky top-0 h-[100svh]'}>
        {stage}
        {caption && <div className="absolute left-0 right-0 bottom-6 flex justify-center pointer-events-none">{caption}</div>}
      </div>
    </section>
  );
};

export default TakeApartJourney;
