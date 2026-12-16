import React, { useCallback, useEffect, useRef, useState } from 'react';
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

const RoomPage: React.FC = () => {
  const art = usePieceFromParams('/room');
  const preview = isPreview();
  const [params, setParams] = useSearchParams();
  const { originals, loaded } = useOriginals();
  const { size, sizes, choices, chooseSize } = useSelectedSize(art, loaded ? originals : null, art ? spaceSize(art) : null);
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
  const wallRef = useRef<HTMLDivElement>(null);
  // The stage's width on screen; the scene inside may be wider on a phone (it fills the height).
  const [boxW, setBoxW] = useState(360);
  const [vh, setVh] = useState(800);
  const shellRef = useRef<HTMLElement>(null);
  const [full, setFull] = useState(false);
  const held = useHeld();
  const sizing = useRef<{ x: number; widthPx: number } | null>(null);
  const drag = useRef<{ x: number; y: number; xCm: number; id: string } | null>(null);
  // A piece pulled up or down off the wall comes down (R17), so it follows the finger vertically.
  const [lift, setLift] = useState<{ id: string; dy: number } | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  // Room and Art open as pull-outs under the bar (ruling H14), never over the picture.
  const [pull, setPull] = useState<'room' | 'art' | null>(null);
  // The open pull-out's height, so the picture steps back to make room and all of it stays on screen.
  const [pullH, setPullH] = useState(0);
  const pullObs = useRef<ResizeObserver | null>(null);
  const pullRef = useCallback((el: HTMLDivElement | null) => {
    pullObs.current?.disconnect();
    if (!el) { setPullH(0); return; }
    const measure = () => setPullH(Math.round(el.getBoundingClientRect().height));
    measure();
    pullObs.current = new ResizeObserver(measure);
    pullObs.current.observe(el);
  }, []);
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
  const sizeText = size === ONE_SIZE ? (physical ? `${physical.widthCm} by ${physical.heightCm} cm` : '') : size;
  const work = physical ? { widthCm: physical.widthCm, heightCm: physical.heightCm } : null;
  const rooms = roomsFor(preview);
  const works = roomWorks(art, FULL_ARCHIVE);
  // More pieces on the same wall (ruling R16), each at its own true size, kept in the address.
  const withIds = (params.get('with') ?? '').split(',').filter((id) => id && id !== art.id).slice(0, MAX_EXTRA);
  const extras = withIds.flatMap((id) => {
    const w = works.find((x) => x.id === id) ?? FULL_ARCHIVE.find((x) => x.id === id);
    const p = w ? physicalFor(w, spaceSize(w)) ?? physicalFor(w, ONE_SIZE) : null;
    return w && p ? [{ art: w, size: { widthCm: p.widthCm, heightCm: p.heightCm } as WorkSize }] : [];
  });
  const centreX = xCm ?? room.wallWidthCm / 2;
  const group: Hang[] = work ? (extras.length ? hangGroup(room, [work, ...extras.map((e) => e.size)], centreX) : [hangWork(room, work, centreX)]) : [];
  const hang = group[0] ?? null;
  // The whole picture on a desktop, never cropped oddly; on a phone it fills the screen around the piece (H14).
  const BAR_PX = 52;
  const phone = boxW < 768;
  const availH = Math.max(240, (full ? vh : vh - 56) - BAR_PX - (pull ? pullH : 0));
  const aspect = frameHeightPx(room, 1000) / 1000;
  const wallPx = Math.round(phone ? Math.max(boxW, availH / aspect) : Math.min(boxW, availH / aspect));
  const stageH = Math.round(wallPx * aspect);
  const box = work && hang ? workBoxPx(room, wallPx, work, hang) : null;
  const sceneLeft = phone && box ? Math.min(0, Math.max(boxW - wallPx, boxW / 2 - (box.left + box.width / 2))) : Math.max(0, (boxW - wallPx) / 2);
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

  const onPointerDown = (e: React.PointerEvent, id: string = art?.id ?? '') => {
    if (!hang) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, xCm: groupCentre(), id };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !work) return;
    moveTo(drag.current.xCm + (e.clientX - drag.current.x) / s);
    const dy = e.clientY - drag.current.y;
    if (extras.length > 0) setLift(Math.abs(dy) > 12 ? { id: drag.current.id, dy } : null);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setLift(null);
    if (!d || extras.length === 0) return;
    if (Math.abs(e.clientY - d.y) > frameH * 0.3) {
      const w = works.find((x) => x.id === d.id) ?? extras.find((x) => x.art.id === d.id)?.art;
      if (w) toggle(w);
    }
  };
  const liftStyle = (id: string): React.CSSProperties =>
    lift?.id === id ? { transform: `translateY(${lift.dy}px)`, opacity: Math.max(0.35, 1 - Math.abs(lift.dy) / (frameH * 0.6)), transition: 'none' } : {};
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!hang || !work) return;
    const step = e.shiftKey ? 50 : 10;
    if (e.key === 'ArrowLeft') moveTo(groupCentre() - step);
    else if (e.key === 'ArrowRight') moveTo(groupCentre() + step);
    else if ((e.key === '+' || e.key === '=' || e.key === '-') && fitting.length > 1) {
      const i = fitting.indexOf(size);
      const next = fitting[Math.min(fitting.length - 1, Math.max(0, (i < 0 ? 0 : i) + (e.key === '-' ? -1 : 1)))];
      if (next && next !== size) chooseSize(next);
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
    if (best !== size) chooseSize(best);
  };
  const onSizeUp = (e: React.PointerEvent) => {
    e.stopPropagation();
    sizing.current = null;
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
      <div role="group" aria-label="Room" className="flex gap-3 overflow-x-auto pb-1 v2-pull-row">
        {rooms.map((r) => (
          <button key={r.type} type="button" aria-pressed={r.type === room.type} aria-label={r.name} onClick={() => setRoom(r.type)} className="v2-room-pick shrink-0 w-32 md:w-40 flex flex-col gap-1 text-left" data-room-pick={r.type}>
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
  const artList = [...works.filter((w) => heldIds.includes(w.id)), ...works.filter((w) => !heldIds.includes(w.id))];
  const thumb = (w: (typeof works)[number]) => {
    const cut = cutoutFor(w);
    return cut ? imageSrc(cut, { w: 240 }) : img(w.coverImage, { w: 200, h: 200, crop: 'fill' });
  };
  const artPanel = (
    <div className="flex flex-col gap-2">
      <ul aria-label="Art" className="flex gap-3 overflow-x-auto pb-1 v2-pull-row">
        {artList.map((w) => {
          const on = w.id === art.id || withIds.includes(w.id);
          return (
            <li key={w.id} className="shrink-0 w-24 md:w-28">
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
        })}
      </ul>
      {work && <p className="font-body text-xs text-v2-ink-muted">Tap a piece, or drag it onto the wall, to hang it beside the others, up to three. Tap it again, or pull it off the wall, to take it down. Drag a corner to change its size.</p>}
    </div>
  );
  // One bar under the picture (H14): the piece, Room and Art pull-outs, day and evening, full screen.
  const bar = (
    <div className="v2-place-bar" role="toolbar" aria-label="The room" data-place-bar>
      <Link to={piecePath(art)} className="v2-room-text hidden sm:inline-flex items-center truncate max-w-[16rem]" data-place-piece>{displayTitle(art)}</Link>
      <div className="flex items-center gap-5">
        {(['room', 'art'] as const).map((t) => (
          <button key={t} type="button" aria-expanded={pull === t} aria-controls="place-pull" onClick={() => setPull(pull === t ? null : t)} className="v2-room-tab" data-room-tab={t}>
            {t === 'room' ? 'Room' : 'Art'}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Light in the room" className="flex items-center gap-4">
        {(['day', 'evening'] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)} className="v2-room-text" data-mood-pick={m}>
            {m === 'day' ? 'Day' : 'Evening'}
          </button>
        ))}
      </div>
      <button type="button" aria-pressed={full} onClick={toggleFull} className="v2-room-text" data-full>
        {full ? 'Smaller' : <>Full<span className="hidden sm:inline"> screen</span></>}
      </button>
    </div>
  );

  return (
    <div data-v2="room">
      <h1 className="sr-only">{displayTitle(art)} in your room</h1>
      {work && hang && box ? (
        <figure className="flex flex-col gap-3">
          {/* Spaces and the room are one place (H14): the picture, one bar under it, pull-outs below the bar. */}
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
            <div key={`${room.type}:${own?.id ?? ''}:${art.id}`} className="v2-swap-in absolute top-0" style={{ left: sceneLeft, width: wallPx }}>
              <RoomScene room={room} widthPx={wallPx} mood={mood} own={own && urls[own.id] && place ? { src: urls[own.id], place } : undefined}>
                <div
                  className="v2-room-work absolute cursor-grab active:cursor-grabbing touch-none focus-visible:outline-2 focus-visible:outline-v2-brass"
                  style={{ ...box, ...liftStyle(art.id) }}
                  onPointerDown={(e) => onPointerDown(e)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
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
                    onPointerCancel={onPointerUp}
                    data-room-extra={e.art.id}
                    data-width-cm={e.size.widthCm}
                  >
                    <HungImage art={e.art} alt={altFor(e.art)} />
                  </div>
                ))}
                {editing && (
                  <div className="absolute inset-0 cursor-move touch-none v2-own-editing" onPointerDown={onPanDown} onPointerMove={onPanMove} onPointerUp={onPanUp} onPointerCancel={onPanUp} data-own-pan aria-label="Move the photo" />
                )}
              </RoomScene>
            </div>
            <p aria-live="polite" className="absolute left-1/2 top-6 -translate-x-1/2 pointer-events-none" data-swap-note>
              {note && <span key={note.at} className="v2-swap-note v2-caps text-xs px-4 py-2 block whitespace-nowrap">{note.text}</span>}
            </p>
          </div>
          {bar}
          {pull && (
            <div ref={pullRef} id="place-pull" className="v2-place-pull" data-room-tray={pull}>
              {pull === 'room' ? roomPanel : artPanel}
            </div>
          )}
          </section>
          <figcaption className="max-w-6xl w-full mx-auto px-5 md:px-8 flex flex-col gap-1">
            <HonestLabel kind={own || room.photo?.kind === 'photograph' ? 'photograph' : 'render'}>
              {own ? 'Your photo' : room.photo ? 'Room study' : 'Drawn room'} · placed to scale · {sizeText} on a {room.wallWidthCm / 100} m wall
            </HonestLabel>
            <p className="font-body text-xs text-v2-ink-muted" data-room-hang>
              {hang.over
                ? `Hung ${hang.bottomCm - hang.over.heightCm} cm above the ${hang.over.kind}, its centre at ${hang.centreCm} cm.`
                : `Hung with its centre at ${hang.centreCm} cm, gallery height.`}{' '}
              {physical?.measured ? 'Measured size.' : 'Size from the catalogue.'} Drag the work along the wall.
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
                    <button key={c.size} type="button" aria-pressed={size === c.size} onClick={() => chooseSize(c.size)} className="v2-size-built text-left" data-size-pick={c.size}>
                      <span className="block">{c.label}</span>
                      <span className="block v2-size-where">{c.where}</span>
                    </button>
                  ))}
                </div>
              )}
              <div role="group" aria-label="Made for you on payment" className="flex flex-wrap gap-x-5" data-size-on-payment>
                {split.onPayment.map((c) => (
                  <button key={c.size} type="button" aria-pressed={size === c.size} onClick={() => chooseSize(c.size)} className="v2-room-text" data-size-pick={c.size}>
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
          {status.kind !== 'collected' && (
            <Link
              to={inquiryHref({ pieceId: art.id, size: size === ONE_SIZE ? undefined : size, purchase: true, availability: status.label })}
              className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3"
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

export default RoomPage;
