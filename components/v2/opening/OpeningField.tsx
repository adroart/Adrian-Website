import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { CUTOUTS, cutoutAt } from '../../../data/v2/cutouts';
import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';
import { displayTitle } from '../workDisplay';
import { usePinchOut } from '../piece/ZoomOut';
import { useNavigate } from 'react-router-dom';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { OPENING_COLLECTION } from '../../../data/v2/openingWords';

/** Columns and rows: wide screens see a broad field, phones a tall one. */
const WIDE = { cols: 13, rows: 7 };
const NARROW = { cols: 7, rows: 11 }; // odd both ways, so the one piece sits in the true middle
const narrowNow = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 47.99rem)').matches;
/** Adrian 19 Dec 23:23: the centre piece no longer pops in alone and different; it arrives with the first ring and grows into its larger size. */
const CENTRE_D = 0.2;
/** The field arrives in this many rings, centre outward; ring k is reached when the field's arrival passes it. */
const RINGS = 8;
/** Works this far out (of 1) are dim, so they load the small file. */
const OUTER = 0.5;
const ringOf = (d: number) => Math.min(RINGS, Math.max(1, Math.ceil(d * RINGS)));
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** The address of the endless canvas, opened on one work (the grid thread reads `wo`). */
export const wanderOn = (workId: string) => `/creations?view=wander&wo=${encodeURIComponent(workId)}`;

/**
 * After the pull back, the rest of the works (Adrian, 16 December 2026, A41:
 * "that can be an entry into infinite zoom also from there to see the rest..
 * effortless"). The one piece sits in the middle and every other work opens
 * around it, lit at the centre and darker toward the edges, the way the
 * endless canvas opens (A29). As it scrolls in, the field draws back from
 * close, so the scroll keeps moving (A40). R21 (12:26: "go in to any piece
 * and it takes me to the place where I buy it, but then we can also zoom out
 * of that piece to go into another one"): every work in the field opens its
 * own page, and that page zooms out into the endless canvas on it. Touching
 * the dark between the works, or pinching out, walks into the canvas here.
 * No words lead it (A22).
 */
const OpeningField: React.FC<{ work: Artwork }> = ({ work }) => {
  const reduced = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const door = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLAnchorElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const shown = useRef(-1);
  const navigate = useNavigate();
  const toCanvas = () => navigate(wanderOn(work.id), { state: { from: '/' } });
  usePinchOut(door, toCanvas);
  const [narrow, setNarrow] = useState(narrowNow);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 47.99rem)');
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const { cols: COLS, rows: ROWS } = narrow ? NARROW : WIDE;

  const cells = useMemo(() => {
    const others = FULL_ARCHIVE.filter((a) => a.id !== work.id && CUTOUTS[a.id]);
    const total = COLS * ROWS;
    const centre = Math.floor(total / 2);
    const cx = (COLS - 1) / 2;
    const cy = (ROWS - 1) / 2;
    // Fill outward from the middle: nearest cells first.
    const order = Array.from({ length: total }, (_, i) => i)
      .filter((i) => i !== centre)
      .sort((a, b) => Math.hypot(a % COLS - cx, Math.floor(a / COLS) - cy) - Math.hypot(b % COLS - cx, Math.floor(b / COLS) - cy));
    const out: Array<{ art: Artwork; dist: number } | null> = Array(total).fill(null);
    out[centre] = { art: work, dist: 0 };
    order.forEach((cell, k) => {
      const art = others[k];
      if (art) out[cell] = { art, dist: Math.hypot(cell % COLS - cx, Math.floor(cell / COLS) - cy) / Math.hypot(cx, cy) };
    });
    return out;
  }, [work, COLS, ROWS]);

  // 23 Dec (Adrian: "is this because of how much it has to load"): fetch and decode the field's pictures
  // before it scrolls in, off the scroll, so no picture is decoded in the middle of the movement.
  useEffect(() => {
    const s = section.current;
    if (!s || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((seen) => {
      if (!seen.some((e) => e.isIntersecting)) return;
      io.disconnect();
      s.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => {
        img.loading = 'eager';
        img.decode?.().catch(() => undefined);
      });
    }, { rootMargin: '150% 0px' });
    io.observe(s);
    return () => io.disconnect();
  }, [cells]);

  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    const apply = () => {
      raf = 0;
      const s = section.current;
      const f = field.current;
      if (!s || !f) return;
      const r = s.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // 0 as the field's top meets the foot of the screen, 1 once it sits centred.
      const t = clamp01((vh - r.top) / (vh * 0.5 + r.height * 0.5));
      const e = t * t * (3 - 2 * t);
      f.style.transform = `scale(${(2.2 - 1.2 * e).toFixed(3)})`;
      // R39: it fades in from nothing behind the globe, its top edge soft until it has settled.
      // Adrian 19 Dec 14:21: the works come in as the grid forms, not all at once. The one piece
      // first, then ring by ring outward (each cell reads --grow against its own distance, --d).
      f.style.opacity = String(Math.min(1, e * 3));
      // 23 Dec (Adrian: "not smooth at all"): the rings no longer recompute every cell on every frame.
      // A cell is only told once, when its ring is reached, and then eases in by itself on the compositor.
      const grow = t * 1.15;
      const ring = Math.min(RINGS, Math.floor((grow / 0.8) * RINGS + 0.0001));
      if (ring !== shown.current) {
        shown.current = ring;
        f.dataset.ring = String(ring);
      }
      // The soft top edge is a gradient laid over the field that fades, not a mask redrawn every frame.
      if (veil.current) veil.current.style.opacity = (1 - e).toFixed(3);
      // Adrian 17 Dec, 03:07: a button appears as the field settles, in the opening's tag box.
      if (tag.current) {
        const show = clamp01((t - 0.72) / 0.22);
        tag.current.style.opacity = show.toFixed(3);
        tag.current.style.transform = `translate(-50%, ${((1 - show) * 1.5).toFixed(2)}rem)`;
        tag.current.style.pointerEvents = show > 0.5 ? '' : 'none';
      }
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

  return (
    <section ref={section} aria-label="Every work" className="v2-opening-field" data-opening-field>
      <div ref={veil} className="v2-opening-field-veil" aria-hidden="true" />
      <div ref={door} className="v2-opening-field-door" onClick={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.fieldGap) toCanvas(); }}>
        <div ref={field} className="v2-opening-field-grid" data-field-gap style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
          {cells.map((c, i) => (
            c && cutoutAt(c.art, 300) ? (
              <Link
                key={c.art.id}
                to={piecePath(c.art)}
                className="v2-opening-field-cell"
                data-centre={c.dist === 0 || undefined}
                data-field-work={c.art.id}
                data-ring={ringOf(c.dist === 0 ? CENTRE_D : c.dist)}
                aria-label={displayTitle(c.art)}
              >
                <img src={cutoutAt(c.art, c.dist < OUTER ? 300 : 128)!} alt="" loading="lazy" decoding="async" style={{ opacity: (1 - 0.8 * c.dist).toFixed(2) }} />
              </Link>
            ) : (
              <span key={`empty-${i}`} className="v2-opening-field-cell" data-field-gap="1" />
            )
          ))}
        </div>
        <Link to={wanderOn(work.id)} state={{ from: '/' }} className="sr-only" data-field-canvas>Every work, opening on {displayTitle(work)}</Link>
      </div>
      <Link
        ref={tag}
        to={wanderOn(work.id)}
        state={{ from: '/' }}
        className="v2-tag v2-tag-wide v2-tag-top v2-tag-door v2-label v2-field-tag"
        style={reduced ? undefined : { opacity: 0 }}
        data-field-tag
      >
        <span className="v2-tag-title">
          <span className="v2-data text-v2-ink-muted">{OPENING_COLLECTION.eyebrow}</span>
          <span className="v2-heading !text-lg md:!text-2xl">{OPENING_COLLECTION.title}</span>
        </span>
        <span className="v2-tag-body">
          <span className="block font-body text-sm md:text-base leading-relaxed text-v2-ink-muted">{OPENING_COLLECTION.line}</span>
          <span className="v2-tag-enter v2-label-main">{OPENING_COLLECTION.go} <span aria-hidden="true">→</span></span>
        </span>
      </Link>
    </section>
  );
};

export default OpeningField;
