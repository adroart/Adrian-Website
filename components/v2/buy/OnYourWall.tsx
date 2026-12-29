import React, { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { physicalFor } from '../../../data/v2/experience';
import { roomByType } from '../../../data/v2/rooms';
import { CUSTOM_SIZE } from '../../../data/v2/sizes';
import type { Artwork } from '../../../types';
import { ONE_SIZE } from '../../../utils/originals';
import { pieceSlug } from '../../../utils/pieceSlug';
import { frameHeightPx, hangWork, workBoxPx } from '../../../utils/v2/roomScale';
import { writeCustom } from '../../../utils/v2/sizeScale';
import { isPreview } from '../foundation/isPreview';
import HungImage from '../room/HungImage';
import RoomScene from '../room/RoomScene';

/** How far the picture moves in on the wall. The same for every size, so a larger size always looks larger. */
const NEAR = 1.45;

/**
 * The door from a piece to a wall (Adrian, 29 December 2026: "Don't we have the showroom or the studio where
 * people can picture the art on their wall?"). A small picture of the piece on a living room wall at its true
 * size, which grows and shrinks with the size chosen beside it. Pressing it opens the room at that size, where
 * the visitor can hang it on a photo of their own wall. A picture, never a text link under buying (H14). The
 * picture stands alone and its button sits under it, off the art (Adrian, 29 December 2026, H36).
 * A piece whose size is not known has no picture here: its scale is never guessed.
 */
const OnYourWall: React.FC<{ art: Artwork; size: string; customCm?: number; mood?: 'day' | 'evening'; className?: string }> = ({ art, size, customCm, mood = 'day', className = '' }) => {
  const box = useRef<HTMLSpanElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const read = () => setW(el.clientWidth);
    read();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const base = physicalFor(art, size) ?? physicalFor(art, ONE_SIZE);
  if (!base) return null;
  const isCustom = size === CUSTOM_SIZE && !!customCm;
  const k = isCustom ? customCm / base.widthCm : 1;
  const work = { widthCm: base.widthCm * k, heightCm: base.heightCm * k };
  // A piece too big for the living room hangs in the villa, the tall wall kept for bigger pieces (R46).
  const living = roomByType('living', isPreview());
  const grand = !hangWork(living, work).fits;
  const room = grand ? roomByType('villa', isPreview()) : living;
  const q = new URLSearchParams();
  if (grand) q.set('room', 'villa');
  // The tall wall opens a piece larger than life size unless a width is given, so the width chosen here goes with it.
  if (isCustom || grand) q.set('cw', writeCustom(new Map([[art.id, Math.round(work.widthCm)]]), [art.id]));
  if (!isCustom && size !== ONE_SIZE) q.set('size', size);
  if (mood === 'evening') q.set('light', 'evening');
  const qs = q.toString();

  // 1.13 is the least that still fills the frame: the room pictures are wider than this one.
  const near = grand || work.widthCm > 200 ? 1.13 : NEAR;
  const scene = Math.round(w * near);
  const hang = hangWork(room, work);
  const at = workBoxPx(room, scene, work, hang);
  const h = Math.round(w * 0.75);
  const sceneH = frameHeightPx(room, scene);
  // The floor stays out of the picture and the sofa in it, so there is always something to measure by.
  const top = Math.min(0, Math.max(h - sceneH, h * 0.42 - (at.top + at.height / 2)));
  return (
    <Link to={`/room/${pieceSlug(art)}${qs ? `?${qs}` : ''}`} className={`v2-on-wall ${className}`} data-on-your-wall={isCustom ? `${customCm} cm` : size}>
      <span ref={box} className="v2-on-wall-picture" style={w ? { height: h } : { aspectRatio: '4 / 3' }}>{w > 0 && (
        <span className="v2-on-wall-scene" style={{ width: scene, left: (w - scene) / 2, top }} aria-hidden="true">
          <RoomScene room={room} widthPx={scene} mood={mood}>
            <span className="v2-on-wall-piece" style={{ left: at.left, top: at.top, width: at.width, height: at.height }}><HungImage art={art} alt="" /></span>
          </RoomScene>
        </span>
      )}</span>
      <span className="v2-on-wall-words">See it on your wall</span>
    </Link>
  );
};

export default OnYourWall;
