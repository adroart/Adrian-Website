import React, { useEffect, useRef } from 'react';

import type { Artwork } from '../../../types';
import PieceImage from './PieceImage';
import { PULLBACK_CENTRE } from '../foundation/globe/renderer';
import { useReducedMotion } from '../foundation/useReducedMotion';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ramp = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The mandala follows you down the page (ruling P25, Adrian, 16 December
 * 2026: "As you're scrolling down, the mandala is moving down with it,
 * shrinking behind things, following the page until it gets bright again
 * above the map and it shows you where it's currently located").
 *
 * One fixed picture of the piece, behind the page. While the piece's own
 * stage is on screen it is hidden (the art is there). Once the stage leaves,
 * it takes over where the art was, drifts to the middle, shrinks and dims
 * behind the words; when the Atlas reveal arrives it brightens over the map's
 * light and names where the piece is, then sinks into its light as the world
 * pulls back. Reduced motion: none of this, the page reads as it is.
 */
export interface FollowerPhase {
  /** 0 to 1: how far from the art's place toward the quiet middle. */
  away: number;
  /** 0 to 1: how far into its bright moment above the map. */
  bright: number;
  /** 0 to 1: how far it has sunk into its light. */
  sunk: number;
}

/** The follower's phase from the art's bottom and the reveal's top, both as shares of the screen height. */
export function followerPhase(artBottom: number, revealTop: number, revealProgress: number): FollowerPhase {
  return {
    // The art hands over only once its foot has climbed to the top quarter of the screen, so on a
    // short screen it is never dimmed while it is still the thing being looked at (19 December).
    away: ramp(1 - artBottom, 0.75, 1),
    bright: ramp(1 - revealTop, 0.35, 1),
    // A40: the map holds, then the art shrinks, and the zoom out begins as it goes (ZOOM_FROM in AtlasReveal.tsx).
    sunk: ramp(revealProgress, 0.12, 0.46),
  };
}

const PieceFollower: React.FC<{
  art: Pick<Artwork, 'id' | 'coverImage' | 'title'>;
  stageRef: React.RefObject<HTMLElement | null>;
  place: string;
}> = ({ art, stageRef, place }) => {
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    const apply = () => {
      raf = 0;
      const el = root.current;
      const stage = stageRef.current;
      if (!el || !stage) return;
      const h = window.innerHeight;
      const w = window.innerWidth;
      const art = stage.querySelector<HTMLElement>('.v2-piece-art');
      const reveal = document.querySelector<HTMLElement>('[data-atlas-reveal="scroll"]');
      if (!art) return;
      // The art itself, wherever it is now (visibility keeps its place in the layout).
      const from = art.getBoundingClientRect();
      // Still arriving: the picture has no size yet, so there is nothing to follow. Measured now it would read as
      // already scrolled away, and the art would come in small and dark until the first scroll.
      if (from.height < 1) {
        art.style.visibility = '';
        el.style.opacity = '0';
        el.dataset.phase = 'with-art';
        return;
      }
      const rt = reveal ? reveal.getBoundingClientRect().top / h : 2;
      // The reveal's own progress, read here so the two never disagree after a jump.
      const rs = reveal?.querySelector<HTMLElement>('.v2-pullback-stage');
      const travel = reveal && rs ? reveal.offsetHeight - rs.offsetHeight : 0;
      const rp = reveal && rs && travel > 0
        ? clamp01(((parseFloat(getComputedStyle(rs).top) || 0) - reveal.getBoundingClientRect().top) / travel)
        : 0;
      const phase = followerPhase(from.bottom / h, rt, rp);
      const { bright, sunk } = phase;
      // While a detail, an extra photograph or another side of the piece is open the art stays itself and scrolls away as it is;
      // the follower (always the whole piece) waits until the map.
      const closer = (art.dataset.lookNow !== undefined && art.dataset.lookNow !== 'whole') || art.dataset.turned !== undefined;
      const away = closer ? 0 : phase.away;
      const hidden = away === 0 && bright === 0;
      // H14: on a phone the piece does not drift behind the words (Adrian found
      // it sloppy there); the art stays in its place, and the piece only rises
      // again, bright, over the map of where it is.
      const phone = w < 1024;
      art.style.visibility = hidden || phone || closer ? '' : 'hidden';
      if (hidden) {
        el.style.opacity = '0';
        el.dataset.phase = 'with-art';
        return;
      }
      // P34: behind the words it settles large and dim, under the words' own column, so the words pass over it.
      const column = stage.querySelector<HTMLElement>('[data-piece-story]')?.getBoundingClientRect();
      const quietW = Math.min(column ? column.width * 0.9 : w * 0.26, h * 0.62);
      const quietX = column ? column.left + column.width / 2 : w / 2;
      const mapW = Math.min(w * 0.3, h * 0.3);
      // Drift: from where the art is to the quiet middle, then over the map's light.
      const fx = from.left + from.width / 2;
      const fy = from.top + from.height / 2;
      let x = mix(fx, quietX, away);
      let y = mix(fy, h * 0.55, away);
      let size = mix(from.width, quietW, away);
      let alpha = 1 - 0.88 * ramp(away, 0, 0.45);
      x = mix(x, w / 2, bright);
      y = mix(y, h * PULLBACK_CENTRE, bright);
      size = mix(size, mapW, bright) * (1 - 0.92 * sunk);
      alpha = mix(phone || closer ? 0 : alpha, 1, bright) * (1 - sunk);
      if (phone) {
        x = w / 2;
        y = h * PULLBACK_CENTRE;
        size = mapW * (1 - 0.92 * sunk);
      }
      el.style.opacity = alpha.toFixed(3);
      el.style.width = `${size.toFixed(1)}px`;
      el.style.transform = `translate(${(x - size / 2).toFixed(1)}px, ${(y - size / 2).toFixed(1)}px)`;
      // Above the map, it says where it is.
      el.style.zIndex = phone || bright > 0.5 ? '5' : '0';
      if (label.current) label.current.style.opacity = String(ramp(bright, 0.6, 1) * (1 - ramp(sunk, 0, 0.4)));
      el.dataset.phase = sunk > 0 ? 'sunk' : bright > 0.5 ? 'bright' : 'behind';
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    // Going into a detail, or back to the whole piece, changes who shows the art without a scroll.
    const mo = typeof MutationObserver === 'undefined' ? null : new MutationObserver(on);
    if (stageRef.current) mo?.observe(stageRef.current, { attributes: true, subtree: true, attributeFilter: ['data-look-now', 'data-turned'] });
    // The picture landing, or the column changing width, moves the art without a scroll either.
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(on);
    const frame = stageRef.current?.querySelector<HTMLElement>('.v2-piece-art');
    if (frame) ro?.observe(frame);
    return () => {
      mo?.disconnect();
      ro?.disconnect();
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      const art = stageRef.current?.querySelector<HTMLElement>('.v2-piece-art');
      if (art) art.style.visibility = '';
    };
  }, [reduced, stageRef]);

  if (reduced) return null;
  return (
    <div ref={root} className="v2-follower" aria-hidden="true" data-piece-follower>
      <PieceImage art={art} px={1200} alt="" variant="gallery" className="w-full h-auto object-contain" />
      <p ref={label} className="v2-data text-v2-ink text-center mt-3 whitespace-nowrap" data-follower-place>{place}</p>
    </div>
  );
};

export default PieceFollower;
