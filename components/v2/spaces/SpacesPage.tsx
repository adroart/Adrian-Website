import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { physicalFor } from '../../../data/v2/experience';
import { isOutside, roomsFor, type Room } from '../../../data/v2/rooms';
import { roomWorks } from '../../../data/v2/roomWorks';
import { spaceSize, SPACES_WORK } from '../../../data/v2/spaces';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { img } from '../../../utils/media';
import { ONE_SIZE } from '../../../utils/originals';
import { pieceSlug } from '../../../utils/pieceSlug';
import { hangWork, workBoxPx } from '../../../utils/v2/roomScale';
import type { Artwork } from '../../../types';
import ArtImage from '../../ArtImage';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import TextSwitch from '../foundation/TextSwitch';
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
  const [mood, setMood] = useState<'day' | 'evening'>('day');
  const base = FULL_ARCHIVE.find((a) => a.id === SPACES_WORK) ?? FULL_ARCHIVE[0];
  const works = roomWorks(base, FULL_ARCHIVE);
  const art = works.find((w) => w.id === params.get('work')) ?? base;
  const rooms = roomsFor(preview);
  const place = rooms.find((r) => r.type === params.get('place')) ?? rooms.find((r) => r.type === 'lobby') ?? rooms[0];
  const groups: Array<{ name: string; rooms: Room[] }> = [
    { name: 'Inside', rooms: rooms.filter((r) => !isOutside(r)) },
    { name: 'Outside', rooms: rooms.filter(isOutside) },
  ];

  useMetaTags({
    title: 'Spaces',
    description: 'Works by Adrian Rasmussen placed at true size in rooms and outdoor places: living rooms, bedrooms, a tea house, a terrace, a garden wall.',
  });

  const setPlace = (t: string) =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('place', t);
      return p;
    }, { replace: true });

  const pick = (id: string) =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (id === base.id) p.delete('work');
      else p.set('work', id);
      return p;
    }, { replace: true });

  return (
    <div data-v2="spaces">
      <header className="max-w-7xl mx-auto px-5 md:px-8 pt-6 pb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h1 className="v2-title">Spaces</h1>
        <p className="font-body text-sm text-v2-ink-muted">{displayTitle(art)} at its true size. Pick a work, then a place.</p>
      </header>

      {/* Look A (round 7, ruling R15): one place, whole width, the piece at its true size in it. */}
      <Stage room={place} art={art} mood={mood} />

      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-6 pb-16 flex flex-col gap-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <TextSwitch<'day' | 'evening'>
            options={[{ value: 'day', label: 'Day' }, { value: 'evening', label: 'Evening' }]}
            value={mood}
            onChange={setMood}
            label="Light in the room"
          />
          <Link to={roomHref(place, art)} className="v2-word text-xs" data-open-room>Open in this room</Link>
        </div>

        <div className="flex flex-col gap-2">
          <p className="v2-data text-v2-ink-muted" aria-hidden>Work</p>
          <div role="group" aria-label="Work" className="flex gap-3 overflow-x-auto snap-x pb-2 -mx-5 px-5 md:mx-0 md:px-0">
            {works.map((w) => (
              <button
                key={w.id}
                type="button"
                aria-pressed={w.id === art.id}
                aria-label={displayTitle(w)}
                onClick={() => pick(w.id)}
                className="v2-room-pick shrink-0 w-20 md:w-24 aspect-square overflow-hidden bg-v2-raised snap-start"
              >
                <img src={img(w.coverImage, { w: 200, h: 200, crop: 'fill' })} alt="" loading="lazy" className="block w-full h-full object-cover pointer-events-none" />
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
            </ul>
          </section>
        ))}

        <Link to="/commission/spaces" className="v2-link font-body self-start">Commission an installation</Link>
      </div>
      <GlobeFoot />
    </div>
  );
};

function roomHref(room: Room, art: Artwork): string {
  const size = spaceSize(art);
  const q = new URLSearchParams();
  if (room.type !== 'living') q.set('room', room.type);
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
          <ArtImage publicId={art.coverImage} alt={thumb ? '' : altFor(art)} variant="product" className="object-contain" />
        </span>
      )}
    </RoomScene>
  );
};

const Stage: React.FC<{ room: Room; art: Artwork; mood: 'day' | 'evening' }> = ({ room, art, mood }) => {
  const [ref, w] = useWidth<HTMLDivElement>(1200);
  const size = spaceSize(art);
  return (
    <figure className="relative w-full overflow-hidden" data-space-stage={room.type}>
      <div ref={ref} key={`${room.type}:${art.id}`} className="v2-swap-in">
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
