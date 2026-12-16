import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { buildHang, MAX_W, SPACING, type HangSpot } from '../../../data/v2/hang';
import { FULL_ARCHIVE } from '../../../data/mockData';
import type { Artwork } from '../../../types';
import type { PublicOriginal } from '../../../utils/originals';
import { sizesOf } from '../../../utils/originals';
import { img } from '../../../utils/media';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import StatusLine from '../foundation/StatusLine';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { coast, imageStep, nextInDirection, normalise, visibleCopies, zoomAbout, type Camera, type Copy } from './endlessField';
import { altFor, displayTitle, largestCm, sizeSummary } from '../workDisplay';
import { groupOf } from './filters';

const PITCH = MAX_W * (1 + SPACING);
const CAMERA_KEY = 'v2-wander-camera';
const MAX_SCALE = 2.5;
/** Below this zoom the works are drawn as small lit shapes, not photographs. */
const SHAPES_BELOW = 0.28;

function readCamera(): Camera | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(CAMERA_KEY) ?? 'null');
    return c && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.scale) ? c : null;
  } catch {
    return null;
  }
}

/**
 * Wander (features.md S6; backlog 2D.3): a dark floating canvas of the existing
 * photographs, hung by series with the fixed spacing rule from data/v2/hang.ts.
 * It is endless: the hang repeats in every direction (endlessField.ts), so you
 * can drift forever and never meet an edge. Drag to move (it coasts on when let
 * go, except with reduced motion), pinch or wheel to zoom, arrow keys step to
 * the nearest work. Pictures sharpen as you come closer (200, 400, 800, 1600 px)
 * and only works near the view are mounted. Tapping a work brings it forward
 * with Open and Back. Position and zoom are kept for the session, so Back from
 * a piece returns to the same place.
 */
const WanderCanvas: React.FC<{ originals: PublicOriginal[] | null; loaded: boolean; seeAllHref: string }> = ({ originals, loaded, seeAllHref }) => {
  const works = useMemo(() => FULL_ARCHIVE.filter((a) => a.coverImage), []);
  const byId = useMemo(() => new Map(works.map((a) => [a.id, a])), [works]);
  const hang = useMemo(
    () => buildHang(works.map((a) => ({ id: a.id, group: groupOf(a), cm: largestCm(a) }))),
    [works],
  );

  const tile = useMemo(() => ({ w: hang.width, h: hang.height + PITCH / 2 }), [hang]);
  const groupSpots = useMemo(() => hang.groups.map((g) => ({ id: g.name, x: g.x, y: g.y, w: 0 })), [hang]);
  const reduced = useReducedMotion();
  const velocity = useRef({ x: 0, y: 0 });
  const lastMove = useRef({ t: 0, vx: 0, vy: 0 });
  const coastRaf = useRef(0);
  /** The sharpest picture each work has asked for, so zooming out never reloads a smaller one. */
  const sharpest = useRef(new Map<string, number>());
  const viewportRef = useRef<HTMLDivElement>(null);
  const [vp, setVp] = useState<{ w: number; h: number } | null>(null);
  const [cam, setCam] = useState<Camera | null>(() => (typeof window === 'undefined' ? null : readCamera()));
  const [forward, setForward] = useState<Artwork | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const measure = () => setVp({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitScale = vp ? Math.min(vp.w / hang.width, vp.h / hang.height) * 0.95 : 0.1;
  const minScale = fitScale * 0.9;

  // Arrival: one complete work and the edges of two neighbours.
  useEffect(() => {
    if (!vp || cam) return;
    // Start inside the first constellation, not at its corner.
    const group = hang.spots.filter((s) => s.group === hang.spots[0].group);
    const cx = group.reduce((t, s) => t + s.x, 0) / group.length;
    const cy = group.reduce((t, s) => t + s.y, 0) / group.length;
    const first = group.reduce((best, s) => (Math.hypot(s.x - cx, s.y - cy) < Math.hypot(best.x - cx, best.y - cy) ? s : best), group[0]);
    const scale = Math.min(1.2, (Math.min(vp.w, vp.h * 1.3) * 0.95) / PITCH);
    setCam({ x: first.x, y: first.y, scale });
  }, [vp, cam, hang.spots]);

  useEffect(() => {
    if (cam) sessionStorage.setItem(CAMERA_KEY, JSON.stringify(normalise(cam, tile)));
  }, [cam, tile]);

  const stopCoast = () => {
    if (coastRaf.current) cancelAnimationFrame(coastRaf.current);
    coastRaf.current = 0;
    velocity.current = { x: 0, y: 0 };
  };
  useEffect(() => stopCoast, []);

  const zoomAt = useCallback((px: number, py: number, factor: number) => {
    if (!vp) return;
    setCam((c) => (c ? zoomAbout(c, vp, px, py, factor, minScale, MAX_SCALE) : c));
  }, [vp, minScale]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0015));
      } else {
        setCam((c) => (c ? { ...c, x: c.x + e.deltaX / c.scale } : c));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const onPointerDown = (e: React.PointerEvent) => {
    stopCoast();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      moved.current = 0;
      lastMove.current = { t: performance.now(), vx: 0, vy: 0 };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const pts = [...pointers.current.entries()];
    if (pts.length === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      moved.current += Math.abs(dx) + Math.abs(dy);
      if (moved.current > 6) viewportRef.current?.setPointerCapture?.(e.pointerId);
      const now = performance.now();
      const dt = Math.max(1, now - lastMove.current.t);
      // Velocity in screen pixels per ms, smoothed, for the coast after release.
      lastMove.current = { t: now, vx: lastMove.current.vx * 0.6 + (dx / dt) * 0.4, vy: lastMove.current.vy * 0.6 + (dy / dt) * 0.4 };
      setCam((c) => (c ? { ...c, x: c.x - dx / c.scale, y: c.y - dy / c.scale } : c));
    } else if (pts.length === 2) {
      const other = pts.find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      const rect = viewportRef.current!.getBoundingClientRect();
      moved.current += 10;
      if (before > 0) zoomAt((e.clientX + other.x) / 2 - rect.left, (e.clientY + other.y) / 2 - rect.top, after / before);
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const wasDrag = pointers.current.size === 1 && moved.current > 6;
    pointers.current.delete(e.pointerId);
    if (!wasDrag || reduced || performance.now() - lastMove.current.t > 80) return;
    // Let go while moving: coast on and slow down, like something floating.
    setCam((c) => {
      if (c) velocity.current = { x: -lastMove.current.vx / c.scale, y: -lastMove.current.vy / c.scale };
      return c;
    });
    let last = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(48, t - last);
      last = t;
      let moving = false;
      setCam((c) => {
        if (!c) return c;
        const step = coast(c, velocity.current, dt);
        velocity.current = step.v;
        moving = step.v.x !== 0 || step.v.y !== 0;
        return step.cam;
      });
      coastRaf.current = moving || velocity.current.x !== 0 || velocity.current.y !== 0 ? requestAnimationFrame(tick) : 0;
    };
    coastRaf.current = requestAnimationFrame(tick);
  };

  const seeEverything = () => {
    if (!vp) return;
    stopCoast();
    setCam({ x: hang.width / 2, y: hang.height / 2, scale: fitScale });
  };

  const goTo = (at: { x: number; y: number }) => {
    stopCoast();
    setCam((c) => (c ? { x: at.x, y: at.y, scale: Math.max(c.scale, 0.5) } : c));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!cam) return;
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir) return;
    e.preventDefault();
    const near = vp ? visibleCopies(hang.spots, cam, vp, tile, Math.max(vp.w, vp.h) * 2) : [];
    const best = nextInDirection(near, cam, dir as [number, number]);
    if (best) goTo(best);
  };

  const open = (spot: HangSpot) => {
    if (moved.current > 6) return;
    const art = byId.get(spot.id);
    if (art) setForward(art);
  };

  const shapes = cam ? cam.scale < SHAPES_BELOW : false;
  const visible: Array<Copy<HangSpot>> = cam && vp ? visibleCopies(hang.spots, cam, vp, tile, 120) : [];
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const pictureFor = (id: string, publicId: string, boxPx: number) => {
    const step = Math.max(sharpest.current.get(id) ?? 0, imageStep(boxPx, dpr));
    sharpest.current.set(id, step);
    return img(publicId, { w: step });
  };

  return (
    <div className="flex flex-col flex-1 min-h-0" data-v2="wander">
      <div
        ref={viewportRef}
        className="relative flex-1 min-h-0 overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing bg-v2-ground"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        tabIndex={0}
        role="region"
        aria-label="Wander. Drag to move, pinch or scroll to zoom, arrow keys step between works."
      >
        {cam && vp && (
          <>
            <div
              className="absolute left-0 top-0 origin-top-left"
              style={{ transform: `translate(${vp.w / 2 - cam.x * cam.scale}px, ${vp.h / 2 - cam.y * cam.scale}px) scale(${cam.scale})` }}
            >
              {visible.map((copy) => {
                const s = copy.spot;
                const art = byId.get(s.id)!;
                return (
                  <button
                    key={copy.key}
                    type="button"
                    className="absolute flex items-center justify-center"
                    style={{ left: copy.x - s.w / 2, top: copy.y - s.w / 2, width: s.w, height: s.w }}
                    onClick={() => open(s)}
                    aria-label={displayTitle(art)}
                    data-wander-work={s.id}
                    tabIndex={shapes ? -1 : 0}
                  >
                    {shapes ? (
                      <span className="block w-full h-full bg-v2-brass-deep opacity-80" aria-hidden="true" />
                    ) : (
                      <img
                        src={pictureFor(s.id, art.coverImage, s.w * cam.scale)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="max-w-full max-h-full object-contain pointer-events-none"
                      />
                    )}
                  </button>
                );
              })}
            </div>
            {visibleCopies(groupSpots, cam, vp, tile, 400).map((g) => {
              const x = vp.w / 2 + (g.x - cam.x) * cam.scale;
              const y = vp.h / 2 + (g.y - cam.y) * cam.scale;
              if (x < -400 || x > vp.w + 50 || y < -50 || y > vp.h + 50) return null;
              return (
                <p key={g.key} className="absolute v2-caps text-xs text-v2-ink-muted pointer-events-none whitespace-nowrap" style={{ left: x, top: y }}>
                  {g.spot.id}
                </p>
              );
            })}
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 px-5 md:px-8 py-3 border-t border-v2-line bg-v2-ground">
        <button type="button" className="v2-word text-xs" onClick={seeEverything}>See everything</button>
        <Link to={seeAllHref} className="v2-word text-xs inline-flex items-center">See all</Link>
      </div>

      {forward && <Forward art={forward} originals={originals} loaded={loaded} onClose={() => setForward(null)} />}
    </div>
  );
};

/** A work brought forward to fill the screen, with title, size, status, Open and Back. */
const Forward: React.FC<{ art: Artwork; originals: PublicOriginal[] | null; loaded: boolean; onClose: () => void }> = ({ art, originals, loaded, onClose }) => {
  const backRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    backRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const sizes = sizesOf(art);
  return (
    <div role="dialog" aria-modal="true" aria-label={displayTitle(art)} className="fixed inset-0 z-50 bg-v2-ground flex flex-col" data-wander-forward>
      <div className="flex-1 min-h-0 p-5 md:p-10 flex items-center justify-center">
        <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="gallery" className="max-h-full w-auto max-w-full object-contain" />
      </div>
      <div className="px-5 md:px-10 pb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="v2-caps text-lg text-v2-ink">{displayTitle(art)}</p>
          <p className="v2-data text-v2-ink-muted mt-2">
            {sizeSummary(art)}{sizeSummary(art) ? ' · ' : ''}
            <StatusLine art={art} size={sizes[sizes.length - 1]} originals={originals} loaded={loaded} prefix={sizes.length > 1 ? `${sizes[sizes.length - 1]} ` : ''} />
          </p>
        </div>
        <div className="flex items-center gap-6">
          <Link to={piecePath(art)} state={{ from: '/creations?view=wander' }} className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3">Open</Link>
          <button ref={backRef} type="button" className="v2-word text-sm" onClick={onClose}>Back</button>
        </div>
      </div>
    </div>
  );
};

export default WanderCanvas;
