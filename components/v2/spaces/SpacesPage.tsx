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
  const groups: Array<{ name: string; rooms: Room[] }> = [
    { name: 'Inside', rooms: rooms.filter((r) => !isOutside(r)) },
    { name: 'Outside', rooms: rooms.filter(isOutside) },
  ];

  useMetaTags({
    title: 'Spaces',
    description: 'Works by Adrian Rasmussen placed at true size in rooms and outdoor places: living rooms, bedrooms, a tea house, a terrace, a garden wall.',
  });

  const pick = (id: string) =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (id === base.id) p.delete('work');
      else p.set('work', id);
      return p;
    }, { replace: true });

  return (
    <div data-v2="spaces">
      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-8 pb-16 flex flex-col gap-10">
        <header className="flex flex-col gap-3 max-w-3xl">
          <h1 className="v2-title">Spaces</h1>
          <p className="font-body text-lg text-v2-ink-muted">{displayTitle(art)}, at its true size, in every room and outdoor place. Pick a work, then open a space.</p>
        </header>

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

        <TextSwitch<'day' | 'evening'>
          options={[{ value: 'day', label: 'Day' }, { value: 'evening', label: 'Evening' }]}
          value={mood}
          onChange={setMood}
          label="Light in the room"
        />

        {groups.filter((g) => g.rooms.length > 0).map((g) => (
          <section key={g.name} aria-labelledby={`spaces-${g.name}`} className="flex flex-col gap-5">
            <h2 id={`spaces-${g.name}`} className="v2-heading">{g.name}</h2>
            <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-10">
              {g.rooms.map((r) => (
                <li key={r.type}>
                  <SpaceCard room={r} art={art} mood={mood} />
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

/** One space with the work hung in it, opening the room view. */
const SpaceCard: React.FC<{ room: Room; art: Artwork; mood: 'day' | 'evening' }> = ({ room, art, mood }) => {
  const ref = useRef<HTMLAnchorElement>(null);
  const [w, setW] = useState(360);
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

  const size = spaceSize(art);
  const physical = physicalFor(art, size) ?? physicalFor(art, ONE_SIZE);
  const work = physical ? { widthCm: physical.widthCm, heightCm: physical.heightCm } : null;
  const hang = work ? hangWork(room, work) : null;
  const box = work && hang ? workBoxPx(room, w, work, hang) : null;
  const q = new URLSearchParams();
  if (room.type !== 'living') q.set('room', room.type);
  if (size !== ONE_SIZE) q.set('size', size);
  const qs = q.toString();

  return (
    <Link ref={ref} to={`/room/${pieceSlug(art)}${qs ? `?${qs}` : ''}`} className="group flex flex-col gap-2" data-space={room.type}>
      <span className="block transition-opacity group-hover:opacity-100 opacity-95">
        <RoomScene room={room} widthPx={w} mood={mood} thumb>
          {box && (
            <span className="v2-room-work absolute block" style={box}>
              <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="product" className="object-contain" />
            </span>
          )}
        </RoomScene>
      </span>
      <span className="flex items-baseline justify-between gap-3">
        <span className="v2-caps text-sm text-v2-ink">{room.name}</span>
        <span className="v2-data text-v2-ink-muted">{room.wallWidthCm / 100} m wall</span>
      </span>
      <HonestLabel kind={room.photo?.kind === 'photograph' ? 'photograph' : 'render'}>
        {room.photo ? 'Room study' : 'Drawn room'} · {size === ONE_SIZE ? 'catalogue size' : size} to scale
      </HonestLabel>
    </Link>
  );
};

export default SpacesPage;
