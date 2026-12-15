import React, { useMemo } from 'react';

import type { Artwork } from '../../../types';
import ArtImage from '../../ArtImage';
import { altFor } from '../workDisplay';
import MeasuredRule from '../foundation/MeasuredRule';
import Placeholder from '../foundation/Placeholder';
import TextSwitch from '../foundation/TextSwitch';
import Dissection from './dissection/Dissection';
import { randomLayers } from './dissection/randomLayers';
import LightStudy from './light/LightStudy';
import type { LightMode } from './light/lightModes';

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

/**
 * Layer one, the work: the stage and its three word control (spaces.md, the
 * Piece). In phase 1 the photograph is real; Drawing, Layers and Light are
 * preview stand-ins that only render on the v2 preview, each saying which
 * creation list item it waits for. On the live site a piece with only a
 * photograph shows the photograph, its rule and nothing else.
 */
const WorkLayer: React.FC<{
  art: Artwork;
  heightCm: number | null;
  show: ShowStep;
  onShow: (step: ShowStep) => void;
  light: LightMode;
  onLight: (mode: LightMode) => void;
  preview: boolean;
}> = ({ art, heightCm, show, onShow, light, onLight, preview }) => {
  const engraving = art.series === 'Light Codes';
  const layered = art.category === 'Multidimensional Art' && !engraving;
  const controls = preview && (layered || engraving);
  const step = controls ? show : 'finished';
  const set = useMemo(() => randomLayers(art.id), [art.id]);

  const photo = (
    <div className="flex items-stretch gap-3 md:gap-5">
      <MeasuredRule cm={heightCm} className="py-4" />
      <div className="flex-1 min-w-0">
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

  return (
    <section aria-label="The work" data-layer="work" className="flex flex-col gap-4">
      {step === 'finished' && (preview ? <LightStudy value={light} onChange={onLight}>{photo}</LightStudy> : photo)}
      {step === 'layers' && <Dissection set={set} title={art.title} />}
      {step === 'drawing' && (
        <Placeholder
          items={engraving ? ['C10'] : ['C09']}
          what={engraving ? 'The engraved line art as Adrian drew it.' : 'The display drawing: the piece as one fine gold line on the dark ground, the way it began.'}
          size="min-h-[50svh]"
        />
      )}
      {controls && (
        <TextSwitch
          options={engraving ? ENGRAVED_STEPS : STEPS}
          value={step}
          onChange={onShow}
          label="Show the work as"
          className="justify-center"
          size="text-xs"
        />
      )}
      {preview && step === 'layers' && (
        <p className="font-body text-sm text-v2-ink-muted">
          Waiting for C05 layer outlines, C06 the layer sheet and C28 layer names, then C08 Adrian's approval of the model.
        </p>
      )}
    </section>
  );
};

export default WorkLayer;
