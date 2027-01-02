import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { physicalFor } from '../../../data/v2/experience';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { inquiryHref } from '../../../utils/inquiryLink';
import { availabilityFor, ONE_SIZE } from '../../../utils/originals';
import { frameHeightPx, hangGroup, hangWork, pxPerCm, validSizes, workBoxPx, type Hang, type WorkSize } from '../../../utils/v2/roomScale';
import { roomByType, ROOMS, roomsFor, type Room } from '../../../data/v2/rooms';
import { clampCrop, clampWidth, droppedWallPhoto, droppedWork, WORK_DRAG, forgetWall, listWalls, MAX_ZOOM, OWN_ROOM, ownRoom, photoPlacement, putWall, wallFromFile, type OwnWall } from '../../../utils/v2/ownWalls';
import { roomWorks } from '../../../data/v2/roomWorks';
import { spaceSize } from '../../../data/v2/spaces';
import { CUSTOM_SIZE, sizeChoicesFor } from '../../../data/v2/sizes';
import { atPos, CUSTOM_MIN_CM, CUSTOM_STEP_CM, pickPresets, posOf, presetPos, readCustom, scaleFor, scaledTo, SPLIT, stops, writeCustom, type ScaleChoice } from '../../../utils/v2/sizeScale';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { piecePath, pieceSlug } from '../../../utils/pieceSlug';
import HungImage from './HungImage';
import NotFound from '../../NotFound';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import { configFor } from '../buy/Configurator';
import { customLabel, rangeWords } from '../../../data/v2/customPrice';
import { usePieceFromParams, useSelectedSize } from '../piece/usePiece';
import { useHeld } from '../foundation/useHeld';
import { cutoutAt } from '../../../data/v2/cutouts';
import { img, imageSrc } from '../../../utils/media';
import { altFor, displayTitle } from '../workDisplay';
import RoomScene from './RoomScene';
import { useRoomZoom, type RoomFrame } from './useRoomZoom';
import { MAX_ROOM_ZOOM, minZoom, placeRoom } from '../../../utils/v2/roomZoom';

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
const PANEL_MIN = 340;
const PANEL_MAX = 560;
const PANEL_DEFAULT = 380;
const PANEL_KEY = 'v2.room.panel';
const UNIT_KEY = 'v2.room.unit';
const PULL_KEY = 'v2.room.pull';
type Unit = 'cm' | 'in';
const CM_PER_IN = 2.54;
/** The page's rows, in px. Every control stands around the picture and none on it (Adrian, 30 December 2026, S14). */
const MENU_H = 56;
const STRIP_H = 52;
const CAPTION_H = 28;
/** A phone's row of buttons under the picture: Day, Evening, then Size, Room and Art (S16). */
const BAR_H = 52;
/** A phone's one low drawer, and the buying button under it. */
const DRAWER_H = 116;
const DRAWER_OWN_H = 250;
/** With more than one piece up, the size drawer also shows which one is being sized. */
const DRAWER_GROUP_H = 182;
const FOOT_H = 60;
/** From this height the drawer has room for a grid of pictures instead of one row. */
const DRAWER_TALL = 230;
/** How much wider than the screen a phone's room may be drawn, so a tall window still shows the room and not only the piece. */
const PHONE_REACH = 2.4;
/** A piece drawn wider than this takes its full photograph, as on its own page. */
const SHARP_PX = 420;
type Pull = 'size' | 'room' | 'art';
/** A length in the visitor's unit, whole numbers. */
const inUnit = (cm: number, unit: Unit) => (unit === 'in' ? Math.round(cm / CM_PER_IN) : Math.round(cm));
/** A size in the visitor's unit: one number for a square piece, width by height otherwise. */
/** A size of the visitor's own always names both (H38). */
const sizeWords = (w: number, h: number, unit: Unit, both = false) =>
  both ? `${inUnit(w, unit)} × ${inUnit(h, unit)} ${unit}` : inUnit(w, unit) === inUnit(h, unit) ? `${inUnit(w, unit)} ${unit}` : `${inUnit(w, unit)} by ${inUnit(h, unit)} ${unit}`;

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
  // Each piece moves on its own (Adrian, 23 December 15:31: "if I move one it moves both"): how far each
  // has been moved from where the wall first hung it, along and up, in cm.
  const [offs, setOffs] = useState<Record<string, { dx: number; dy: number }>>({});
  // While the size line is being dragged, the piece follows it smoothly; letting go settles on a size (15:31).
  const [livePos, setLivePos] = useState<number | null>(null);
  // Which gentle snap is holding the pieces, shown as a faint guide line while dragging.
  const [snap, setSnap] = useState<{ x: number | null; y: boolean }>({ x: null, y: false });
  // The piece being dragged off the picture, which comes down when let go.
  const [leaving, setLeaving] = useState<string | null>(null);
  const [resizing, setResizing] = useState(false);
  // The piece clicked on the wall: the panel shows it with its sizes and a Remove button (Adrian, 17 December 05:53).
  const [chosenId, setChosenId] = useState<string | null>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  // The stage's width on screen; the scene inside may be wider on a phone (it fills the height).
  const [boxW, setBoxW] = useState(() => (typeof window === 'undefined' ? 360 : Math.min(window.innerWidth, 1600)));
  const [vh, setVh] = useState(() => (typeof window === 'undefined' ? 800 : window.innerHeight));
  const shellRef = useRef<HTMLElement>(null);
  const [full, setFull] = useState(false);
  const held = useHeld();
  const sizing = useRef<{ x: number; widthPx: number } | null>(null);
  // Closer to the picture and back out (S16); what it needs to know of the page is filled in as the page is laid out.
  const frameRef = useRef<RoomFrame | null>(null);
  const tapPiece = useRef<(id: string) => void>(() => {});
  const zoom = useRoomZoom(wallRef, frameRef, {
    key: `${room.type}:${own?.id ?? ''}:${art?.id ?? ''}`,
    paused: editing,
    onTapPiece: (id) => tapPiece.current(id),
    // A second finger turns a drag into a pinch, and the piece goes back where it hung.
    onPinch: () => {
      const d = drag.current;
      drag.current = null;
      setSnap({ x: null, y: false });
      setLeaving(null);
      if (d) setOffs((prev) => ({ ...prev, [d.id]: { dx: d.dx, dy: d.dy } }));
    },
  });
  const drag = useRef<{ x: number; y: number; dx: number; dy: number; baseX: number; id: string } | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  // Room and Art live in a side panel that opens over the picture's edge (Adrian, 16 December 15:19:
  // "a side panel on the desktop... expanding and contractable in a very classy way going into the image
  // as well as adjustable"). On a phone the same panel rises from the bottom. The picture refits beside it.
  // On a desktop the room opens with the Art panel showing on the right (Adrian, 19 December 23:42); a phone opens on the picture.
  // It stays as the visitor leaves it, open or closed, while they swap and take down pieces (23:43), so a piece
  // coming off the wall never folds it away.
  // A phone opens on the slim size line (30 December 2026).
  const [pull, setPull] = useState<Pull | null>(() => {
    if (typeof window === 'undefined') return null;
    const kept = window.sessionStorage?.getItem(PULL_KEY);
    if (kept === 'size' || kept === 'room' || kept === 'art') return kept;
    if (kept === 'closed') return null;
    return window.innerWidth >= 768 ? 'art' : 'size';
  });
  useEffect(() => {
    try { window.sessionStorage?.setItem(PULL_KEY, pull ?? 'closed'); } catch { /* private mode */ }
  }, [pull]);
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

  // Measured before the first paint, so the scene and the place bar do not slide into place after the page shows (round 3, layout shift).
  useLayoutEffect(() => {
    const el = wallRef.current;
    if (!el) return undefined;
    const measure = () => setBoxW(el.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [art?.id]);

  useEffect(() => {
    setXCm(null);
    setOffs({});
  }, [room.type, own?.id]);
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

  // On a phone the rooms and the art are one row each: it opens with the one in use in sight.
  useEffect(() => {
    const row = shellRef.current?.querySelector<HTMLElement>('[data-row]');
    const on = row?.querySelector<HTMLElement>('[data-room-pick][aria-pressed="true"]');
    if (row && on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.clientWidth) / 2;
  }, [pull]);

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
    title: art ? `${displayTitle(art)} in your room` : 'Page not found',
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

  // A link straight into a grand room (Room.opensAtCm) opens the piece large as well, once.
  useEffect(() => {
    if (!art || own) return;
    const p = physicalFor(art, size) ?? physicalFor(art, ONE_SIZE);
    const large = p ? opensLarge(room, p, readCustom(params.get('cw')).get(art.id)) : null;
    if (!large) return;
    setParams((prev) => {
      const q = new URLSearchParams(prev);
      q.set('cw', writeCustom(readCustom(q.get('cw')).set(art.id, large), [art.id, ...(q.get('with') ?? '').split(',').filter(Boolean)]));
      return q;
    }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [art?.id]);

  if (!art) return <NotFound />;

  const sizeOf = (s: string) => physicalFor(art, s) ?? physicalFor(art, ONE_SIZE);
  const fitting = validSizes(sizes, sizeOf, room);
  const physical = sizeOf(size);
  const status = availabilityFor(art, size, loaded ? originals : null);
  // A custom width per hung piece, kept in the address as cw=ID:cm|ID:cm; the height follows (A43, never skewed).
  const custom = readCustom(params.get('cw'));
  const mainCw = physical ? custom.get(art.id) ?? null : null;
  const work = physical ? (mainCw ? scaledTo(physical, mainCw) : { widthCm: physical.widthCm, heightCm: physical.heightCm }) : null;
  const sizeText = mainCw && work ? customLabel(work) : size === ONE_SIZE ? (physical ? `${physical.widthCm} by ${physical.heightCm} cm` : '') : size;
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
  // The wall can be left empty (Adrian, 23 December 15:31: "with just one art piece on the wall or even no
  // art pieces"): ?bare=1 takes the last piece down; the room stays, ready for another.
  const bare = params.get('bare') === '1' && extras.length === 0;
  const centreX = xCm ?? room.wallWidthCm / 2;
  const placed: Hang[] = work ? (extras.length ? hangGroup(room, [work, ...extras.map((e) => e.size)], centreX) : [hangWork(room, work, centreX)]) : [];
  const groupSizes = work ? [work, ...extras.map((e) => e.size)] : [];
  const groupIds = [art.id, ...extras.map((e) => e.art.id)];
  // Each piece moves on its own, along the wall and up and down, kept between the floor, the top and the two edges.
  const group: Hang[] = placed.map((h, i) => {
    const o = offs[groupIds[i]] ?? { dx: 0, dy: 0 };
    const g = groupSizes[i];
    const x = Math.max(g.widthCm / 2, Math.min(room.wallWidthCm - g.widthCm / 2, h.xCm + o.dx));
    const bottom = Math.max(0, Math.min(Math.max(0, room.wallHeightCm - g.heightCm), h.bottomCm + o.dy));
    return { ...h, xCm: x, bottomCm: bottom, centreCm: bottom + g.heightCm / 2 };
  });
  const hang = group[0] ?? null;
  // A narrow window is laid out as a phone: picture, one low drawer, one bar. A low one (a phone on its side) keeps the side panel.
  const phone = boxW < 768 && vh >= 520;
  // Size has its own drawer on a phone only; beside the picture it always stands at the top of the panel.
  const tab: Pull | null = !phone && pull === 'size' ? 'art' : pull;
  // On a desktop the panel takes the right edge and the picture refits in the rest, never hidden under it.
  const sideW = phone ? 0 : tab ? Math.min(panelW, Math.round(boxW * 0.45)) : 0;
  const viewW = Math.max(240, boxW - sideW);
  // Full screen on a phone is the picture alone.
  const alone = phone && full;
  const drawerMin = !tab ? 0 : own && tab === 'room' ? DRAWER_OWN_H : tab === 'size' && extras.length > 0 && !bare ? DRAWER_GROUP_H : DRAWER_H;
  const footH = bare ? 0 : FOOT_H;
  const availH = alone ? vh : Math.max(200, vh - (full ? 0 : MENU_H) - STRIP_H - CAPTION_H - (phone ? BAR_H + drawerMin + footH : 0));
  const aspect = frameHeightPx(room, 1000) / 1000;
  // On a phone the picture fills the height, unless the pieces hung side by side would not fit across.
  const groupCm = work ? groupSizes.reduce((t, g) => t + g.widthCm, 0) + 20 * (groupSizes.length - 1) : 0;
  const fitAcross = extras.length > 0 && groupCm > 0 ? (0.86 * boxW) / (groupCm * (pxPerCm(room, 1000) / 1000)) : Infinity;
  // On a desktop the picture spans the whole height under the menu from the start, and the width too, so you see
  // more of everything; the room is trimmed at its edges around the pieces, never stretched (Adrian, 19 December 14:26).
  const basePx = Math.round(phone ? Math.max(boxW, Math.min(availH / aspect, fitAcross, tab && !alone ? boxW * PHONE_REACH : Infinity)) : Math.max(viewW, availH / aspect));
  const stageH = phone ? Math.min(availH, Math.round(basePx * aspect)) : availH;
  // What the picture leaves over goes to the drawer.
  const drawerH = drawerMin + (tab ? availH - stageH : 0);
  const tall = !phone || drawerH >= DRAWER_TALL;
  // On a phone the picture follows the pieces across: the group sits in the middle. Nothing covers them (S14).
  const baseBoxes = work ? group.map((h, i) => workBoxPx(room, basePx, groupSizes[i], h)) : [];
  const groupCx = baseBoxes.length ? (Math.min(...baseBoxes.map((b) => b.left)) + Math.max(...baseBoxes.map((b) => b.left + b.width))) / 2 : null;
  // A desktop keeps the room still and centred while pieces move; a phone follows the pieces.
  const baseLeft = phone && groupCx !== null ? Math.min(0, Math.max(boxW - basePx, boxW / 2 - groupCx)) : Math.min(0, Math.round((viewW - basePx) / 2));
  const atRest = { width: basePx, height: basePx * aspect, left: baseLeft, top: Math.min(0, Math.round((stageH - basePx * aspect) / 2)) };
  const stage = { width: viewW, height: stageH };
  // Then as close as the visitor has gone (S16). Everything below is laid out at that width, so it stays sharp and true to scale.
  const view = placeRoom(zoom.view, atRest, stage);
  const wallPx = view.width;
  const sceneLeft = view.left;
  const sceneTop = view.top;
  const box = work && hang ? workBoxPx(room, wallPx, work, hang) : null;
  const s = pxPerCm(room, wallPx);
  frameRef.current = {
    base: atRest,
    stage,
    focus: baseBoxes[0] && !bare ? { x: atRest.left + baseBoxes[0].left + baseBoxes[0].width / 2, y: atRest.top + baseBoxes[0].top + baseBoxes[0].height / 2 } : null,
  };
  // Move one piece by its id, along and up, from where the wall first hung it.
  const nudge = (id: string, ddx: number, ddy: number) => {
    const o = offs[id] ?? { dx: 0, dy: 0 };
    setOffs({ ...offs, [id]: { dx: o.dx + ddx, dy: o.dy + ddy } });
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

  const setBare = (on: boolean, text: string) => {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (on) p.set('bare', '1');
      else p.delete('bare');
      return p;
    }, { replace: true });
    setChosenId(null);
    setNote({ text, at: Date.now() });
    if (on) setPull('art');
  };

  const setRoom = (t: Room['type'], wallId?: string) =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (t === ROOMS[0].type) p.delete('room');
      else p.set('room', t);
      if (wallId) p.set('wall', wallId);
      else p.delete('wall');
      const large = !wallId && physical ? opensLarge(rooms.find((r) => r.type === t), physical, readCustom(p.get('cw')).get(art.id)) : null;
      if (large) p.set('cw', writeCustom(readCustom(p.get('cw')).set(art.id, large), [art.id, ...withIds]));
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
    const i = groupIds.indexOf(id);
    if (i < 0) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const o = offs[id] ?? { dx: 0, dy: 0 };
    drag.current = { x: e.clientX, y: e.clientY, dx: o.dx, dy: o.dy, baseX: placed[i].xCm, id };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !work) return;
    // Only the piece in hand moves; the others stay where they are.
    let ndx = d.dx + (e.clientX - d.x) / s;
    const near = snapTargets.find((t) => Math.abs(d.baseX + ndx - t) < SNAP_X_CM);
    if (near !== undefined) ndx = near - d.baseX;
    let ndy = d.dy - (e.clientY - d.y) / s;
    const holdY = Math.abs(ndy) < SNAP_Y_CM;
    if (holdY) ndy = 0;
    setOffs((prev) => ({ ...prev, [d.id]: { dx: ndx, dy: ndy } }));
    setSnap({ x: near ?? null, y: holdY && Math.abs(e.clientY - d.y) > 4 });
    // Dragged out of the picture, or onto the panel, a piece is let go of (more than one on the wall).
    const r = wallRef.current?.getBoundingClientRect();
    const out = !!r && (e.clientX < r.left + 4 || e.clientY < r.top + 4 || e.clientY > r.bottom - 4 || e.clientX > r.right - sideW - 4);
    setLeaving(out ? d.id : null);
  };
  const choosePiece = (id: string) => {
    setChosenId(id);
    if (phone) setPull('size');
    else if (!tab) setPull('art');
  };
  tapPiece.current = choosePiece;
  const onPointerUp = (e?: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setSnap({ x: null, y: false });
    const off = leaving;
    setLeaving(null);
    // A click, not a drag, chooses the piece and opens the panel on it.
    if (d && !off && e && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) {
      choosePiece(d.id);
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
    const id = (e.currentTarget as HTMLElement).dataset.pieceId ?? art.id;
    if (e.key === 'ArrowLeft') nudge(id, -step, 0);
    else if (e.key === 'ArrowRight') nudge(id, step, 0);
    else if (e.key === 'ArrowUp') nudge(id, 0, step);
    else if (e.key === 'ArrowDown') nudge(id, 0, -step);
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
    const cw = params.get('cw');
    if (cw) q.set('cw', cw);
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
      else if (bare) setBare(false, `Now hanging ${displayTitle(w)}`);
      // The last piece comes down too, and the wall stays empty until another is chosen.
      else setBare(true, `Off the wall: ${displayTitle(w)}`);
      return;
    }
    if (bare) swapTo(w, []);
    else if (withIds.includes(w.id)) setWith(withIds.filter((id) => id !== w.id), `Off the wall: ${displayTitle(w)}`);
    else if (!work) swapTo(w, []);
    else setWith([...(withIds.length >= MAX_EXTRA ? withIds.slice(1) : withIds), w.id], `Added ${displayTitle(w)}`);
  };

  // Pull-outs show pictures, not word lists (H14: "it looks better to actually see what you're looking at").
  // Your own wall stands first, then every room by a picture of itself (R19). A phone shows them as one row to swipe.
  const rowOr = (grid: string) => (tall ? grid : 'v2-row');
  const roomPanel = (
    <div className={`flex flex-col ${tall ? 'gap-5' : 'gap-2'}`}>
      <div className={rowOr('flex flex-col gap-3')} {...(tall ? {} : { 'data-row': '' })}>
        <div className={tall ? 'flex flex-wrap items-stretch gap-2' : 'contents'} data-own-walls>
          <label className="v2-own-add" data-own-add>
            {walls.length ? 'Another photo of your wall' : 'Your own wall: add a photo'}
            <input type="file" accept="image/*,.heic,.heif" className="sr-only" onChange={(e) => void addWall(e.target.files?.[0])} />
          </label>
          {walls.length > 0 && (
            <div role="group" aria-label="Your walls" className="flex gap-2 shrink-0">
              {walls.map((w, i) => (
                <button key={w.id} type="button" aria-pressed={own?.id === w.id} aria-label={`Your wall ${i + 1}`} onClick={() => setRoom(OWN_ROOM, w.id)} className="v2-own-thumb" data-own-wall={w.id}>
                  {urls[w.id] && <img src={urls[w.id]} alt="" className="block w-20 h-14 object-cover" />}
                </button>
              ))}
            </div>
          )}
        </div>
        {tall && ownEdit()}
        <div role="group" aria-label="Room" className={tall ? 'v2-side-grid v2-side-grid-rooms' : 'contents'}>
          {rooms.map((r) => (
            <button key={r.type} type="button" aria-pressed={r.type === room.type} aria-label={r.name} onClick={() => setRoom(r.type)} className="v2-room-pick w-full flex flex-col gap-1 text-left" data-room-pick={r.type}>
              <span className="block w-full overflow-hidden pointer-events-none">
                <RoomScene room={r} widthPx={tall ? 160 : 96} mood={mood} thumb />
              </span>
              <span aria-hidden className="v2-data text-v2-ink">{r.name}</span>
            </button>
          ))}
        </div>
      </div>
      {!tall && ownEdit()}
    </div>
  );
  // Moving, cropping and scaling a photo of the visitor's own wall (R17).
  function ownEdit() {
    return own ? (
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
    ) : null;
  }
  // Your selection (the Held list, R19) first, then every work; tap to hang or take down, or drag onto the wall.
  const heldIds = held.items.map((i) => i.workId);
  const seriesOf = (w: (typeof works)[number]) => w.series ?? (w.isSignaturePiece ? 'Signature pieces' : null);
  const shelves = ['Universal Language', 'Mandala', 'Light Codes', 'Signature pieces'].filter((n) => works.some((w) => seriesOf(w) === n));
  const heldWorks = works.filter((w) => heldIds.includes(w.id));
  // Each choice is shown by its own pieces, and opens or closes on a click (Adrian, 17 December 05:51:
  // "should not be name boxes... it should pull out to the example... when you click it again it should close").
  const shelfOpen = shelf ?? (heldWorks.length ? 'favorites' : seriesOf(art) ?? shelves[0] ?? 'none');
  const onWall = (w: (typeof works)[number]) => (w.id === art.id && !bare) || withIds.includes(w.id);
  const thumb = (w: (typeof works)[number]) => {
    const cut = cutoutAt(w, 240);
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
          {tall && <span aria-hidden className="v2-data text-v2-ink line-clamp-2">{displayTitle(w)}</span>}
        </button>
      </li>
    );
  };
  // On a phone: what hangs on the wall, then one row of the chosen series to swipe, its pictures always in view.
  const openShelf = shelfList.find((sh) => sh.id === shelfOpen) ?? shelfList[0];
  const artRow = () => (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Series" className="v2-row v2-row-words">
        {shelfList.map((sh) => (
          <button key={sh.id} type="button" aria-pressed={openShelf?.id === sh.id} onClick={() => setShelf(sh.id)} className="v2-row-word" data-art-shelf={sh.id}>{sh.name}</button>
        ))}
      </div>
      <div className="v2-row v2-row-art" key={openShelf?.id} data-row>
        {bare ? <div className="w-40 shrink-0 self-center">{sizeBlock}</div> : onWallGroup()}
        <ul aria-label={openShelf?.name} className="contents">{openShelf?.items.filter((w) => !onWall(w)).map(pick)}</ul>
      </div>
    </div>
  );
  const artPanel = () => (
    <div className="flex flex-col gap-5">
      {shelfList.map((sh) => {
        const open = shelfOpen === sh.id;
        const rest = sh.items.filter((w) => !onWall(w));
        return (
          <div key={sh.id} className={`v2-shelf-box${open ? ' v2-shelf-open' : ''}`} data-shelf-box={sh.id}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`shelf-${sh.id.replace(/\s+/g, '-')}`}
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
              <ul id={`shelf-${sh.id.replace(/\s+/g, '-')}`} aria-label={sh.name} className="v2-side-grid v2-side-grid-art v2-shelf-body">
                {rest.map(pick)}
              </ul>
            )}
          </div>
        );
      })}
      {work && <p className="font-body text-xs text-v2-ink-muted">Tap a piece, or drag it onto the wall, to hang it beside the others, up to three. Tap it again, or drag it off the picture, to take it down.</p>}
    </div>
  );
  // Room and Art as tabs you can see and read (Adrian, 17 December 05:28); a phone adds Size, and pressing the open one folds it away.
  const tabs = (
    <div role="toolbar" aria-label="Choose" className="v2-side-tabs" data-side-tabs>
      {(phone ? (['size', 'room', 'art'] as const) : (['room', 'art'] as const)).map((t) => (
        <button key={t} type="button" aria-expanded={tab === t} aria-controls="place-pull" onClick={() => setPull(tab === t ? null : t)} className="v2-side-tab" data-room-tab={t}>
          {t === 'size' ? 'Size' : t === 'room' ? 'Room' : 'Art'}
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
  const chosenText = chosenNow ? sizeWords(chosenNow.widthCm, chosenNow.heightCm, unit, !!chosenCw) : sizeText;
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
  // The width at any point on the line, between the real sizes too, so dragging is smooth; letting go settles.
  const widthAt = (at: number): number | null => {
    if (!presets.length) return null;
    if (scale.custom && at > SPLIT) return scale.fromCm + ((at - SPLIT) / (100 - SPLIT)) * (scale.toCm - scale.fromCm);
    const marks = presets.map((pr, i) => ({ at: presetPos(scale, i), w: pr.widthCm }));
    if (at <= marks[0].at) return marks[0].w;
    for (let i = 1; i < marks.length; i++) {
      if (at <= marks[i].at) {
        const k = (at - marks[i - 1].at) / Math.max(0.001, marks[i].at - marks[i - 1].at);
        return marks[i - 1].w + k * (marks[i].w - marks[i - 1].w);
      }
    }
    return marks[marks.length - 1].w;
  };
  const liveCm = livePos !== null ? widthAt(livePos) : null;
  const shownPos = livePos ?? pos;
  const settle = () => {
    if (livePos === null) return;
    const at = livePos;
    setLivePos(null);
    apply(atPos(scale, at));
  };
  /** A hung piece's box, grown or shrunk around its middle while the size line is in the hand. */
  const liveBox = (b: { left: number; top: number; width: number; height: number }, id: string, nowCm: number) => {
    if (liveCm === null || id !== chosen || !nowCm) return b;
    const k = liveCm / nowCm;
    const w = b.width * k;
    const h = b.height * k;
    return { left: b.left + (b.width - w) / 2, top: b.top + (b.height - h) / 2, width: w, height: h };
  };
  const liveText = liveCm !== null && chosenNow ? sizeWords(Math.round(liveCm), Math.round((chosenNow.heightCm * liveCm) / chosenNow.widthCm), unit, true) : null;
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
  const closeX = (w: (typeof works)[number]) => !bare ? (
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
  const unitSwitch = (
    <div role="group" aria-label="Units" className="v2-units shrink-0" data-units>
      {(['cm', 'in'] as const).map((u) => (
        <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)} className="v2-unit" data-unit={u}>{u}</button>
      ))}
    </div>
  );
  // The chosen piece (Adrian, 18 December 10:34): its title across the top, the pieces on the wall under it,
  // one larger slider with Small, Medium and Large marked on it, then Custom with the cm and in switch.
  const chosenStatus = availabilityFor(chosenArt, chosenSize, loaded ? originals : null);
  // The same words and price as the piece's own page (H37), a size of the visitor's own included (H38).
  const buy = configFor(chosenArt, chosenCw ? CUSTOM_SIZE : chosenSize, chosenCw ?? 0, originals, loaded);
  const orderHref = buy.href ?? inquiryHref({ pieceId: chosenArt.id, size: chosenSize === ONE_SIZE ? undefined : chosenSize, purchase: true, availability: chosenStatus.label });
  // Only a warning stays under the button; the hanging height line is gone (Adrian, 19 December 10:39).
  const fitNote = hang
    ? `${!hang.fits ? 'This size is too large for this wall.' : ''}${extras.length > 0 && !group.every((h) => h.fits) ? ' Not all of these fit this wall together.' : ''}`.trim()
    : '';
  // The way back to the piece's own page, where it can be bought, at the size hanging here (Adrian, 29 December 2026, H36).
  const back = (() => {
    const q = new URLSearchParams();
    if (mainCw && physical && mainCw !== Math.round(physical.widthCm)) {
      q.set('size', CUSTOM_SIZE);
      q.set('cm', String(mainCw));
    } else if (size !== ONE_SIZE) q.set('size', size);
    const qs = q.toString();
    return `${piecePath(art)}${qs ? `?${qs}` : ''}`;
  })();
  // What hangs on the wall, each with its small x (19 December 10:03).
  function onWallGroup() {
    if (bare) return null;
    return (
      <div role="group" aria-label="On the wall" className="flex gap-3 shrink-0" data-on-wall>
        {[art!, ...extras.map((e) => e.art)].map((w) => (
          <span key={w.id} className="v2-pick-wrap">
            <button
              type="button"
              aria-pressed={w.id === chosen}
              aria-label={displayTitle(w)}
              onClick={() => setChosenId(w.id)}
              className="v2-wall-pick"
              data-wall-pick={w.id}
              {...(w.id === art!.id ? { 'data-work-main': '' } : {})}
            >
              <img src={thumb(w as (typeof works)[number])} alt="" draggable={false} />
            </button>
            {closeX(w as (typeof works)[number])}
          </span>
        ))}
      </div>
    );
  }
  // Two short rows: the line to slide with the size beside it, then its real sizes as buttons and a width of your own (S14).
  const sizeBlock = bare ? (
    <p className="font-body text-sm text-v2-ink-muted" data-wall-empty>The wall is empty. Choose a piece to hang it.</p>
  ) : work ? (
    <div className="v2-chosen" data-chosen={chosen}>
      {(!phone || extras.length > 0) && (
        <div className="v2-chosen-head">
          {onWallGroup()}
          <Link to={chosenArt.id === art.id ? back : piecePath(chosenArt)} state={{ toSizes: true }} className="v2-chosen-name">{displayTitle(chosenArt)}</Link>
        </div>
      )}
      {presets.length > 0 && (
        <div className="v2-size-rows" data-size-slider>
          <div className="v2-size-first">
            {scaleStops.length > 1 && (
              <div className="v2-size-track">
                {/* A thicker line drawn under the ring: it starts at the far left end, where the smallest size sits (19 December 09:25). */}
                <div className="v2-size-line" aria-hidden>
                  <span className="v2-size-fill" style={{ width: `calc(10px + (100% - 20px) * ${shownPos / 100})` }} />
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.1}
                  value={shownPos}
                  onChange={(e) => setLivePos(Number(e.target.value))}
                  onPointerUp={settle}
                  onTouchEnd={settle}
                  onBlur={settle}
                  onKeyDown={onScaleKey}
                  className="v2-size-range w-full"
                  style={{ '--fill': `${shownPos}%` } as React.CSSProperties}
                  aria-label={`Size of ${displayTitle(chosenArt)}`}
                  aria-valuetext={liveText ?? chosenText}
                  data-live={livePos !== null || undefined}
                />
                <div className="v2-size-marks" aria-hidden>
                  {presets.map((p) => {
                    const at = posOf(scale, { size: p.size });
                    return <span key={p.size} className={`v2-size-mark${at <= shownPos ? ' v2-mark-on' : ''}${Math.abs(at - shownPos) < 3 ? ' v2-mark-under' : ''}`} style={{ left: `${at}%` }} />;
                  })}
                  {scale.custom && <span className="v2-size-mark v2-mark-split" style={{ left: `${SPLIT}%` }} />}
                </div>
              </div>
            )}
            <span className="v2-size-read" aria-hidden data-size-now-label>{liveText ?? chosenText}</span>
          </div>
          <div className="v2-size-second">
            {/* Its real sizes in numbers, smallest first; no Small, Medium, Large words (19 December 05:49). */}
            <div role="group" aria-label="Sizes" className="flex gap-1.5" data-size-options>
              {presets.map((p) => (
                <button
                  key={p.size}
                  type="button"
                  aria-pressed={!chosenCw && p.size === chosenSize}
                  aria-label={sizeWords(p.widthCm, p.heightCm, unit)}
                  onClick={() => apply({ preset: p })}
                  className="v2-size-pick tabular-nums"
                  data-size-option={p.size}
                  data-preset={p.name}
                >
                  {inUnit(p.widthCm, unit) === inUnit(p.heightCm, unit) ? inUnit(p.widthCm, unit) : `${inUnit(p.widthCm, unit)} × ${inUnit(p.heightCm, unit)}`}
                </button>
              ))}
            </div>
            <CustomWidth
              key={`${chosen}:${chosenCw ?? ''}:${unit}`}
              now={chosenCw}
              unit={unit}
              max={scale.toCm || maxCm}
              onSet={(cm) => apply({ customCm: cm })}
              units={unitSwitch}
            />
          </div>
        </div>
      )}
    </div>
  ) : null;
  // One buying button, for the piece chosen, always in sight and never on the picture (19 December 10:02, S14).
  const order = work && !bare ? (
    <div className="v2-order" data-order>
      <Link to={orderHref} className="v2-cta v2-order-go v2-caps text-sm" {...(chosenCw ? { 'data-ask-custom': '' } : {})} data-order-link>
        <span>{buy.action ?? 'Ask about this piece'}</span>
        {buy.action && buy.price != null && <span className="v2-price-words tabular-nums" data-order-price>{rangeWords({ low: buy.price, high: buy.priceTo ?? 0 })}</span>}
      </Link>
      {fitNote && !phone && <p className="font-body text-xs text-v2-ink-muted" data-fit-note>{fitNote}</p>}
    </div>
  ) : null;
  const canBuy = !!configFor(art, mainCw ? CUSTOM_SIZE : size, mainCw ?? 0, originals, loaded).action;
  const fullButton = (
    <button type="button" aria-pressed={full} onClick={toggleFull} className={`v2-tool${alone ? ' v2-place-alone' : ''}`} data-full>
      {full ? (phone ? 'Close' : 'Close full screen') : <>Full{!phone && ' screen'}</>}
    </button>
  );
  // Day and Evening as two plain buttons, always beside Room and Art (Adrian, 30 December 2026, S16).
  const light = (
    <div role="group" aria-label="Light in the room" className="v2-side-tabs">
      {(['day', 'evening'] as const).map((m) => (
        <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)} className="v2-side-tab" data-mood-pick={m}>
          {m === 'day' ? 'Day' : 'Evening'}
        </button>
      ))}
    </div>
  );
  const zoomer = (
    <div role="group" aria-label="Zoom" className="v2-zoomer" data-room-zoom={zoom.view.z.toFixed(2)}>
      <button type="button" aria-label="Zoom out" disabled={zoom.view.z <= minZoom(atRest, stage) + 0.005} onClick={() => zoom.press(-1)} data-zoom="out">−</button>
      <span aria-hidden>Zoom</span>
      <button type="button" aria-label="Zoom in" disabled={zoom.view.z >= MAX_ROOM_ZOOM - 0.005} onClick={() => zoom.press(1)} data-zoom="in">+</button>
    </div>
  );
  // The strip over the picture: the way back to where the piece is bought (H36), and what is done to the picture itself.
  const strip = (
    <div className="v2-place-strip" style={{ height: STRIP_H, width: viewW }} data-place-bar>
      <Link to={back} state={{ toSizes: true }} className="v2-place-back" data-place-piece>
        <span aria-hidden className="v2-place-back-mark">‹</span>
        <span className="min-w-0">
          <span className="v2-place-back-word">{canBuy ? 'Back to buy' : 'Back to the piece'}</span>
          <span className="v2-place-back-name">{displayTitle(art)}</span>
        </span>
      </Link>
      <div className="v2-place-tools">
        {zoomer}
        {fullButton}
        {!phone && !tab && <>{light}{tabs}{boxW >= 1100 && order}</>}
      </div>
    </div>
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
  // A phone: the buttons right under the picture, one low drawer for what they open, then the buying button (S16). A tall window has room for the rooms under the sizes too.
  const drawer = (
    <aside className="v2-drawer" aria-label="Size, room and art" data-place-side>
      <div className="v2-bar" style={{ height: BAR_H }}>
        {light}
        {tabs}
      </div>
      {tab && (
        <div id="place-pull" className="v2-drawer-body" style={{ height: drawerH }} data-room-tray={tab}>
          {tab === 'size' && (bare ? artRow() : <>{sizeBlock}{tall && roomPanel}</>)}
          {tab === 'room' && roomPanel}
          {tab === 'art' && (tall ? <>{bare ? sizeBlock : onWallGroup()}{artPanel()}</> : artRow())}
        </div>
      )}
      {order && <div className="v2-room-foot" style={{ height: footH }}>{order}</div>}
    </aside>
  );
  const side = (
    <aside className={`v2-side${tab ? ' v2-side-open' : ''}`} style={{ width: sideW }} aria-label="Room and art" data-place-side onKeyDown={(e) => e.key === 'Escape' && setPull(null)}>
      {tab && (
        <div id="place-pull" className="v2-side-body" data-room-tray={tab}>
          {/* Every choice about the picture in one row, and the close at the upper right (S16). */}
          <div className="v2-side-head" style={{ minHeight: STRIP_H }}>
            {light}
            {tabs}
            <button type="button" onClick={() => setPull(null)} className="v2-side-close" aria-label="Close the panel" data-side-close>×</button>
          </div>
          <div className="v2-side-list">{tab === 'room' ? roomPanel : artPanel()}</div>
          {/* Its size, then its price, together at the foot. */}
          <div className="v2-side-foot">
            {sizeBlock}
            {order}
          </div>
        </div>
      )}
      {tab && (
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
        <figure>
          {/* Spaces and the room are one place (H14): the picture, every control around it, none on it (S14). */}
          <section ref={shellRef} className={`v2-place${full ? ' v2-place-full' : ''}${phone ? ' v2-place-phone' : ''}`} aria-label="The room" data-place>
          {alone ? fullButton : strip}
          <div className="relative">
          <div
            ref={wallRef}
            className={`relative w-full overflow-hidden v2-stage${zoom.view.z > 1.02 ? ' v2-stage-close' : ''}`}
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
            <div key={`${room.type}:${own?.id ?? ''}:${art.id}`} className="v2-swap-in v2-scene-move absolute" style={{ left: sceneLeft, top: sceneTop, width: wallPx, ...(zoom.live ? { transition: 'none' } : {}) }}>
              <RoomScene room={room} widthPx={wallPx} mood={mood} own={own && urls[own.id] && place ? { src: urls[own.id], place } : undefined}>
                {!bare && <div
                  className="v2-room-work absolute cursor-grab active:cursor-grabbing touch-none focus-visible:outline-2 focus-visible:outline-v2-brass"
                  style={{ ...liveBox(box, art.id, work.widthCm), ...liftStyle(art.id) }}
                  data-piece-id={art.id}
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
                  <HungImage art={art} alt={altFor(art)} close={box.width > SHARP_PX} />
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
                </div>}
                {extras.map((e, i) => (
                  <div
                    key={e.art.id}
                    className="v2-room-work absolute cursor-grab active:cursor-grabbing touch-none"
                    style={{ ...liveBox(workBoxPx(room, wallPx, e.size, group[i + 1]), e.art.id, e.size.widthCm), ...liftStyle(e.art.id) }}
                    onPointerDown={(ev) => onPointerDown(ev, e.art.id)}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={() => onPointerUp()}
                    onKeyDown={onKeyDown}
                    tabIndex={0}
                    role="slider"
                    aria-label={`${displayTitle(e.art)}: position on the wall`}
                    aria-valuemin={0}
                    aria-valuemax={room.wallWidthCm}
                    aria-valuenow={Math.round(group[i + 1]?.xCm ?? 0)}
                    data-piece-id={e.art.id}
                    data-room-extra={e.art.id}
                    data-width-cm={e.size.widthCm}
                  >
                    <HungImage art={e.art} alt={altFor(e.art)} close={e.size.widthCm * s > SHARP_PX} />
                  </div>
                ))}
                {snap.x !== null && (
                  <span aria-hidden className="v2-snap v2-snap-v" style={{ left: workBoxPx(room, wallPx, { widthCm: 0, heightCm: 0 }, { ...hang, xCm: snap.x }).left }} data-snap="x" />
                )}
                {snap.y && (() => {
                  const i = Math.max(0, groupIds.indexOf(drag.current?.id ?? art.id));
                  const b = workBoxPx(room, wallPx, groupSizes[i], group[i]);
                  return <span aria-hidden className="v2-snap v2-snap-h" style={{ top: b.top + b.height / 2 }} data-snap="y" />;
                })()}
                {resizing && (
                  <span className="v2-place-chip v2-size-chip" style={{ left: box.left + box.width / 2, top: box.top + box.height + 10 }} data-size-chip>{sizeText}</span>
                )}
                {editing && (
                  <div className="absolute inset-0 cursor-move touch-none v2-own-editing" onPointerDown={onPanDown} onPointerMove={onPanMove} onPointerUp={onPanUp} onPointerCancel={onPanUp} data-own-pan aria-label="Move the photo" />
                )}
              </RoomScene>
            </div>
            <p aria-live="polite" className="absolute bottom-4 -translate-x-1/2 pointer-events-none" style={{ left: phone ? '50%' : viewW / 2 }} data-swap-note>
              {leaving
                ? <span className="v2-swap-note v2-caps text-xs px-4 py-2 block whitespace-nowrap" data-leaving>Let go to take it off the wall</span>
                : note && <span key={note.at} className="v2-swap-note v2-caps text-xs px-4 py-2 block whitespace-nowrap">{note.text}</span>}
            </p>
          </div>
          {/* What the picture is, as a line under it (S14). */}
          {!alone && (
            <div className="v2-place-caption" style={{ height: CAPTION_H, width: viewW }} data-place-label>
              <HonestLabel kind={own || room.photo?.kind === 'photograph' ? 'photograph' : 'render'}>
                {phone && fitNote ? fitNote : <>{own ? 'Your photo' : room.photo ? 'Room study' : 'Drawn room'} · placed to scale · {bare ? 'a' : `${sizeText} on a`} {room.wallWidthCm / 100} m wall</>}
              </HonestLabel>
            </div>
          )}
          </div>
          {!phone && side}
          {phone && !alone && drawer}
          </section>
        </figure>
      ) : (
        <div className="max-w-6xl mx-auto px-5 md:px-8 flex flex-col gap-6">
          <p className="font-body text-base text-v2-ink-muted" data-size-unknown>Size not on record. This piece is not hung until its true size is known.</p>
          {artPanel()}
        </div>
      )}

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
        <input
          type="number"
          inputMode="numeric"
          min={inUnit(CUSTOM_MIN_CM, unit)}
          step={1}
          value={draft}
          placeholder="Custom"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          className="v2-custom-input"
          aria-label={`Custom width in ${unit === 'in' ? 'inches' : 'centimetres'}`}
        />
      </label>
      {units}
      {said && <span className="v2-preset-cm w-full" role="status">{said}</span>}
    </form>
  );
}

/**
 * The width a grand wall opens the piece at (Room.opensAtCm): only when the visitor has not chosen a width of
 * their own and the piece is smaller, stepped down until the wall takes it, never stretched (A43).
 */
function opensLarge(room: Room | undefined, physical: WorkSize, ownCm: number | null | undefined): number | null {
  if (!room?.opensAtCm || ownCm || physical.widthCm >= room.opensAtCm) return null;
  for (let w = room.opensAtCm; w > physical.widthCm; w -= CUSTOM_STEP_CM) {
    if (hangWork(room, scaledTo(physical, w)).fits) return w;
  }
  return null;
}

export default RoomPage;
