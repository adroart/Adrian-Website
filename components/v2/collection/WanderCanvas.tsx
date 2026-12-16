import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';
import type { PublicOriginal } from '../../../utils/originals';
import { sizesOf } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import StatusLine from '../foundation/StatusLine';
import TextSwitch from '../foundation/TextSwitch';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor, displayTitle, largestCm, sizeSummary } from '../workDisplay';
import { coast, imageStep, nextInDirection, normalise, visibleCopies, zoomAbout, type Camera } from './endlessField';
import { groupOf } from './filters';
import { arrangeGrid, CELL, GRID_SORTS, groupsOf, type GridCell, type GridItem, type GridSort } from './gridField';

const CAMERA_KEY = 'v2-wander-camera';
const HINT_KEY = 'v2-wander-hint-seen';
const MAX_SCALE = 2.5;
/** Below this zoom the works are drawn as small lit shapes, not photographs. */
const SHAPES_BELOW = 0.2;
const ALL = 'all';

function readCamera(): Camera | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(CAMERA_KEY) ?? 'null');
    return c && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.scale) ? c : null;
  } catch {
    return null;
  }
}

/**
 * Wander (features.md S6; Adrian, 16 December 2026): every work in an
 * infinite grid of rows and columns that never ends in any direction
 * (gridField.ts, endlessField.ts). Sort it by series, size or title; choose a
 * series and the other works drop away while the matches glide together.
 * Drag to move (it coasts on when let go), wheel, pinch or Closer and Further
 * to zoom, arrow keys step between works. A first-visit line says how. A work
 * sits at its size in its cell, so a large piece reads larger. Pictures
 * sharpen as you come closer (200 to 1600 px) and only works near the view
 * are mounted. Tapping a work brings it forward, where a size can be picked
 * (every size it is made in, not only the one in stock). The sort and the
 * series live in the URL (?ws=, ?wg=), so Back and a shared link land on the
 * same grid. Reduced motion: no glide, no coast.
 */
const WanderCanvas: React.FC<{ originals: PublicOriginal[] | null; loaded: boolean; seeAllHref: string }> = ({ originals, loaded, seeAllHref }) => {
  const [params, setParams] = useSearchParams();
  const works = useMemo(() => FULL_ARCHIVE.filter((a) => a.coverImage), []);
  const byId = useMemo(() => new Map(works.map((a) => [a.id, a])), [works]);
  const items: GridItem[] = useMemo(
    () => works.map((a) => ({ id: a.id, group: groupOf(a), title: displayTitle(a), cm: largestCm(a) })),
    [works],
  );
  const groups = useMemo(() => groupsOf(items), [items]);
  const sortParam = params.get('ws');
  const sort: GridSort = GRID_SORTS.some((s) => s.value === sortParam) ? (sortParam as GridSort) : 'series';
  const groupParam = params.get('wg');
  const group = groups.some((g) => g.name === groupParam) ? groupParam! : ALL;
  const layout = useMemo(
    () => arrangeGrid(items, sort, group === ALL ? undefined : (it) => it.group === group),
    [items, sort, group],
  );
  const inCells = useMemo(() => layout.cells.filter((c) => c.in), [layout]);
  const tile = layout.tile;

  const reduced = useReducedMotion();
  const viewportRef = useRef<HTMLDivElement>(null);
  const [vp, setVp] = useState<{ w: number; h: number } | null>(null);
  const [cam, setCam] = useState<Camera | null>(() => (typeof window === 'undefined' ? null : readCamera()));
  const [forward, setForward] = useState<Artwork | null>(null);
  const [hint, setHint] = useState(() => typeof window !== 'undefined' && !sessionStorage.getItem(HINT_KEY));
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const velocity = useRef({ x: 0, y: 0 });
  const lastMove = useRef({ t: 0, vx: 0, vy: 0 });
  const coastRaf = useRef(0);
  /** The sharpest picture each work has asked for, so zooming out never reloads a smaller one. */
  const sharpest = useRef(new Map<string, number>());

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

  const minScale = 0.08;
  // Arrival, and after every sort or filter: the first works of the grid, a few across.
  const firstView = useCallback((v: { w: number; h: number }, scale?: number): Camera => {
    const s = scale ?? Math.min(1, (Math.min(v.w, v.h * 1.3) * 0.95) / (CELL * 2.2));
    return { scale: s, x: Math.min(tile.w, v.w / s) / 2, y: Math.min(tile.h, v.h / s) / 2 };
  }, [tile]);

  useEffect(() => {
    if (vp && !cam) setCam(firstView(vp));
  }, [vp, cam, firstView]);

  // A new sort or series: the camera returns to the top of the grid, so the
  // works that glide together are the ones in view.
  const layoutKey = `${sort}|${group}`;
  const lastKey = useRef(layoutKey);
  useEffect(() => {
    if (lastKey.current === layoutKey || !vp) return;
    lastKey.current = layoutKey;
    stopCoast();
    setCam((c) => firstView(vp, c?.scale));
  }, [layoutKey, vp, firstView]);

  useEffect(() => {
    if (cam) sessionStorage.setItem(CAMERA_KEY, JSON.stringify(normalise(cam, tile)));
  }, [cam, tile]);

  const touched = () => {
    if (!hint) return;
    setHint(false);
    sessionStorage.setItem(HINT_KEY, '1');
  };

  function stopCoast() {
    if (coastRaf.current) cancelAnimationFrame(coastRaf.current);
    coastRaf.current = 0;
    velocity.current = { x: 0, y: 0 };
  }
  useEffect(() => stopCoast, []);

  const zoomAt = useCallback((px: number, py: number, factor: number) => {
    if (!vp) return;
    setCam((c) => (c ? zoomAbout(c, vp, px, py, factor, minScale, MAX_SCALE) : c));
  }, [vp]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      touched();
      const rect = el.getBoundingClientRect();
      if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0015));
      } else {
        setCam((c) => (c ? { ...c, x: c.x + e.deltaX / c.scale } : c));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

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
      if (moved.current > 6) {
        viewportRef.current?.setPointerCapture?.(e.pointerId);
        touched();
      }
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
      touched();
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
      setCam((c) => {
        if (!c) return c;
        const step = coast(c, velocity.current, dt);
        velocity.current = step.v;
        return step.cam;
      });
      coastRaf.current = velocity.current.x !== 0 || velocity.current.y !== 0 ? requestAnimationFrame(tick) : 0;
    };
    coastRaf.current = requestAnimationFrame(tick);
  };

  const zoomButton = (factor: number) => {
    if (!vp) return;
    touched();
    zoomAt(vp.w / 2, vp.h / 2, factor);
  };

  const setParam = (key: string, value: string | null) =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('view', 'wander');
      if (value === null) p.delete(key);
      else p.set(key, value);
      return p;
    }, { replace: true });

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!cam || !vp) return;
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoomButton(1.4);
      return;
    }
    if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      zoomButton(1 / 1.4);
      return;
    }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir) return;
    e.preventDefault();
    touched();
    const near = visibleCopies(inCells, cam, vp, tile, Math.max(vp.w, vp.h) * 2);
    const best = nextInDirection(near, cam, dir as [number, number]);
    if (best) {
      stopCoast();
      setCam((c) => (c ? { x: best.x, y: best.y, scale: Math.max(c.scale, 0.5) } : c));
    }
  };

  const open = (cell: GridCell) => {
    if (moved.current > 6) return;
    const art = byId.get(cell.id);
    if (art) setForward(art);
  };

  const shapes = cam ? cam.scale < SHAPES_BELOW : false;
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const pictureFor = (id: string, publicId: string, boxPx: number) => {
    const step = Math.max(sharpest.current.get(id) ?? 0, imageStep(boxPx, dpr));
    sharpest.current.set(id, step);
    return img(publicId, { w: step });
  };

  // The matches in every repeat near the view, and the works the filter left
  // out, still at their old place in the first repeat, dropping away.
  const visible = cam && vp ? visibleCopies(inCells, cam, vp, tile, 160) : [];
  // The works that were on screen a moment ago and are not in the new
  // grid: they stay mounted under the same key for a beat, so they drop away
  // from where they were instead of vanishing.
  const matchIds = useMemo(() => new Set(inCells.map((c) => c.id)), [inCells]);
  const shown = useRef<{ layoutKey: string; items: typeof visible }>({ layoutKey, items: [] });
  const [departing, setDeparting] = useState<{ layoutKey: string; items: typeof visible }>({ layoutKey, items: [] });
  let leaving = departing.layoutKey === layoutKey ? departing.items : [];
  if (shown.current.layoutKey !== layoutKey) {
    leaving = shown.current.items.filter((c) => !matchIds.has(c.spot.id));
  }
  useEffect(() => {
    if (shown.current.layoutKey !== layoutKey) {
      setDeparting({ layoutKey, items: shown.current.items.filter((c) => !matchIds.has(c.spot.id)) });
    }
    shown.current = { layoutKey, items: visible };
  });
  useEffect(() => {
    if (!departing.items.length) return undefined;
    const t = window.setTimeout(() => setDeparting((d) => (d === departing ? { layoutKey: d.layoutKey, items: [] } : d)), reduced ? 0 : 900);
    return () => window.clearTimeout(t);
  }, [departing, reduced]);

  const glide = reduced ? undefined : 'transform 700ms cubic-bezier(.2,.7,.2,1), opacity 450ms ease-out';

  const workButton = (cell: GridCell, key: string, x: number, y: number, inGrid: boolean) => {
    const art = byId.get(cell.id)!;
    return (
      <button
        key={key}
        type="button"
        className="absolute left-0 top-0 flex items-center justify-center"
        style={{
          width: cell.w,
          height: cell.w,
          transform: `translate(${x - cell.w / 2}px, ${y - cell.w / 2 + (inGrid ? 0 : CELL * 0.35)}px) scale(${inGrid ? 1 : 0.8})`,
          opacity: inGrid ? 1 : 0,
          transition: glide,
          pointerEvents: inGrid ? undefined : 'none',
        }}
        onClick={() => open(cell)}
        aria-label={displayTitle(art)}
        aria-hidden={inGrid ? undefined : true}
        data-wander-work={inGrid ? cell.id : undefined}
        data-wander-leaving={inGrid ? undefined : cell.id}
        tabIndex={shapes || !inGrid ? -1 : 0}
      >
        {shapes ? (
          <span className="block w-full h-full bg-v2-brass-deep opacity-80" aria-hidden="true" />
        ) : (
          <img
            src={pictureFor(cell.id, art.coverImage, cell.w * (cam?.scale ?? 1))}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className="max-w-full max-h-full object-contain pointer-events-none"
          />
        )}
      </button>
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-0" data-v2="wander" data-wander-sort={sort} data-wander-group={group} data-wander-count={layout.count}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 md:px-8 py-2 border-b border-v2-line bg-v2-ground">
        <TextSwitch
          options={[{ value: ALL, label: 'Everything' }, ...groups.map((g) => ({ value: g.name, label: g.name }))]}
          value={group}
          onChange={(v) => setParam('wg', v === ALL ? null : v)}
          label="Series"
          size="text-xs"
        />
        <div className="flex items-center gap-3 ml-auto">
          <span className="v2-data text-v2-ink-muted text-xs" aria-hidden="true">Sort</span>
          <TextSwitch options={GRID_SORTS} value={sort} onChange={(v) => setParam('ws', v === 'series' ? null : v)} label="Sort by" size="text-xs" />
        </div>
      </div>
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
        aria-label="Wander, an endless grid of every work. Drag to move, pinch or scroll to zoom, arrow keys step between works, plus and minus zoom."
      >
        {cam && vp && (
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{ transform: `translate(${vp.w / 2 - cam.x * cam.scale}px, ${vp.h / 2 - cam.y * cam.scale}px) scale(${cam.scale})` }}
          >
            {leaving.map((copy) => workButton(copy.spot, copy.key, copy.x, copy.y, false))}
            {visible.map((copy) => workButton(copy.spot, copy.key, copy.x, copy.y, true))}
          </div>
        )}
        {hint && (
          <p className="absolute left-1/2 bottom-5 -translate-x-1/2 v2-data text-xs text-v2-ink bg-v2-ground/85 px-4 py-2 pointer-events-none whitespace-nowrap" data-wander-hint>
            Drag to move · Scroll or pinch to zoom · It never ends · Choose a series above
          </p>
        )}
        <div className="absolute right-4 bottom-4 flex gap-4" data-wander-zoom>
          <button type="button" className="v2-word text-xs" onClick={() => zoomButton(1.5)}>Closer</button>
          <button type="button" className="v2-word text-xs" onClick={() => zoomButton(1 / 1.5)}>Further</button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 px-5 md:px-8 py-3 border-t border-v2-line bg-v2-ground">
        <p className="v2-data text-xs text-v2-ink-muted" aria-live="polite">
          {group === ALL ? `${layout.count} works` : `${layout.count} ${layout.count === 1 ? 'work' : 'works'} in ${group}`}
        </p>
        <Link to={seeAllHref} className="v2-word text-xs inline-flex items-center">See all</Link>
      </div>

      {forward && <Forward art={forward} originals={originals} loaded={loaded} onClose={() => setForward(null)} />}
    </div>
  );
};

/**
 * A work brought forward to fill the screen, with title, sizes, status, Open
 * and Back. Every size the work is made in can be picked here, not only the
 * one in stock (Adrian: "the goal is for people to pick their size").
 */
const Forward: React.FC<{ art: Artwork; originals: PublicOriginal[] | null; loaded: boolean; onClose: () => void }> = ({ art, originals, loaded, onClose }) => {
  const backRef = useRef<HTMLButtonElement>(null);
  const sizes = sizesOf(art);
  const [size, setSize] = useState(sizes[sizes.length - 1] ?? '');
  useEffect(() => {
    backRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const href = size ? `${piecePath(art)}?size=${encodeURIComponent(size)}` : piecePath(art);
  return (
    <div role="dialog" aria-modal="true" aria-label={displayTitle(art)} className="fixed inset-0 z-50 bg-v2-ground flex flex-col" data-wander-forward>
      <div className="flex-1 min-h-0 p-5 md:p-10 flex items-center justify-center">
        <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="gallery" className="max-h-full w-auto max-w-full object-contain" />
      </div>
      <div className="px-5 md:px-10 pb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="v2-caps text-lg text-v2-ink">{displayTitle(art)}</p>
          {sizes.length > 1 ? (
            <TextSwitch options={sizes.map((s) => ({ value: s, label: s }))} value={size} onChange={setSize} label="Size" className="mt-2" size="text-xs" />
          ) : (
            sizeSummary(art) && <p className="v2-data text-v2-ink-muted mt-2">{sizeSummary(art)}</p>
          )}
          {size && (
            <p className="v2-data text-v2-ink-muted mt-2">
              <StatusLine art={art} size={size} originals={originals} loaded={loaded} prefix={sizes.length > 1 ? `${size} ` : ''} />
            </p>
          )}
        </div>
        <div className="flex items-center gap-6">
          <Link to={href} state={{ from: '/creations?view=wander' }} className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3">Open</Link>
          <button ref={backRef} type="button" className="v2-word text-sm" onClick={onClose}>Back</button>
        </div>
      </div>
    </div>
  );
};

export default WanderCanvas;
