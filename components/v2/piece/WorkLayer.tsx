import React, { useEffect, useRef, useState } from 'react';

import type { WorkExperience } from '../../../data/v2/experience';
import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';
import PieceImage from './PieceImage';
import { altFor, displayTitle } from '../workDisplay';
import { CUTOUT_SHAPES } from '../../../data/v2/cutoutShapes';
import { CUTOUTS, cutoutFor } from '../../../data/v2/cutouts';
import { presetView, WHOLE } from './artZoom';
import { useArtZoom } from './useArtZoom';
import DetailSharp from './DetailSharp';
import MovingLight from './MovingLight';
import { askTilt, hasMovingLight, tiltNeedsAsking } from './movingLights';
import HonestLabel from '../foundation/HonestLabel';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { DETAIL_SCALE, type Look } from './CloseUps';
import { SIDE_PANEL, type Side } from './PieceSides';

/**
 * Layer one, the work. The existing photograph is the whole stage, the
 * measured rule stands beside it. The picture sits in a frame locked to the
 * whole piece's size, and the frame is what flies in from the grid (R25), so
 * the flight always lands on a steady box.
 *
 * Looking closer (CloseUps.tsx, Adrian 23:51 16 December; the glitches he
 * found on 19 December): the same photograph moves inside the frame, as one
 * view (useArtZoom.ts). A close-up tile is one move in toward its point;
 * detail to detail travels at the held scale; back to the whole piece is one
 * move outward from where you are. A pinch over the art (trackpad or glass), a double
 * click or double tap, and the keys go in anywhere; zoomed in, a drag moves
 * around the piece and one touch returns to the whole piece. The frame and its
 * picture stay the same elements the whole time, so nothing reloads or jumps.
 * A real extra photograph crossfades in over the frame.
 */
const WorkLayer: React.FC<{
  art: Artwork;
  look: Look;
  /** The tile last chosen, and a count that changes each time one is chosen, even the same one again. */
  aim: Look;
  lookTurn: number;
  onWhole: () => void;
  /** The visitor moved the picture themselves: no tile names the view now. */
  onFree: (closer: boolean) => void;
  /** Pinching out from the whole piece leaves for the canvas. */
  onOut: () => void;
  /** The side facing the visitor, the element that turns, what is drawn on the back, and what is joined under it (PieceSides.tsx). */
  face?: Side;
  turnRef?: React.RefObject<HTMLDivElement | null>;
  back?: React.ReactNode;
  tabbed?: boolean;
  below?: React.ReactNode;
}> = ({ art, look, aim, lookTurn, onWhole, onFree, onOut, face = 'piece', turnRef, back, tabbed, below }) => {
  const photo = aim.kind === 'photo' ? aim : null;
  const frameRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const { zoomed, moveTo } = useArtZoom(frameRef, layerRef, { enabled: !photo, onOut, onFree });

  // A tile moves the picture; a gesture never comes back through here, so it is never undone.
  const lookRef = useRef(aim);
  lookRef.current = aim;
  useEffect(() => {
    const l = lookRef.current;
    moveTo(l.kind === 'crop' ? presetView(l.at, DETAIL_SCALE) : WHOLE);
  }, [lookTurn, moveTo]);

  // The picture's own shape, known before it loads, so the page never jumps as it arrives (A43: never skewed).
  const shape = cutoutFor(art) === CUTOUTS[art.id] ? CUTOUT_SHAPES[art.id] : undefined;
  const now = photo ? 'photo' : zoomed ? 'crop' : 'whole';
  // A touch while closer, or on an extra photograph, is the way back to the whole piece.
  const onClick = () => {
    if (photo) onWhole();
  };

  // Light moves over the pieces whose layers are known (P56). An iPhone only says how it is held once it has been asked.
  const lit = hasMovingLight(art.id);
  const still = useReducedMotion();
  const [tilt, setTilt] = useState(false);

  const frame = (
    <div className="v2-sides">
      <div ref={turnRef} className="v2-sides-turn" {...(tabbed ? { role: 'tabpanel', id: SIDE_PANEL, 'aria-labelledby': `piece-tab-${face}` } : {})} data-piece-face={face}>
        <div
          ref={frameRef}
          className={`v2-piece-art v2-piece-frame${now === 'whole' ? '' : ' v2-piece-frame-detail'}`}
          data-look-now={now}
          data-turned={face === 'piece' ? undefined : ''}
          tabIndex={0}
          role="group"
          aria-roledescription="picture"
          aria-label={`${displayTitle(art)}. Double click, pinch or press plus to look closer. Escape returns to the whole piece.`}
          onClick={onClick}
        >
          <div ref={layerRef} className="v2-piece-layer">
            <PieceImage
              art={art}
              px={1600}
              alt={altFor(art)}
              variant="gallery"
              className="v2-piece-img block max-h-[74svh] lg:max-h-[min(82svh,calc(100svh-11.75rem))] max-w-full w-auto h-auto object-contain"
              width={shape ? Math.round(1000 * shape) : undefined}
              height={shape ? 1000 : undefined}
              draggable={false}
              loading="eager"
            />
            <DetailSharp art={art} on={zoomed} />
            {/* After the page's arrival (usePieceArrival), so its sheen and this light are never on the art together. */}
            {lit && <MovingLight workId={art.id} after={2400} />}
          </div>
          <img
            src={photo ? img(photo.src, { w: 1600 }) : undefined}
            alt={photo ? photo.label : ''}
            aria-hidden={photo ? undefined : true}
            className={`v2-piece-photo${photo ? ' is-on' : ''}`}
          />
        </div>
        {back}
      </div>
      {below}
    </div>
  );

  // The label keeps its place under the picture at all times, so nothing below it moves when it changes.
  const label = (
    <div className="text-center min-h-[1.25rem] mt-2" aria-live="polite" data-look-label={now}>
      {now !== 'whole' && face === 'piece' && <HonestLabel kind="photograph">{now === 'crop' ? 'Detail from the photograph' : undefined}</HonestLabel>}
      {now === 'whole' && face === 'piece' && lit && !still && (
        <>
          <HonestLabel kind="photograph">The light that follows you is computed</HonestLabel>
          {!tilt && tiltNeedsAsking() && <button type="button" className="v2-link v2-hit font-body text-sm" onClick={() => { void askTilt().then(setTilt); }} data-tilt-ask>Tilt your phone to move it</button>}
        </>
      )}
    </div>
  );

  return (
    <section aria-label="The work" data-layer="work" className="flex flex-col">
      {frame}{label}
    </section>
  );
};

export default WorkLayer;
