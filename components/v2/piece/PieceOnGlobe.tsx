import React, { useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { formatPrice } from '../../../utils/formatPrice';
import PieceImage from './PieceImage';
import GlobeCanvas, { useGlobeLights, type FocusPoint } from '../foundation/globe/GlobeCanvas';
import { altFor, displayTitle } from '../workDisplay';

export interface StoreFacts {
  sizeLabel: string | null;
  statusLabel: string;
  /** The published price, or null when it is on request. */
  price: number | null;
}

/** Where the piece rests, in words, from its light on the globe. City level only. */
export function placeWords(kind: string | undefined, label: string | undefined): string {
  if (!label) return 'At the studio, Bali';
  if (kind === 'studio') return 'At the studio, Bali';
  if (kind === 'venue') return `At ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
  if (kind === 'placeholder') return `${label.replace(/^Sample · /, '')} (sample)`;
  return `Lives in ${label}`;
}

/**
 * The piece standing on the globe (Adrian, 16 December 2026: "When I'm viewing
 * the art, you can see the globe and you can see it connected into there. This
 * could be a great store thing. So you can see the location, the cost, other
 * things like that."). The world sits beneath the work with the piece's own
 * light facing you, and a small tag set like a gallery label rests beside
 * that light, carrying where it rests, its size, its price and its status. The globe's
 * grid lines run from the light to the other works. Touch the globe to go to
 * the Atlas.
 */
const PieceOnGlobe: React.FC<{ art: Artwork; facts: StoreFacts }> = ({ art, facts }) => {
  const work = { id: art.id, title: displayTitle(art) };
  const lights = useGlobeLights(work);
  const at = lights.lights[lights.focus];
  const wrap = useRef<HTMLDivElement>(null);
  const globeBox = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLSpanElement>(null);

  // Each frame the renderer says where the light is, and the tag rests beside
  // it, so place and price sit on the piece's own light. No thread is drawn:
  // Adrian removed the hairline to the globe everywhere (ruling A15). A soft
  // ring marks the light instead.
  // Sizes are measured once and on resize, never inside the frame, so the
  // page does no layout work while the world turns.
  const box = useRef({ gx: 0, gy: 0, w: 0, h: 0, tw: 0, th: 0, x: -1, y: -1 });
  useEffect(() => {
    const measure = () => {
      const w = wrap.current;
      const g = globeBox.current?.querySelector('[data-globe-canvas]');
      const t = tag.current;
      if (!w || !g || !t) return;
      const wr = w.getBoundingClientRect();
      const gr = g.getBoundingClientRect();
      Object.assign(box.current, { gx: gr.left - wr.left, gy: gr.top - wr.top, w: wr.width, h: wr.height, tw: t.offsetWidth, th: t.offsetHeight, x: -1, y: -1 });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    if (tag.current) ro.observe(tag.current);
    return () => ro.disconnect();
  }, []);

  const onFocusPoint = useCallback((p: FocusPoint | null) => {
    const d = ring.current;
    const t = tag.current;
    const b = box.current;
    if (!d || !t || !b.w) return;
    if (!p || !p.front) {
      d.style.opacity = '0';
      return;
    }
    const x = b.gx + p.x;
    const y = b.gy + p.y;
    if (Math.abs(x - b.x) < 0.5 && Math.abs(y - b.y) < 0.5) return;
    b.x = x;
    b.y = y;
    d.style.transform = `translate(${x}px, ${y}px)`;
    d.style.opacity = '1';
    // The tag's corner sits just off the light, kept inside the frame.
    const left = Math.max(0, Math.min(b.w - b.tw, x + 22));
    const top = Math.max(0, Math.min(b.h - b.th, y + 14));
    t.style.transform = `translate(${left}px, ${top}px)`;
    t.style.opacity = '1';
  }, []);

  const place = placeWords(at?.kind, at?.label);

  return (
    <div ref={wrap} className="v2-store" data-piece-globe>
      <div ref={globeBox} className="v2-store-globe">
        <Link to={`/atlas?light=${encodeURIComponent(art.id)}`} aria-label={`${place}. See it on the Atlas`} className="block w-full h-full">
          <GlobeCanvas mode="piece" work={work} onFocusPoint={onFocusPoint} className="w-full h-full" />
        </Link>
      </div>
      <PieceImage
        art={art}
        px={1400}
        alt={altFor(art)}
        variant="gallery"
        className="v2-store-art max-h-[70svh] w-full object-contain"
        loading="eager"
      />
      <span ref={ring} className="v2-store-ring" aria-hidden="true" />
      <div ref={tag} className="v2-store-tag" data-store-tag>
        <p className="v2-caps v2-micro text-v2-ink">{work.title}</p>
        <p className="font-body text-sm text-v2-ink mt-1.5" data-store-place>{place}</p>
        <p className="v2-data text-v2-ink-muted mt-1">
          {[facts.sizeLabel, facts.price != null ? formatPrice(facts.price) : 'Price on request'].filter(Boolean).join(' · ')}
        </p>
        <p className="v2-data text-v2-ink-muted mt-0.5">{facts.statusLabel}</p>
      </div>
    </div>
  );
};

export default PieceOnGlobe;
