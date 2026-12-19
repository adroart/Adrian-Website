import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { physicalFor } from '../../../data/v2/experience';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { inquiryHref } from '../../../utils/inquiryLink';
import { availabilityFor, ONE_SIZE } from '../../../utils/originals';
import { clampX, frameHeightPx, hangGroup, hangWork, pxPerCm, validSizes, workBoxPx, type Hang, type WorkSize } from '../../../utils/v2/roomScale';
import { roomByType, ROOMS, roomsFor, type Room } from '../../../data/v2/rooms';
import { clampCrop, clampWidth, droppedWallPhoto, droppedWork, WORK_DRAG, forgetWall, listWalls, MAX_ZOOM, OWN_ROOM, ownRoom, photoPlacement, putWall, wallFromFile, type OwnWall } from '../../../utils/v2/ownWalls';
import { roomWorks } from '../../../data/v2/roomWorks';
import { spaceSize } from '../../../data/v2/spaces';
import { CUSTOM_SIZE, sizeChoicesFor } from '../../../data/v2/sizes';
import { atPos, CUSTOM_MIN_CM, CUSTOM_STEP_CM, pickPresets, posOf, readCustom, scaleFor, scaledTo, SPLIT, stops, writeCustom, type ScaleChoice } from '../../../utils/v2/sizeScale';
import { splitSizes } from '../../../data/v2/builtSizes';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { piecePath, pieceSlug } from '../../../utils/pieceSlug';
import HungImage from './HungImage';
import NotFound from '../../NotFound';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import Placeholder from '../foundation/Placeholder';
import { usePieceFromParams, useSelectedSize } from '../piece/usePiece';
import { useHeld } from '../foundation/useHeld';
import { cutoutFor } from '../../../data/v2/cutouts';
import { img, imageSrc } from '../../../utils/media';
import { altFor, displayTitle } from '../workDisplay';
import RoomScene from './RoomScene';
import TrueSize from './TrueSize';

/**
 * In your room (spaces.md section 5, backlog 2F). The work at its true size
 * on one of six walls (data/v2/rooms.ts), placed by the engine in
 * utils/v2/roomScale.ts: gallery height, raised over furniture, kept off the
 * ceiling, and only in sizes that fit. Drawn walls are labelled RENDER; a
 * photographed wall (C26) drops in as data and the label reads PHOTOGRAPH.
 * Below it, an 8 cm window at true size after a bank card match (2F.2).
 */
/** Pieces that can hang beside the chosen one, so three in all. */
const MAX_EXTRA = 2;

/** The side panel: closed, its tabs sit on the picture's corner; open, a panel the visitor can widen or narrow. */
const PANEL_MIN = 280;
const PANEL_MAX = 560;
const PANEL_DEFAULT = 360;
const PANEL_KEY = 'v2.room.panel';
const UNIT_KEY = 'v2.room.unit';
type Unit = 'cm' | 'in';
const CM_PER_IN = 2.54;
/** A length in the visitor's unit, whole numbers. */
const inUnit = (cm: number, unit: Unit) => (unit === 'in' ? Math.round(cm / CM_PER_IN) : Math.round(cm));
/** A size in the visitor's unit: one number for a square piece, width by height otherwise. */
const sizeWords = (w: number, h: number, unit: Unit) =>
  inUnit(w, unit) === inUnit(h, unit) ? `${inUnit(w, unit)} ${unit}` : `${inUnit(w, unit)} by ${inUnit(h, unit)} ${unit}`;

const RoomPage: React.FC = () => {
  const art = usePieceFromParams('/room');
  const preview = isPreview();
  const [params, setParams] = useSearchParams();
  const { originals, loaded } = useOriginals();
  const { size, sizes, choices } = useSelectedSize(art, loaded ? originals : null, art ? spaceSize(art) : null);
  // Day or evening travels with the place (ruling R16), in the address so a swap keeps it.
  const mood: 'day' | 'evening' = params.get('light') === 'evening' ? 'evening' : 'day';
  const setMood = (m: 'day' | 'evening') =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (m === 'day') p.delete('light');
      else p.set('light', m);
      return p;
    }, { replace: true });
  // A visitor's own walls (ruling R17) live only on this device, in IndexedDB.
  const [walls, setWalls] = useState<OwnWall[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const pan = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const own = params.get('room') === OWN_ROOM ? walls.find((w) => w.id === params.get('wall')) ?? walls[0] ?? null : null;
  const room = own ? ownRoom(own) : roomByType(params.get('room'), preview);
  const [xCm, setXCm] = useState<number | null>(null);
  // How far the pieces sit above (or below) their natural hanging height, in cm.
  const [dyCm, setDyCm] = useState(0);
  // Which gentle snap is holding the pieces, shown as a faint guide line while dragging.
  const [snap, setSnap] = useState<{ x: number | null; y: boolean }>({ x: null, y: false });
  // The piece being dragged off the picture, which comes down when let go.
  const [leaving, setLeaving] = useState<string | null>(null);
  const [resizing, setResizing] = useState(false);
  // The piece clicked on the wall: the panel shows it with its sizes and a Remove button (Adrian, 17 December 05:53).
  const [chosenId, setChosenId] = useState<string | null>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  // The stage's width on screen; the scene inside may be wider on a phone (it fills the height).
  const [boxW, setBoxW] = useState(360);
  const [vh, setVh] = useState(800);
  const shellRef = useRef<HTMLElement>(null);
  const [full, setFull] = useState(false);
  const held = useHeld();
  const sizing = useRef<{ x: number; widthPx: number } | null>(null);
  const drag = useRef<{ x: number; y: number; xCm: number; dy: number; id: string } | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  // Room and Art live in a side panel that opens over the picture's edge (Adrian, 16 December 15:19:
  // "a side panel on the desktop... expanding and contractable in a very classy way going into the image
  // as well as adjustable"). On a phone the same panel rises from the bottom. The picture refits beside it.
  const [pull, setPull] = useState<'room' | 'art' | null>(null);
  const [panelW, setPanelW] = useState(() => {
    if (typeof window === 'undefined') return PANEL_DEFAULT;
    const v = Number(window.localStorage?.getItem(PANEL_KEY));
    return v >= PANEL_MIN && v <= PANEL_MAX ? v : PANEL_DEFAULT;
  });
  // Centimetres or inches, the visitor's choice, kept on the device (Adrian, 18 December 10:04).
  const [unit, setUnitState] = useState<Unit>(() => (typeof window !== 'undefined' && window.localStorage?.getItem(UNIT_KEY) === 'in' ? 'in' : 'cm'));
  const setUnit = (u: Unit) => {
    setUnitState(u);
    try { window.localStorage?.setItem(UNIT_KEY, u); } catch { /* private mode */ }
  };
  const grip = useRef<{ x: number; w: number } | null>(null);
  // Art is browsed by buttons, not one long scroll (Adrian, 17 December 05:28): favorites, a series, or all.
  const [shelf, setShelf] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; at: number } | null>(null);
  const seen = useRef<{ room: string; art: string; mood: string } | null>(null);

  useEffect(() => {
    const el = wallRef.current;
    if (!el) return undefined;
    const measure = () => setBoxW(el.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [art?.id]);

  useEffect(() => setXCm(null), [room.type, own?.id]);
  useEffect(() => {
    let live = true;
    listWalls().then((w) => live && setWalls(w));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    const next: Record<string, string> = {};
    for (const w of walls) next[w.id] = URL.createObjectURL(w.blob);
    setUrls(next);
    return () => Object.values(next).forEach((u) => URL.revokeObjectURL(u));
  }, [walls.map((w) => w.id).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!own) setEditing(false);
  }, [own]);

  // Say plainly what changed when the place or the piece swaps (ruling R15).
  useEffect(() => {
    if (!art) return undefined;
    const prev = seen.current;
    seen.current = { room: `${room.type}:${own?.id ?? ''}`, art: art.id, mood };
    // A new piece is a new page, so the swap arrives in the navigation state.
    const arrived = !prev && (location.state as { swapped?: string } | null)?.swapped === art.id;
    if (!prev && !arrived) return undefined;
    const when = mood === 'evening' ? 'evening' : 'day';
    const where = room.type === OWN_ROOM ? 'on your wall' : `in the ${room.name}`;
    const text = arrived
      ? `Now hanging ${displayTitle(art)}`
      : !prev
        ? ''
        : prev.room !== `${room.type}:${own?.id ?? ''}`
          ? `Now ${where} · ${when}`
          : prev.art !== art.id
            ? `Now hanging ${displayTitle(art)}`
            : prev.mood !== mood
              ? `${mood === 'evening' ? 'Evening' : 'Day'} ${where}`
              : '';
    if (!text) return undefined;
    setNote({ text, at: Date.now() });
    const t = window.setTimeout(() => setNote(null), 2600);
    return () => window.clearTimeout(t);
  }, [room.type, room.name, art, mood, own?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useMetaTags({
    title: art ? `${displayTitle(art)} in your room` : undefined,
    description: art ? `${displayTitle(art)} by Adrian Rasmussen at its true size on a wall, placed to scale.` : undefined,
  });

  useEffect(() => {
    const onResize = () => setVh(window.innerHeight);
    onResize();
    const onFs = () => setFull(document.fullscreenElement === shellRef.current && !!shellRef.current);
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);
  const toggleFull = () => {
    const el = shellRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => setFull((f) => !f));
    else setFull((f) => !f);
  };

  if (!art) return <NotFound />;

  const sizeOf = (s: string) => physicalFor(art, s) ?? physicalFor(art, ONE_SIZE);
  const fitting = validSizes(sizes, sizeOf, room);
  const physical = sizeOf(size);
  const status = availabilityFor(art, size, loaded ? originals : null);
  // A custom width per hung piece, kept in the address as cw=ID:cm|ID:cm; the height follows (A43, never skewed).
  const custom = readCustom(params.get('cw'));
  const mainCw = physical ? custom.get(art.id) ?? null : null;
  const work = physical ? (mainCw ? scaledTo(physical, mainCw) : { widthCm: physical.widthCm, heightCm: physical.heightCm }) : null;
  const sizeText = mainCw && work ? (work.widthCm === work.heightCm ? `${work.widthCm} cm` : `${work.widthCm} by ${work.heightCm} cm`) : size === ONE_SIZE ? (physical ? `${physical.widthCm} by ${physical.heightCm} cm` : '') : size;
  const rooms = roomsFor(preview);
  const works = roomWorks(art, FULL_ARCHIVE, 1000);
  // More pieces on the same wall (ruling R16), each at its own true size, kept in the address.
  const withIds = (params.get('with') ?? '').split(',').filter((id) => id && id !== art.id).slice(0, MAX_EXTRA);
  // Each extra piece keeps its own chosen size in the address: ws=ID:size|ID:size (Adrian, 17 December 05:53).
  const extraSizes = new Map((params.get('ws') ?? '').split('|').filter(Boolean).map((e) => {
    const k = e.indexOf(':');
    return [e.slice(0, k), e.slice(k + 1)] as [string, string];
  }));
  const extras = withIds.flatMap((id) => {
    const w = works.find((x) => x.id === id) ?? FULL_ARCHIVE.find((x) => x.id === id);
    if (!w) return [];
    const options = sizeChoicesFor(w).map((c) => c.size);
    const want = extraSizes.get(id);
    const label = want && options.includes(want) ? want : spaceSize(w) ?? ONE_SIZE;
    const p = physicalFor(w, label) ?? physicalFor(w, ONE_SIZE);
    const cw = custom.get(id) ?? null;
    return p ? [{ art: w, label, options, customCm: cw, size: (cw ? scaledTo(p, cw) : { widthCm: p.widthCm, heightCm: p.heightCm }) as WorkSize }] : [];
  });
  // One way to set any hung piece's size: a preset by its name, or a custom width (Adrian, 18 December 06:50).
  const setSizeOf = (id: string, choice: { size: string } | { customCm: number }) => {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      const cw = readCustom(p.get('cw'));
      if ('customCm' in choice) cw.set(id, choice.customCm);
      else {
        cw.delete(id);
        if (id === art.id) p.set('size', choice.size);
        else {
          const ws = new Map((p.get('ws') ?? '').split('|').filter(Boolean).map((e) => [e.slice(0, e.indexOf(':')), e.slice(e.indexOf(':') + 1)] as [string, string]));
          ws.set(id, choice.size);
          p.set('ws', [...ws].filter(([k]) => withIds.includes(k)).map(([k, v]) => `${k}:${v}`).join('|'));
        }
      }
      const kept = writeCustom(cw, [art.id, ...withIds]);
      if (kept) p.set('cw', kept);
      else p.delete('cw');
      return p;
    }, { replace: true, state: location.state });
  };
  const centreX = xCm ?? room.wallWidthCm / 2;
  const placed: Hang[] = work ? (extras.length ? hangGroup(room, [work, ...extras.map((e) => e.size)], centreX) : [hangWork(room, work, centreX)]) : [];
  // Up and down as well as along the wall (Adrian, 16 December 15:21): the whole group rises or drops together,
  // kept on the wall between the floor and the top.
  const groupSizes = work ? [work, ...extras.map((e) => e.size)] : [];
  const lowest = placed.length ? Math.min(...placed.map((h) => h.bottomCm)) : 0;
  const highest = placed.length ? Math.max(...placed.map((h, i) => h.bottomCm + groupSizes[i].heightCm)) : 0;
  const dy = Math.round(Math.min(Math.max(dyCm, -lowest), Math.max(0, room.wallHeightCm - highest)));
  const group: Hang[] = placed.map((h) => ({ ...h, bottomCm: h.bottomCm + dy, centreCm: h.centreCm + dy }));
  const hang = group[0] ?? null;
  // The whole picture on a desktop, never cropped oddly; on a phone it fills the screen around the piece (H14).
  const phone = boxW < 768;
  // On a desktop the panel takes the right edge and the picture refits in the rest, never hidden under it.
  const sideW = phone ? 0 : pull ? Math.min(panelW, Math.round(boxW * 0.45)) : 0;
  const viewW = Math.max(240, boxW - sideW);
  const availH = Math.max(320, full ? vh : vh - 56);
  const aspect = frameHeightPx(room, 1000) / 1000;
  // On a phone the picture fills the height, unless the pieces hung side by side would not fit across.
  const groupCm = work ? groupSizes.reduce((t, g) => t + g.widthCm, 0) + 20 * (groupSizes.length - 1) : 0;
  const fitAcross = extras.length > 0 && groupCm > 0 ? (0.86 * boxW) / (groupCm * (pxPerCm(room, 1000) / 1000)) : Infinity;
  const wallPx = Math.round(phone ? Math.max(boxW, Math.min(availH / aspect, fitAcross)) : Math.min(viewW, availH / aspect));
  const stageH = phone ? Math.min(availH, Math.round(wallPx * aspect)) : Math.max(Math.round(wallPx * aspect), Math.min(availH, 520));
  const box = work && hang ? workBoxPx(room, wallPx, work, hang) : null;
  // On a phone the picture follows the pieces: the group sits in the middle across, and when the panel rises
  // the picture slides up so the pieces stay in the part still showing.
  const groupBox = box && work && group.length ? (() => {
    const boxes = group.map((h, i) => workBoxPx(room, wallPx, groupSizes[i], h));
    const l = Math.min(...boxes.map((b) => b.left));
    const r = Math.max(...boxes.map((b) => b.left + b.width));
    const t = Math.min(...boxes.map((b) => b.top));
    const btm = Math.max(...boxes.map((b) => b.top + b.height));
    return { cx: (l + r) / 2, cy: (t + btm) / 2 };
  })() : null;
  const sceneLeft = phone && groupBox ? Math.min(0, Math.max(boxW - wallPx, boxW / 2 - groupBox.cx)) : Math.max(0, (viewW - wallPx) / 2);
  const shownH = phone && pull ? stageH * 0.38 : stageH;
  const sceneTop = phone
    ? (pull && groupBox ? Math.round(Math.min(0, 52 + (shownH - 52) / 2 - groupBox.cy)) : 0)
    : Math.max(0, Math.round((stageH - wallPx * aspect) / 2));
  const s = pxPerCm(room, wallPx);
  // The middle of everything hung, which the drag and the arrow keys move.
  const groupCentre = () => {
    if (!work || !group.length) return centreX;
    const sizes2 = [work, ...extras.map((e) => e.size)];
    const lefts = group.map((h, i) => h.xCm - sizes2[i].widthCm / 2);
    const rights = group.map((h, i) => h.xCm + sizes2[i].widthCm / 2);
    return (Math.min(...lefts) + Math.max(...rights)) / 2;
  };
  const moveTo = (x: number) => {
    if (!work) return;
    setXCm(extras.length ? Math.min(room.wallWidthCm, Math.max(0, x)) : clampX(room, work, x));
  };
  const setWith = (ids: string[], text: string) => {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (ids.length) p.set('with', ids.join(','));
      else p.delete('with');
      return p;
    }, { replace: true });
    setNote({ text, at: Date.now() });
  };

  const setRoom = (t: Room['type'], wallId?: string) =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (t === ROOMS[0].type) p.delete('room');
      else p.set('room', t);
      if (wallId) p.set('wall', wallId);
      else p.delete('wall');
      return p;
    }, { replace: true });

  const updateOwn = (patch: Partial<Pick<OwnWall, 'crop' | 'widthCm'>>) => {
    if (!own) return;
    const next = { ...own, ...patch, savedAt: own.savedAt };
    setWalls((ws) => ws.map((w) => (w.id === own.id ? next : w)));
    void putWall(next);
  };
  const addWall = async (file: File | undefined) => {
    if (!file) return;
    const wall = await wallFromFile(file);
    if (!wall) return;
    setWalls(await listWalls());
    setRoom(OWN_ROOM, wall.id);
    setEditing(true);
  };
  const forget = async () => {
    if (!own) return;
    await forgetWall(own.id);
    const rest = await listWalls();
    setWalls(rest);
    if (rest[0]) setRoom(OWN_ROOM, rest[0].id);
    else setRoom(ROOMS[0].type);
  };
  const place = own ? photoPlacement(own.imageW, own.imageH, own.crop) : null;
  const frameH = wallPx * (room.wallHeightCm / room.wallWidthCm);
  const onPanDown = (e: React.PointerEvent) => {
    if (!own) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    pan.current = { x: e.clientX, y: e.clientY, cx: own.crop.x, cy: own.crop.y };
  };
  const onPanMove = (e: React.PointerEvent) => {
    if (!pan.current || !own || !place) return;
    const dx = place.spanX > 0 ? (e.clientX - pan.current.x) / (wallPx * place.spanX) : 0;
    const dy = place.spanY > 0 ? (e.clientY - pan.current.y) / (frameH * place.spanY) : 0;
    const crop = clampCrop({ ...own.crop, x: pan.current.cx - dx, y: pan.current.cy - dy });
    setWalls((ws) => ws.map((w) => (w.id === own.id ? { ...w, crop } : w)));
  };
  const onPanUp = () => {
    if (pan.current && own) void putWall(own);
    pan.current = null;
  };

  // Gentle snaps (Adrian, 16 December 15:21): the middle of the wall and of the furniture below hold the
  // pieces for a moment along the wall; their natural height holds them up and down.
  const SNAP_X_CM = 8;
  const SNAP_Y_CM = 6;
  const snapTargets = [room.wallWidthCm / 2, ...room.furniture.filter((f) => f.widthCm >= 60).map((f) => f.xCm)];
  const onPointerDown = (e: React.PointerEvent, id: string = art?.id ?? '') => {
    if (!hang) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, xCm: groupCentre(), dy, id };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !work) return;
    let nx = d.xCm + (e.clientX - d.x) / s;
    const near = snapTargets.find((t) => Math.abs(nx - t) < SNAP_X_CM);
    if (near !== undefined) nx = near;
    moveTo(nx);
    let ny = d.dy - (e.clientY - d.y) / s;
    const holdY = Math.abs(ny) < SNAP_Y_CM;
    if (holdY) ny = 0;
    setDyCm(ny);
    setSnap({ x: near ?? null, y: holdY && Math.abs(e.clientY - d.y) > 4 });
    // Dragged out of the picture, or onto the panel, a piece is let go of (more than one on the wall).
    const r = wallRef.current?.getBoundingClientRect();
    const out = !!r && (e.clientX < r.left + 4 || e.clientY < r.top + 4 || e.clientY > r.bottom - 4 || e.clientX > r.right - sideW - 4);
    setLeaving(out && extras.length > 0 ? d.id : null);
  };
  const onPointerUp = (e?: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setSnap({ x: null, y: false });
    const off = leaving;
    setLeaving(null);
    // A click, not a drag, chooses the piece and opens the panel on it.
    if (d && !off && e && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) {
      setChosenId(d.id);
      setPull('art');
      return;
    }
    if (!d || !off) return;
    const w = works.find((x) => x.id === off) ?? extras.find((x) => x.art.id === off)?.art ?? (off === art.id ? art : undefined);
    if (w) toggle(w as (typeof works)[number]);
  };
  const liftStyle = (id: string): React.CSSProperties =>
    leaving === id ? { opacity: 0.35, transition: 'opacity 0.2s' } : {};
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!hang || !work) return;
    const step = e.shiftKey ? 50 : 10;
    if (e.key === 'ArrowLeft') moveTo(groupCentre() - step);
    else if (e.key === 'ArrowRight') moveTo(groupCentre() + step);
    else if (e.key === 'ArrowUp') setDyCm(dy + step);
    else if (e.key === 'ArrowDown') setDyCm(dy - step);
    else if ((e.key === '+' || e.key === '=' || e.key === '-') && fitting.length > 1) {
      const i = fitting.indexOf(size);
      const next = fitting[Math.min(fitting.length - 1, Math.max(0, (i < 0 ? 0 : i) + (e.key === '-' ? -1 : 1)))];
      if (next && (next !== size || mainCw)) setSizeOf(art.id, { size: next });
    }
    else return;
    e.preventDefault();
  };

  const swapTo = (w: (typeof works)[number], keep: string[]) => {
    const q = new URLSearchParams();
    if (room.type !== ROOMS[0].type) q.set('room', room.type);
    if (own) q.set('wall', own.id);
    if (mood === 'evening') q.set('light', 'evening');
    if (keep.length) q.set('with', keep.join(','));
    const qs = q.toString();
    navigate(`/room/${pieceSlug(w)}${qs ? `?${qs}` : ''}`, { state: { swapped: w.id } });
  };
  // A corner handle on the chosen piece changes its size, stepping through the sizes that fit (H14).
  const onSizeDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (!box) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    sizing.current = { x: e.clientX, widthPx: box.width };
    setResizing(true);
  };
  const onSizeMove = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (!sizing.current) return;
    const wantCm = Math.max(5, (sizing.current.widthPx + (e.clientX - sizing.current.x)) / s);
    let best = size;
    let bestD = Infinity;
    for (const f of fitting) {
      const p = sizeOf(f);
      if (!p) continue;
      const d = Math.abs(p.widthCm - wantCm);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    if (best !== size || mainCw) setSizeOf(art.id, { size: best });
  };
  const onSizeUp = (e: React.PointerEvent) => {
    e.stopPropagation();
    sizing.current = null;
    setResizing(false);
  };

  // A title hangs its piece or takes it down again (ruling R17: no Take down button).
  const toggle = (w: (typeof works)[number]) => {
    if (w.id === art.id) {
      const next = works.find((x) => x.id === withIds[0]) ?? extras[0]?.art;
      if (next) swapTo(next, withIds.filter((id) => id !== next.id));
      return;
    }
    if (withIds.includes(w.id)) setWith(withIds.filter((id) => id !== w.id), `Off the wall: ${displayTitle(w)}`);
    else if (!work) swapTo(w, []);
    else setWith([...(withIds.length >= MAX_EXTRA ? withIds.slice(1) : withIds), w.id], `Added ${displayTitle(w)}`);
  };

  // Pull-outs show pictures, not word lists (H14: "it looks better to actually see what you're looking at").
  const roomPanel = (
    <div className="flex flex-col gap-5">
      {/* Each room is chosen by a picture of itself (ruling R19), its name under it. */}
      <div role="group" aria-label="Room" className="v2-side-grid v2-side-grid-rooms">
        {rooms.map((r) => (
          <button key={r.type} type="button" aria-pressed={r.type === room.type} aria-label={r.name} onClick={() => setRoom(r.type)} className="v2-room-pick w-full flex flex-col gap-1 text-left" data-room-pick={r.type}>
            <span className="block w-full overflow-hidden pointer-events-none">
              <RoomScene room={r} widthPx={160} mood={mood} thumb />
            </span>
            <span aria-hidden className="v2-data text-v2-ink">{r.name}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-3" data-own-walls>
        <label className="v2-room-text self-start cursor-pointer flex items-center" data-own-add>
          {walls.length ? 'Add another photo of your wall' : 'Your own wall: add a photo'}
          <input type="file" accept="image/*,.heic,.heif" className="sr-only" onChange={(e) => void addWall(e.target.files?.[0])} />
        </label>
        {walls.length > 0 && (
          <div role="group" aria-label="Your walls" className="flex flex-wrap gap-2">
            {walls.map((w, i) => (
              <button key={w.id} type="button" aria-pressed={own?.id === w.id} aria-label={`Your wall ${i + 1}`} onClick={() => setRoom(OWN_ROOM, w.id)} className="v2-own-thumb" data-own-wall={w.id}>
                {urls[w.id] && <img src={urls[w.id]} alt="" className="block w-20 h-14 object-cover" />}
              </button>
            ))}
          </div>
        )}
        {own && (
          <div className="flex flex-col gap-3" data-own-edit>
            <button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)} className="v2-room-text self-start">
              {editing ? 'Done moving' : 'Move and crop the photo'}
            </button>
            {editing && (
              <label className="v2-data text-v2-ink-muted flex items-center gap-3">
                Crop
                <input type="range" min={1} max={MAX_ZOOM} step={0.05} value={own.crop.zoom} onChange={(e) => updateOwn({ crop: clampCrop({ ...own.crop, zoom: Number(e.target.value) }) })} className="v2-own-range flex-1" aria-label="Crop" />
              </label>
            )}
            <label className="v2-data text-v2-ink-muted flex items-center gap-2">
              Width the photo shows
              <input type="number" inputMode="numeric" min={60} max={2000} defaultValue={own.widthCm} key={own.id} onBlur={(e) => updateOwn({ widthCm: clampWidth(Number(e.target.value)) })} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} className="v2-own-input w-20" data-own-width />
              cm
            </label>
            <p className="font-body text-xs text-v2-ink-muted max-w-[32ch]">Your photo stays on this device. Measure the wall once, so every piece hangs at its true size.</p>
            <button type="button" onClick={() => void forget()} className="v2-room-text self-start">Forget this photo</button>
          </div>
        )}
      </div>
    </div>
  );
  // Your selection (the Held list, R19) first, then every work; tap to hang or take down, or drag onto the wall.
  const heldIds = held.items.map((i) => i.workId);
  const seriesOf = (w: (typeof works)[number]) => w.series ?? (w.isSignaturePiece ? 'Signature pieces' : null);
  const shelves = ['Universal Language', 'Mandala', 'Light Codes', 'Signature pieces'].filter((n) => works.some((w) => seriesOf(w) === n));
  const heldWorks = works.filter((w) => heldIds.includes(w.id));
  // Each choice is shown by its own pieces, and opens or closes on a click (Adrian, 17 December 05:51:
  // "should not be name boxes... it should pull out to the example... when you click it again it should close").
  const shelfOpen = shelf ?? (heldWorks.length ? 'favorites' : seriesOf(art) ?? shelves[0] ?? 'none');
  const onWall = (w: (typeof works)[number]) => w.id === art.id || withIds.includes(w.id);
  const thumb = (w: (typeof works)[number]) => {
    const cut = cutoutFor(w);
    return cut ? imageSrc(cut, { w: 240 }) : img(w.coverImage, { w: 200, h: 200, crop: 'fill' });
  };
  const shelfList: Array<{ id: string; name: string; items: Array<(typeof works)[number]> }> = [
    ...(heldWorks.length ? [{ id: 'favorites', name: 'Favorites', items: heldWorks }] : []),
    ...shelves.map((n) => ({ id: n, name: n, items: works.filter((w) => seriesOf(w) === n) })),
  ];
  const pick = (w: (typeof works)[number]) => {
    const on = onWall(w);
    return (
      <li key={w.id} className="min-w-0">
        <button
          type="button"
          aria-pressed={on}
          aria-label={displayTitle(w)}
          onClick={() => toggle(w)}
          draggable={!on}
          onDragStart={(e) => {
            e.dataTransfer.setData(WORK_DRAG, w.id);
            e.dataTransfer.effectAllowed = 'copy';
          }}
          className="v2-room-pick w-full flex flex-col gap-1 text-left"
          data-work-pick={w.id}
          {...(w.id === art.id ? { 'data-work-main': '' } : {})}
          {...(heldIds.includes(w.id) ? { 'data-work-held': '' } : {})}
        >
          <span className="block w-full aspect-square bg-v2-raised overflow-hidden pointer-events-none">
            <img src={thumb(w)} alt="" loading="lazy" draggable={false} className="block w-full h-full object-contain p-1" />
          </span>
          <span aria-hidden className="v2-data text-v2-ink truncate">{displayTitle(w)}</span>
        </button>
      </li>
    );
  };
  const artPanel = (
    <div className="flex flex-col gap-5">
      {shelfList.map((sh) => {
        const open = shelfOpen === sh.id;
        const rest = sh.items.filter((w) => !onWall(w));
        return (
          <div key={sh.id} className={`v2-shelf-box${open ? ' v2-shelf-open' : ''}`} data-shelf-box={sh.id}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`shelf-${sh.id}`}
              onClick={() => setShelf(open ? 'none' : sh.id)}
              className="v2-shelf-head"
              data-art-shelf={sh.id}
            >
              <span className="v2-shelf-peek" aria-hidden>
                {sh.items.slice(0, 4).map((w) => <img key={w.id} src={thumb(w)} alt="" loading="lazy" draggable={false} />)}
              </span>
              <span className="v2-shelf-name">{sh.name}<span className="v2-shelf-count"> {sh.items.length}</span></span>
            </button>
            {open && (
              <ul id={`shelf-${sh.id}`} aria-label={sh.name} className="v2-side-grid v2-side-grid-art v2-shelf-body">
                {rest.map(pick)}
              </ul>
            )}
          </div>
        );
      })}
      {work && <p className="font-body text-xs text-v2-ink-muted">Tap a piece, or drag it onto the wall, to hang it beside the others, up to three. Tap it again, or drag it off the picture, to take it down.</p>}
    </div>
  );
  // Room and Art as tabs you can see and read (Adrian, 17 December 05:28): on the picture's corner when closed,
  // across the top of the panel when open.
  const tabs = (
    <div role="toolbar" aria-label="Choose" className={pull ? 'v2-side-tabs' : 'v2-place-chip v2-side-tabs-closed'} data-side-tabs>
      {(['room', 'art'] as const).map((t) => (
        <button key={t} type="button" aria-expanded={pull === t} aria-controls="place-pull" onClick={() => setPull(pull === t ? null : t)} className="v2-side-tab" data-room-tab={t}>
          {t === 'room' ? 'Room' : 'Art'}
        </button>
      ))}
    </div>
  );
  // The chosen piece on the wall, with its sizes and Remove (Adrian, 17 December 05:28 and 05:53).
  const hungIds = [art.id, ...extras.map((e) => e.art.id)];
  const chosen = chosenId && hungIds.includes(chosenId) ? chosenId : art.id;
  const chosenExtra = extras.find((e) => e.art.id === chosen);
  const chosenArt = chosenExtra ? chosenExtra.art : art;
  const chosenFitting = (chosenExtra
    ? validSizes(chosenExtra.options, (z) => physicalFor(chosenExtra.art, z) ?? physicalFor(chosenExtra.art, ONE_SIZE), room)
    : fitting).filter((z) => z !== CUSTOM_SIZE);
  const chosenSize = chosenExtra ? chosenExtra.label : size;
  const chosenCw = chosenExtra ? chosenExtra.customCm : mainCw;
  const chosenNow = chosenExtra ? chosenExtra.size : work;
  const chosenText = chosenNow ? sizeWords(chosenNow.widthCm, chosenNow.heightCm, unit) : sizeText;
  // Presets first, Small, Medium and Large from its real sizes; then bigger, made to order, up to what the wall takes.
  const chosenDims = (z: string) => (chosenExtra ? physicalFor(chosenExtra.art, z) ?? physicalFor(chosenExtra.art, ONE_SIZE) : sizeOf(z));
  const presetOptions = chosenFitting.flatMap((z) => {
    const d = chosenDims(z);
    return d ? [{ size: z, widthCm: d.widthCm, heightCm: d.heightCm }] : [];
  });
  const presets = pickPresets(presetOptions, spaceSize(chosenArt) ?? undefined);
  const base = presetOptions[0] ?? (chosenNow ? { widthCm: chosenNow.widthCm, heightCm: chosenNow.heightCm } : null);
  let maxCm = presets.length ? presets[presets.length - 1].widthCm : 0;
  if (base) {
    for (let w = maxCm + CUSTOM_STEP_CM; w <= room.wallWidthCm; w += CUSTOM_STEP_CM) {
      if (!hangWork(room, scaledTo(base, w)).fits) break;
      maxCm = w;
    }
  }
  const scale = scaleFor(presets, maxCm);
  const pos = posOf(scale, { size: chosenSize, customCm: chosenCw });
  const apply = (c: ScaleChoice) => setSizeOf(chosen, 'preset' in c ? { size: c.preset.size } : { customCm: c.customCm });
  const scaleStops = stops(scale);
  const onScaleKey = (e: React.KeyboardEvent) => {
    const back = e.key === 'ArrowLeft' || e.key === 'ArrowDown';
    const on = e.key === 'ArrowRight' || e.key === 'ArrowUp';
    if (!back && !on && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const to = e.key === 'Home' ? scaleStops[0]
      : e.key === 'End' ? scaleStops[scaleStops.length - 1]
      : back ? [...scaleStops].reverse().find((t) => t < pos - 0.01) : scaleStops.find((t) => t > pos + 0.01);
    if (to !== undefined) apply(atPos(scale, to));
  };
  // A small x on a piece's top right corner takes it down (Adrian, 19 December 09:55).
  const closeX = (w: (typeof works)[number]) => hungIds.length > 1 ? (
    <button
      type="button"
      className={`v2-take-down${w.id === chosen ? ' v2-take-down-on' : ''}`}
      aria-label={`Take ${displayTitle(w)} off the wall`}
      onPointerDown={(ev) => ev.stopPropagation()}
      onClick={(ev) => {
        ev.stopPropagation();
        setChosenId(null);
        toggle(w);
      }}
      data-take-down={w.id}
    >
      ×
    </button>
  ) : null;
  const removeChosen = () => {
    const w = chosenArt as (typeof works)[number];
    setChosenId(null);
    toggle(w);
  };
  const unitSwitch = (
    <div role="group" aria-label="Units" className="v2-units shrink-0" data-units>
      {(['cm', 'in'] as const).map((u) => (
        <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)} className="v2-unit" data-unit={u}>{u}</button>
      ))}
    </div>
  );
  // The chosen piece (Adrian, 18 December 10:34): its title across the top, the pieces on the wall under it,
  // one larger slider with Small, Medium and Large marked on it, then Custom with the cm and in switch.
  const sizeSlider = work ? (
    <div className="v2-chosen flex flex-col gap-4" data-chosen={chosen}>
      <Link to={piecePath(chosenArt)} className="v2-chosen-name">{displayTitle(chosenArt)}</Link>
      <div className="flex items-center gap-2">
        <div role="group" aria-label="On the wall" className="flex gap-2" data-on-wall>
          {[art, ...extras.map((e) => e.art)].map((w) => (
            <button
              key={w.id}
              type="button"
              aria-pressed={w.id === chosen}
              aria-label={displayTitle(w)}
              onClick={() => setChosenId(w.id)}
              className="v2-wall-pick"
              data-wall-pick={w.id}
              {...(w.id === art.id ? { 'data-work-main': '' } : {})}
            >
              <img src={thumb(w as (typeof works)[number])} alt="" draggable={false} />
            </button>
          ))}
        </div>
        {hungIds.length > 1 && (
          <button type="button" onClick={removeChosen} className="v2-remove ml-auto" aria-label={`Remove ${displayTitle(chosenArt)} from the wall`} data-remove>Remove</button>
        )}
      </div>
      {presets.length > 0 && (
        <div className="flex flex-col gap-3" data-size-slider>
          {scaleStops.length > 1 && (
            <div className="v2-size-track">
              {/* A thicker line drawn under the ring: it starts at the far left end, where the smallest size sits (19 December 09:25). */}
              <div className="v2-size-line" aria-hidden>
                <span className="v2-size-fill" style={{ width: `calc(10px + (100% - 20px) * ${pos / 100})` }} />
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={0.5}
                value={pos}
                onChange={(e) => apply(atPos(scale, Number(e.target.value)))}
                onKeyDown={onScaleKey}
                className="v2-size-range w-full"
                style={{ '--fill': `${pos}%` } as React.CSSProperties}
                aria-label={`Size of ${displayTitle(chosenArt)}`}
                aria-valuetext={chosenText}
              />
              {/* Its real sizes are small marks on the line, smallest at the left; the size shows under the handle
                  (Adrian, 19 December 05:49: no Small, Medium, Large words, pieces are square, upright, or other shapes). */}
              <div role="group" aria-label="Sizes" className="v2-size-marks" data-size-options>
                {presets.map((p) => {
                  const at = posOf(scale, { size: p.size });
                  return (
                    <button
                      key={p.size}
                      type="button"
                      aria-pressed={!chosenCw && p.size === chosenSize}
                      aria-label={sizeWords(p.widthCm, p.heightCm, unit)}
                      onClick={() => apply({ preset: p })}
                      className={`v2-size-mark${at <= pos ? ' v2-mark-on' : ''}${Math.abs(at - pos) < 3 ? ' v2-mark-under' : ''}`}
                      style={{ left: `${at}%` }}
                      data-size-option={p.size}
                      data-preset={p.name}
                    />
                  );
                })}
                {scale.custom && <span className="v2-size-mark v2-mark-split" style={{ left: `${SPLIT}%` }} aria-hidden />}
              </div>
              <div className="v2-size-rail" aria-hidden>
                <span className="v2-size-bubble" style={{ left: `${pos}%`, transform: `translateX(-${pos}%)` }} data-size-bubble data-size-now-label>{chosenText}</span>
              </div>
            </div>
          )}
          <CustomWidth
            key={`${chosen}:${chosenCw ?? ''}:${unit}`}
            now={chosenCw}
            unit={unit}
            max={scale.toCm || maxCm}
            onSet={(cm) => apply({ customCm: cm })}
            units={unitSwitch}
          />
        </div>
      )}
    </div>
  ) : null;
  // Small glass controls on the picture's corners: the piece, the light, full screen.
  const corners = (
    <>
      <Link to={piecePath(art)} className="v2-place-chip v2-place-tl truncate max-w-[18rem]" data-place-piece>{displayTitle(art)}</Link>
      <div className="v2-place-tr" style={{ right: sideW + 16 }} data-place-bar>
        {!pull && !phone && tabs}
        <div role="group" aria-label="Light in the room" className="v2-place-chip flex items-center gap-3">
          {(['day', 'evening'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)} className="v2-chip-word" data-mood-pick={m}>
              {m === 'day' ? 'Day' : 'Evening'}
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={full} onClick={toggleFull} className="v2-place-chip v2-chip-word" data-full>
          {full ? 'Smaller' : <>Full<span className="hidden md:inline"> screen</span></>}
        </button>
      </div>
    </>
  );
  const onGripDown = (e: React.PointerEvent) => {
    grip.current = { x: e.clientX, w: sideW };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onGripMove = (e: React.PointerEvent) => {
    if (!grip.current) return;
    setPanelW(Math.min(PANEL_MAX, Math.max(PANEL_MIN, grip.current.w + (grip.current.x - e.clientX))));
  };
  const onGripUp = () => {
    if (!grip.current) return;
    grip.current = null;
    try { window.localStorage?.setItem(PANEL_KEY, String(panelW)); } catch { /* private mode */ }
  };
  const side = (
    <aside className={`v2-side${pull ? ' v2-side-open' : ''}`} style={phone ? undefined : { width: sideW }} aria-label="Room and art" data-place-side onKeyDown={(e) => e.key === 'Escape' && setPull(null)}>
      {phone && !pull && <div className="v2-side-rail">{tabs}</div>}
      {pull && (
        <div id="place-pull" className="v2-side-body" data-room-tray={pull}>
          <div className="flex items-center justify-between gap-4">
            {tabs}
            <button type="button" onClick={() => setPull(null)} className="v2-chip-word" data-side-close>Close</button>
          </div>
          {sizeSlider}
          {pull === 'room' ? roomPanel : artPanel}
        </div>
      )}
      {pull && !phone && (
        <span
          className="v2-side-grip"
          role="separator"
          aria-orientation="vertical"
          aria-label="Panel width"
          aria-valuemin={PANEL_MIN}
          aria-valuemax={PANEL_MAX}
          aria-valuenow={sideW}
          tabIndex={0}
          onPointerDown={onGripDown}
          onPointerMove={onGripMove}
          onPointerUp={onGripUp}
          onPointerCancel={onGripUp}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            const w = Math.min(PANEL_MAX, Math.max(PANEL_MIN, panelW + (e.key === 'ArrowLeft' ? 40 : -40)));
            setPanelW(w);
            try { window.localStorage?.setItem(PANEL_KEY, String(w)); } catch { /* private mode */ }
          }}
          data-side-grip
        />
      )}
    </aside>
  );

  return (
    <div data-v2="room">
      <h1 className="sr-only">{displayTitle(art)} in your room</h1>
      {work && hang && box ? (
        <figure className="flex flex-col gap-3">
          {/* Spaces and the room are one place (H14): the picture, controls on its corners, Room and Art in a side panel over its edge. */}
          <section ref={shellRef} className={`v2-place${full ? ' v2-place-full' : ''}`} aria-label="The room" data-place>
          <div
            ref={wallRef}
            className="relative w-full overflow-hidden"
            style={{ height: stageH }}
            data-room-stage
            onDragOver={(e) => {
              const types = Array.from(e.dataTransfer.types);
              if (types.includes('Files') || types.includes(WORK_DRAG)) e.preventDefault();
            }}
            onDrop={(e) => {
              // A title dragged from the Art list hangs its piece here; it never makes a room (R19).
              const id = droppedWork(e.dataTransfer);
              if (id) {
                e.preventDefault();
                const w = works.find((x) => x.id === id);
                if (w && w.id !== art.id && !withIds.includes(w.id)) toggle(w);
                return;
              }
              // Only a photo file from the computer becomes a wall; a dragged piece only moves (R19).
              const file = droppedWallPhoto(e.dataTransfer);
              if (!file) return;
              e.preventDefault();
              void addWall(file);
            }}
          >
            <div key={`${room.type}:${own?.id ?? ''}:${art.id}`} className="v2-swap-in v2-scene-move absolute" style={{ left: sceneLeft, top: sceneTop, width: wallPx }}>
              <RoomScene room={room} widthPx={wallPx} mood={mood} own={own && urls[own.id] && place ? { src: urls[own.id], place } : undefined}>
                <div
                  className="v2-room-work absolute cursor-grab active:cursor-grabbing touch-none focus-visible:outline-2 focus-visible:outline-v2-brass"
                  style={{ ...box, ...liftStyle(art.id) }}
                  onPointerDown={(e) => onPointerDown(e)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={() => onPointerUp()}
                  onKeyDown={onKeyDown}
                  tabIndex={0}
                  role="slider"
                  aria-label="Position on the wall. Plus and minus change its size."
                  aria-valuemin={0}
                  aria-valuemax={room.wallWidthCm}
                  aria-valuenow={Math.round(hang.xCm)}
                  aria-valuetext={`${Math.round(hang.xCm)} cm from the left`}
                  data-room-work
                  data-width-cm={work.widthCm}
                >
                  <HungImage art={art} alt={altFor(art)} />
                  {closeX(art as (typeof works)[number])}
                  {fitting.length > 1 && (
                    <span
                      className="v2-resize"
                      role="presentation"
                      onPointerDown={onSizeDown}
                      onPointerMove={onSizeMove}
                      onPointerUp={onSizeUp}
                      onPointerCancel={onSizeUp}
                      data-resize
                    />
                  )}
                </div>
                {extras.map((e, i) => (
                  <div
                    key={e.art.id}
                    className="v2-room-work absolute cursor-grab active:cursor-grabbing touch-none"
                    style={{ ...workBoxPx(room, wallPx, e.size, group[i + 1]), ...liftStyle(e.art.id) }}
                    onPointerDown={(ev) => onPointerDown(ev, e.art.id)}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={() => onPointerUp()}
                    data-room-extra={e.art.id}
                    data-width-cm={e.size.widthCm}
                  >
                    <HungImage art={e.art} alt={altFor(e.art)} />
                    {closeX(e.art as (typeof works)[number])}
                  </div>
                ))}
                {snap.x !== null && (
                  <span aria-hidden className="v2-snap v2-snap-v" style={{ left: workBoxPx(room, wallPx, { widthCm: 0, heightCm: 0 }, { ...hang, xCm: snap.x }).left }} data-snap="x" />
                )}
                {snap.y && <span aria-hidden className="v2-snap v2-snap-h" style={{ top: box.top + box.height / 2 }} data-snap="y" />}
                {resizing && (
                  <span className="v2-place-chip v2-size-chip" style={{ left: box.left + box.width / 2, top: box.top + box.height + 10 }} data-size-chip>{sizeText}</span>
                )}
                {editing && (
                  <div className="absolute inset-0 cursor-move touch-none v2-own-editing" onPointerDown={onPanDown} onPointerMove={onPanMove} onPointerUp={onPanUp} onPointerCancel={onPanUp} data-own-pan aria-label="Move the photo" />
                )}
              </RoomScene>
            </div>
            <p aria-live="polite" className="absolute bottom-20 md:bottom-6 -translate-x-1/2 pointer-events-none" style={{ left: phone ? '50%' : viewW / 2 }} data-swap-note>
              {leaving
                ? <span className="v2-swap-note v2-caps text-xs px-4 py-2 block whitespace-nowrap" data-leaving>Let go to take it off the wall</span>
                : note && <span key={note.at} className="v2-swap-note v2-caps text-xs px-4 py-2 block whitespace-nowrap">{note.text}</span>}
            </p>
            {corners}
            {side}
          </div>
          </section>
          <figcaption className="max-w-6xl w-full mx-auto px-5 md:px-8 flex flex-col gap-1">
            <HonestLabel kind={own || room.photo?.kind === 'photograph' ? 'photograph' : 'render'}>
              {own ? 'Your photo' : room.photo ? 'Room study' : 'Drawn room'} · placed to scale · {sizeText} on a {room.wallWidthCm / 100} m wall
            </HonestLabel>
            <p className="font-body text-xs text-v2-ink-muted" data-room-hang>
              {hang.over
                ? `Hung ${hang.bottomCm - hang.over.heightCm} cm above the ${hang.over.kind}, its centre at ${hang.centreCm} cm.`
                : `Hung with its centre at ${hang.centreCm} cm, gallery height.`}{' '}
              {mainCw ? 'A custom size, made to order.' : physical?.measured ? 'Measured size.' : 'Size from the catalogue.'} Drag the pieces anywhere on the wall; drag one off the picture to take it down.
              {!hang.fits && ' This size is too large for this wall.'}
              {extras.length > 0 && !group.every((h) => h.fits) && ' Not all of these fit this wall together.'}
            </p>
          </figcaption>
        </figure>
      ) : (
        <div className="max-w-6xl mx-auto px-5 md:px-8 flex flex-col gap-6">
          <p className="font-body text-base text-v2-ink-muted" data-size-unknown>Size not on record. This piece is not hung until its true size is known.</p>
          {artPanel}
        </div>
      )}

      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-8 pb-16 flex flex-col gap-6">
        {work && fitting.length > 1 && (() => {
          // The actual piece, here now, stands apart from sizes made on payment (rulings S10, S11).
          const split = splitSizes(art, choices.filter((c) => fitting.includes(c.size)), loaded ? originals : null);
          return (
            <div role="group" aria-label="Size" className="flex flex-wrap items-start gap-x-8 gap-y-3" data-size-split>
              {split.now.length > 0 && (
                <div role="group" aria-label="Here now" className="flex flex-wrap gap-x-6 gap-y-2 v2-size-now" data-size-now>
                  {split.now.map((c) => (
                    <button key={c.size} type="button" aria-pressed={!mainCw && size === c.size} onClick={() => setSizeOf(art.id, { size: c.size })} className="v2-size-built text-left" data-size-pick={c.size}>
                      <span className="block">{c.label}</span>
                      <span className="block v2-size-where">{c.where}</span>
                    </button>
                  ))}
                </div>
              )}
              <div role="group" aria-label="Made for you on payment" className="flex flex-wrap gap-x-5" data-size-on-payment>
                {split.onPayment.map((c) => (
                  <button key={c.size} type="button" aria-pressed={!mainCw && size === c.size} onClick={() => setSizeOf(art.id, { size: c.size })} className="v2-room-text" data-size-pick={c.size}>
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {!own && room.photo?.kind !== 'photograph' && (
          <Placeholder
            items={['C26', 'C16']}
            what={`A real ${room.name.toLowerCase()} wall, photographed straight on with a measured mark, by day and in the evening. It replaces this ${room.photo ? 'render' : 'drawing'} with no other change.`}
            size="min-h-24"
          />
        )}

        {work && (
          <TrueSize coverImage={art.coverImage} alt={altFor(art)} widthCm={work.widthCm} heightCm={work.heightCm} />
        )}

        <div className="flex flex-col items-start gap-4">
          {mainCw && work ? (
            <Link to={`/commission/personal?piece=${encodeURIComponent(art.id)}&size=${encodeURIComponent(`${work.widthCm} cm`)}`} className="v2-cta v2-caps text-sm px-5 py-3" data-ask-custom>
              Ask about this size
            </Link>
          ) : status.kind !== 'collected' && (
            <Link
              to={inquiryHref({ pieceId: art.id, size: size === ONE_SIZE ? undefined : size, purchase: true, availability: status.label })}
              className="v2-cta v2-caps text-sm px-5 py-3"
            >
              Ask about this original
            </Link>
          )}
          <Link to="/commission/spaces" className="v2-link font-body">Commission an installation</Link>
          <Link to={`${piecePath(art)}${size !== ONE_SIZE ? `?size=${encodeURIComponent(size)}` : ''}`} className="v2-link font-body">Back to the piece</Link>
        </div>
      </div>
      <GlobeFoot />
    </div>
  );
};

/** Type a width in centimetres or inches; the piece hangs at it, its height following (Adrian, 18 December 06:50). */
function CustomWidth({ now, max, unit, onSet, units }: { now: number | null; max: number; unit: Unit; onSet: (cm: number) => void; units: React.ReactNode }) {
  const [draft, setDraft] = useState(now ? String(inUnit(now, unit)) : '');
  const [said, setSaid] = useState('');
  const top = Math.max(CUSTOM_MIN_CM, max);
  const commit = () => {
    const typed = Number(draft);
    if (!draft.trim() || !Number.isFinite(typed)) return;
    const cm = Math.round(unit === 'in' ? typed * CM_PER_IN : typed);
    const fit = Math.min(top, Math.max(CUSTOM_MIN_CM, cm));
    setSaid(cm > top ? `The largest this wall takes is ${inUnit(top, unit)} ${unit}.` : cm < CUSTOM_MIN_CM ? `The smallest is ${inUnit(CUSTOM_MIN_CM, unit)} ${unit}.` : '');
    setDraft(String(inUnit(fit, unit)));
    if (fit !== now) onSet(fit);
  };
  return (
    <form
      className="v2-custom-width"
      onSubmit={(e) => {
        e.preventDefault();
        commit();
      }}
      data-custom-width
    >
      <label className="flex items-baseline gap-2">
        <span className="v2-preset-name">Custom</span>
        <input
          type="number"
          inputMode="numeric"
          min={inUnit(CUSTOM_MIN_CM, unit)}
          step={1}
          value={draft}
          placeholder={String(inUnit(top, unit))}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          className="v2-custom-input"
          aria-label={`Custom width in ${unit === 'in' ? 'inches' : 'centimetres'}`}
        />
        <span className="v2-preset-cm">{unit} wide</span>
      </label>
      {units}
      {said && <span className="v2-preset-cm w-full" role="status">{said}</span>}
    </form>
  );
}

export default RoomPage;
