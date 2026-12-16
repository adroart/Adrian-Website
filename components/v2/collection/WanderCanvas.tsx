import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { COLOUR_LABELS, WORK_COLOURS, type ColourFamily } from '../../../data/v2/workColours';
import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';
import { hasAvailableOriginal, sizesOf, type PublicOriginal } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import StatusLine from '../foundation/StatusLine';
import TextSwitch from '../foundation/TextSwitch';
import { useAtlasField } from '../foundation/useAtlasField';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { useZoomNavigate } from '../foundation/zoomNavigate';
import { altFor, displayTitle, largestCm, sizeBand, sizeSummary, type SizeBand } from '../workDisplay';
import { coast, imageStep, nextInDirection, normalise, visibleCopies, zoomAbout, type Camera } from './endlessField';
import { groupOf } from './filters';
import { arrangeGrid, CELL, GRID_SORTS, groupsOf, type GridItem, type GridSort } from './gridField';
import WanderDock, { type Show } from './WanderDock';
import { colourOptions, hasColour, isPlaced, lightOf, ON_GLOBE, placeOptions, readColour } from './wanderFacets';
import { arrivalScale, depthOf, DRIFT, DRIFT_IDLE_MS, ENTER_FACTOR, MAX_SCALE, MIN_SCALE, restView, scaleAt, teachFrame, type TeachDot } from './wanderView';

const CAMERA_KEY = 'v2-wander-camera';
/** Set by a piece page when the visitor zooms out of it: Wander opens close on that work and pulls back. */
export const WANDER_FROM_KEY = 'v2-wander-from';
const HINT_KEY = 'v2-wander-hint-seen';
const ALL = 'all';

/** How big each work sits in its cell. Step 2 is the true relative size; the canvas opens fuller than that. */
export const PIECE_SCALES = [0.6, 0.8, 1, 1.3, 1.7, 2.2] as const;
const DEFAULT_SCALE_STEP = 5;
/** A work's name appears under it once its cell is this wide on screen. */
const NAME_AT_PX = 420;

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

function readCamera(): Camera | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(CAMERA_KEY) ?? 'null');
    return c && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.scale) ? c : null;
  } catch {
    return null;
  }
}

type Phase =
  | { kind: 'arrive'; t0: number; from: number; to: number }
  | { kind: 'teach'; t0: number; pan: { x: number; y: number }; zoom: number }
  | { kind: 'rest' };

interface WorkProps {
  id: string;
  title: string;
  src: string;
  x: number;
  y: number;
  w: number;
  inGrid: boolean;
  lit: boolean;
  fed: number;
  glide: string | undefined;
  onOpen: (id: string) => void;
}

/** One work on the canvas. Memoised: the canvas moves every frame, a work only when the grid regathers. */
const Work = React.memo<WorkProps>(({ id, title, src, x, y, w, inGrid, lit, fed, glide, onOpen }) => (
  <button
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
    onClick={() => onOpen(id)}
    aria-label={title}
    aria-hidden={inGrid ? undefined : true}
    data-wander-work={inGrid ? id : undefined}
    data-wander-leaving={inGrid ? undefined : id}
    data-wander-lit={lit || undefined}
    data-wander-fed={fed > 0 ? fed.toFixed(2) : undefined}
    tabIndex={inGrid ? 0 : -1}
  >
    {fed > 0 && <span aria-hidden="true" className="v2-wander-fed" style={{ opacity: fed }} />}
    {/* The real photograph at every zoom (A17): a small thumbnail far out, sharper steps as you come in. */}
    <img src={src} alt="" loading="lazy" decoding="async" draggable={false} className="v2-wander-art max-w-full max-h-full object-contain pointer-events-none" />
  </button>
));
Work.displayName = 'Work';

/**
 * Wander (A17, A18, A20; Adrian, 16 December 2026): every work in an infinite
 * grid of rows and columns that never ends in any direction (gridField.ts,
 * endlessField.ts), filling the screen edge to edge with nothing laid over it
 * but one small dock and a depth line.
 *
 * Nothing on it is explained in words; the canvas shows how it works
 * (wanderView.ts). It opens far out and dives in. On the first visit a shown
 * hand drags it and spreads it. Left alone it drifts. Held, it gives a little
 * under the hand, and let go it coasts.
 *
 * Moving: drag, two fingers on a trackpad, a wheel, or the arrow keys (which
 * step from work to work). Depth: pinch, hold Control or Command and scroll,
 * double tap the ground, plus and minus, or slide the bead on the depth
 * line. Closer in, pictures sharpen (100 to 1600 px) and the middle work's
 * name appears under it; spread past the closest view and you walk into the
 * work. Tapping a work brings it forward, where a size can be picked.
 *
 * Filters, sort and piece size live in the URL (?wg, wb, wf, wc, wp, ws, wz),
 * so Back and a shared link land on the same grid. Reduced motion: no dive,
 * no shown hand, no drift, no glide, no coast.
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
  // Each series is shown by one of its own works.
  const series = useMemo(
    () => groups.map((g) => ({ ...g, cover: works.find((a) => groupOf(a) === g.name)!.coverImage })),
    [groups, works],
  );
  const sortParam = params.get('ws');
  const sort: GridSort = GRID_SORTS.some((s) => s.value === sortParam) ? (sortParam as GridSort) : 'series';
  const groupParam = params.get('wg');
  const group = groups.some((g) => g.name === groupParam) ? groupParam! : ALL;
  const band = readBand(params.get('wb'));
  const show = readShow(params.get('wf'));
  const scaleStep = readScaleStep(params.get('wz'));
  const pieceScale = PIECE_SCALES[scaleStep];
  // Colour from the photographs, place from the globe.
  const colour = readColour(params.get('wc'));
  const { placements } = useAtlasField();
  const placeList = useMemo(() => placeOptions(placements), [placements]);
  const placeParam = params.get('wp');
  const place = placeParam === ON_GLOBE || (placeParam && placeList.includes(placeParam)) ? placeParam : null;
  const colours = useMemo(() => colourOptions(works.map((a) => a.id)), [works]);
  const filtered = group !== ALL || !!band || show !== 'all' || !!colour || !!place;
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
    return arrangeGrid(items, sort, filtered ? match : undefined);
  }, [items, sort, group, band, show, colour, place, placements, byId, originals, loaded, filtered]);
  const inCells = useMemo(() => layout.cells.filter((c) => c.in), [layout]);
  const tile = layout.tile;

  const reduced = useReducedMotion();
  const viewportRef = useRef<HTMLDivElement>(null);
  const [vp, setVp] = useState<{ w: number; h: number } | null>(null);
  const [cam, setCam] = useState<Camera | null>(() => (typeof window === 'undefined' ? null : readCamera()));
  const [forward, setForward] = useState<Artwork | null>(null);
  const [held, setHeld] = useState(false);
  const [ghost, setGhost] = useState<TeachDot[]>([]);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const velocity = useRef({ x: 0, y: 0 });
  const lastMove = useRef({ t: 0, vx: 0, vy: 0 });
  const coastRaf = useRef(0);
  const phase = useRef<Phase>({ kind: 'rest' });
  /** When the visitor last touched the canvas. The drift waits on it. */
  const lastTouch = useRef(0);
  const paused = useRef(false);
  const trayOpen = useRef(false);
  /** How far past the closest view the fingers have spread. */
  const beyond = useRef(1);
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

  // Arrival. From a piece page (P20): start close on that work and pull back
  // until the grid around it shows. Otherwise, on a fresh visit: open far out
  // and dive in, then show the hand once.
  const flyRaf = useRef(0);
  useEffect(() => {
    if (!vp) return undefined;
    const rest = restView(vp);
    const from = sessionStorage.getItem(WANDER_FROM_KEY);
    const cell = from ? inCells.find((c) => c.id === from) : undefined;
    sessionStorage.removeItem(WANDER_FROM_KEY);
    lastTouch.current = performance.now();
    if (cell) {
      const startScale = Math.min(MAX_SCALE, (Math.min(vp.w, vp.h) * 0.8) / cell.w);
      const target = { x: cell.x, y: cell.y };
      if (reduced) {
        setCam({ ...target, scale: rest.scale });
        return undefined;
      }
      setCam({ ...target, scale: startScale });
      const t0 = performance.now();
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / 1100);
        const e = 1 - Math.pow(1 - k, 3);
        setCam({ ...target, scale: startScale * Math.pow(rest.scale / startScale, e) });
        if (k < 1) flyRaf.current = requestAnimationFrame(step);
      };
      flyRaf.current = requestAnimationFrame(step);
      return () => cancelAnimationFrame(flyRaf.current);
    }
    if (cam) return undefined;
    if (reduced) {
      setCam(rest);
      return undefined;
    }
    const far = arrivalScale(rest.scale);
    setCam({ ...rest, scale: far });
    phase.current = { kind: 'arrive', t0: performance.now() + 700, from: far, to: rest.scale };
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp !== null]);

  // A new sort or filter: the camera returns to the first works, so the ones
  // that glide together are the ones in view.
  const layoutKey = `${sort}|${group}|${band}|${show}|${colour}|${place}`;
  const lastKey = useRef(layoutKey);
  useEffect(() => {
    if (lastKey.current === layoutKey || !vp) return;
    lastKey.current = layoutKey;
    stopCoast();
    lastTouch.current = performance.now();
    setCam((c) => restView(vp, c?.scale));
  }, [layoutKey, vp]);

  // Remember where the visitor stood, a moment after they stop.
  useEffect(() => {
    if (!cam) return undefined;
    const t = window.setTimeout(() => sessionStorage.setItem(CAMERA_KEY, JSON.stringify(normalise(cam, tile))), 250);
    return () => window.clearTimeout(t);
  }, [cam, tile]);

  /** Any touch of the canvas: the dive and the shown hand stop, the drift rests. */
  const touched = useCallback(() => {
    lastTouch.current = performance.now();
    beyond.current = 1;
    if (phase.current.kind === 'rest') return;
    if (phase.current.kind === 'teach') sessionStorage.setItem(HINT_KEY, '1');
    phase.current = { kind: 'rest' };
    setGhost([]);
  }, []);

  // The life of the canvas: the dive, the shown hand, then a slow drift
  // whenever it has been left alone.
  useEffect(() => {
    if (!vp || reduced) return undefined;
    let raf = 0;
    let last = performance.now();
    const cx = vp.w / 2;
    const cy = vp.h / 2;
    const tick = (t: number) => {
      const dt = Math.min(64, t - last);
      last = t;
      const p = phase.current;
      if (p.kind === 'arrive') {
        const k = Math.max(0, Math.min(1, (t - p.t0) / 1700));
        const e = 1 - Math.pow(1 - k, 4);
        setCam((c) => (c ? { ...c, scale: p.from * Math.pow(p.to / p.from, e) } : c));
        if (k >= 1) {
          phase.current = sessionStorage.getItem(HINT_KEY) ? { kind: 'rest' } : { kind: 'teach', t0: t + 300, pan: { x: 0, y: 0 }, zoom: 1 };
          lastTouch.current = t - DRIFT_IDLE_MS;
        }
      } else if (p.kind === 'teach') {
        const f = teachFrame(t - p.t0, vp);
        const dx = f.pan.x - p.pan.x;
        const dy = f.pan.y - p.pan.y;
        const dz = f.zoom / p.zoom;
        p.pan = f.pan;
        p.zoom = f.zoom;
        setCam((c) => (c ? zoomAbout({ ...c, x: c.x - dx / c.scale, y: c.y - dy / c.scale }, vp, cx, cy, dz, MIN_SCALE, MAX_SCALE) : c));
        setGhost(f.dots);
        if (f.done) {
          sessionStorage.setItem(HINT_KEY, '1');
          phase.current = { kind: 'rest' };
          setGhost([]);
          lastTouch.current = t - DRIFT_IDLE_MS;
        }
      } else if (!paused.current && !trayOpen.current && pointers.current.size === 0 && !coastRaf.current && !document.hidden) {
        const idle = t - lastTouch.current - DRIFT_IDLE_MS;
        if (idle > 0) {
          const ramp = Math.min(1, idle / 1500);
          setCam((c) => (c ? { ...c, x: c.x + (DRIFT.x * ramp * dt) / 1000 / c.scale, y: c.y + (DRIFT.y * ramp * dt) / 1000 / c.scale } : c));
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [vp, reduced]);
  useEffect(() => {
    paused.current = forward !== null;
    lastTouch.current = performance.now();
  }, [forward]);

  function stopCoast() {
    if (coastRaf.current) cancelAnimationFrame(coastRaf.current);
    coastRaf.current = 0;
    velocity.current = { x: 0, y: 0 };
  }
  useEffect(() => stopCoast, []);

  const zoomAt = useCallback((px: number, py: number, factor: number) => {
    if (!vp) return;
    setCam((c) => (c ? zoomAbout(c, vp, px, py, factor, MIN_SCALE, MAX_SCALE) : c));
  }, [vp]);

  /** A zoom that eases over a moment, for a key, a double tap or the depth line. */
  const easeRaf = useRef(0);
  const easeZoom = useCallback((px: number, py: number, factor: number) => {
    cancelAnimationFrame(easeRaf.current);
    if (reduced) {
      zoomAt(px, py, factor);
      return;
    }
    const t0 = performance.now();
    let done = 1;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 320);
      const now = Math.pow(factor, 1 - Math.pow(1 - k, 3));
      zoomAt(px, py, now / done);
      done = now;
      if (k < 1) easeRaf.current = requestAnimationFrame(step);
    };
    easeRaf.current = requestAnimationFrame(step);
  }, [reduced, zoomAt]);
  useEffect(() => () => cancelAnimationFrame(easeRaf.current), []);

  const litId = useRef<string | null>(null);
  const camRef = useRef(cam);
  camRef.current = cam;
  /** Spreading past the closest view walks into the work in the middle. */
  const pushIn = (factor: number) => {
    const c = camRef.current;
    if (!c || factor <= 1 || c.scale < MAX_SCALE * 0.999) {
      beyond.current = 1;
      return;
    }
    beyond.current *= factor;
    if (beyond.current < ENTER_FACTOR || !litId.current) return;
    beyond.current = 1;
    const art = byId.get(litId.current);
    if (art) setForward(art);
  };

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const wasBeyond = beyond.current;
      touched();
      const unit = e.deltaMode === 1 ? 16 : 1;
      if (e.ctrlKey || e.metaKey) {
        // A pinch on a trackpad arrives as a wheel with Control held.
        const rect = el.getBoundingClientRect();
        const factor = Math.exp(-e.deltaY * unit * 0.01);
        beyond.current = wasBeyond;
        pushIn(factor);
        zoomAt(e.clientX - rect.left, e.clientY - rect.top, factor);
      } else {
        // Two fingers, or a wheel, move the canvas the way they would move a page, in every direction.
        const dx = (e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX) * unit;
        const dy = (e.shiftKey && e.deltaX === 0 ? 0 : e.deltaY) * unit;
        setCam((c) => (c ? { ...c, x: c.x + dx / c.scale, y: c.y + dy / c.scale } : c));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const onPointerDown = (e: React.PointerEvent) => {
    stopCoast();
    lastTouch.current = performance.now();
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
        setHeld(true);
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
      const wasBeyond = beyond.current;
      touched();
      if (before > 0) {
        beyond.current = wasBeyond;
        pushIn(after / before);
        zoomAt((e.clientX + other.x) / 2 - rect.left, (e.clientY + other.y) / 2 - rect.top, after / before);
      }
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const wasDrag = pointers.current.size === 1 && moved.current > 6;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) setHeld(false);
    lastTouch.current = performance.now();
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
      lastTouch.current = t;
      coastRaf.current = velocity.current.x !== 0 || velocity.current.y !== 0 ? requestAnimationFrame(tick) : 0;
    };
    coastRaf.current = requestAnimationFrame(tick);
  };

  // Double tap the ground to come closer, with Shift to step back.
  const onDoubleClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-wander-work]')) return;
    const rect = viewportRef.current!.getBoundingClientRect();
    touched();
    easeZoom(e.clientX - rect.left, e.clientY - rect.top, e.shiftKey ? 1 / 1.8 : 1.8);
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

  /** From a work brought forward: gather the works like it, and only those. */
  const gather = (key: 'wg' | 'wc', value: string) => {
    setForward(null);
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      ['wg', 'wb', 'wf', 'wc', 'wp'].forEach((k) => p.delete(k));
      p.set('view', 'wander');
      p.set(key, value);
      return p;
    }, { replace: true });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!cam || !vp) return;
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      touched();
      easeZoom(vp.w / 2, vp.h / 2, 1.5);
      return;
    }
    if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      touched();
      easeZoom(vp.w / 2, vp.h / 2, 1 / 1.5);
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

  const open = useCallback((id: string) => {
    if (moved.current > 6) return;
    const art = byId.get(id);
    if (art) setForward(art);
  }, [byId]);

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
  let lit: (typeof visible)[number] | null = null;
  if (cam) {
    let bestD = Infinity;
    for (const c of visible) {
      const d = Math.hypot(c.x - cam.x, c.y - cam.y);
      if (d < bestD) {
        bestD = d;
        lit = c;
      }
    }
  }
  const litKey = lit?.key ?? null;
  litId.current = lit?.spot.id ?? null;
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

  const work = (copy: (typeof visible)[number], inGrid: boolean) => {
    const cell = copy.spot;
    const art = byId.get(cell.id)!;
    // Every work grows or shrinks in its own cell (A18); the grid keeps its rhythm.
    const w = Math.min(CELL * 0.92, cell.w * pieceScale);
    return (
      <Work
        key={copy.key}
        id={cell.id}
        title={displayTitle(art)}
        src={pictureFor(cell.id, art.coverImage, w * (cam?.scale ?? 1))}
        x={copy.x}
        y={copy.y}
        w={w}
        inGrid={inGrid}
        lit={inGrid && copy.key === litKey}
        // Fed works glow from behind, as bright as their light on the globe.
        fed={lightOf(cell.id, placements)}
        glide={glide}
        onOpen={open}
      />
    );
  };

  // The depth line: drag the bead, or press the line, to come closer or step back.
  const depth = cam ? depthOf(cam.scale) : 0;
  const railRef = useRef<HTMLDivElement>(null);
  const railTo = (clientY: number) => {
    const rect = railRef.current?.getBoundingClientRect();
    if (!rect || !vp || !camRef.current) return;
    const k = 1 - (clientY - rect.top) / rect.height;
    touched();
    zoomAt(vp.w / 2, vp.h / 2, scaleAt(k) / camRef.current.scale);
  };
  const onRailKey = (e: React.KeyboardEvent) => {
    if (!vp) return;
    const up = e.key === 'ArrowUp' || e.key === 'ArrowRight';
    const down = e.key === 'ArrowDown' || e.key === 'ArrowLeft';
    if (!up && !down) return;
    e.preventDefault();
    e.stopPropagation();
    touched();
    easeZoom(vp.w / 2, vp.h / 2, up ? 1.4 : 1 / 1.4);
  };

  const litW = lit ? Math.min(CELL * 0.92, lit.spot.w * pieceScale) : 0;
  const named = lit && cam && ghost.length === 0 && cam.scale * CELL >= NAME_AT_PX ? byId.get(lit.spot.id) : null;

  return (
    <div className="flex flex-col flex-1 min-h-0" data-v2="wander" data-wander-sort={sort} data-wander-group={group} data-wander-count={layout.count}>
      <div
        ref={viewportRef}
        className="v2-wander relative flex-1 min-h-0 overflow-hidden touch-none select-none bg-v2-ground"
        data-held={held || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
        tabIndex={0}
        role="region"
        aria-label="Wander, an endless grid of every work. Drag or scroll to move in any direction, pinch to zoom, arrow keys step between works, plus and minus zoom."
      >
        {cam && vp && (
          <div className="v2-wander-hold absolute inset-0">
            <div
              className="absolute left-0 top-0 origin-top-left will-change-transform"
              style={{ transform: `translate(${vp.w / 2 - cam.x * cam.scale}px, ${vp.h / 2 - cam.y * cam.scale}px) scale(${cam.scale})` }}
              data-wander-scale-now={cam.scale.toFixed(3)}
            >
              {lit && (
                <div
                  aria-hidden="true"
                  className="v2-wander-pool absolute left-0 top-0 pointer-events-none"
                  style={{ width: CELL * 1.6, height: CELL * 1.6, transform: `translate(${lit.x - CELL * 0.8}px, ${lit.y - CELL * 0.8}px)`, transition: glide }}
                  data-wander-pool
                />
              )}
              {leaving.map((copy) => work(copy, false))}
              {visible.map((copy) => work(copy, true))}
              {named && lit && (
                // Close in, the middle work says its name, under the piece and never over it (D4).
                <p
                  className="v2-wander-name v2-data v2-micro text-v2-ink-muted absolute left-0 top-0 whitespace-nowrap pointer-events-none"
                  style={{ transform: `translate(${lit.x}px, ${lit.y + litW / 2}px) scale(${1 / cam.scale}) translate(-50%, 1rem)` }}
                  data-wander-name
                >
                  {displayTitle(named)}
                </p>
              )}
            </div>
          </div>
        )}
        {/* The art runs off every edge into the dark, so it is plain there is more that way. */}
        <div aria-hidden="true" className="v2-wander-edge" />
        {ghost.map((d, i) => (
          // The shown hand: first one point dragging, then two spreading.
          <span key={i} aria-hidden="true" className="v2-wander-ghost" data-down={d.down || undefined} data-wander-ghost style={{ transform: `translate(${d.x}px, ${d.y}px)`, opacity: d.opacity }} />
        ))}
        <div
          ref={railRef}
          className="v2-depth"
          role="slider"
          tabIndex={0}
          aria-label="Zoom"
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(depth * 100)}
          data-wander-depth
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            railTo(e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.buttons || e.pointerType === 'touch') railTo(e.clientY);
          }}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={onRailKey}
        >
          <span className="v2-depth-bead" style={{ top: `${(1 - depth) * 100}%` }} />
        </div>
        <WanderDock
          count={layout.count}
          filtered={filtered}
          onClear={clearAll}
          series={series}
          group={group === ALL ? null : group}
          onGroup={(g) => setParam('wg', g)}
          colours={colours}
          colour={colour}
          onColour={(c) => setParam('wc', c)}
          band={band}
          onBand={(b) => setParam('wb', b)}
          show={show}
          onShow={(s) => setParam('wf', s === 'all' ? null : s)}
          places={placeList}
          place={place}
          onPlace={(pl) => setParam('wp', pl)}
          sort={sort}
          onSort={(s) => setParam('ws', s === 'series' ? null : s)}
          scaleStep={scaleStep}
          scaleSteps={PIECE_SCALES.length}
          onScaleStep={(n) => setParam('wz', n === DEFAULT_SCALE_STEP ? null : String(n))}
          seeAllHref={seeAllHref}
          onOpenChange={(o) => {
            trayOpen.current = o;
            lastTouch.current = performance.now();
          }}
        />
      </div>

      {forward && <Forward art={forward} originals={originals} loaded={loaded} onClose={() => setForward(null)} onGather={gather} />}
    </div>
  );
};

/**
 * A work brought forward to fill the screen, with title, sizes, status, Open
 * and Back. Every size the work is made in can be picked here, not only the
 * one in stock (Adrian: "the goal is for people to pick their size"). Its
 * series and its colours sit beside it as small seeds: touch one and the
 * canvas gathers the works like it.
 */
const Forward: React.FC<{ art: Artwork; originals: PublicOriginal[] | null; loaded: boolean; onClose: () => void; onGather: (key: 'wg' | 'wc', value: string) => void }> = ({ art, originals, loaded, onClose, onGather }) => {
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
          <div role="group" aria-label="More like this" className="flex items-center gap-1 mt-2 -ml-2" data-wander-kin>
            <button type="button" className="v2-pick" aria-label={`Gather ${groupOf(art)}`} title={`Gather ${groupOf(art)}`} onClick={() => onGather('wg', groupOf(art))}>
              <img className="v2-pick-art" src={img(art.coverImage, { w: 100 })} alt="" draggable={false} />
            </button>
            {(WORK_COLOURS[art.id] ?? []).map((c: ColourFamily) => (
              <button key={c} type="button" className="v2-pick" aria-label={`Gather ${COLOUR_LABELS[c]}`} title={`Gather ${COLOUR_LABELS[c]}`} onClick={() => onGather('wc', c)}>
                <span className="v2-swatch" data-colour={c} />
              </button>
            ))}
          </div>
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
