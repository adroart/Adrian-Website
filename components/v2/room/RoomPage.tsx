import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { physicalFor } from '../../../data/v2/experience';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { inquiryHref } from '../../../utils/inquiryLink';
import { availabilityFor, ONE_SIZE } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import NotFound from '../../NotFound';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';
import Placeholder from '../foundation/Placeholder';
import TextSwitch from '../foundation/TextSwitch';
import { usePieceFromParams, useSelectedSize } from '../piece/usePiece';
import { altFor, displayTitle } from '../workDisplay';

/** The drawn placeholder wall, until Adrian photographs three real ones (C26). */
const WALL_CM = 320;
const WALL_H_CM = 260;
const HANG_CENTRE_CM = 150;

/**
 * In your room (spaces.md section 5), phase 1: the work at its true size on a
 * drawn wall 3.2 m wide, with a measured scale and the distance to the floor.
 * The wall is drawn, so it is labelled RENDER · PLACED TO SCALE. Drag the work
 * along the wall. The six real walls (C26) and the cut-out (C16) replace the
 * drawing in phase 2, and then the label reads PHOTOGRAPH · PLACED TO SCALE.
 */
const RoomPage: React.FC = () => {
  const art = usePieceFromParams('/room');
  const { originals, loaded } = useOriginals();
  const { size, sizes, chooseSize } = useSelectedSize(art, loaded ? originals : null);
  const [mood, setMood] = useState<'day' | 'evening'>('day');
  const [xCm, setXCm] = useState(WALL_CM / 2);
  const wallRef = useRef<HTMLDivElement>(null);
  const [wallPx, setWallPx] = useState(360);
  const drag = useRef<{ x: number; xCm: number } | null>(null);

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

  useMetaTags({
    title: art ? `${displayTitle(art)} in your room` : undefined,
    description: art ? `${displayTitle(art)} by Adrian Rasmussen at its true size on a wall, placed to scale.` : undefined,
  });

  if (!art) return <NotFound />;

  const physical = physicalFor(art, size) ?? physicalFor(art, ONE_SIZE);
  const pxPerCm = wallPx / WALL_CM;
  const sizeLabel = size === ONE_SIZE ? (physical ? `${physical.widthCm} cm` : '') : size;
  const status = availabilityFor(art, size, loaded ? originals : null);
  const half = physical ? physical.widthCm / 2 : 0;
  const clampX = (v: number) => Math.min(WALL_CM - half, Math.max(half, v));

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, xCm: clampX(xCm) };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setXCm(clampX(drag.current.xCm + (e.clientX - drag.current.x) / pxPerCm));
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const x = clampX(xCm);
  const toFloor = physical ? Math.round(HANG_CENTRE_CM - physical.heightCm / 2) : 0;

  return (
    <div data-v2="room">
      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-8 pb-16 flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="v2-caps text-2xl md:text-3xl text-v2-ink">In your room</h1>
          <p className="font-body text-base text-v2-ink-muted">
            <Link to={piecePath(art)} className="v2-link">{displayTitle(art)}</Link>
          </p>
        </header>

        {physical ? (
          <>
            <HonestLabel kind="render">Placed to scale · {sizeLabel} on a {WALL_CM / 100} m drawn wall</HonestLabel>
            <div
              ref={wallRef}
              className="relative w-full overflow-hidden bg-v2-raised border border-v2-line"
              style={{ height: WALL_H_CM * pxPerCm }}
              data-room-wall
            >
              <div className="absolute inset-x-0 bottom-0 bg-v2-line" style={{ height: 8 * pxPerCm }} aria-hidden="true" />
              <div
                className="absolute cursor-grab active:cursor-grabbing touch-none"
                style={{
                  width: physical.widthCm * pxPerCm,
                  height: physical.heightCm * pxPerCm,
                  left: (x - physical.widthCm / 2) * pxPerCm,
                  bottom: toFloor * pxPerCm,
                }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                data-room-work
                data-width-cm={physical.widthCm}
              >
                <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="product" className="object-contain pointer-events-none" draggable={false} />
              </div>
              <div
                className="absolute w-px bg-v2-brass"
                style={{ left: x * pxPerCm, bottom: 0, height: toFloor * pxPerCm }}
                aria-hidden="true"
              />
              <p className="absolute v2-data text-v2-brass" style={{ left: x * pxPerCm + 6, bottom: 10 * pxPerCm }}>{toFloor} cm to the floor</p>
              {mood === 'evening' && <div className="absolute inset-0 bg-v2-ground/55 pointer-events-none" aria-hidden="true" />}
              <div className="absolute left-3 top-3 flex flex-col gap-1" aria-label="Scale">
                <span className="block h-px bg-v2-ink" style={{ width: 100 * pxPerCm }} />
                <span className="v2-data text-v2-ink">1 m</span>
              </div>
            </div>
            <p className="font-body text-sm text-v2-ink-muted">
              Hung with its centre at {HANG_CENTRE_CM} cm, gallery height. {physical.measured ? 'Measured size.' : 'Size from the catalogue.'} Drag the work along the wall.
            </p>
            <div className="flex flex-wrap items-center gap-x-10 gap-y-3">
              {sizes.length > 1 && (
                <TextSwitch options={sizes.map((s) => ({ value: s, label: s }))} value={size} onChange={chooseSize} label="Size" />
              )}
              <TextSwitch<'day' | 'evening'>
                options={[{ value: 'day', label: 'Day' }, { value: 'evening', label: 'Evening' }]}
                value={mood}
                onChange={setMood}
                label="Light in the room"
              />
            </div>
          </>
        ) : (
          <p className="font-body text-base text-v2-ink-muted">This work has no recorded size yet, so it cannot be hung at true size.</p>
        )}

        <Placeholder
          items={['C26', 'C16']}
          what="Six real walls, one per room type: Living room · Bedroom · Dining room · Hallway · Office · Lobby. Each photographed straight on with a measured mark, by day and in the evening, and the work cut out from its background. A room type shows only when its wall exists."
          size="min-h-28"
        />

        <div className="flex flex-col items-start gap-4">
          {status.kind !== 'collected' && (
            <Link
              to={inquiryHref({ pieceId: art.id, size: size === ONE_SIZE ? undefined : size, purchase: true, availability: status.label })}
              className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3"
            >
              Ask about this original
            </Link>
          )}
          <Link to="/commission/spaces" className="v2-link font-body">For your space</Link>
          <Link to={`${piecePath(art)}${size !== ONE_SIZE ? `?size=${encodeURIComponent(size)}` : ''}`} className="v2-link font-body">Back to the piece</Link>
        </div>
      </div>
      <GlobeFoot />
    </div>
  );
};

export default RoomPage;
