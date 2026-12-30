import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import GlobeCanvas, { useGlobeLights, type GlobeHandle } from '../foundation/globe/GlobeCanvas';
import GlobeZoom from '../foundation/globe/GlobeZoom';
import HonestLabel from '../foundation/HonestLabel';
import { img } from '../../../utils/media';
import { cutoutAt } from '../../../data/v2/cutouts';
import { useReducedMotion } from '../foundation/useReducedMotion';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ramp = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));

/** Where the planet is on the pull back's own scale until it zooms out: close, this light in front. */
export const REVEAL_FROM = 0.42;
/** How far through the held scroll the zoom out begins: once the art has shrunk into its light. */
export const ZOOM_FROM = 0.42;

/**
 * The order of the scroll (A40, Adrian, 16 December 2026: "it should start
 * bringing the planet in as it's scrolling in", "just dont zoom out untill").
 * `rise` is how far the section has come up the screen, `progress` how far it
 * has been scrolled once it holds. First the planet rises and turns into place
 * without zooming; then it holds while the art shrinks (PieceFollower.tsx);
 * only then does it pull back, turning gently on.
 */
export function revealView(rise: number, progress: number): { pull: number; arrive: number } {
  const out = ramp(progress, ZOOM_FROM, 1);
  return { pull: REVEAL_FROM + (1 - REVEAL_FROM) * out, arrive: clamp01(rise) + out };
}

/**
 * Ruling P23 (Adrian, 16 December 2026, on Metamorphosis): "As you scroll
 * down... the globe reveals that it's an atlas." The planet the piece stands
 * on is the same world as the Atlas. It rises and turns as the section comes up
 * the screen, then the view pulls back from this piece's light until every work
 * is a light and the grid lines join them. It reuses the opening's pull back (renderer mode `pullback`),
 * started part way, so the piece is not shown twice. With reduced motion it is
 * the whole globe, still.
 */
export interface RelatedPiece {
  id: string;
  title: string;
  coverImage: string;
  to: string;
  /** Where its light is, when it has one. */
  place?: { label: string; lat: number; lng: number };
}

/**
 * Option D of the related pieces (canon A34, Adrian, 16 December 2026: "We do
 * not show art on the... globe", and it must hold with thousands of pieces):
 * the globe keeps only lights; under it sits one plain row of related pieces
 * with where each is. Pointing at one (or touching it) turns the planet to
 * bring its place to the front.
 */
const RelatedRow: React.FC<{ items: RelatedPiece[]; onLook?: (place: RelatedPiece['place'] | null) => void }> = ({ items, onLook }) => (
  <nav aria-label="Related pieces" className="w-full max-w-4xl" data-related-row>
    <p className="v2-caps text-xs text-v2-ink-muted mb-3">Related pieces</p>
    <ul className="flex gap-3 md:gap-5 overflow-x-auto md:justify-center pb-1">
      {items.map((r) => (
        <li key={r.id} className="shrink-0 w-20 md:w-24">
          <Link
            to={r.to}
            className="group flex flex-col gap-1.5 text-left"
            onPointerEnter={() => onLook?.(r.place ?? null)}
            onPointerLeave={() => onLook?.(null)}
            onFocus={() => onLook?.(r.place ?? null)}
            onBlur={() => onLook?.(null)}
            onTouchStart={() => onLook?.(r.place ?? null)}
            data-related={r.id}
          >
            <img src={cutoutAt(r, 240) ?? img(r.coverImage, { w: 240 })} alt="" loading="lazy" className="w-full aspect-square object-contain bg-v2-raised" />
            <span className="font-body text-xs text-v2-ink leading-snug group-hover:underline underline-offset-4">{r.title}</span>
            {/* Site review 23 Dec: works still at the studio say nothing; a row of "The studio, Bali" read as an address, not a place people hold them. */}
            {r.place && !/studio/i.test(r.place.label) && <span className="v2-data v2-data-small text-v2-ink-muted" data-related-place>{r.place.label}</span>}
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);

const AtlasReveal: React.FC<{ work: { id: string; title: string }; related?: RelatedPiece[] }> = ({ work, related = [] }) => {
  const reduced = useReducedMotion();
  const globe = useGlobeLights(work);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const after = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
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
      const top = s.getBoundingClientRect().top;
      const progress = travel > 0 ? clamp01((stickyTop - top) / travel) : 0;
      const rise = clamp01((window.innerHeight - top) / Math.max(1, window.innerHeight - stickyTop));
      if (after.current) {
        after.current.style.opacity = String(ramp(progress, 0.72, 0.95));
        after.current.style.visibility = progress > 0.7 ? 'visible' : 'hidden';
      }
      if (zoomRef.current) {
        zoomRef.current.style.opacity = String(ramp(progress, 0.9, 1));
        zoomRef.current.style.visibility = progress > 0.9 ? 'visible' : 'hidden';
      }
      s.dataset.progress = progress.toFixed(2);
      s.dataset.rise = rise.toFixed(2);
      // While it rises the planet melts into the page above it, never a cut edge.
      if (sky.current) {
        const soft = 26 * ramp(1 - rise, 0, 0.2);
        sky.current.style.maskImage = soft > 0 ? `linear-gradient(to bottom, transparent, black ${soft.toFixed(1)}%)` : '';
      }
      const { pull, arrive } = revealView(rise, progress);
      handle.current?.setProgress(pull, arrive);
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
      {related.length === 0 && <p className="font-body text-base text-v2-ink max-w-[40ch]">Every work is a light on the globe, and each one warms the land around it.</p>}
      <Link to={`/atlas?light=${encodeURIComponent(work.id)}`} className="v2-link font-body text-sm" data-reveal-link>Find this piece on the Atlas</Link>
    </>
  );
  const sample = globe.sample && <HonestLabel kind="placeholder">Sample lights on the preview, not real placements</HonestLabel>;

  if (reduced) {
    return (
      <section aria-labelledby="reveal-heading" className="max-w-7xl mx-auto px-5 md:px-8 pt-8 pb-16" data-atlas-reveal="still">
        <GlobeCanvas mode="pullback" work={work} className="v2-still-globe" ref={(h) => { if (h) h.setProgress(1); }} />
        <div className="mt-6 flex flex-col items-center text-center gap-3">{ending}{sample}</div>
        {related.length > 0 && <div className="mt-10 flex justify-center"><RelatedRow items={related} /></div>}
      </section>
    );
  }

  return (
    <section ref={section} aria-labelledby="reveal-heading" className="v2-reveal" data-atlas-reveal="scroll">
      <div ref={stage} className="v2-pullback-stage">
        <div ref={sky} className="absolute inset-0">
          <GlobeCanvas ref={handle} mode="pullback" work={work} className="v2-globe-fill" />
        </div>
        <div ref={zoomRef} className="v2-pullback-zoom" style={{ opacity: 0, visibility: 'hidden' }}><GlobeZoom globe={handle} /></div>
        {/* The sample label stays readable the whole way, never hidden with the ending. */}
        {sample && <div className="absolute inset-x-0 top-6 px-5 text-center">{sample}</div>}
        <div ref={after} className="absolute inset-x-0 bottom-6 md:bottom-10 px-5 flex flex-col items-center text-center gap-2 invisible opacity-0" data-reveal-ending>
          {ending}
          {related.length > 0 && <div className="mt-2 w-full flex justify-center"><RelatedRow items={related} onLook={(p) => handle.current?.lookAt(p ?? null)} /></div>}
        </div>
      </div>
    </section>
  );
};

export default AtlasReveal;
