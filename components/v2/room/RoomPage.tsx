import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { physicalFor } from '../../../data/v2/experience';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { inquiryHref } from '../../../utils/inquiryLink';
import { availabilityFor, ONE_SIZE } from '../../../utils/originals';
import { clampX, hangGroup, hangWork, pxPerCm, validSizes, workBoxPx, type Hang, type WorkSize } from '../../../utils/v2/roomScale';
import { roomByType, ROOMS, roomsFor, type RoomType } from '../../../data/v2/rooms';
import { roomWorks } from '../../../data/v2/roomWorks';
import { spaceSize } from '../../../data/v2/spaces';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { piecePath, pieceSlug } from '../../../utils/pieceSlug';
import HungImage from './HungImage';
import NotFound from '../../NotFound';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import Placeholder from '../foundation/Placeholder';
import TextSwitch from '../foundation/TextSwitch';
import { usePieceFromParams, useSelectedSize } from '../piece/usePiece';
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
  const room = roomByType(params.get('room'), preview);
  const [xCm, setXCm] = useState<number | null>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const [wallPx, setWallPx] = useState(360);
  const drag = useRef<{ x: number; xCm: number } | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState<'room' | 'art'>('room');
  const [note, setNote] = useState<{ text: string; at: number } | null>(null);
  const seen = useRef<{ room: string; art: string; mood: string } | null>(null);

  useEffect(() => {
    const el = wallRef.current;
    if (!el) return undefined;
    const measure = () => setWallPx(el.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [art?.id]);

  useEffect(() => setXCm(null), [room.type]);

  // Say plainly what changed when the place or the piece swaps (ruling R15).
  useEffect(() => {
    if (!art) return undefined;
    const prev = seen.current;
    seen.current = { room: room.type, art: art.id, mood };
    // A new piece is a new page, so the swap arrives in the navigation state.
    const arrived = !prev && (location.state as { swapped?: string } | null)?.swapped === art.id;
    if (!prev && !arrived) return undefined;
    const when = mood === 'evening' ? 'evening' : 'day';
    const text = arrived
      ? `Now hanging ${displayTitle(art)}`
      : !prev
        ? ''
        : prev.room !== room.type
          ? `Now in the ${room.name} · ${when}`
          : prev.art !== art.id
            ? `Now hanging ${displayTitle(art)}`
            : prev.mood !== mood
              ? `${mood === 'evening' ? 'Evening' : 'Day'} in the ${room.name}`
              : '';
    if (!text) return undefined;
    setNote({ text, at: Date.now() });
    const t = window.setTimeout(() => setNote(null), 2600);
    return () => window.clearTimeout(t);
  }, [room.type, room.name, art, mood]); // eslint-disable-line react-hooks/exhaustive-deps

  useMetaTags({
    title: art ? `${displayTitle(art)} in your room` : undefined,
    description: art ? `${displayTitle(art)} by Adrian Rasmussen at its true size on a wall, placed to scale.` : undefined,
  });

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
  const box = work && hang ? workBoxPx(room, wallPx, work, hang) : null;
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

  const setRoom = (t: RoomType) =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (t === ROOMS[0].type) p.delete('room');
      else p.set('room', t);
      return p;
    }, { replace: true });

  const onPointerDown = (e: React.PointerEvent) => {
    if (!hang) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, xCm: groupCentre() };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !work) return;
    moveTo(drag.current.xCm + (e.clientX - drag.current.x) / s);
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!hang || !work) return;
    const step = e.shiftKey ? 50 : 10;
    if (e.key === 'ArrowLeft') moveTo(groupCentre() - step);
    else if (e.key === 'ArrowRight') moveTo(groupCentre() + step);
    else return;
    e.preventDefault();
  };

  const swapTo = (w: (typeof works)[number]) => {
    const q = new URLSearchParams();
    if (room.type !== ROOMS[0].type) q.set('room', room.type);
    if (mood === 'evening') q.set('light', 'evening');
    const keep = withIds.filter((id) => id !== w.id);
    if (keep.length) q.set('with', keep.join(','));
    const qs = q.toString();
    navigate(`/room/${pieceSlug(w)}${qs ? `?${qs}` : ''}`, { state: { swapped: w.id } });
  };

  // Swapping is text only, so the picture stays clean (ruling R16): thin underline, clear hover and tap.
  const roomPanel = (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Light in the room" className="flex gap-5">
        {(['day', 'evening'] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)} className="v2-room-text" data-mood-pick={m}>
            {m === 'day' ? 'Day' : 'Evening'}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Room" className="flex flex-wrap md:flex-col md:items-start gap-x-5">
        {rooms.map((r) => (
          <button key={r.type} type="button" aria-pressed={r.type === room.type} onClick={() => setRoom(r.type)} className="v2-room-text text-left" data-room-pick={r.type}>
            {r.name}
          </button>
        ))}
      </div>
    </div>
  );
  const artPanel = (
    <ul aria-label="Art" className="flex flex-col">
      {works.map((w) => {
        const main = w.id === art.id;
        const up = withIds.includes(w.id);
        return (
          <li key={w.id} className="flex items-baseline justify-between gap-4">
            <button type="button" aria-pressed={main} onClick={() => !main && swapTo(w)} className="v2-room-text text-left" data-work-pick={w.id}>
              {displayTitle(w)}
            </button>
            {work && !main && (up || withIds.length < MAX_EXTRA) && (
              <button
                type="button"
                className="v2-room-text shrink-0"
                aria-label={`${up ? 'Take down' : 'Add'} ${displayTitle(w)}`}
                onClick={() =>
                  up
                    ? setWith(withIds.filter((id) => id !== w.id), `Taken down: ${displayTitle(w)}`)
                    : setWith([...withIds, w.id], `Added ${displayTitle(w)}`)
                }
                data-work-add={w.id}
              >
                {up ? 'Take down' : 'Add'}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
  const panel = (
    <aside className="flex flex-col gap-5 px-5 md:px-0 md:pr-8 py-2" data-room-panel>
      <div role="tablist" aria-label="Room and art" className="flex gap-6">
        {(['room', 'art'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`room-tab-${t}`}
            aria-selected={tab === t}
            aria-controls="room-tabpanel"
            onClick={() => setTab(t)}
            className="v2-room-tab"
            data-room-tab={t}
          >
            {t === 'room' ? 'Room' : 'Art'}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="room-tabpanel" aria-labelledby={`room-tab-${tab}`} data-room-tray={tab}>
        {tab === 'room' ? roomPanel : artPanel}
      </div>
    </aside>
  );

  return (
    <div data-v2="room">
      <header className="max-w-6xl mx-auto px-5 md:px-8 pt-6 pb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="v2-caps text-base text-v2-ink">In your room</h1>
        <Link to={piecePath(art)} className="v2-word text-xs">{displayTitle(art)}</Link>
      </header>

      {work && hang && box ? (
        <figure className="flex flex-col gap-3">
          {/* The picture first; Room and Art sit beside it as two plain tabs (ruling R16). */}
          <div className="flex flex-col md:flex-row md:items-start gap-4 md:gap-8">
          <div ref={wallRef} className="relative w-full md:flex-1 min-w-0 overflow-hidden" data-room-stage>
            <div key={`${room.type}:${art.id}`} className="v2-swap-in">
              <RoomScene room={room} widthPx={wallPx} mood={mood}>
                <div
                  className="v2-room-work absolute cursor-grab active:cursor-grabbing touch-none focus:outline-2 focus:outline-v2-brass"
                  style={box}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  onKeyDown={onKeyDown}
                  tabIndex={0}
                  role="slider"
                  aria-label="Position on the wall"
                  aria-valuemin={0}
                  aria-valuemax={room.wallWidthCm}
                  aria-valuenow={Math.round(hang.xCm)}
                  aria-valuetext={`${Math.round(hang.xCm)} cm from the left`}
                  data-room-work
                  data-width-cm={work.widthCm}
                >
                  <HungImage art={art} alt={altFor(art)} />
                </div>
                {extras.map((e, i) => (
                  <div
                    key={e.art.id}
                    className="v2-room-work absolute cursor-grab active:cursor-grabbing touch-none"
                    style={workBoxPx(room, wallPx, e.size, group[i + 1])}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                    data-room-extra={e.art.id}
                    data-width-cm={e.size.widthCm}
                  >
                    <HungImage art={e.art} alt={altFor(e.art)} />
                  </div>
                ))}
              </RoomScene>
            </div>
            <p aria-live="polite" className="absolute left-1/2 top-6 -translate-x-1/2 pointer-events-none" data-swap-note>
              {note && <span key={note.at} className="v2-swap-note v2-caps text-xs px-4 py-2 block whitespace-nowrap">{note.text}</span>}
            </p>
          </div>
          <div className="md:w-72 md:shrink-0">{panel}</div>
          </div>
          <figcaption className="max-w-6xl w-full mx-auto px-5 md:px-8 flex flex-col gap-1">
            <HonestLabel kind={room.photo?.kind === 'photograph' ? 'photograph' : 'render'}>
              {room.photo ? 'Room study' : 'Drawn room'} · placed to scale · {sizeText} on a {room.wallWidthCm / 100} m wall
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
        {work && fitting.length > 1 && (
          <TextSwitch options={fitting.map((v) => ({ value: v, label: choices.find((c) => c.size === v)?.label ?? v }))} value={size} onChange={chooseSize} label="Size" />
        )}

        {room.photo?.kind !== 'photograph' && (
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
