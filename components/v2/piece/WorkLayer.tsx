import React from 'react';

import type { WorkExperience } from '../../../data/v2/experience';
import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';
import PieceImage from './PieceImage';
import { altFor } from '../workDisplay';
import HonestLabel from '../foundation/HonestLabel';
import MeasuredRule from '../foundation/MeasuredRule';
import LightStudy from './light/LightStudy';
import type { LightMode } from './light/lightModes';
import { DETAIL_SCALE, type Look } from './CloseUps';

/**
 * Layer one, the work. The existing photograph is the whole stage, the
 * measured rule stands beside it. The picture sits in a frame locked to the
 * whole piece's size, and the frame is what flies in from the grid (R25), so
 * the flight always lands on a steady box. Choosing a detail on the left
 * (CloseUps.tsx, Adrian 23:51) moves the same photograph in toward that point:
 * one move inward; detail to detail only travels at the held scale; back to
 * the whole piece is one move outward. A real extra photograph crossfades in.
 * Touching the picture while in a detail returns to the whole piece.
 */
const WorkLayer: React.FC<{
  art: Artwork;
  exp: WorkExperience | undefined;
  heightCm: number | null;
  look: Look;
  onWhole: () => void;
  light: LightMode;
  onLight: (mode: LightMode) => void;
  preview: boolean;
  below?: React.ReactNode;
}> = ({ art, exp, heightCm, look, onWhole, light, onLight, preview, below }) => {
  const zoomed = look.kind === 'crop';
  const photo = look.kind === 'photo' ? look : null;
  const style: React.CSSProperties = zoomed
    ? { transform: `scale(${DETAIL_SCALE})`, transformOrigin: look.at }
    : { transform: 'scale(1)', transformOrigin: 'var(--v2-look-origin, 50% 50%)' };

  const frame = (
    <div className="flex items-stretch gap-3 md:gap-5">
      <MeasuredRule cm={heightCm} className="py-4" />
      <div className="flex-1 min-w-0 flex justify-center">
        <div
          className={`v2-piece-art v2-piece-frame${look.kind === 'whole' ? '' : ' v2-piece-frame-detail'}`}
          data-look-now={look.kind}
          onClick={look.kind === 'whole' ? undefined : onWhole}
          onKeyDown={(e) => { if (e.key === 'Escape' && look.kind !== 'whole') onWhole(); }}
        >
          <PieceImage
            art={art}
            px={1600}
            alt={look.kind === 'whole' ? altFor(art) : look.label}
            variant="gallery"
            className="v2-piece-img block max-h-[74svh] max-w-full w-auto h-auto object-contain"
            style={style}
            loading="eager"
          />
          <img
            src={photo ? img(photo.src, { w: 1600 }) : undefined}
            alt={photo ? photo.label : ''}
            aria-hidden={photo ? undefined : true}
            className={`v2-piece-photo${photo ? ' is-on' : ''}`}
          />
        </div>
      </div>
    </div>
  );

  const label = look.kind === 'whole' ? null : (
    <p className="text-center" aria-live="polite" data-look-label>
      <HonestLabel kind="photograph">{look.kind === 'crop' ? 'Detail from the photograph' : 'Photograph'}</HonestLabel>
    </p>
  );

  return (
    <section aria-label="The work" data-layer="work" className="flex flex-col gap-4">
      {preview && look.kind === 'whole'
        ? <LightStudy value={light} onChange={onLight} hasLit={!!exp?.light?.moods.lit} between={below}>{frame}</LightStudy>
        : <>{frame}{label}{below}</>}
    </section>
  );
};

export default WorkLayer;
