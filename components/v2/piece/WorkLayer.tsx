import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';

import type { WorkExperience } from '../../../data/v2/experience';
import type { Artwork } from '../../../types';
import ArtImage from '../../ArtImage';
import { img } from '../../../utils/media';
import { altFor, displayTitle } from '../workDisplay';
import GlobeCanvas from '../foundation/globe/GlobeCanvas';
import HonestLabel from '../foundation/HonestLabel';
import MeasuredRule from '../foundation/MeasuredRule';
import Placeholder from '../foundation/Placeholder';
import TextSwitch from '../foundation/TextSwitch';
import type { CreationItem } from '../foundation/creationList';
import Dissection from './dissection/Dissection';
import { randomLayers } from './dissection/randomLayers';
import LightStudy from './light/LightStudy';
import type { LightMode } from './light/lightModes';
import { hasView, viewWords, type PieceView } from './views';

const VIEW_KEYS = { side: 'side', scale: 'scale', back: 'back', 'in-use': 'inUse', worn: 'worn' } as const;

export type ShowStep = 'drawing' | 'layers' | 'finished';

const STEPS: ReadonlyArray<{ value: ShowStep; label: string }> = [
  { value: 'drawing', label: 'Drawing' },
  { value: 'layers', label: 'Layers' },
  { value: 'finished', label: 'Finished' },
];
const ENGRAVED_STEPS: ReadonlyArray<{ value: ShowStep; label: string }> = [
  { value: 'drawing', label: 'Drawing' },
  { value: 'finished', label: 'Engraved' },
];

/** What each missing view waits for on the preview (creation-list.md). */
const VIEW_WAITS: Record<Exclude<PieceView, 'front'>, { items: CreationItem[]; what: string }> = {
  side: { items: ['C17'], what: 'Side: the piece from a low three quarter angle, nearly edge on, so the layers read like strata. The true thickness.' },
  close: { items: ['C12'], what: 'Close: a short strip of close photographs, the grain, the finest detail under the hard light, the signature, each with one line.' },
  scale: { items: ['C15'], what: 'Scale: the piece beside Adrian, whole figure, straight on. Until then a 178 cm outline stands beside it.' },
  back: { items: ['C12'], what: 'Back: the whole back panel straight on, with the hanging fixing and any label or plate.' },
  'in-use': { items: ['C12'], what: 'In use: a real photograph of the object on a table.' },
  worn: { items: ['C12'], what: 'Worn: a real photograph of the piece on a body.' },
};

/**
 * Layer one, the work (spaces.md section 4). Three rows always in the same
 * order: the take-apart words (DRAWING · LAYERS · FINISHED), the views
 * (FRONT · SIDE · CLOSE · SCALE · BACK) and the light (DAY · EVENING · LIT).
 * In phase 1 the Front photograph is real; the drawing, the take-apart, the
 * other views and the light are preview stand-ins that only render on the v2
 * preview, each naming the creation list item it waits for. On the live site a
 * piece with only a photograph shows the photograph, its rule and nothing else.
 */
const WorkLayer: React.FC<{
  art: Artwork;
  exp: WorkExperience | undefined;
  heightCm: number | null;
  show: ShowStep;
  onShow: (step: ShowStep) => void;
  view: PieceView;
  onView: (view: PieceView) => void;
  light: LightMode;
  onLight: (mode: LightMode) => void;
  takeApartHref: string;
  preview: boolean;
}> = ({ art, exp, heightCm, show, onShow, view, onView, light, onLight, takeApartHref, preview }) => {
  const engraving = art.series === 'Light Codes';
  const layered = art.category === 'Multidimensional Art' && !engraving;
  const controls = preview && (layered || engraving);
  const step = controls ? show : 'finished';
  const set = useMemo(() => randomLayers(art.id), [art.id]);
  const words = viewWords(exp, preview);
  const shownView = words.some((w) => w.value === view) ? view : 'front';

  const photo = (
    <div className="flex items-stretch gap-3 md:gap-5">
      <MeasuredRule cm={heightCm} className="py-4" />
      <div className="flex-1 min-w-0 v2-globe-behind-wrap">
        {/* Number 8 (Adrian, 16 December 2026): the world turns slowly behind the piece, never over its face. */}
        <GlobeCanvas mode="behind" work={{ id: art.id, title: displayTitle(art) }} className="v2-globe-behind" />
        <ArtImage
          publicId={art.coverImage}
          alt={altFor(art)}
          variant="gallery"
          className="max-h-[70svh] w-full object-contain"
          loading="eager"
        />
      </div>
    </div>
  );

  const stepRow = controls && (
    <div className="flex flex-col items-center gap-1">
      <TextSwitch
        options={engraving ? ENGRAVED_STEPS : STEPS}
        value={step}
        onChange={onShow}
        label="Show the work as"
        className="justify-center"
        size="text-xs"
      />
      {layered && step !== 'layers' && (
        <Link to={takeApartHref} replace className="v2-link font-body text-sm">Take it apart</Link>
      )}
    </div>
  );

  const viewRow = step === 'finished' && words.length > 0 && (
    <TextSwitch options={words} value={shownView} onChange={onView} label="View" className="justify-center" size="text-xs" />
  );

  const viewSrc = shownView === 'front' || shownView === 'close' ? undefined : exp?.views?.[VIEW_KEYS[shownView]];
  const real = shownView !== 'front' && hasView(shownView, exp);
  const viewStage = shownView !== 'front' && (
    <div data-view={shownView}>
      {real && shownView === 'close' && (
        <ul className="grid grid-cols-3 gap-3">
          {exp!.closeups!.map((c) => (
            <li key={c.src} className="flex flex-col gap-2">
              <img src={img(c.src, { w: 900 })} alt={`${art.title}, ${c.line}`} className="w-full aspect-square object-cover" />
              <span className="font-body text-sm text-v2-ink-muted">{c.line}</span>
            </li>
          ))}
        </ul>
      )}
      {real && viewSrc && (
        <img src={img(viewSrc, { w: 1600 })} alt={`${art.title}, ${shownView === 'in-use' ? 'in use' : shownView} view`} className="max-h-[70svh] w-full object-contain" />
      )}
      {!real && <Placeholder items={VIEW_WAITS[shownView].items} what={VIEW_WAITS[shownView].what} size="min-h-[50svh]" />}
    </div>
  );

  return (
    <section aria-label="The work" data-layer="work" className="flex flex-col gap-4">
      {step === 'finished' && shownView === 'front' && (preview
        ? <LightStudy value={light} onChange={onLight} hasLit={!!exp?.light?.moods.lit} between={<div className="mt-4 flex flex-col gap-3">{stepRow}{viewRow}</div>}>{photo}</LightStudy>
        : photo)}
      {step === 'finished' && shownView !== 'front' && (
        <>
          {viewStage}
          {stepRow}
          {viewRow}
          {real
            ? <HonestLabel kind="photograph">{shownView === 'in-use' ? 'In use' : shownView}</HonestLabel>
            : <HonestLabel kind="placeholder">The {shownView} view · waiting for its photograph</HonestLabel>}
        </>
      )}
      {step === 'layers' && <Dissection set={set} title={art.title} />}
      {step === 'drawing' && (
        <Placeholder
          items={engraving ? ['C10'] : ['C09']}
          what={engraving ? 'The engraved line art as Adrian drew it.' : 'The display drawing: the piece as one fine gold line on the dark ground, the way it began.'}
          size="min-h-[50svh]"
        />
      )}
      {step !== 'finished' && stepRow}
      {preview && step === 'layers' && (
        <p className="font-body text-sm text-v2-ink-muted">
          Waiting for C05 layer outlines, C06 the layer sheet and C28 layer names, then C08 Adrian's approval of each take-apart.
        </p>
      )}
    </section>
  );
};

export default WorkLayer;
