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

/** Columns and rows: wide screens see a broad field, phones a tall one. */
const WIDE = { cols: 13, rows: 7 };
const NARROW = { cols: 7, rows: 11 }; // odd both ways, so the one piece sits in the true middle
const narrowNow = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 47.99rem)').matches;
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
      f.style.opacity = String(0.35 + 0.65 * e);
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
                aria-label={displayTitle(c.art)}
              >
                <img src={cutoutAt(c.art, 300)!} alt="" loading="lazy" decoding="async" style={{ opacity: (1 - 0.8 * c.dist).toFixed(2) }} />
              </Link>
            ) : (
              <span key={`empty-${i}`} className="v2-opening-field-cell" data-field-gap="1" />
            )
          ))}
        </div>
        <Link to={wanderOn(work.id)} state={{ from: '/' }} className="sr-only" data-field-canvas>Every work, opening on {displayTitle(work)}</Link>
      </div>
    </section>
  );
};

export default OpeningField;
