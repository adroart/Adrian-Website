import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { cutoutAt } from '../../../data/v2/cutouts';
import type { Artwork } from '../../../types';
import { formatPrice } from '../../../utils/formatPrice';
import { img } from '../../../utils/media';
import { hasAvailableOriginal, type PublicOriginal } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import { useAtlasField } from '../foundation/useAtlasField';
import { useHeld } from '../foundation/useHeld';
import { wheelGate } from '../foundation/wheelGate';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { useZoomNavigate } from '../foundation/zoomNavigate';
import { displayTitle, type SizeBand } from '../workDisplay';
import { bandOf, canvasBox, PX_PER_CM, SIGNATURE_BOOST } from './canvasSize';
import { coast, imageStep, nextInDirection, normalise, visibleCopies, zoomAbout, type Camera } from './endlessField';
import { groupOf } from './filters';
import { arrangeGrid, CELL, UNIT, GRID_SORTS, groupsOf, type GridExtra, type GridItem, type GridSort } from './gridField';
import CutImage from './CutImage';
import WanderDock, { type Show } from './WanderDock';
import { colourOptions, hasColour, isPlaced, lightOf, ON_GLOBE, placeOptions, readColour } from './wanderFacets';
import { arrivalWait, depthOf, DRIFT, DRIFT_IDLE_MS, easeScale, ENTER_FACTOR, fitScale, furthestScale, holdIn, MAX_SCALE, pageArtScale, restView, scaleAt, teachFrame, type TeachDot } from './wanderView';

const CAMERA_KEY = 'v2-wander-camera';
/** Set by a piece page when the visitor zooms out of it: Wander opens close on that work and pulls back. */
export const WANDER_FROM_KEY = 'v2-wander-from';
/** Beside it, where the art stood on the piece page, as {x, y, w, h} in window pixels: the pull back starts from exactly there (R25). */
export const WANDER_FROM_RECT_KEY = 'v2-wander-from-rect';
const HINT_KEY = 'v2-wander-hint-seen';
const ALL = 'all';
/** The engine can repeat a grid like a tiled floor. Wander shows every work once, so its one tile is larger than any view. */
const ONCE = { w: 1e9, h: 1e9 };

/** How big each work sits in its room. The last step is its true relative size (A42); the others draw every work smaller by the same share. */
export const PIECE_SCALES = [0.6, 0.8, 1, 1.3, 1.7, 2.2] as const;
const DEFAULT_SCALE_STEP = 5;
/**
 * A small lit note set into the wall among the works (A45; Adrian, 16 December 2026: "a little note inside of
 * the whole wall that lives in a square that's illuminated"): most pieces can be made larger or smaller.
 * The words are proposed, not yet his.
 */
export const SIZE_NOTE = { lead: 'Most pieces can be made in your size.', more: 'Larger or smaller. Ask for yours.', href: '/commission/personal' } as const;
const NOTES: readonly GridExtra[] = [{ item: { id: 'note:size', group: '', title: '', cm: null, box: { w: 400, h: 400 } }, min: 7 }];
/** A work's name appears under it once its cell is this wide on screen. */
const NAME_AT_PX = 520;
/** Press a work this long without moving and it is held. */
const LONG_PRESS_MS = 480;

/** The lowest published price of a work, or null: sold works and works priced on request have none. */
export function fromPrice(art: Pick<Artwork, 'availability' | 'price' | 'sizeVariants'>): number | null {
  if (art.availability === 'SOLD') return null;
  const all = [art.price, ...(art.sizeVariants ?? []).map((v) => v.price)].filter((n): n is number => typeof n === 'number' && n > 0);
  return all.length ? Math.min(...all) : null;
}

function readBand(v: string | null): SizeBand | null {
  return v === 'small' || v === 'medium' || v === 'large' ? v : null;
}
function readShow(v: string | null): Show {
  return v === 'available' || v === 'priced' || v === 'lit' || v === 'held' ? v : 'all';
}
function readScaleStep(v: string | null): number {
  const n = Number(v);
  return v !== null && Number.isInteger(n) && n >= 0 && n < PIECE_SCALES.length ? n : DEFAULT_SCALE_STEP;
}

/** The place last looked at, kept only for the same gathering of works: another series or order starts from its own resting view. */
function readCamera(of: string): Camera | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(CAMERA_KEY) ?? 'null');
    return c && c.of === of && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.scale) ? { x: c.x, y: c.y, scale: c.scale } : null;
  } catch {
    return null;
  }
}

type Phase =
  | { kind: 'teach'; t0: number; pan: { x: number; y: number }; zoom: number }
  | { kind: 'rest' };

interface WorkProps {
  id: string;
  title: string;
  price: string | null;
  src: string;
  wait: number;
  x: number;
  y: number;
  w: number;
  h: number;
  inGrid: boolean;
  lit: boolean;
  fed: number;
  kept: boolean;
  /** Being walked into: its picture flies to the piece page. */
  entering: boolean;
  named: boolean;
  glide: string | undefined;
  onOpen: (id: string) => void;
}

/** One work on the canvas. Memoised: the canvas moves every frame, a work only when the grid regathers. */
const Work = React.memo<WorkProps>(({ id, title, price, src, wait, x, y, w, h, inGrid, lit, fed, kept, entering, named, glide, onOpen }) => (
  <button
    type="button"
    className="absolute left-0 top-0 flex items-center justify-center"
    style={{
      width: w,
      height: h,
      // A work the filter leaves out zooms away out of the picture, growing small into the distance (A20). It never blurs.
      transform: `translate(${x - w / 2}px, ${y - h / 2}px) scale(${inGrid ? 1 : 0.04})`,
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
    data-wander-kept={kept || undefined}
    tabIndex={inGrid ? 0 : -1}
  >
    {fed > 0 && <span aria-hidden="true" className="v2-wander-fed" style={{ opacity: fed }} />}
    {/* The real photograph at every zoom (A17): a small thumbnail far out, sharper steps as you come in. */}
    <CutImage src={src} wait={wait} className={`v2-wander-art pointer-events-none ${entering ? 'v2-zoom-art ' : ''}w-full h-full object-contain`} />
    {/* A work the visitor has collected carries a small tick on its corner, as in a photo library (A35). */}
    {kept && inGrid && <span aria-hidden="true" className="v2-kept" />}
    {/* Close in, every work says its name under it, never over it (D4, H14); the middle one brightest. */}
    {named && inGrid && <span aria-hidden="true" className="v2-wander-label font-body text-sm" data-wander-name={lit || undefined} data-wander-label>{title}{price && <span className="v2-wander-price">{price}</span>}</span>}
  </button>
));
Work.displayName = 'Work';

/**
 * Wander (A17, A18, A20, A22; Adrian, 16 December 2026): every work, once (A28), in a
 * wide grid of rows and columns (gridField.ts, endlessField.ts), filling the screen edge to edge with nothing laid over it
 * but one small dock and a depth line.
 *
 * Nothing on it is explained in words; the canvas shows how it works
 * (wanderView.ts). It opens in its middle under a spotlight and the works come up outward. On the first visit a shown
 * hand drags it and spreads it. Left alone it drifts. Held, it gives a little
 * under the hand, and let go it coasts.
 *
 * Moving: click and drag, or the arrow keys (which step from work to work).
 * Depth: scroll, on a wheel or a trackpad (A30), pinch, double tap the
 * ground, plus and minus, or slide the bead on the depth line; every one of
 * them glides. Closer in, pictures sharpen (100 to 1600 px), every work's
 * name appears under it (H14); spread past the closest view and you walk into the
 * work. One touch on a work opens its own page, the picture flying there (R21);
 * the size is picked on that page.
 *
 * Collecting (A32, A35): Select in the dock works as in a photo library: while
 * it is on, a touch on a work collects it and a tick sits on its corner. Press
 * and hold any work, or H on the middle one, does the same without Select.
 * A collected work is held (utils/v2/held.ts, the same list the piece
 * page and the conversation read). Held works keep a light, and one seed in
 * the dock shows only those. Clear (A31) is one plain button while anything
 * narrows the grid, and Escape does the same.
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
    () =>
      works.map((a) => {
        // Real width and height on one shared scale (A42); signature pieces larger again (A38).
        const box = canvasBox(a);
        const cm = Math.max(box.w, box.h) / (PX_PER_CM * (a.isSignaturePiece ? SIGNATURE_BOOST : 1));
        return { id: a.id, group: groupOf(a), title: displayTitle(a), cm, price: fromPrice(a), box };
      }),
    [works],
  );
  const groups = useMemo(() => groupsOf(items), [items]);
  // Each series is shown by one of its own works.
  const series = useMemo(
    () => groups.map((g) => ({ ...g, cover: works.find((a) => groupOf(a) === g.name)! })),
    [groups, works],
  );
  const sortParam = params.get('ws');
  const sort: GridSort = GRID_SORTS.some((s) => s.value === sortParam) ? (sortParam as GridSort) : 'series';
  const groupParam = params.get('wg');
  const group = groups.some((g) => g.name === groupParam) ? groupParam! : ALL;
  const band = readBand(params.get('wb'));
  const show = readShow(params.get('wf'));
  const scaleStep = readScaleStep(params.get('wz'));
  const pieceScale = PIECE_SCALES[scaleStep] / PIECE_SCALES[PIECE_SCALES.length - 1];
  // Colour from the photographs, place from the globe.
  const colour = readColour(params.get('wc'));
  const { placements } = useAtlasField();
  const placeList = useMemo(() => placeOptions(placements), [placements]);
  const placeParam = params.get('wp');
  const place = placeParam === ON_GLOBE || (placeParam && placeList.includes(placeParam)) ? placeParam : null;
  const colours = useMemo(() => colourOptions(works.map((a) => a.id)), [works]);
  /** The work the address asked to open on (?wo=), kept in the middle until the grid is sorted or narrowed. */
  const [pinned, setPinned] = useState<string | null>(() => params.get('wo'));
  const filtered = group !== ALL || !!band || show !== 'all' || !!colour || !!place;
  const gathering = [sort, group, band, show, colour, place, scaleStep].join('|');
  const keeping = useHeld();
  const keptIds = useMemo(() => new Set(keeping.items.map((i) => i.workId)), [keeping.items]);
  const keptKey = show === 'held' ? [...keptIds].sort().join(',') : '';
  const layout = useMemo(() => {
    const match = (it: GridItem) => {
      if (group !== ALL && it.group !== group) return false;
      const art = byId.get(it.id)!;
      if (band && bandOf(it.cm) !== band) return false;
      if (show === 'available' && !hasAvailableOriginal(it.id, loaded ? originals : null)) return false;
      if (show === 'priced' && it.price == null) return false;
      if (show === 'lit' && !art.illuminated) return false;
      if (show === 'held' && !keptIds.has(it.id)) return false;
      if (!hasColour(it.id, colour)) return false;
      if (!isPlaced(it.id, place, placements)) return false;
      return true;
    };
    const made = arrangeGrid(items, sort, filtered ? match : undefined, NOTES);
    // A work named in the address (?wo=) trades places with the work at the middle of the grid,
    // so it opens with works on every side of it, never at a rim with empty ground beyond.
    const own = pinned ? made.cells.find((c) => c.id === pinned && c.in) : undefined;
    if (!own) return made;
    let mid: (typeof made.cells)[number] | null = null;
    let midD = Infinity;
    for (const c of made.cells) {
      if (!c.in || c.spanW !== own.spanW || c.spanH !== own.spanH) continue;
      const d = Math.hypot(c.x - made.tile.w / 2, c.y - made.tile.h / 2);
      if (d < midD) {
        midD = d;
        mid = c;
      }
    }
    if (!mid || mid.id === own.id) return made;
    const there = { x: mid.x, y: mid.y };
    const here = { x: own.x, y: own.y };
    return { ...made, cells: made.cells.map((c) => (c.id === own.id ? { ...c, ...there } : c.id === mid!.id ? { ...c, ...here } : c)) };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, sort, group, band, show, colour, place, placements, byId, originals, loaded, filtered, keptKey, pinned]);
  const inCells = useMemo(() => layout.cells.filter((c) => c.in), [layout]);
  // Every work once (A28): the grid is one field, never repeated.
  // The field is only as wide as the works in it, so a handful of works (a filter, the held ones) sit in the middle of the view.
  const field = useMemo(() => {
    if (!inCells.length) return layout.tile;
    return { w: Math.max(...inCells.map((c) => c.x + (c.spanW * UNIT) / 2)), h: Math.max(...inCells.map((c) => c.y + (c.spanH * UNIT) / 2)) };
  }, [inCells, layout.tile]);
  const tile = ONCE;

  /** The resting view stands on a work: the one nearest the middle of the grid, whatever room each takes. */
  const restOn = (view: Camera): Camera => {
    // Every work showing: the canvas opens on the lit note in the middle of the wall, works on every side of it (A46).
    const note = layout.extras[0];
    if (note && !filtered) return { ...view, x: note.x, y: note.y };
    // A few works (a series, the collected ones) that fit the view nearly at the resting size are shown whole, together.
    if (vp && filtered) {
      const whole = fitScale(vp, field);
      if (whole >= view.scale * 0.5) return { scale: Math.min(view.scale, whole), x: field.w / 2, y: field.h / 2 };
    }
    let best: (typeof inCells)[number] | null = null;
    let bestD = Infinity;
    for (const c of inCells) {
      const d = Math.hypot(c.x - view.x, c.y - view.y);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best ? { ...view, x: best.x, y: best.y } : view;
  };
  const reduced = useReducedMotion();
  const viewportRef = useRef<HTMLDivElement>(null);
  const [vp, setVp] = useState<{ w: number; h: number } | null>(null);
  // The furthest view shows every work at once; there is nothing beyond it.
  const minScale = vp ? furthestScale(vp, field) : 0.1;
  // Coming back from a piece (R25), the arrival below sets the first view, so the last remembered place never flashes first.
  const [cam, setCamRaw] = useState<Camera | null>(() => (typeof window === 'undefined' || sessionStorage.getItem(WANDER_FROM_KEY) ? null : readCamera(gathering)));
  const fieldRef = useRef(field);
  fieldRef.current = field;
  /** Every move of the camera is held inside the grid, so the view is never empty ground. */
  const setCam = useCallback((next: Camera | null | ((c: Camera | null) => Camera | null)) => {
    setCamRaw((c) => {
      const to = typeof next === 'function' ? next(c) : next;
      return to ? holdIn(to, fieldRef.current) : to;
    });
  }, []);
  /** Where an eased zoom is heading, and the screen point it holds still. */
  const goal = useRef<{ scale: number; px: number; py: number } | null>(null);
  const driftDir = useRef({ x: 1, y: 1 });
  /** When the canvas opened in its middle, and how long each work was told to wait for its picture. */
  const arrivedAt = useRef(-Infinity);
  const waits = useRef(new Map<string, number>());
  /** The work being walked into: its picture carries the view-transition name, so it flies to the piece page. */
  // Coming back out of a piece, the same name sits on that work's tile from the first frame, so the art flies into it (R25).
  const [entering, setEntering] = useState<string | null>(() => (typeof window === 'undefined' ? null : sessionStorage.getItem(WANDER_FROM_KEY)));
  useEffect(() => {
    if (!entering) return undefined;
    const t = window.setTimeout(() => setEntering(null), 1400);
    return () => window.clearTimeout(t);
  }, [entering]);
  const zoomTo = useZoomNavigate();
  /** Set once a work is opened: the canvas holds still while the piece page loads, so it never zooms on past the art. */
  const opened = useRef(false);
  const enter = useCallback((art: Artwork) => {
    opened.current = true;
    goal.current = null;
    flushSync(() => setEntering(art.id));
    zoomTo(piecePath(art), { state: { from: '/creations?view=wander' } });
  }, [zoomTo]);
  /** Select, as in a photo library (A35): while it is on, a touch on a work collects it instead of opening it. */
  const [collecting, setCollecting] = useState(false);
  const collectingRef = useRef(false);
  collectingRef.current = collecting;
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
    const rest = restOn(restView(vp, field));
    const from = sessionStorage.getItem(WANDER_FROM_KEY);
    const cell = from ? inCells.find((c) => c.id === from) : undefined;
    sessionStorage.removeItem(WANDER_FROM_KEY);
    lastTouch.current = performance.now();
    if (cell) {
      // The way out is the way in, mirrored (R25): the tile starts at the size and place the art had on its page
      // and the canvas only ever pulls back from there, in one direction.
      const tileW = cell.w * pieceScale;
      const tileH = cell.h * pieceScale;
      let rect: { x: number; y: number; w: number; h: number } | null = null;
      try {
        const r = JSON.parse(sessionStorage.getItem(WANDER_FROM_RECT_KEY) ?? 'null');
        if (r && [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0) rect = r;
      } catch {
        rect = null;
      }
      sessionStorage.removeItem(WANDER_FROM_RECT_KEY);
      const startScale = Math.max(minScale, rect ? Math.min(rect.w / tileW, rect.h / tileH) : pageArtScale(vp, { w: tileW, h: tileH }));
      // A very large work stands smaller on its page than at the resting view: then the canvas stays at that depth, never coming closer on the way out.
      const endScale = Math.min(rest.scale, startScale);
      const box = viewportRef.current?.getBoundingClientRect();
      // Where on the screen the tile starts, measured from the middle of the canvas.
      const off = rect && box ? { x: rect.x + rect.w / 2 - (box.left + vp.w / 2), y: rect.y + rect.h / 2 - (box.top + vp.h / 2) } : { x: 0, y: 0 };
      const target = { x: cell.x, y: cell.y };
      if (reduced) {
        setCam({ ...target, scale: endScale });
        return undefined;
      }
      const at = (scale: number, k: number) => ({ x: cell.x - (off.x * (1 - k)) / scale, y: cell.y - (off.y * (1 - k)) / scale, scale });
      setCamRaw(at(startScale, 0));
      const t0 = performance.now();
      const step = (t: number) => {
        // A frame's time can fall just before t0, so k is held at 0 or above: a negative k would push the tile closer first.
        const k = Math.max(0, Math.min(1, (t - t0) / 1100));
        const e = 1 - Math.pow(1 - k, 3);
        // setCamRaw: the pull back may start with the tile off the middle, which holdIn would straighten at a rim.
        setCamRaw(at(startScale * Math.pow(endScale / startScale, e), e));
        if (k < 1) flyRaf.current = requestAnimationFrame(step);
      };
      flyRaf.current = requestAnimationFrame(step);
      return () => cancelAnimationFrame(flyRaf.current);
    }
    // From the opening's field of works (?wo=<work id>): that work is the lit centre, once, and the address forgets it.
    const wo = params.get('wo');
    if (wo) {
      const on = inCells.find((c) => c.id === wo);
      setParams((prev) => {
        const p = new URLSearchParams(prev);
        p.delete('wo');
        return p;
      }, { replace: true });
      if (on) {
        setCam({ x: on.x, y: on.y, scale: rest.scale });
        arrivedAt.current = performance.now();
        return undefined;
      }
    }
    if (cam) return undefined;
    if (reduced) {
      setCam(rest);
      return undefined;
    }
    // It opens in the middle, sharp and lit; the works come up outward from there (A29).
    setCam(rest);
    arrivedAt.current = performance.now();
    phase.current = sessionStorage.getItem(HINT_KEY) ? { kind: 'rest' } : { kind: 'teach', t0: performance.now() + 3000, pan: { x: 0, y: 0 }, zoom: 1 };
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp !== null]);

  // A new sort or filter: the camera returns to the first works, so the ones
  // that glide together are the ones in view.
  const layoutKey = `${sort}|${group}|${band}|${show}|${colour}|${place}|${keptKey}`;
  const lastKey = useRef(layoutKey);
  useEffect(() => {
    if (lastKey.current === layoutKey || !vp) return;
    lastKey.current = layoutKey;
    setPinned(null);
    stopCoast();
    lastTouch.current = performance.now();
    goal.current = null;
    setCam((c) => restOn(restView(vp, field, c?.scale)));
  }, [layoutKey, vp, field, setCam]);

  // Remember where the visitor stood, a moment after they stop.
  useEffect(() => {
    if (!cam) return undefined;
    const t = window.setTimeout(() => sessionStorage.setItem(CAMERA_KEY, JSON.stringify({ ...normalise(cam, tile), of: gathering })), 250);
    return () => window.clearTimeout(t);
  }, [cam, tile, gathering]);

  /** Any touch of the canvas: the shown hand stops, the drift rests. */
  const touched = useCallback(() => {
    lastTouch.current = performance.now();
    beyond.current = 1;
    if (phase.current.kind === 'rest') return;
    if (phase.current.kind === 'teach') sessionStorage.setItem(HINT_KEY, '1');
    phase.current = { kind: 'rest' };
    setGhost([]);
  }, []);

  // The life of the canvas: the shown hand, then a slow drift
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
      const g = goal.current;
      if (g && p.kind === 'rest') {
        // An eased zoom: glide most of the way each frame, holding its point still.
        const at = camRef.current?.scale ?? g.scale;
        if (at === g.scale) goal.current = null;
        else setCam((c) => (c ? zoomAbout(c, vp, g.px, g.py, easeScale(c.scale, g.scale, dt) / c.scale, minScale, MAX_SCALE) : c));
      } else if (p.kind === 'teach') {
        const f = teachFrame(t - p.t0, vp);
        const dx = f.pan.x - p.pan.x;
        const dy = f.pan.y - p.pan.y;
        const dz = f.zoom / p.zoom;
        p.pan = f.pan;
        p.zoom = f.zoom;
        setCam((c) => (c ? zoomAbout({ ...c, x: c.x - dx / c.scale, y: c.y - dy / c.scale }, vp, cx, cy, dz, minScale, MAX_SCALE) : c));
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
          // At the rim of the grid the drift turns back, so it wanders over the works for ever.
          const at = camRef.current;
          const f = fieldRef.current;
          const d = driftDir.current;
          if (at) {
            if (at.x >= f.w) d.x = -1;
            else if (at.x <= 0) d.x = 1;
            if (at.y >= f.h) d.y = -1;
            else if (at.y <= 0) d.y = 1;
          }
          setCam((c) => (c ? { ...c, x: c.x + (d.x * DRIFT.x * ramp * dt) / 1000 / c.scale, y: c.y + (d.y * DRIFT.y * ramp * dt) / 1000 / c.scale } : c));
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [vp, reduced, minScale, setCam]);

  function stopCoast() {
    if (coastRaf.current) cancelAnimationFrame(coastRaf.current);
    coastRaf.current = 0;
    velocity.current = { x: 0, y: 0 };
  }
  useEffect(() => stopCoast, []);

  const zoomAt = useCallback((px: number, py: number, factor: number) => {
    if (!vp) return;
    setCam((c) => (c ? zoomAbout(c, vp, px, py, factor, minScale, MAX_SCALE) : c));
  }, [vp, minScale, setCam]);

  /**
   * Every zoom but a two-finger pinch on glass eases: a wheel, a trackpad
   * pinch, a key, a double tap and the depth line all set where the zoom is
   * heading, and the canvas glides there (Adrian: "a smoother zoom in and zoom out").
   */
  const easeZoom = useCallback((px: number, py: number, factor: number) => {
    const c = camRef.current;
    if (!c) return;
    const from = goal.current?.scale ?? c.scale;
    const to = Math.min(MAX_SCALE, Math.max(minScale, from * factor));
    if (reduced) {
      goal.current = null;
      zoomAt(px, py, to / c.scale);
      // The new depth is known at once, before the next drawing, so a second spread straight after this one counts from it.
      camRef.current = { ...c, scale: to };
      return;
    }
    goal.current = { scale: to, px, py };
  }, [reduced, zoomAt, minScale]);

  const litId = useRef<string | null>(null);
  const camRef = useRef(cam);
  camRef.current = cam;
  /**
   * Coming in on a work opens it (R25): once its tile is about the size the art has on its own page, or the canvas
   * is at its closest for a small work, one more spread walks in. The work is the one under the hand, else the middle one.
   */
  const pushIn = (factor: number, px?: number, py?: number) => {
    const c = camRef.current;
    if (!c || !vp || factor <= 1) {
      beyond.current = 1;
      return;
    }
    let aim = litId.current ? inCells.find((k) => k.id === litId.current) : undefined;
    if (px !== undefined && py !== undefined) {
      const x = c.x + (px - vp.w / 2) / c.scale;
      const y = c.y + (py - vp.h / 2) / c.scale;
      aim = inCells.find((k) => Math.abs(x - k.x) <= (k.w * pieceScale) / 2 && Math.abs(y - k.y) <= (k.h * pieceScale) / 2) ?? aim;
    }
    const openAt = aim ? Math.min(MAX_SCALE, pageArtScale(vp, { w: aim.w * pieceScale, h: aim.h * pieceScale })) : MAX_SCALE;
    if ((goal.current?.scale ?? c.scale) < openAt * 0.999) {
      beyond.current = 1;
      return;
    }
    beyond.current *= factor;
    if (beyond.current < ENTER_FACTOR || !aim) return;
    beyond.current = 1;
    const art = byId.get(aim.id);
    if (art) enter(art);
  };

  /**
   * Coming back out of a piece, the pull that carried the visitor out is still running on the wheel, and on the
   * canvas that same direction zooms in, which would walk straight back into the piece. The canvas ignores the
   * wheel until it has truly come to rest (Adrian, 19 December 2026: "a problem with the transition to and from").
   */
  const settling = useRef(typeof window !== 'undefined' && !!sessionStorage.getItem(WANDER_FROM_KEY));
  const fresh = useMemo(() => wheelGate(), []);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (opened.current) return;
      const anew = fresh(e);
      if (settling.current && !anew) return;
      settling.current = false;
      const wasBeyond = beyond.current;
      touched();
      const unit = e.deltaMode === 1 ? 16 : 1;
      const rect = el.getBoundingClientRect();
      // Scrolling is depth, on a wheel and on a trackpad alike; moving is a click and drag
      // (Adrian, 16 December 2026: "Scrolling is zooming in and out. Clicking and moving is going in. That's the Infinite Canvas style.").
      // A trackpad pinch arrives as a wheel with Control held and smaller steps.
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      // A pinch (Control held) spreads in with a negative delta. A plain scroll goes in the way the page under it is
      // read: the scroll that reads a page on downward is the one that goes in, opens the piece and reads on down its
      // page, and the scroll back up comes out (R42, Adrian 19 December 2026: "only it zooms out, then when you go
      // into the picture it zooms in, it does not function").
      const factor = e.ctrlKey || e.metaKey ? Math.exp(-e.deltaY * unit * 0.01) : Math.exp(e.deltaY * unit * 0.0026);
      beyond.current = wasBeyond;
      pushIn(factor, e.clientX - rect.left, e.clientY - rect.top);
      easeZoom(e.clientX - rect.left, e.clientY - rect.top, factor);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const pressTimer = useRef(0);
  /** A long press just held a work, so the click that follows must not open it. */
  const pressed = useRef(false);
  const toggleRef = useRef<(id: string) => void>(() => {});
  const onPointerDown = (e: React.PointerEvent) => {
    stopCoast();
    window.clearTimeout(pressTimer.current);
    pressed.current = false;
    const id = (e.target as HTMLElement).closest('[data-wander-work]')?.getAttribute('data-wander-work');
    if (id && pointers.current.size === 0 && e.button === 0) {
      pressTimer.current = window.setTimeout(() => {
        if (moved.current > 6 || pointers.current.size !== 1) return;
        pressed.current = true;
        touched();
        toggleRef.current(id);
      }, LONG_PRESS_MS);
    }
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
        window.clearTimeout(pressTimer.current);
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
      window.clearTimeout(pressTimer.current);
      const wasBeyond = beyond.current;
      touched();
      if (before > 0) {
        goal.current = null;
        beyond.current = wasBeyond;
        pushIn(after / before);
        zoomAt((e.clientX + other.x) / 2 - rect.left, (e.clientY + other.y) / 2 - rect.top, after / before);
      }
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const wasDrag = pointers.current.size === 1 && moved.current > 6;
    window.clearTimeout(pressTimer.current);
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

  /** Hold a work, or let it go. Sizes are chosen on the piece page; here the work itself is marked. */
  const toggleKept = (id: string) => {
    const mine = keeping.items.filter((i) => i.workId === id);
    if (mine.length) mine.forEach((i) => keeping.release(i.workId, i.size));
    else keeping.hold(id);
  };
  toggleRef.current = toggleKept;
  // Letting go of the last held work while looking at only those: back to every work.
  useEffect(() => {
    if (show === 'held' && keptIds.size === 0 && keeping.ready) setParam('wf', null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, keptIds.size, keeping.ready]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!cam || !vp) return;
    if (e.key === 'Escape' && collecting) {
      e.preventDefault();
      setCollecting(false);
      return;
    }
    if (e.key === 'Escape' && filtered) {
      e.preventDefault();
      clearAll();
      return;
    }
    if ((e.key === 'h' || e.key === 'H') && litId.current && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      touched();
      toggleKept(litId.current);
      return;
    }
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
    if (moved.current > 6 || pressed.current) return;
    if (collectingRef.current) {
      toggleRef.current(id);
      return;
    }
    const art = byId.get(id);
    if (art) enter(art);
  }, [byId, enter]);

  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const pictureFor = (id: string, publicId: string, boxPx: number) => {
    const step = Math.max(sharpest.current.get(id) ?? 0, imageStep(boxPx, dpr));
    sharpest.current.set(id, step);
    // A baked cut-out when the work has one (A33): its white is gone in the file. Else the photograph.
    return cutoutAt({ id }, step) ?? img(publicId, { w: step });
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

  const waitFor = (key: string, x: number, y: number) => {
    const known = waits.current.get(key);
    if (known !== undefined) return known;
    const wait = cam && !reduced ? arrivalWait(Math.hypot(x - cam.x, y - cam.y), performance.now() - arrivedAt.current) : 0;
    waits.current.set(key, wait);
    return wait;
  };

  /** Close enough that names read: the works say their names and the middle one shows how it is made. */
  const close = !!cam && ghost.length === 0 && cam.scale * CELL >= NAME_AT_PX;
  const glide = reduced ? undefined : 'transform 700ms cubic-bezier(.2,.7,.2,1), opacity 600ms ease-in';

  const priceLine = (art: Artwork) => {
    const from = fromPrice(art);
    if (from == null) return null;
    return (art.sizeVariants?.length ?? 0) > 1 ? `from ${formatPrice(from)}` : formatPrice(from);
  };
  const work = (copy: (typeof visible)[number], inGrid: boolean) => {
    const cell = copy.spot;
    const art = byId.get(cell.id)!;
    // Every work grows or shrinks in its own cell (A18); the grid keeps its rhythm.
    const w = cell.w * pieceScale;
    const h = cell.h * pieceScale;
    return (
      <Work
        key={copy.key}
        id={cell.id}
        title={displayTitle(art)}
        price={priceLine(art)}
        src={pictureFor(cell.id, art.coverImage, Math.max(w, h * 0.75) * (cam?.scale ?? 1))}
        wait={waitFor(copy.key, copy.x, copy.y)}
        x={copy.x}
        y={copy.y}
        w={w}
        h={h}
        inGrid={inGrid}
        lit={inGrid && copy.key === litKey}
        // Fed works glow from behind, as bright as their light on the globe.
        fed={lightOf(cell.id, placements)}
        kept={keptIds.has(cell.id)}
        entering={entering === cell.id}
        named={close}
        glide={glide}
        onOpen={open}
      />
    );
  };

  // The depth line: drag the bead, or press the line, to come closer or step back.
  const depth = cam ? depthOf(cam.scale, minScale) : 0;
  const railRef = useRef<HTMLDivElement>(null);
  const railTo = (clientY: number) => {
    const rect = railRef.current?.getBoundingClientRect();
    if (!rect || !vp || !camRef.current) return;
    const k = 1 - (clientY - rect.top) / rect.height;
    touched();
    easeZoom(vp.w / 2, vp.h / 2, scaleAt(k, minScale) / (goal.current?.scale ?? camRef.current.scale));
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

  const poolW = lit ? Math.max(CELL, lit.spot.spanW * UNIT) * 1.6 : 0;
  const poolH = lit ? Math.max(CELL, lit.spot.spanH * UNIT) * 1.6 : 0;
  return (
    <div className="flex flex-col flex-1 min-h-0" data-v2="wander" data-wander-sort={sort} data-wander-group={group} data-wander-count={layout.count}>
      <div
        ref={viewportRef}
        className="v2-wander relative flex-1 min-h-0 overflow-hidden touch-none select-none bg-v2-ground"
        data-held={held || undefined}
        data-collecting={collecting || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
        tabIndex={0}
        role="region"
        aria-label="Wander, a wide grid of every work. Drag to move in any direction, scroll or pinch to zoom, arrow keys step between works, plus and minus zoom."
      >
        {cam && vp && (
          <div className="v2-wander-hold absolute inset-0">
            <div
              className="absolute left-0 top-0 origin-top-left will-change-transform"
              style={{ transform: `translate(${vp.w / 2 - cam.x * cam.scale}px, ${vp.h / 2 - cam.y * cam.scale}px) scale(${cam.scale})`, ['--inv' as string]: 1 / cam.scale }}
              data-wander-scale-now={cam.scale.toFixed(3)}
            >
              {lit && (
                <div
                  aria-hidden="true"
                  className="v2-wander-pool absolute left-0 top-0 pointer-events-none"
                  style={{ width: poolW, height: poolH, transform: `translate(${lit.x - poolW / 2}px, ${lit.y - poolH / 2}px)`, transition: glide }}
                  data-wander-pool
                />
              )}
              {layout.extras.map((n) => (
                <Link
                  key={n.id}
                  to={SIZE_NOTE.href}
                  className="v2-wander-note absolute left-0 top-0 flex flex-col items-center justify-center text-center"
                  style={{ width: n.w, height: n.h, transform: `translate(${n.x - n.w / 2}px, ${n.y - n.h / 2}px)`, transition: glide }}
                  onClick={(e) => {
                    // A drag that ends on the note moves the wall; only a plain touch follows it.
                    if (moved.current > 6) e.preventDefault();
                  }}
                  draggable={false}
                  data-wander-note
                >
                  <span className="v2-caps">{SIZE_NOTE.lead}</span>
                  <span className="font-body">{SIZE_NOTE.more}</span>
                </Link>
              ))}
              {leaving.map((copy) => work(copy, false))}
              {visible.map((copy) => work(copy, true))}
            </div>
          </div>
        )}
        {layout.count === 0 && (
          // An empty canvas says why in one plain line, so it never looks broken.
          <p className="v2-wander-empty font-body text-sm text-v2-ink-muted" role="status" data-wander-empty>
            {show === 'available' && loaded ? 'No works are counted in stock yet.' : show === 'available' ? 'Checking what is in stock.' : 'No works match. Clear to see every work.'}
          </p>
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
          series={series}
          group={group === ALL ? null : group}
          onGroup={(g) => setParam('wg', g)}
          filtered={filtered}
          onClear={clearAll}
          colours={colours}
          colour={colour}
          onColour={(c) => setParam('wc', c)}
          band={band}
          onBand={(b) => setParam('wb', b)}
          show={show}
          onShow={(s) => setParam('wf', s === 'all' ? null : s)}
          kept={keptIds.size}
          roomHref="/gallery"
          collecting={collecting}
          onCollecting={setCollecting}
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

    </div>
  );
};

export default WanderCanvas;
