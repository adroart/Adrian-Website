import React from 'react';

import type { WorkExperience } from '../../../data/v2/experience';
import { takeApartFor } from '../../../data/v2/takeApart';
import { Link } from 'react-router-dom';
import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';
import PieceImage from './PieceImage';
import { altFor, displayTitle } from '../workDisplay';
import HonestLabel from '../foundation/HonestLabel';
import MeasuredRule from '../foundation/MeasuredRule';
import TextSwitch from '../foundation/TextSwitch';
import LookCloser from './LookCloser';
import LightStudy from './light/LightStudy';
import type { LightMode } from './light/lightModes';
import { viewWords, type PieceView } from './views';

const VIEW_KEYS = { side: 'side', scale: 'scale', back: 'back', 'in-use': 'inUse', worn: 'worn' } as const;

/**
 * Layer one, the work (spaces.md section 4). The existing photograph is the
 * whole stage: the world turns slowly behind it, the measured rule stands
 * beside it, and Look closer opens details cropped from the same photograph.
 * Nothing here waits for new photography (Adrian, 16 December: no front,
 * side, scale, back sets). A view word appears only where a real extra
 * photograph already exists. The take-apart lives in The Making and the
 * opening; the one piece that has it (Creation Unfolding) links there.
 */
const WorkLayer: React.FC<{
  art: Artwork;
  exp: WorkExperience | undefined;
  heightCm: number | null;
  view: PieceView;
  onView: (view: PieceView) => void;
  light: LightMode;
  onLight: (mode: LightMode) => void;
  preview: boolean;
}> = ({ art, exp, heightCm, view, onView, light, onLight, preview }) => {
  const takenApart = !!takeApartFor(art.id);
  const words = viewWords(exp, false);
  const shownView = words.some((w) => w.value === view) ? view : 'front';

  const photo = (
    <div className="flex items-stretch gap-3 md:gap-5">
      <MeasuredRule cm={heightCm} className="py-4" />
      <div className="flex-1 min-w-0">
        {/* Ruling P24 (Adrian, 16 December 2026): under the art is its story, not the globe. The globe waits further down, as the Atlas. */}
        <PieceImage
          art={art}
          px={1600}
          alt={altFor(art)}
          variant="gallery"
          className="v2-piece-art block mx-auto max-h-[74svh] max-w-full w-auto h-auto object-contain"
          loading="eager"
        />
      </div>
    </div>
  );

  const viewRow = words.length > 0 && (
    <TextSwitch options={words} value={shownView} onChange={onView} label="View" className="justify-center" size="text-xs" />
  );

  const viewSrc = shownView === 'front' || shownView === 'close' ? undefined : exp?.views?.[VIEW_KEYS[shownView]];
  const viewStage = shownView !== 'front' && (
    <div data-view={shownView}>
      {shownView === 'close' && (
        <ul className="grid grid-cols-3 gap-3">
          {exp!.closeups!.map((c) => (
            <li key={c.src} className="flex flex-col gap-2">
              <img src={img(c.src, { w: 900 })} alt={`${art.title}, ${c.line}`} className="w-full aspect-square object-cover" />
              <span className="font-body text-sm text-v2-ink-muted">{c.line}</span>
            </li>
          ))}
        </ul>
      )}
      {viewSrc && (
        <img src={img(viewSrc, { w: 1600 })} alt={`${art.title}, ${shownView === 'in-use' ? 'in use' : shownView} view`} className="max-h-[70svh] w-full object-contain" />
      )}
      <HonestLabel kind="photograph">{shownView === 'in-use' ? 'In use' : shownView}</HonestLabel>
    </div>
  );

  const rows = (
    <div className="mt-4 flex flex-col items-center gap-3">
      {viewRow}
      {takenApart && <Link to="/making#take-apart" className="v2-link font-body text-sm">See this piece taken apart, layer by layer</Link>}
    </div>
  );

  return (
    <section aria-label="The work" data-layer="work" className="flex flex-col gap-4">
      {shownView === 'front' && (preview
        ? <LightStudy value={light} onChange={onLight} hasLit={!!exp?.light?.moods.lit} between={rows}>{photo}</LightStudy>
        : <>{photo}{rows}</>)}
      {shownView !== 'front' && <>{viewStage}{rows}</>}
      {shownView === 'front' && <LookCloser src={art.coverImage} title={displayTitle(art)} />}
    </section>
  );
};

export default WorkLayer;
