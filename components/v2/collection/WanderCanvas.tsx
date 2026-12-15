import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { buildHang, MAX_W, SPACING, type HangSpot } from '../../../data/v2/hang';
import { FULL_ARCHIVE } from '../../../data/mockData';
import type { Artwork } from '../../../types';
import type { PublicOriginal } from '../../../utils/originals';
import { sizesOf } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import StatusLine from '../foundation/StatusLine';
import { altFor, displayTitle, largestCm, sizeSummary } from '../workDisplay';
import { groupOf } from './filters';

interface Camera {
  /** Canvas point at the centre of the viewport. */
  x: number;
  y: number;
  scale: number;
}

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
 * Wander (features.md S6), phase 1: a dark floating canvas of the existing
 * photographs, hung by series with the fixed spacing rule from data/v2/hang.ts.
 * Drag to move, pinch or wheel to zoom, arrow keys step to the nearest work.
 * Tapping a work brings it forward with Open and Back. Position and zoom are
 * kept for the session, so Back from a piece returns to the same place.
 */
const WanderCanvas: React.FC<{ originals: PublicOriginal[] | null; loaded: boolean; seeAllHref: string }> = ({ originals, loaded, seeAllHref }) => {
  const works = useMemo(() => FULL_ARCHIVE.filter((a) => a.coverImage), []);
  const byId = useMemo(() => new Map(works.map((a) => [a.id, a])), [works]);
  const hang = useMemo(
    () => buildHang(works.map((a) => ({ id: a.id, group: groupOf(a), cm: largestCm(a) }))),
    [works],
  );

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
  const clampScale = useCallback((s: number) => Math.min(MAX_SCALE, Math.max(minScale, s)), [minScale]);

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
    if (cam) sessionStorage.setItem(CAMERA_KEY, JSON.stringify(cam));
  }, [cam]);

  const zoomAt = useCallback((px: number, py: number, factor: number) => {
    if (!vp) return;
    setCam((c) => {
      if (!c) return c;
      const cx = (px - vp.w / 2) / c.scale + c.x;
      const cy = (py - vp.h / 2) / c.scale + c.y;
      const scale = clampScale(c.scale * factor);
      return { scale, x: cx - (px - vp.w / 2) / scale, y: cy - (py - vp.h / 2) / scale };
    });
  }, [vp, clampScale]);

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
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) moved.current = 0;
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
    pointers.current.delete(e.pointerId);
  };

  const seeEverything = () => {
    if (!vp) return;
    setCam({ x: hang.width / 2, y: hang.height / 2, scale: fitScale });
  };

  const goTo = (spot: HangSpot) => setCam((c) => (c ? { x: spot.x, y: spot.y, scale: Math.max(c.scale, 0.5) } : c));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!cam) return;
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir) return;
    e.preventDefault();
    let best: HangSpot | null = null;
    let bestScore = Infinity;
    for (const s of hang.spots) {
      const dx = s.x - cam.x;
      const dy = s.y - cam.y;
      const along = dx * dir[0] + dy * dir[1];
      if (along < 20) continue;
      const across = Math.abs(dx * dir[1] - dy * dir[0]);
      const score = along + across * 2;
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    if (best) goTo(best);
  };

  const open = (spot: HangSpot) => {
    if (moved.current > 6) return;
    const art = byId.get(spot.id);
    if (art) setForward(art);
  };

  const shapes = cam ? cam.scale < SHAPES_BELOW : false;
  const visible = cam && vp
    ? hang.spots.filter((s) => Math.abs(s.x - cam.x) < vp.w / 2 / cam.scale + s.w && Math.abs(s.y - cam.y) < vp.h / 2 / cam.scale + s.w)
    : [];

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
              {visible.map((s) => {
                const art = byId.get(s.id)!;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className="absolute flex items-center justify-center"
                    style={{ left: s.x - s.w / 2, top: s.y - s.w / 2, width: s.w, height: s.w }}
                    onClick={() => open(s)}
                    aria-label={displayTitle(art)}
                    data-wander-work={s.id}
                    tabIndex={shapes ? -1 : 0}
                  >
                    {shapes ? (
                      <span className="block w-full h-full bg-v2-brass-deep opacity-80" aria-hidden="true" />
                    ) : (
                      <ArtImage publicId={art.coverImage} alt="" variant="product" className="object-contain pointer-events-none" draggable={false} />
                    )}
                  </button>
                );
              })}
            </div>
            {hang.groups.map((g) => {
              const x = vp.w / 2 + (g.x - cam.x) * cam.scale;
              const y = vp.h / 2 + (g.y - cam.y) * cam.scale;
              if (x < -400 || x > vp.w + 50 || y < -50 || y > vp.h + 50) return null;
              return (
                <p key={g.name} className="absolute v2-caps text-xs text-v2-ink-muted pointer-events-none whitespace-nowrap" style={{ left: x, top: y }}>
                  {g.name}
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
