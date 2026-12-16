import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { physicalFor } from '../../../data/v2/experience';
import { isOutside, roomsFor, type Room } from '../../../data/v2/rooms';
import { roomWorks } from '../../../data/v2/roomWorks';
import { spaceSize, SPACES_WORK } from '../../../data/v2/spaces';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { ONE_SIZE } from '../../../utils/originals';
import { pieceSlug } from '../../../utils/pieceSlug';
import { hangWork, workBoxPx } from '../../../utils/v2/roomScale';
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
  const base = FULL_ARCHIVE.find((a) => a.id === SPACES_WORK) ?? FULL_ARCHIVE[0];
  // Any hangable work can be asked for by ?work= (a piece page's "See it in a space", R18).
  const asked = FULL_ARCHIVE.find((a) => a.id === params.get('work'));
  const askedOk = asked && roomWorks(asked, FULL_ARCHIVE)[0]?.id === asked.id ? asked : null;
  const heroes = roomWorks(base, FULL_ARCHIVE);
  const works = askedOk && !heroes.some((w) => w.id === askedOk.id) ? [askedOk, ...heroes] : heroes;
  const art = askedOk ?? base;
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
  const pick = (id: string) => set('work', id === base.id ? null : id);
  const setMood = (m: 'day' | 'evening') => set('light', m === 'evening' ? 'evening' : null);
  // Arrow keys walk through the places, so the stage can be browsed like a book.
  const step = (d: number) => {
    const i = rooms.findIndex((r) => r.type === place.type);
    setPlace(rooms[(i + d + rooms.length) % rooms.length].type);
  };

  return (
    <div data-v2="spaces">
      <header className="max-w-7xl mx-auto px-5 md:px-8 pt-8 pb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex flex-col gap-2">
          <h1 className="v2-title">Spaces</h1>
          <p className="font-body text-sm text-v2-ink-muted max-w-[52ch]">{displayTitle(art)} at its true size, in rooms and out under the sky. Choose a work, then a place.</p>
        </div>
        <div role="group" aria-label="Light in the room" className="flex gap-5">
          {(['day', 'evening'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)} className="v2-room-text">
              {m === 'day' ? 'Day' : 'Evening'}
            </button>
          ))}
        </div>
      </header>

      {/* Look A (ruling R15), made richer for R18: the place fills the width, the piece hangs in it at true size. */}
      <Stage room={place} art={art} mood={mood} onStep={step} />

      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-5 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3" data-space-caption>
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <p className="v2-heading" aria-live="polite">{place.name}</p>
          <p className="v2-data text-v2-ink-muted">{isOutside(place) ? 'Outside' : 'Inside'} · a {place.wallWidthCm / 100} m wall · {mood === 'evening' ? 'evening' : 'day'}</p>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-6">
          <button type="button" onClick={() => step(-1)} className="v2-room-text">Previous place</button>
          <button type="button" onClick={() => step(1)} className="v2-room-text">Next place</button>
          <Link to={roomHref(place, art, mood)} className="v2-room-text" data-open-room>Move it, change its size</Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-10 pb-16 flex flex-col gap-12">
        <div className="flex flex-col gap-3">
          <h2 className="v2-data text-v2-ink-muted">Work</h2>
          <div role="group" aria-label="Work" className="flex flex-wrap gap-x-6 gap-y-1">
            {works.map((w) => (
              <button key={w.id} type="button" aria-pressed={w.id === art.id} onClick={() => pick(w.id)} className="v2-room-text text-left">
                {displayTitle(w)}
              </button>
            ))}
          </div>
        </div>

        {groups.filter((g) => g.rooms.length > 0).map((g) => (
          <section key={g.name} aria-labelledby={`spaces-${g.name}`} className="flex flex-col gap-4">
            <h2 id={`spaces-${g.name}`} className="v2-heading">{g.name}</h2>
            <ul className="flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-px-5 md:scroll-px-8 pb-3 -mx-5 px-5 md:-mx-8 md:px-8 v2-space-row">
              {g.rooms.map((r) => (
                <li key={r.type} className="shrink-0 w-[72vw] sm:w-[20rem] snap-start">
                  <SpaceCard room={r} art={art} mood={mood} chosen={r.type === place.type} onPick={() => setPlace(r.type)} />
                </li>
              ))}
              {g.name === 'Inside' && (
                <li className="shrink-0 w-[72vw] sm:w-[20rem] snap-start">
                  <Link to={`${roomHref(place, art, mood).split('?')[0]}?room=own`} className="v2-space-own w-full aspect-[3/2] flex flex-col items-center justify-center gap-2 text-center px-6" data-space-own>
                    <span className="v2-room-text">{hasOwn ? 'Your own walls' : 'Your own wall'}</span>
                    <span className="font-body text-xs text-v2-ink-muted">{hasOwn ? 'Your photos, kept on this device.' : 'Add a photo of your space. It stays on this device.'}</span>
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

const Stage: React.FC<{ room: Room; art: Artwork; mood: 'day' | 'evening'; onStep: (d: number) => void }> = ({ room, art, mood, onStep }) => {
  const [ref, w] = useWidth<HTMLDivElement>(1200);
  const size = spaceSize(art);
  const swipe = useRef<number | null>(null);
  return (
    <figure
      className="relative w-full overflow-hidden touch-pan-y focus-visible:outline-1 focus-visible:outline-v2-brass"
      data-space-stage={room.type}
      tabIndex={0}
      aria-label={`${room.name}. Arrow keys or a swipe move to the next place.`}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') onStep(1);
        else if (e.key === 'ArrowLeft') onStep(-1);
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
      <div ref={ref} key={`${room.type}:${art.id}`} className="v2-swap-in">
        <Hung room={room} art={art} mood={mood} width={w} />
      </div>
      <figcaption className="absolute right-4 bottom-4 v2-room-chip px-3 py-1">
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
    <button ref={ref} type="button" aria-pressed={chosen} aria-label={room.name} onClick={onPick} className="v2-space-card w-full flex flex-col gap-2 text-left" data-space={room.type}>
      <span className="block w-full overflow-hidden pointer-events-none v2-space-card-pic">
        <Hung room={room} art={art} mood={mood} width={w} thumb />
      </span>
      <span aria-hidden className="flex items-baseline justify-between gap-2">
        <span className="v2-space-card-name">{room.name}</span>
        <span className="v2-data text-v2-ink-muted">{room.wallWidthCm / 100} m</span>
      </span>
    </button>
  );
};

export default SpacesPage;
