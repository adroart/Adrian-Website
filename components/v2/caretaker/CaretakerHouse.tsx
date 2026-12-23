import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import type { Artwork } from '../../../types';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { LAUNCH_FLAGS } from '../../../launchFlags';
import { piecePath, resolvePiece } from '../../../utils/pieceSlug';
import CollectorShell, { type CollectorShellHandle } from '../../collector/CollectorShell';
import { isValidPublicCode } from '../../collector/api';
import { CollectorDisplay } from '../../collector/display';
import { CollectorStyles } from '../../collector/styles';
import { COPY } from '../../collector/copy';
import { CollectorSiteHref } from '../../collector/siteLink';
import { C } from '../../collector/tokens';
import { WiredByCode } from '../../collector/wired';
import NotFound from '../../NotFound';
import { img } from '../../../utils/media';
import { altFor, displayTitle } from '../workDisplay';
import { seriesLine, swapsFor, useRealPieceWords } from './realPiece';
import GardenPiece from './GardenPiece';

/*
 * Adrian's own caretaker journey, inside the new site (Adrian, 18 December:
 * "you do need to borrow code ... integrate this code and make it fit
 * better"; ruling G52). Nothing here is rebuilt: these are his screens, his
 * locked words and his wiring (components/collector), shown in the product
 * frame his display.tsx designed ("full": the journey is the page, the words
 * hold their desk measure on a wide screen), under the new site's bar.
 *
 *   /creations/<piece>/begin   opens on the code page: unlock, the vault, the
 *                              four, the gathering, "You are Light N"
 *   /creations/<piece>/garden  opens in the garden room
 *
 * With the caretaker switch on and a piece's code in ?instance=, it is the
 * live wired journey (WiredByCode, the same one /works runs). Until then it
 * is his walk-through of the same screens, which sends nothing.
 */

export type Start = 'begin' | 'garden';

/**
 * His journey in its full frame: the live wired journey when the switch is on
 * and a real code is given, otherwise his walk-through, which sends nothing.
 * Used by the house's own pages and, folded open in place, by the piece page.
 */
export const CaretakerJourney: React.FC<{
  art: Artwork;
  start: Start;
  /** the piece's public code; live only with the caretaker switch on */
  code?: string;
  beginClaim?: boolean;
}> = ({ art, start, code = '', beginClaim = false }) => {
  const live = LAUNCH_FLAGS.livingLegacy && isValidPublicCode(code);
  const shell = useRef<CollectorShellHandle>(null);
  // As his shell does: only the piece page has a wide drawing; every other screen holds the desk measure.
  const [liveStep, setLiveStep] = useState('piece');
  const words = art.longDescription || art.description;
  const story = useMemo(() => (words ? { lead: null, paragraphs: [words] } : null), [words]);

  // The garden is a caretaker's room: open it as theirs, as the walk-through's own jump does.
  useEffect(() => {
    if (!live && start === 'garden') shell.current?.jumpTo({ kind: 'room', key: 'garden' });
  }, [live, start]);

  // Every way out of the house leads back to the piece's own page (19 December: "the way that you enter them and exit them is also not correct").
  const home = piecePath(art);

  return (
    <CollectorSiteHref.Provider value={home}>
    <div className="v2-caretaker-journey" data-house-mode={live ? 'live' : 'walk'}>
    {live ? (
      <div className="collector-root" data-marks="0" style={{ background: C.void, color: C.ink }}>
        <CollectorStyles />
        <div className="collector-stage" data-frame="full">
          <CollectorDisplay />
          <div className="collector-frame" data-frame="full" data-wide={liveStep === 'piece' ? '1' : '0'}>
            <WiredByCode
              publicCode={code}
              story={story}
              beginClaim={beginClaim}
              onStepChange={setLiveStep}
              startRoom={start === 'garden' ? 'garden' : null}
            />
          </div>
        </div>
      </div>
    ) : (
      <CollectorShell
        ref={shell}
        chrome="tour"
        frame="full"
        initialView={start === 'garden' ? { kind: 'room', key: 'garden' } : { kind: 'code' }}
      />
    )}
    </div>
    </CollectorSiteHref.Provider>
  );
};

const CaretakerHouse: React.FC<{ start: Start }> = ({ start }) => {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const art = resolvePiece(FULL_ARCHIVE, id);
  const code = params.get('instance') ?? '';
  const live = LAUNCH_FLAGS.livingLegacy && isValidPublicCode(code);
  const house = useRef<HTMLDivElement>(null);
  // The live journey names the piece from its record; the walk-through names it here.
  const swaps = useMemo(() => (art && !live ? swapsFor(art) : null), [art, live]);
  useRealPieceWords(house, swaps);

  useMetaTags({ title: art ? `${displayTitle(art)}: ${start === 'garden' ? 'its garden' : 'registering it'}` : undefined });

  if (!art) return <NotFound />;
  const home = piecePath(art);
  // 20 December: the caretaker's garden is a large piece, not a panel. Until
  // the look is agreed it shows his sample; the live garden keeps his journey.
  if (start === 'garden' && !live) return <GardenPiece art={art} />;

  return (
    <div ref={house} className="v2-caretaker-house" data-v2="caretaker-house" data-house-start={start} data-house-mode={live ? 'live' : 'walk'}>
      {/* Desktop: the piece itself stands beside his journey, which keeps the
          phone's column it was drawn for. Phone: the journey alone, as drawn. */}
      <aside className="v2-caretaker-piece" data-v2="caretaker-piece">
        {art.coverImage && <img src={img(art.coverImage, { w: 1600 })} alt={altFor(art)} />}
        <p className="v2-caretaker-piece-series">{seriesLine(art)}</p>
        <p className="v2-caretaker-piece-title">{displayTitle(art)}</p>
        <Link to={home} className="v2-caretaker-back" data-caretaker-back>{COPY.page.back}</Link>
      </aside>
      {/* Phone: his frame needs the whole screen under the bar, so the way back
          is inside it: the garden's own Back and "Back to the piece", and the
          house's site link, which leads to this piece's page. */}
      <CaretakerJourney art={art} start={start} code={code} beginClaim={params.get('claim') === '1'} />
    </div>
  );
};

export const CaretakerBegin: React.FC = () => <CaretakerHouse start="begin" />;
export const CaretakerGarden: React.FC = () => <CaretakerHouse start="garden" />;
export default CaretakerHouse;
