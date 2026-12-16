import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { physicalFor } from '../../../data/v2/experience';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { inquiryHref } from '../../../utils/inquiryLink';
import { availabilityFor, ONE_SIZE } from '../../../utils/originals';
import { clampX, hangWork, pxPerCm, validSizes, workBoxPx } from '../../../utils/v2/roomScale';
import { roomByType, ROOMS, roomsFor, type RoomType } from '../../../data/v2/rooms';
import { roomWorks } from '../../../data/v2/roomWorks';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { img } from '../../../utils/media';
import { piecePath, pieceSlug } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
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
const RoomPage: React.FC = () => {
  const art = usePieceFromParams('/room');
  const preview = isPreview();
  const [params, setParams] = useSearchParams();
  const { originals, loaded } = useOriginals();
  const { size, sizes, choices, chooseSize } = useSelectedSize(art, loaded ? originals : null);
  const [mood, setMood] = useState<'day' | 'evening'>('day');
  const room = roomByType(params.get('room'), preview);
  const [xCm, setXCm] = useState<number | null>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const [wallPx, setWallPx] = useState(360);
  const drag = useRef<{ x: number; xCm: number } | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [tray, setTray] = useState<'piece' | 'place' | null>(null);
  const [note, setNote] = useState<{ text: string; at: number } | null>(null);
  const seen = useRef<{ room: string; art: string } | null>(null);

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
    seen.current = { room: room.type, art: art.id };
    // A new piece is a new page, so the swap arrives in the navigation state.
    const arrived = !prev && (location.state as { swapped?: string } | null)?.swapped === art.id;
    if (!prev && !arrived) return undefined;
    const text = arrived ? `Now hanging ${displayTitle(art)}` : !prev ? '' : prev.room !== room.type ? `Now in the ${room.name}` : prev.art !== art.id ? `Now hanging ${displayTitle(art)}` : '';
    if (!text) return undefined;
    setNote({ text, at: Date.now() });
    const t = window.setTimeout(() => setNote(null), 2600);
    return () => window.clearTimeout(t);
  }, [room.type, room.name, art]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const hang = work ? hangWork(room, work, xCm ?? room.wallWidthCm / 2) : null;
  const box = work && hang ? workBoxPx(room, wallPx, work, hang) : null;
  const s = pxPerCm(room, wallPx);
  const rooms = roomsFor(preview);
  const works = roomWorks(art, FULL_ARCHIVE);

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
    drag.current = { x: e.clientX, xCm: hang.xCm };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !work) return;
    setXCm(clampX(room, work, drag.current.xCm + (e.clientX - drag.current.x) / s));
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!hang || !work) return;
    const step = e.shiftKey ? 50 : 10;
    if (e.key === 'ArrowLeft') setXCm(clampX(room, work, hang.xCm - step));
    else if (e.key === 'ArrowRight') setXCm(clampX(room, work, hang.xCm + step));
    else return;
    e.preventDefault();
  };

  const roomStrip = (
    <PictureStrip label="Room">
      {rooms.map((r) => (
        <button
          key={r.type}
          type="button"
          aria-pressed={r.type === room.type}
          aria-label={r.name}
          onClick={() => setRoom(r.type)}
          className="v2-room-pick shrink-0 w-32 md:w-44 flex flex-col gap-2 text-left snap-start"
          data-room-pick={r.type}
        >
          <span className="block w-full overflow-hidden pointer-events-none">
            <RoomScene room={r} widthPx={176} mood={mood} thumb />
          </span>
          <span aria-hidden className="v2-data text-v2-ink">{r.name}</span>
        </button>
      ))}
    </PictureStrip>
  );
  const workStrip = (
    <PictureStrip label="Work">
      {works.map((w) => (
        <button
          key={w.id}
          type="button"
          aria-pressed={w.id === art.id}
          aria-label={displayTitle(w)}
          onClick={() => navigate(`/room/${pieceSlug(w)}${room.type !== ROOMS[0].type ? `?room=${room.type}` : ''}`, { state: { swapped: w.id } })}
          className="v2-room-pick shrink-0 w-20 md:w-24 aspect-square overflow-hidden bg-v2-raised snap-start"
          data-work-pick={w.id}
        >
          <img src={img(w.coverImage, { w: 200, h: 200, crop: 'fill' })} alt="" loading="lazy" className="block w-full h-full object-cover pointer-events-none" />
        </button>
      ))}
    </PictureStrip>
  );

  return (
    <div data-v2="room">
      <header className="max-w-6xl mx-auto px-5 md:px-8 pt-6 pb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="v2-caps text-base text-v2-ink">In your room</h1>
        <Link to={piecePath(art)} className="v2-word text-xs">{displayTitle(art)}</Link>
      </header>

      {work && hang && box ? (
        <figure className="flex flex-col gap-3">
          {/* Look B (round 7, ruling R15): the picture fills the width; Piece and Place open their pictures over it. */}
          <div ref={wallRef} className="relative w-full overflow-hidden" data-room-stage>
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
                  <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="product" className="object-contain pointer-events-none" draggable={false} />
                </div>
              </RoomScene>
            </div>
            <div className="absolute right-3 top-3 v2-room-chip px-3">
              <TextSwitch<'day' | 'evening'>
                options={[{ value: 'day', label: 'Day' }, { value: 'evening', label: 'Evening' }]}
                value={mood}
                onChange={setMood}
                label="Light in the room"
                size="text-xs"
              />
            </div>
            <p aria-live="polite" className="absolute left-1/2 top-6 -translate-x-1/2 pointer-events-none" data-swap-note>
              {note && <span key={note.at} className="v2-swap-note v2-caps text-xs px-4 py-2 block whitespace-nowrap">{note.text}</span>}
            </p>
            <div className="absolute inset-x-0 bottom-0 flex flex-col">
              {tray && (
                <div id="room-tray" className="v2-room-tray px-4 md:px-8 pt-4" data-room-tray={tray}>
                  {tray === 'place' ? roomStrip : workStrip}
                </div>
              )}
              <div className="v2-room-bar flex justify-center gap-16 md:gap-32 py-4">
                {(['piece', 'place'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="v2-room-tab"
                    aria-expanded={tray === t}
                    aria-controls="room-tray"
                    onClick={() => setTray(tray === t ? null : t)}
                  >
                    {t === 'piece' ? 'Piece' : 'Place'}
                  </button>
                ))}
              </div>
            </div>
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
            </p>
          </figcaption>
        </figure>
      ) : (
        <div className="max-w-6xl mx-auto px-5 md:px-8 flex flex-col gap-6">
          <p className="font-body text-base text-v2-ink-muted">This work has no recorded size yet, so it cannot be hung at true size.</p>
          {workStrip}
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

/** A row of pictures, one chosen, that scrolls sideways on a phone. */
const PictureStrip: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex flex-col gap-2">
    <div role="group" aria-label={label} className="flex gap-3 overflow-x-auto snap-x pb-2">
      {children}
    </div>
  </div>
);

export default RoomPage;
