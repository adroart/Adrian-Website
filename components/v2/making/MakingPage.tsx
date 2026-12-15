import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { BENCH_ENTRIES, STAGES, STAGES_WORK } from '../../../data/v2/making';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import GlobeFoot from '../foundation/GlobeFoot';
import { isPreview } from '../foundation/isPreview';
import Placeholder from '../foundation/Placeholder';
import TextSwitch from '../foundation/TextSwitch';
import Dissection from '../piece/dissection/Dissection';
import { randomLayers } from '../piece/dissection/randomLayers';
import { altFor, displayTitle } from '../workDisplay';

type Stage = (typeof STAGES)[number];

/**
 * Coming into form (spaces.md section 8), phase 1. Hands, the five stages
 * (Drawn, Cut, Painted, Assembled, Lit), the same work taken apart, and the
 * latest bench entries from the Journal. Only the Lit stage has a real
 * photograph today (the finished piece hung under light); the others wait for
 * C18, their sentences for C30, and Drawn opens with the time lapse (C36).
 */
const MakingPage: React.FC = () => {
  const preview = isPreview();
  const work = FULL_ARCHIVE.find((a) => a.id === STAGES_WORK)!;
  const [stage, setStage] = useState<Stage>('Lit');
  const set = useMemo(() => randomLayers(work.id), [work.id]);

  useMetaTags({
    title: 'Coming into form',
    description: 'How Adrian Rasmussen makes a piece by hand: drawn, cut, painted, assembled and lit, in the studio in Bali.',
  });

  return (
    <div data-v2="making">
      <div className="max-w-5xl mx-auto px-5 md:px-8 pt-8 pb-16 flex flex-col gap-14">
        <header className="flex flex-col gap-6">
          <h1 className="v2-caps text-2xl md:text-3xl text-v2-ink">Coming into form</h1>
          <Placeholder items={['C23']} what="Hands: one close clip at the bench, 10 to 20 seconds, silent until tapped, with its real duration." size="min-h-[40svh]" />
        </header>

        <section aria-labelledby="stages-heading" className="flex flex-col gap-5">
          <h2 id="stages-heading" className="v2-caps text-base text-v2-ink">Five stages</h2>
          <TextSwitch<Stage> options={STAGES.map((s) => ({ value: s, label: s }))} value={stage} onChange={setStage} label="Stage" />
          <div className="min-h-[50svh] flex flex-col items-center justify-center">
            {stage === 'Lit' ? (
              <Link to={piecePath(work)} className="block w-full max-w-lg">
                <ArtImage publicId={work.coverImage} alt={altFor(work)} variant="gallery" className="w-full max-h-[50svh] object-contain" />
              </Link>
            ) : (
              <Placeholder
                items={stage === 'Drawn' ? ['C36', 'C18', 'C30'] : ['C18', 'C30']}
                what={stage === 'Drawn'
                  ? 'Drawn: the drawing time lapse, the piece being drawn and sped up, then one photograph from the same locked position and one sentence from Adrian.'
                  : `${stage}: one photograph or clip from the same locked position, and one sentence from Adrian.`}
                size="min-h-[50svh] w-full"
              />
            )}
          </div>
          {stage === 'Lit' && <p className="v2-data text-v2-ink-muted text-center">{displayTitle(work)} · hung under light</p>}
        </section>

        {preview && (
          <section aria-labelledby="apart-heading" className="flex flex-col gap-4">
            <h2 id="apart-heading" className="v2-caps text-base text-v2-ink">Take it apart</h2>
            <Dissection set={set} title={displayTitle(work)} />
            <Link to={`${piecePath(work)}?show=layers`} className="v2-link font-body">Open this piece</Link>
          </section>
        )}

        <section aria-labelledby="journal-heading" className="flex flex-col gap-4">
          <h2 id="journal-heading" className="v2-caps text-base text-v2-ink">From the Journal</h2>
          {BENCH_ENTRIES.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {BENCH_ENTRIES.map((e) => (
                <li key={e.slug}>
                  <Link to={`/making/${e.slug}`} className="v2-link font-body">{e.date} · {e.title}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <Placeholder items={['C21']} what="The latest bench entries, by date, each a link into the Journal under Read · Watch · Listen." size="min-h-32" />
          )}
        </section>
      </div>
      <GlobeFoot />
    </div>
  );
};

export default MakingPage;
