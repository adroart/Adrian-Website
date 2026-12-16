import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import GlobeCanvas, { useGlobeLights, type GlobeHandle } from '../foundation/globe/GlobeCanvas';
import HonestLabel from '../foundation/HonestLabel';
import { useReducedMotion } from '../foundation/useReducedMotion';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ramp = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));

/** Where the reveal starts on the pull back's own scale: the planet close, this light in front. */
export const REVEAL_FROM = 0.42;

/**
 * Ruling P23 (Adrian, 16 December 2026, on Metamorphosis): "As you scroll
 * down... the globe reveals that it's an atlas." The planet the piece stands
 * on is the same world as the Atlas. Scrolling past the piece pulls the view
 * back from this piece's light until every work is a light and the grid lines
 * join them. It reuses the opening's pull back (renderer mode `pullback`),
 * started part way, so the piece is not shown twice. With reduced motion it is
 * the whole globe, still.
 */
const AtlasReveal: React.FC<{ work: { id: string; title: string } }> = ({ work }) => {
  const reduced = useReducedMotion();
  const globe = useGlobeLights(work);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const after = useRef<HTMLDivElement>(null);
  const handle = useRef<GlobeHandle | null>(null);

  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    const apply = () => {
      raf = 0;
      const s = section.current;
      const st = stage.current;
      if (!s || !st) return;
      const travel = s.offsetHeight - st.offsetHeight;
      const stickyTop = parseFloat(getComputedStyle(st).top) || 0;
      const progress = travel > 0 ? clamp01((stickyTop - s.getBoundingClientRect().top) / travel) : 0;
      if (after.current) {
        after.current.style.opacity = String(ramp(progress, 0.7, 0.95));
        after.current.style.visibility = progress > 0.65 ? 'visible' : 'hidden';
      }
      s.dataset.progress = progress.toFixed(2);
      handle.current?.setProgress(REVEAL_FROM + (1 - REVEAL_FROM) * progress);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reduced]);

  const ending = (
    <>
      <h2 id="reveal-heading" className="v2-heading">The Atlas</h2>
      <p className="font-body text-base md:text-lg text-v2-ink max-w-[40ch]">Every work is a light on the globe, and the grid lines join them.</p>
      <Link to={`/atlas?light=${encodeURIComponent(work.id)}`} className="v2-link font-body text-sm" data-reveal-link>Find this piece on the Atlas</Link>
    </>
  );
  const sample = globe.sample && <HonestLabel kind="placeholder">Sample lights on the preview, not real placements</HonestLabel>;

  if (reduced) {
    return (
      <section aria-labelledby="reveal-heading" className="max-w-7xl mx-auto px-5 md:px-8 pt-8 pb-16" data-atlas-reveal="still">
        <GlobeCanvas mode="pullback" work={work} className="v2-still-globe" ref={(h) => { if (h) h.setProgress(1); }} />
        <div className="mt-6 flex flex-col items-center text-center gap-3">{ending}{sample}</div>
      </section>
    );
  }

  return (
    <section ref={section} aria-labelledby="reveal-heading" className="v2-reveal" data-atlas-reveal="scroll">
      <div ref={stage} className="v2-pullback-stage">
        <div className="absolute inset-0">
          <GlobeCanvas ref={handle} mode="pullback" work={work} className="v2-globe-fill" />
        </div>
        {/* The sample label stays readable the whole way, never hidden with the ending. */}
        {sample && <div className="absolute inset-x-0 top-6 px-5 text-center">{sample}</div>}
        <div ref={after} className="absolute inset-x-0 bottom-6 md:bottom-10 px-5 flex flex-col items-center text-center gap-2 invisible opacity-0" data-reveal-ending>
          {ending}
        </div>
      </div>
    </section>
  );
};

export default AtlasReveal;
