import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';
import { hasAvailableOriginal, type PublicOriginal } from '../../../utils/originals';
import { sizesOf } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import StatusLine from '../foundation/StatusLine';
import TextSwitch from '../foundation/TextSwitch';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { useZoomNavigate } from '../foundation/zoomNavigate';
import { altFor, displayTitle, largestCm, sizeBand, sizeSummary, type SizeBand } from '../workDisplay';
import { coast, imageStep, nextInDirection, normalise, visibleCopies, zoomAbout, type Camera } from './endlessField';
import { groupOf, SIZE_LABELS } from './filters';
import { useAtlasField } from '../foundation/useAtlasField';
import { COLOUR_LABELS, type ColourFamily } from '../../../data/v2/workColours';
import { colourOptions, hasColour, isPlaced, lightOf, ON_GLOBE, placeOptions, readColour } from './wanderFacets';
import { arrangeGrid, CELL, GRID_SORTS, groupsOf, type GridCell, type GridItem, type GridSort } from './gridField';

const CAMERA_KEY = 'v2-wander-camera';
/** Set by a piece page when the visitor zooms out of it: Wander opens close on that work and pulls back. */
export const WANDER_FROM_KEY = 'v2-wander-from';
const HINT_KEY = 'v2-wander-hint-seen';
const MAX_SCALE = 2.5;
const ALL = 'all';

const BANDS: SizeBand[] = ['small', 'medium', 'large'];
const SHOWS: ReadonlyArray<{ value: Show; label: string }> = [
  { value: 'all', label: 'Every work' },
  { value: 'available', label: 'Ready now' },
  { value: 'lit', label: 'Lit from within' },
];
type Show = 'all' | 'available' | 'lit';
/** Larger or Smaller: how big each work sits in its cell. Index 2 is the true relative size. */
export const PIECE_SCALES = [0.6, 0.8, 1, 1.3, 1.7, 2.2] as const;
const DEFAULT_SCALE_STEP = 2;

function readBand(v: string | null): SizeBand | null {
  return v === 'small' || v === 'medium' || v === 'large' ? v : null;
}
function readShow(v: string | null): Show {
  return v === 'available' || v === 'lit' ? v : 'all';
}
function readScaleStep(v: string | null): number {
  const n = Number(v);
  return v !== null && Number.isInteger(n) && n >= 0 && n < PIECE_SCALES.length ? n : DEFAULT_SCALE_STEP;
}
function scaleParam(step: number): string | null {
  return step === DEFAULT_SCALE_STEP ? null : String(step);
}
/** The filter button says what is shown, in a few words. */
function filterWords(group: string, band: SizeBand | null, show: Show, colour: ColourFamily | null = null, place: string | null = null): string {
  const parts = [group === ALL ? 'Everything' : group];
  if (band) parts.push(SIZE_LABELS[band]);
  if (show !== 'all') parts.push(SHOWS.find((s) => s.value === show)!.label);
  if (colour) parts.push(COLOUR_LABELS[colour]);
  if (place) parts.push(place === ON_GLOBE ? 'On the globe' : place);
  return `Filter · ${parts.join(' · ')}`;
}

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
  // More filters, structured (Adrian, 16 December 2026, A18): series, size and
  // what to show. Every one lives in the URL.
  const band = readBand(params.get('wb'));
  const show = readShow(params.get('wf'));
  const scaleStep = readScaleStep(params.get('wz'));
  const pieceScale = PIECE_SCALES[scaleStep];
  const [panel, setPanel] = useState(false);
  // Colour and Place (A18): colour from the photographs, place from the globe.
  const colour = readColour(params.get('wc'));
  const { placements } = useAtlasField();
  const placeList = useMemo(() => placeOptions(placements), [placements]);
  const placeParam = params.get('wp');
  const place = placeParam === ON_GLOBE || (placeParam && placeList.includes(placeParam)) ? placeParam : null;
  const colours = useMemo(() => colourOptions(works.map((a) => a.id)), [works]);
  const layout = useMemo(() => {
    const match = (it: GridItem) => {
      if (group !== ALL && it.group !== group) return false;
      const art = byId.get(it.id)!;
      if (band && sizeBand(art) !== band) return false;
      if (show === 'available' && !hasAvailableOriginal(it.id, loaded ? originals : null)) return false;
      if (show === 'lit' && !art.illuminated) return false;
      if (!hasColour(it.id, colour)) return false;
      if (!isPlaced(it.id, place, placements)) return false;
      return true;
    };
    return arrangeGrid(items, sort, group === ALL && !band && show === 'all' && !colour && !place ? undefined : match);
  }, [items, sort, group, band, show, colour, place, placements, byId, originals, loaded]);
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

  // Zoomed out of a piece page (P20): start close on that work, then pull back
  // until the grid around it shows, so the piece is seen to sit in the canvas.
  const flyRaf = useRef(0);
  useEffect(() => {
    if (!vp) return undefined;
    const from = sessionStorage.getItem(WANDER_FROM_KEY);
    if (!from) return undefined;
    sessionStorage.removeItem(WANDER_FROM_KEY);
    const cell = inCells.find((c) => c.id === from);
    if (!cell) return undefined;
    const end = firstView(vp).scale;
    const startScale = Math.min(MAX_SCALE, (Math.min(vp.w, vp.h) * 0.8) / cell.w);
    const target = { x: cell.x, y: cell.y };
    if (reduced) {
      setCam({ ...target, scale: end });
      return undefined;
    }
    setCam({ ...target, scale: startScale });
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 1100);
      const e = 1 - Math.pow(1 - k, 3);
      setCam({ ...target, scale: startScale * Math.pow(end / startScale, e) });
      if (k < 1) flyRaf.current = requestAnimationFrame(step);
    };
    flyRaf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(flyRaf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp !== null]);

  // A new sort or series: the camera returns to the top of the grid, so the
  // works that glide together are the ones in view.
  const layoutKey = `${sort}|${group}|${band}|${show}|${colour}|${place}`;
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

  // First visit: the canvas drifts a little on its own and breathes in and
  // out once, so it is plain that it moves and zooms (A17). Any touch stops it.
  const driftRaf = useRef(0);
  const drifted = useRef(false);
  useEffect(() => {
    if (!hint || reduced || drifted.current || !cam || !vp) return undefined;
    drifted.current = true;
    let t0 = 0;
    let prev = 0;
    // Relative steps, so it never fights the pull back from a piece page.
    const step = (t: number) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / 3200);
      const wave = Math.sin(k * Math.PI);
      const d = wave - prev;
      const zoom = (1 + 0.12 * wave) / (1 + 0.12 * prev);
      prev = wave;
      setCam((c) => (c ? { x: c.x + CELL * 0.45 * d, y: c.y + CELL * 0.12 * d, scale: c.scale * zoom } : c));
      if (k < 1) driftRaf.current = requestAnimationFrame(step);
    };
    const wait = window.setTimeout(() => {
      driftRaf.current = requestAnimationFrame(step);
    }, 1400);
    return () => window.clearTimeout(wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hint, reduced, cam !== null, vp !== null]);
  useEffect(() => () => cancelAnimationFrame(driftRaf.current), []);

  const touched = () => {
    cancelAnimationFrame(driftRaf.current);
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

  const clearAll = () =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      ['wg', 'wb', 'wf', 'wc', 'wp'].forEach((k) => p.delete(k));
      p.set('view', 'wander');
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

  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const pictureFor = (id: string, publicId: string, boxPx: number) => {
    const step = Math.max(sharpest.current.get(id) ?? 0, imageStep(boxPx, dpr));
    sharpest.current.set(id, step);
    return img(publicId, { w: step });
  };

  // The matches in every repeat near the view, and the works the filter left
  // out, still at their old place in the first repeat, dropping away.
  const visible = cam && vp ? visibleCopies(inCells, cam, vp, tile, 160) : [];
  // A warm light stands behind the work nearest the middle of the view, like
  // the render he liked (E2-A); it moves to the next work as you wander.
  const lit = useMemo(() => {
    if (!cam || visible.length === 0) return null;
    let best = visible[0];
    let bestD = Infinity;
    for (const c of visible) {
      const d = Math.hypot(c.x - cam.x, c.y - cam.y);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }, [visible, cam]);
  const litKey = lit?.key ?? null;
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
    // Larger or Smaller (A18): every work grows or shrinks in its own cell, the grid keeps its rhythm.
    const w = Math.min(CELL * 0.92, cell.w * pieceScale);
    const lit = inGrid && key === litKey;
    // Fed works glow from behind (A18 with G-rules: glow is how much the piece is fed), like their light on the globe.
    const fed = lightOf(cell.id, placements);
    return (
      <button
        key={key}
        type="button"
        className="absolute left-0 top-0 flex items-center justify-center"
        style={{
          width: w,
          height: w,
          // A work the filter leaves out folds back off the canvas, hinged at its foot, and sinks away.
          transform: `translate(${x - w / 2}px, ${y - w / 2 + (inGrid ? 0 : CELL * 0.3)}px) perspective(900px) rotateX(${inGrid ? 0 : 78}deg) scale(${inGrid ? 1 : 0.85})`,
          transformOrigin: '50% 100%',
          opacity: inGrid ? 1 : 0,
          transition: glide,
          pointerEvents: inGrid ? undefined : 'none',
        }}
        onClick={() => open(cell)}
        aria-label={displayTitle(art)}
        aria-hidden={inGrid ? undefined : true}
        data-wander-work={inGrid ? cell.id : undefined}
        data-wander-leaving={inGrid ? undefined : cell.id}
        data-wander-lit={lit || undefined}
        data-wander-fed={fed > 0 ? fed.toFixed(2) : undefined}
        tabIndex={inGrid ? 0 : -1}
      >
        {fed > 0 && <span aria-hidden="true" className="v2-wander-fed" style={{ opacity: fed }} />}
        {/* The real photograph at every zoom (A17): a small thumbnail far out, sharper steps as you come in. */}
        <img
          src={pictureFor(cell.id, art.coverImage, cell.w * (cam?.scale ?? 1))}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className="v2-wander-art max-w-full max-h-full object-contain pointer-events-none"
        />
      </button>
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-0" data-v2="wander" data-wander-sort={sort} data-wander-group={group} data-wander-count={layout.count}>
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
            {lit && (
              <div
                aria-hidden="true"
                className="v2-wander-pool absolute left-0 top-0 pointer-events-none"
                style={{ width: CELL * 1.6, height: CELL * 1.6, transform: `translate(${lit.x - CELL * 0.8}px, ${lit.y - CELL * 0.8}px)`, transition: glide }}
                data-wander-pool
              />
            )}
            {leaving.map((copy) => workButton(copy.spot, copy.key, copy.x, copy.y, false))}
            {visible.map((copy) => workButton(copy.spot, copy.key, copy.x, copy.y, true))}
          </div>
        )}
        {hint && (
          // Top centre, clear of Closer and Further, on a solid ground so it reads over any art; it wraps on a phone.
          <p className="absolute left-4 right-4 top-4 mx-auto w-fit max-w-[min(36rem,calc(100%-2rem))] text-center v2-data text-xs leading-relaxed text-v2-ink bg-v2-ground px-4 py-2 border border-v2-line pointer-events-none" data-wander-hint>
            Drag to move · Scroll or pinch to zoom · It never ends · Filter and size below
          </p>
        )}
        {/* One small dock (A18): fun, minimal, easy to switch. Filters open above it. */}
        <div className="v2-dock" data-wander-dock onPointerDown={(e) => e.stopPropagation()}>
          {panel && (
            <div className="v2-dock-panel" data-wander-filters>
              <div className="flex flex-col gap-1.5">
                <span className="v2-data v2-micro text-v2-ink-muted">Series</span>
                <TextSwitch
                  options={[{ value: ALL, label: 'Everything' }, ...groups.map((g) => ({ value: g.name, label: g.name }))]}
                  value={group}
                  onChange={(v) => setParam('wg', v === ALL ? null : v)}
                  label="Series"
                  size="text-xs"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="v2-data v2-micro text-v2-ink-muted">Size</span>
                <TextSwitch
                  options={[{ value: 'any', label: 'Any size' }, ...BANDS.map((b) => ({ value: b, label: SIZE_LABELS[b] }))]}
                  value={band ?? 'any'}
                  onChange={(v) => setParam('wb', v === 'any' ? null : v)}
                  label="Size band"
                  size="text-xs"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="v2-data v2-micro text-v2-ink-muted">Show</span>
                <TextSwitch options={SHOWS} value={show} onChange={(v) => setParam('wf', v === 'all' ? null : v)} label="Show" size="text-xs" />
              </div>
              {colours.length > 1 && (
                <div className="flex flex-col gap-1.5" data-wander-colours>
                  <span className="v2-data v2-micro text-v2-ink-muted">Colour</span>
                  <TextSwitch
                    options={[{ value: 'any', label: 'Every colour' }, ...colours]}
                    value={colour ?? 'any'}
                    onChange={(v) => setParam('wc', v === 'any' ? null : v)}
                    label="Colour"
                    size="text-xs"
                  />
                </div>
              )}
              {placeList.length > 0 && (
                <div className="flex flex-col gap-1.5" data-wander-places>
                  <span className="v2-data v2-micro text-v2-ink-muted">Place</span>
                  <TextSwitch
                    options={[{ value: 'any', label: 'Anywhere' }, { value: ON_GLOBE, label: 'On the globe' }, ...placeList.map((c) => ({ value: c, label: c }))]}
                    value={place ?? 'any'}
                    onChange={(v) => setParam('wp', v === 'any' ? null : v)}
                    label="Place"
                    size="text-xs"
                  />
                </div>
              )}
              {(group !== ALL || band || show !== 'all' || colour || place) && (
                <button type="button" className="v2-word text-xs self-start" onClick={clearAll} data-wander-clear>
                  Show every work
                </button>
              )}
            </div>
          )}
          <div className="v2-dock-bar">
            <button type="button" className="v2-word text-xs" aria-expanded={panel} onClick={() => setPanel((o) => !o)} data-wander-filter-toggle>
              {filterWords(group, band, show, colour, place)}
            </button>
            <span aria-hidden="true" className="v2-dock-sep" />
            <TextSwitch options={GRID_SORTS} value={sort} onChange={(v) => setParam('ws', v === 'series' ? null : v)} label="Sort by" size="text-xs" />
            <span aria-hidden="true" className="v2-dock-sep" />
            <div role="group" aria-label="Piece size" className="flex items-center gap-3" data-wander-scale={scaleStep}>
              <button type="button" className="v2-word text-xs" disabled={scaleStep === 0} onClick={() => setParam('wz', scaleParam(scaleStep - 1))}>Smaller</button>
              <button type="button" className="v2-word text-xs" disabled={scaleStep === PIECE_SCALES.length - 1} onClick={() => setParam('wz', scaleParam(scaleStep + 1))}>Larger</button>
            </div>
            <span aria-hidden="true" className="v2-dock-sep" />
            <div className="flex items-center gap-3" data-wander-zoom>
              <button type="button" className="v2-word text-xs" onClick={() => zoomButton(1.5)}>Closer</button>
              <button type="button" className="v2-word text-xs" onClick={() => zoomButton(1 / 1.5)}>Further</button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 px-5 md:px-8 py-3 border-t border-v2-line bg-v2-ground">
        <p className="v2-data text-xs text-v2-ink-muted" aria-live="polite">
          {`${layout.count} ${layout.count === 1 ? 'work' : 'works'}${group === ALL || band || show !== 'all' || colour || place ? '' : ` in ${group}`}`}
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
  const zoomTo = useZoomNavigate();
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
        <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="gallery" className="v2-zoom-art max-h-full w-auto max-w-full object-contain" />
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
          <Link
            to={href}
            state={{ from: '/creations?view=wander' }}
            onClick={(e) => {
              // Open flies this picture into the piece page (zoomNavigate.ts).
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              zoomTo(href, { state: { from: '/creations?view=wander' } });
            }}
            className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3">Open</Link>
          <button ref={backRef} type="button" className="v2-word text-sm" onClick={onClose}>Back</button>
        </div>
      </div>
    </div>
  );
};

export default WanderCanvas;
