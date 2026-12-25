import React, { useEffect, useState } from 'react';

import { isOutside, type Furniture, type Room } from '../../../data/v2/rooms';
import { imageSrc } from '../../../utils/media';
import { frameHeightPx, pxPerCm } from '../../../utils/v2/roomScale';

/**
 * The wall itself: a photograph when the room has one, else a drawing made
 * from the room's own numbers (wall, skirting, furniture outlines, window
 * light), so the drawn room is at the same true scale as a photographed one.
 * The look is all here; swapping the style never touches the placement.
 */
export interface OwnPhoto {
  /** An object URL for the visitor's photo; it never leaves the device (ruling R17). */
  src: string;
  place: { widthPct: number; heightPct: number; leftPct: number; topPct: number };
}

/** The small copy of a room picture made for the room switch (public/v2/renders/rooms/thumbs/). */
export function roomThumb(day: string): string {
  return day.startsWith('/v2/renders/rooms/') ? day.replace('/v2/renders/rooms/', '/v2/renders/rooms/thumbs/') : imageSrc(day, { w: 480 });
}

const RoomScene: React.FC<{ room: Room; widthPx: number; mood: 'day' | 'evening'; children?: React.ReactNode; thumb?: boolean; own?: OwnPhoto }> = ({ room, widthPx, mood, children, thumb, own }) => {
  const h = frameHeightPx(room, widthPx);
  // The evening picture is fetched once evening is asked for, or once the page is quiet, not with the day one.
  const [eveningNear, setEveningNear] = useState(mood === 'evening');
  useEffect(() => {
    if (mood === 'evening' || eveningNear || thumb) { if (mood === 'evening') setEveningNear(true); return; }
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const t = idle ? idle(() => setEveningNear(true), { timeout: 6000 }) : window.setTimeout(() => setEveningNear(true), 4000);
    return () => { if (!idle) window.clearTimeout(t); else (window as Window & { cancelIdleCallback?: (n: number) => void }).cancelIdleCallback?.(t); };
  }, [mood, eveningNear, thumb]);
  const setting = isOutside(room) ? ' v2-room-outside' : '';
  if (own) {
    const { place } = own;
    return (
      <div className={`relative w-full overflow-hidden v2-room-${mood}`} style={{ height: h }} data-room-wall="" data-room={room.type} data-mood={mood}>
        <img
          src={own.src}
          alt=""
          draggable={false}
          className="absolute max-w-none pointer-events-none select-none"
          style={{ width: `${place.widthPct}%`, height: `${place.heightPct}%`, left: `${place.leftPct}%`, top: `${place.topPct}%` }}
          data-own-photo
        />
        <div className="v2-mood-layer absolute inset-0 bg-v2-ground/50 pointer-events-none" style={{ opacity: mood === 'evening' ? 1 : 0 }} aria-hidden="true" />
        {children}
      </div>
    );
  }
  if (room.photo) {
    const w = Math.min(2000, Math.ceil(widthPx * 2));
    const evening = room.photo.evening;
    // A room's button is a small picture: its 480px copy, fetched when it is near (audit, 25 December: the room
    // switch fetched every room at full size, about 10 MB, before anyone opened it).
    if (thumb) {
      return (
        <div className={`relative w-full overflow-hidden v2-room-${mood}${setting}`} style={{ height: h }}>
          <img src={roomThumb(room.photo.day)} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
          {children}
        </div>
      );
    }
    // Day and evening are both in the frame and cross fade, so the light changes in place (ruling R16).
    return (
      <div className={`relative w-full overflow-hidden v2-room-${mood}${setting}`} style={{ height: h }} {...(thumb ? {} : { 'data-room-wall': '', 'data-room': room.type, 'data-mood': mood })}>
        <img src={imageSrc(room.photo.day, { w })} alt="" className="absolute inset-0 w-full h-full object-cover" />
        {evening && eveningNear && (
          <img src={imageSrc(evening, { w })} alt="" loading={mood === 'evening' ? 'eager' : 'lazy'} className="v2-mood-layer absolute inset-0 w-full h-full object-cover" style={{ opacity: mood === 'evening' ? 1 : 0 }} />
        )}
        {!evening && <div className="v2-mood-layer absolute inset-0 bg-v2-ground/50 pointer-events-none" style={{ opacity: mood === 'evening' ? 1 : 0 }} aria-hidden="true" />}
        {children}
      </div>
    );
  }

  const s = pxPerCm(room, widthPx);
  const W = room.wallWidthCm;
  const H = room.wallHeightCm;
  const gid = `room-${room.type}-${mood}${thumb ? '-t' : ''}`;

  return (
    <div className={`relative w-full overflow-hidden v2-room-${mood}${setting}`} style={{ height: h }} {...(thumb ? {} : { 'data-room-wall': '', 'data-room': room.type, 'data-room-drawn': '' })}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={h} preserveAspectRatio="none" className="absolute inset-0" aria-hidden="true">
        <defs>
          <linearGradient id={`${gid}-wall`} x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0" style={{ stopColor: 'var(--room-wall-a)' }} />
            <stop offset="0.55" style={{ stopColor: 'var(--room-wall-b)' }} />
            <stop offset="1" style={{ stopColor: 'var(--room-wall-c)' }} />
          </linearGradient>
          <radialGradient id={`${gid}-pool`} cx="0.5" cy="0.15" r="0.6">
            <stop offset="0" style={{ stopColor: 'var(--room-pool)', stopOpacity: 'var(--room-pool-opacity)' }} />
            <stop offset="1" style={{ stopColor: 'var(--room-pool)', stopOpacity: 0 }} />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${gid}-wall)`} />
        <rect width={W} height={H} fill={`url(#${gid}-pool)`} />
        <rect y={H - 10} width={W} height={10} style={{ fill: 'var(--room-floor)' }} />
        {room.furniture.map((f, i) => (
          <FurnitureShape key={i} f={f} H={H} />
        ))}
      </svg>
      {children}
      {!thumb && <div className="absolute left-3 top-3 flex flex-col gap-1" aria-label="Scale">
        <span className="block h-px" style={{ width: 100 * s, background: 'var(--room-scale)' }} />
        <span className="v2-data" style={{ color: 'var(--room-scale)' }}>1 m</span>
      </div>}
    </div>
  );
};

/** Quiet outlines, never illustrations: furniture only gives the eye a scale. */
const FurnitureShape: React.FC<{ f: Furniture; H: number }> = ({ f, H }) => {
  const x = f.xCm - f.widthCm / 2;
  const y = H - 10 - f.heightCm;
  const fill = 'var(--room-furniture)';
  const line = 'var(--room-furniture-line)';
  const w = f.widthCm;
  const h = f.heightCm;
  switch (f.kind) {
    case 'sofa':
      return (
        <g>
          <rect x={x} y={y + h * 0.35} width={w} height={h * 0.65} rx={6} style={{ fill }} />
          <rect x={x + 6} y={y} width={w - 12} height={h * 0.5} rx={8} style={{ fill, stroke: line, strokeWidth: 0.6 }} />
        </g>
      );
    case 'bed':
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} rx={4} style={{ fill }} />
          <rect x={x - 10} y={y + h * 0.55} width={w + 20} height={h * 0.45} rx={3} style={{ fill, stroke: line, strokeWidth: 0.6 }} />
        </g>
      );
    case 'table':
    case 'desk':
      return (
        <g style={{ fill }}>
          <rect x={x} y={y} width={w} height={4} />
          <rect x={x + 6} y={y + 4} width={4} height={h - 4} />
          <rect x={x + w - 10} y={y + 4} width={4} height={h - 4} />
        </g>
      );
    case 'console':
      return <rect x={x} y={y} width={w} height={h} style={{ fill, stroke: line, strokeWidth: 0.6 }} />;
    case 'bench':
      return <rect x={x} y={y} width={w} height={h} rx={2} style={{ fill }} />;
    case 'chair':
      return (
        <g style={{ fill }}>
          <rect x={x} y={y} width={4} height={h} />
          <rect x={x} y={y + h * 0.5} width={w} height={4} />
          <rect x={x + w - 4} y={y + h * 0.5} width={4} height={h * 0.5} />
        </g>
      );
    case 'plant':
      return (
        <g style={{ fill }}>
          <rect x={f.xCm - w * 0.2} y={H - 10 - h * 0.3} width={w * 0.4} height={h * 0.3} />
          <ellipse cx={f.xCm} cy={y + h * 0.35} rx={w / 2} ry={h * 0.38} opacity={0.85} />
        </g>
      );
    case 'lamp':
      return (
        <g style={{ fill }}>
          <rect x={f.xCm - 1} y={y + 30} width={2} height={h - 30} />
          <path d={`M${f.xCm - w / 2} ${y + 30} L${f.xCm - w / 4} ${y} L${f.xCm + w / 4} ${y} L${f.xCm + w / 2} ${y + 30} Z`} />
        </g>
      );
    case 'door':
      return <rect x={x} y={y} width={w} height={h} style={{ fill: "none", stroke: line, strokeWidth: 2 }} />;
    default:
      return null;
  }
};

export default RoomScene;
