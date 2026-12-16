import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { physicalFor } from '../../../data/v2/experience';
import { isOutside, roomsFor, type Room } from '../../../data/v2/rooms';
import { roomWorks } from '../../../data/v2/roomWorks';
import { spaceSize, SPACES_WORK } from '../../../data/v2/spaces';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { ONE_SIZE } from '../../../utils/originals';
import { piecePath, pieceSlug } from '../../../utils/pieceSlug';
import { frameHeightPx, hangWork, workBoxPx } from '../../../utils/v2/roomScale';
import { img, imageSrc } from '../../../utils/media';
import { cutoutFor } from '../../../data/v2/cutouts';
import { useHeld } from '../foundation/useHeld';
import { listWalls } from '../../../utils/v2/ownWalls';
import type { Artwork } from '../../../types';
import HungImage from '../room/HungImage';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import { altFor, displayTitle } from '../workDisplay';
import RoomScene from '../room/RoomScene';

/**
 * Spaces (rulings R12, R14): one work hung at true size in every room and
 * outdoor place at once, inside and outside. Pick a work and every space
 * changes; open a space to move the work, change its size and see it at true
 * size. The rooms are data/v2/rooms.ts; their pictures arrive as data.
 */
const SpacesPage: React.FC = () => {
  const preview = isPreview();
  const [params, setParams] = useSearchParams();
  // Day or evening is in the address, and the room view keeps it (ruling R16).
  const mood: 'day' | 'evening' = params.get('light') === 'evening' ? 'evening' : 'day';
  const held = useHeld();
  const base = FULL_ARCHIVE.find((a) => a.id === SPACES_WORK) ?? FULL_ARCHIVE[0];
  const hangable = (a: Artwork | undefined): a is Artwork => !!a && roomWorks(a, FULL_ARCHIVE)[0]?.id === a.id;
  // Your selection (ruling R19): the works held on Works or a piece page, compared here.
  const selection = held.items.map((i) => FULL_ARCHIVE.find((a) => a.id === i.workId)).filter(hangable).filter((a, i, all) => all.findIndex((x) => x.id === a.id) === i);
  // Any hangable work can be asked for by ?work= (a piece page's "See it in a space", R18).
  const asked = FULL_ARCHIVE.find((a) => a.id === params.get('work'));
  const heroes = roomWorks(base, FULL_ARCHIVE);
  const art = hangable(asked) ? asked : selection[0] ?? base;
  const works = heroes.some((w) => w.id === art.id) ? heroes : [art, ...heroes];
  const rooms = roomsFor(preview);
  const place = rooms.find((r) => r.type === params.get('place')) ?? rooms.find((r) => r.type === 'lobby') ?? rooms[0];
  const groups: Array<{ name: string; rooms: Room[] }> = [
    { name: 'Inside', rooms: rooms.filter((r) => !isOutside(r)) },
    { name: 'Outside', rooms: rooms.filter(isOutside) },
  ];
  const [hasOwn, setHasOwn] = useState(false);
  useEffect(() => {
    let live = true;
    listWalls().then((w) => live && setHasOwn(w.length > 0));
    return () => {
      live = false;
    };
  }, []);

  useMetaTags({
    title: 'Spaces',
    description: 'Works by Adrian Rasmussen placed at true size in rooms and outdoor places: living rooms, bedrooms, a tea house, a terrace, a garden wall.',
  });

  const set = (key: string, value: string | null) =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (value) p.set(key, value);
      else p.delete(key);
      return p;
    }, { replace: true });
  const setPlace = (t: string) => set('place', t);
  const show = (id: string) => set('work', id === base.id && selection.length === 0 ? null : id);
  const setMood = (m: 'day' | 'evening') => set('light', m === 'evening' ? 'evening' : null);
  const step = (d: number) => {
    const i = rooms.findIndex((r) => r.type === place.type);
    setPlace(rooms[(i + d + rooms.length) % rooms.length].type);
  };
  // Cycling the works: through the selection when there is one, else every work.
  const ring = selection.length > 1 ? selection : works;
  const stepWork = (d: number) => {
    const i = ring.findIndex((w) => w.id === art.id);
    show(ring[(i + d + ring.length) % ring.length].id);
  };
  const add = (w: Artwork) => {
    if (!selection.some((x) => x.id === w.id)) held.hold(w.id);
    show(w.id);
  };
  const letGo = (w: Artwork) => {
    held.release(w.id);
    if (w.id === art.id) {
      const rest = selection.filter((x) => x.id !== w.id);
      set('work', rest[0]?.id ?? null);
    }
  };

  return (
    <div data-v2="spaces">
      <header className="max-w-7xl mx-auto px-5 md:px-8 pt-6 pb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h1 className="v2-title">Spaces</h1>
        <div role="group" aria-label="Light in the room" className="flex gap-5">
          {(['day', 'evening'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)} className="v2-room-text">
              {m === 'day' ? 'Day' : 'Evening'}
            </button>
          ))}
        </div>
      </header>

      {/* Your selection (R19): what you held, side by side, to compare in the place and then choose. */}
      <section aria-label="Your selection" className="max-w-7xl mx-auto px-5 md:px-8 pb-4" data-space-selection>
        {selection.length > 0 ? (
          <div className="flex items-end gap-4 overflow-x-auto pb-1">
            {selection.map((w) => (
              <div key={w.id} className="shrink-0 flex flex-col items-center gap-1">
                <button type="button" aria-pressed={w.id === art.id} aria-label={displayTitle(w)} onClick={() => show(w.id)} className="v2-room-pick w-16 md:w-20 aspect-square overflow-hidden bg-v2-raised" data-selected-work={w.id}>
                  <img src={thumbOf(w)} alt="" className="block w-full h-full object-contain p-1 pointer-events-none" />
                </button>
                <button type="button" onClick={() => letGo(w)} className="v2-room-text v2-let-go" aria-label={`Let go of ${displayTitle(w)}`} data-let-go={w.id}>Let go</button>
              </div>
            ))}
          </div>
        ) : held.ready && (
          <p className="font-body text-sm text-v2-ink-muted">
            Hold the works you like on <Link to="/creations" className="v2-link">Works</Link> or below, and they gather here to compare.
          </p>
        )}
      </section>

      {/* The earlier look (R15, R19): one place across the width, the whole picture in view. */}
      <Stage room={place} art={art} mood={mood} onStep={step} onStepWork={stepWork} />

      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-3" data-space-caption>
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <button type="button" onClick={() => step(-1)} className="v2-room-text" aria-label="Previous place">Previous</button>
          <p className="v2-caps text-sm text-v2-ink" aria-live="polite">{place.name}</p>
          <button type="button" onClick={() => step(1)} className="v2-room-text" aria-label="Next place">Next</button>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link to={roomHref(place, art, mood)} className="v2-room-text" data-open-room>Open in this room</Link>
          <Link to={piecePath(art)} className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3" data-choose>
            Choose {displayTitle(art)}
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-8 pb-16 flex flex-col gap-10">
        <div className="flex flex-col gap-2">
          <p className="v2-data text-v2-ink-muted" aria-hidden>Work</p>
          <div role="group" aria-label="Work" className="flex gap-3 overflow-x-auto snap-x pb-2 -mx-5 px-5 md:mx-0 md:px-0">
            {works.map((w) => (
              <button
                key={w.id}
                type="button"
                aria-pressed={w.id === art.id}
                aria-label={displayTitle(w)}
                onClick={() => add(w)}
                className="v2-room-pick shrink-0 w-20 md:w-24 aspect-square overflow-hidden bg-v2-raised snap-start"
              >
                <img src={thumbOf(w)} alt="" loading="lazy" className="block w-full h-full object-contain p-1 pointer-events-none" />
              </button>
            ))}
          </div>
        </div>

        {groups.filter((g) => g.rooms.length > 0).map((g) => (
          <section key={g.name} aria-labelledby={`spaces-${g.name}`} className="flex flex-col gap-4">
            <h2 id={`spaces-${g.name}`} className="v2-heading">{g.name}</h2>
            <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
              {g.rooms.map((r) => (
                <li key={r.type}>
                  <SpaceCard room={r} art={art} mood={mood} chosen={r.type === place.type} onPick={() => setPlace(r.type)} />
                </li>
              ))}
              {g.name === 'Inside' && (
                <li>
                  <Link to={`${roomHref(place, art, mood).split('?')[0]}?room=own`} className="v2-space-own w-full aspect-[3/2] flex flex-col items-center justify-center gap-2 text-center px-4" data-space-own>
                    <span className="v2-room-text">{hasOwn ? 'Your own walls' : 'Your own wall'}</span>
                    <span className="font-body text-xs text-v2-ink-muted">{hasOwn ? 'Your photos, kept on this device.' : 'A photo of your space. It stays on this device.'}</span>
                  </Link>
                </li>
              )}
            </ul>
          </section>
        ))}

        <Link to="/commission/spaces" className="v2-link font-body self-start">Commission an installation</Link>
      </div>
      <GlobeFoot />
    </div>
  );
};

/** A work's small picture: its clean cut-out when it has one, else its photograph. */
function thumbOf(w: Artwork): string {
  const cut = cutoutFor(w);
  return cut ? imageSrc(cut, { w: 240 }) : img(w.coverImage, { w: 200, h: 200, crop: 'fill' });
}

function roomHref(room: Room, art: Artwork, mood: 'day' | 'evening' = 'day'): string {
  const size = spaceSize(art);
  const q = new URLSearchParams();
  if (room.type !== 'living') q.set('room', room.type);
  if (mood === 'evening') q.set('light', 'evening');
  if (size !== ONE_SIZE) q.set('size', size);
  const qs = q.toString();
  return `/room/${pieceSlug(art)}${qs ? `?${qs}` : ''}`;
}

/** Width of an element, kept current. */
function useWidth<T extends HTMLElement>(initial: number): [React.RefObject<T>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setW(el.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** A place with the work hung in it at true size, taking the place's light. */
const Hung: React.FC<{ room: Room; art: Artwork; mood: 'day' | 'evening'; width: number; thumb?: boolean }> = ({ room, art, mood, width, thumb }) => {
  const size = spaceSize(art);
  const physical = physicalFor(art, size) ?? physicalFor(art, ONE_SIZE);
  const work = physical ? { widthCm: physical.widthCm, heightCm: physical.heightCm } : null;
  const hang = work ? hangWork(room, work) : null;
  const box = work && hang ? workBoxPx(room, width, work, hang) : null;
  return (
    <RoomScene room={room} widthPx={width} mood={mood} thumb={thumb}>
      {box && (
        <span className="v2-room-work absolute block" style={box} data-space-work>
          <HungImage art={art} alt={thumb ? '' : altFor(art)} />
        </span>
      )}
    </RoomScene>
  );
};

const Stage: React.FC<{ room: Room; art: Artwork; mood: 'day' | 'evening'; onStep: (d: number) => void; onStepWork: (d: number) => void }> = ({ room, art, mood, onStep, onStepWork }) => {
  const [ref, w] = useWidth<HTMLElement>(1200);
  // The whole picture stays in view: the stage is never taller than most of the screen.
  const aspect = frameHeightPx(room, 1000) / 1000;
  const size = spaceSize(art);
  const swipe = useRef<number | null>(null);
  return (
    <figure
      ref={ref}
      className="relative mx-auto overflow-hidden touch-pan-y focus-visible:outline-1 focus-visible:outline-v2-brass"
      style={{ width: `min(100%, calc(74svh / ${aspect.toFixed(4)}))` }}
      data-space-stage={room.type}
      tabIndex={0}
      aria-label={`${room.name}. Left and right arrows or a swipe change the place; up and down change the work.`}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') onStep(1);
        else if (e.key === 'ArrowLeft') onStep(-1);
        else if (e.key === 'ArrowDown') onStepWork(1);
        else if (e.key === 'ArrowUp') onStepWork(-1);
        else return;
        e.preventDefault();
      }}
      onPointerDown={(e) => {
        swipe.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (swipe.current === null) return;
        const dx = e.clientX - swipe.current;
        swipe.current = null;
        if (Math.abs(dx) > 60) onStep(dx < 0 ? 1 : -1);
      }}
    >
      <div key={`${room.type}:${art.id}`} className="v2-swap-in">
        <Hung room={room} art={art} mood={mood} width={w} />
      </div>
      <figcaption className="absolute left-4 bottom-4 v2-room-chip px-3 py-1">
        <HonestLabel kind={room.photo?.kind === 'photograph' ? 'photograph' : 'render'}>
          {room.photo ? 'Room study' : 'Drawn room'} · {room.name} · {size === ONE_SIZE ? 'catalogue size' : size} to scale
        </HonestLabel>
      </figcaption>
    </figure>
  );
};

/** One place in the row: tap to bring it into the stage. */
const SpaceCard: React.FC<{ room: Room; art: Artwork; mood: 'day' | 'evening'; chosen: boolean; onPick: () => void }> = ({ room, art, mood, chosen, onPick }) => {
  const [ref, w] = useWidth<HTMLButtonElement>(240);
  return (
    <button ref={ref} type="button" aria-pressed={chosen} aria-label={room.name} onClick={onPick} className="v2-room-pick w-full flex flex-col gap-2 text-left" data-space={room.type}>
      <span className="block w-full overflow-hidden pointer-events-none">
        <Hung room={room} art={art} mood={mood} width={w} thumb />
      </span>
      <span aria-hidden className="flex items-baseline justify-between gap-2">
        <span className="v2-data text-v2-ink">{room.name}</span>
        <span className="v2-data text-v2-ink-muted">{room.wallWidthCm / 100} m</span>
      </span>
    </button>
  );
};

export default SpacesPage;
