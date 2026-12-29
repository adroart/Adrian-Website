import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { experienceFor, physicalFor } from '../../../data/v2/experience';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { previewedWork } from '../../../utils/addedWorks';
import { previewedStory } from '../../../utils/pieceStories';
import { img } from '../../../utils/media';
import { ONE_SIZE } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import { ulMetaDescription, ulMetaTitle } from '../../../utils/universalLanguage';
import NotFound from '../../NotFound';
import PiecePlaces from '../foundation/PiecePlaces';
import GlobeFoot from '../foundation/GlobeFoot';
import { isPreview } from '../foundation/isPreview';
import { displayTitle, metaLine } from '../workDisplay';
import DetailsLayer from './DetailsLayer';
import { DEFAULT_LIGHT, parseLight, type LightMode } from './light/lightModes';
import WordsLayer from './WordsLayer';
import CloseUps, { looksFor, parseLook } from './CloseUps';
import { usePieceFromParams, useSelectedSize } from './usePiece';
import { takeApartFor } from '../../../data/v2/takeApart';
import WorkLayer from './WorkLayer';
import { LivingWords } from '../words/KindWords';
import AtlasReveal, { type RelatedPiece } from './AtlasReveal';
import { relatedFor } from './related';
import ClaimOrBuy from './ClaimOrBuy';
import GridIntro from './GridIntro';
import PieceFollower from './PieceFollower';
import { placeWords } from './PieceOnGlobe';
import { useGlobeLights } from '../foundation/globe/GlobeCanvas';
import MakingDoor from './MakingDoor';
import PieceWayfinder from './PieceWayfinder';
import BackToBoard from './BackToBoard';
import Configurator from '../buy/Configurator';
import OnYourWall from '../buy/OnYourWall';
import { usePullBackOut, useZoomOut } from './ZoomOut';
import { usePieceArrival, useReveal } from './arrival';

/**
 * The piece page, version 2 (spaces.md section 4). Three layers: the work, the
 * story slot, the details. The URL carries ?size, ?view and ?light so a
 * view can be shared exactly. Old ?light values (morning, raking, gallery)
 * read as day. On a wide screen the work stands in the middle with the talk
 * on its left and the page on its right (P23); below them the planet pulls
 * back into the Atlas. On a phone it is one column.
 */
const PiecePage: React.FC = () => {
  const art = usePieceFromParams('/creations');
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { originals, loaded } = useOriginals();
  const { size, sizes, chooseSize } = useSelectedSize(art, loaded ? originals : null);
  const preview = isPreview();
  const workCol = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const zoomOutTo = useZoomOut(art?.id ?? '');
  const zoomOut = useCallback(() => zoomOutTo(), [zoomOutTo]);
  // At the head of the page, scrolling up again pulls back out to the canvas (over the art itself, it goes closer instead).
  usePullBackOut(zoomOut);
  const pageRef = useRef<HTMLElement>(null);
  // A clear arrival: the picture lands, the page holds still a moment, then opens around it.
  usePieceArrival(art?.id);
  useReveal(pageRef, art?.id);
  // Each tile choice is a turn, so choosing the same tile again still moves the picture there. The
  // turn carries the tile itself: the URL that names it may land a render later.
  const [turn, setTurn] = useState<{ n: number; index: number | null }>({ n: 0, index: null });
  // The visitor moved the picture themselves (wheel, pinch, drag, double tap): no tile names the view.
  const [free, setFree] = useState(false);
  const [customCm, setCustomCm] = useState<number | undefined>(undefined);
  const globe = useGlobeLights(art ? { id: art.id, title: displayTitle(art) } : undefined);
  const here = globe.lights[globe.focus];
  const place = !here || here.kind === 'studio' ? 'At the studio in Bali' : here.kind === 'venue' ? placeWords(here.kind, here.label) : `In ${here.label}`;

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); // a new page opens at its top; it never slides up from where the last one was
    // Back from the wall (H36): a phone lands on the sizes and the price, where the visitor left, not at the head of the page.
    // A frame later, because the app sends every new page to its top after this runs.
    const toSizes = (location.state as { toSizes?: boolean } | null)?.toSizes && window.innerWidth < 1024;
    const raf = toSizes ? requestAnimationFrame(() => document.querySelector('[data-configurator]')?.scrollIntoView({ block: 'start', behavior: 'instant' })) : 0;
    setFree(false);
    setTurn((t) => ({ n: t.n + 1, index: null }));
    return () => cancelAnimationFrame(raf);
  }, [art?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const isUL = art?.series === 'Universal Language';
  useMetaTags({
    // No piece: NotFound's title, which this page's own head would otherwise write over (parents run last).
    title: art ? (isUL ? ulMetaTitle(art) : displayTitle(art)) : 'Page not found',
    description: art
      ? (isUL ? ulMetaDescription(art) : `${displayTitle(art)} by Adrian Rasmussen · ${art.category}${art.dimensions ? ` · ${art.dimensions}` : ''}`)
      : undefined,
    image: art ? `https://adrianrasmussen.com${img(art.coverImage, { w: 1200, h: 630, crop: 'fill', format: 'jpg' })}` : undefined,
  });

  if (!art) return <NotFound />;

  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (value === null) p.delete(key);
        else p.set(key, value);
        return p;
      },
      { replace: true, state: location.state },
    );

  const light: LightMode = parseLight(params.get('light'));
  const physical = physicalFor(art, size === ONE_SIZE ? ONE_SIZE : size) ?? physicalFor(art, ONE_SIZE);
  const exp = experienceFor(art.id);
  const looks = looksFor(art, exp, displayTitle(art));
  const lookIndex = parseLook(params.get('look'), looks.length);
  const look = looks[lookIndex];
  const chooseLook = (n: number) => {
    setFree(false);
    setTurn((t) => ({ n: t.n + 1, index: n }));
    setParam('look', n === 0 ? null : String(n));
  };
  const goFree = (closer: boolean) => {
    setFree(closer);
    if (params.get('look')) setParam('look', null);
  };
  const shownLook = free ? -1 : lookIndex;
  const takenApart = !!takeApartFor(art.id);
  // A34, option D: one plain row of related pieces under the globe, each with where its light is.
  const related: RelatedPiece[] = relatedFor(art, FULL_ARCHIVE, loaded ? originals : null).map((a) => {
    const at = globe.lights.find((l) => l.kind !== 'placeholder' && l.artworkIds.includes(a.id));
    return {
      id: a.id,
      title: displayTitle(a),
      coverImage: a.coverImage,
      to: piecePath(a),
      place: at ? { label: at.label, lat: at.lat, lng: at.lng } : undefined,
    };
  });

  return (
    <article ref={pageRef} data-v2="piece" data-experience={exp ? 'hero' : 'photo'} className="v2-clip-x v2-follows">
      {/*
        Adrian, 23:51 16 December 2026 (P-row in canon/rulings.md): the art in
        the middle with his words under it; how it is made on the left with the
        close-ups under it, which swap the picture; on the right the buying,
        custom and everything else. The side columns are fixed rails so the art
        has the room. On a phone it is one column (order below).
      */}
      {(previewedWork()?.id === art.id || previewedStory(art.id)) && <p role="status" className="px-5 pt-4 text-center font-body text-sm text-v2-ink" data-studio-preview>Only you can see this page like this. Close this window and say yes in Studio when it is right.</p>}
      <BackToBoard onOut={zoomOut} />
      <div ref={stageRef} className="max-w-[100rem] mx-auto px-5 md:px-8 pt-8 md:pt-12 pb-16 flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,19rem)] xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,22rem)] 2xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)_minmax(0,24rem)] lg:gap-7 xl:gap-10 2xl:gap-14" data-piece-stage>
        <div ref={workCol} className="max-lg:contents lg:col-start-2 lg:row-start-1" data-piece-centre>
          <div className="max-lg:order-1">
          {/* R21 (Adrian 12:26): the way back out is in sight on a phone too, as the line just above the art, never over it. */}
          <PieceWayfinder art={art} onOut={zoomOut} keys={false} className="lg:hidden mb-3" where="phone" />
          <WorkLayer
            art={art}
            heightCm={physical?.heightCm ?? null}
            exp={exp}
            look={look}
            aim={looks[turn.index ?? lookIndex] ?? look}
            lookTurn={turn.n}
            onWhole={() => chooseLook(0)}
            onFree={goFree}
            onOut={zoomOut}
            light={light}
            onLight={(m) => setParam('light', m === DEFAULT_LIGHT ? null : m)}
            preview={preview}
          />
          </div>
          {/* Site review, 23 Dec: on a phone the name, price and way to buy come straight after the picture; the close-ups follow them. */}
          <div className="lg:hidden max-lg:order-3"><CloseUps art={art} looks={looks} value={shownLook} onChange={chooseLook} where="row" /></div>
          {/* His words first, then the card and Mandala Codes, then the globe. */}
          <div className="max-lg:order-4 lg:mt-14" data-piece-story>
            <WordsLayer art={art} />
            <LivingWords workId={art.id} />
          </div>
          {/* Where its light is, and every place this piece lives: its card, its dream, its fire, the globe. */}
          <div className="max-lg:order-4 lg:mt-12 flex flex-col items-center gap-4" data-piece-globe-line>
            <p className="font-body text-sm text-v2-ink-muted">{place}</p>
            <PiecePlaces art={art} at="piece" className="w-full" />
          </div>
        </div>

        <div id="piece-page" className="max-lg:contents lg:col-start-3 lg:row-start-1 lg:sticky lg:top-20 lg:self-start lg:flex lg:flex-col lg:gap-8 scroll-mt-24" data-piece-side="page">
          <div className="max-lg:order-2 flex flex-col gap-8">
            <header className="v2-piece-head">
              <PieceWayfinder art={art} onOut={zoomOut} className="max-lg:hidden" />
              <h1 className="v2-title v2-piece-title">{displayTitle(art)}</h1>
              <p className="v2-data text-v2-ink-muted mt-3">{metaLine(art)}</p>
            </header>

            {/* H14: one configurator: buy this one, or begin yours and watch the price as you choose. */}
            <Configurator art={art} size={size} chooseSize={chooseSize} originals={originals} loaded={loaded} wall={light === 'day' ? 'day' : 'evening'} onCustomCm={setCustomCm} />
          </div>

          <div className="max-lg:order-6">
            <DetailsLayer art={art} size={size} />
          </div>
        </div>

        {/* On the left: how it is made, and the close-ups under it. */}
        <div className="max-lg:order-5 lg:col-start-1 lg:row-start-1 lg:sticky lg:top-20 lg:self-start flex flex-col gap-6" data-piece-side="talk">
          <MakingDoor art={art} />
          {takenApart && <Link to="/making#assembling" className="v2-link font-body text-sm">See its layers come together</Link>}
          <div className="max-lg:hidden"><CloseUps art={art} looks={looks} value={shownLook} onChange={chooseLook} where="rail" /><OnYourWall size={size} art={art} customCm={customCm} mood={light === 'day' ? 'day' : 'evening'} className="mt-6" /></div>
        </div>
      </div>

      {/* P25: the mandala follows the page down, behind the words, and brightens over the map. */}
      <PieceFollower art={art} stageRef={stageRef} place={place} />

      <AtlasReveal work={{ id: art.id, title: displayTitle(art) }} related={related} />

      <div data-reveal><GridIntro art={art} /></div>

      <div data-reveal><ClaimOrBuy workId={art.id} title={displayTitle(art)} base={piecePath(art)} /></div>

      <div className="max-w-7xl mx-auto px-5 md:px-8 pb-10" data-reveal>
        <Link to={(location.state as { from?: string } | null)?.from ?? '/creations?view=all'} className="v2-link v2-hit font-body">Back to All works</Link>
      </div>
      <GlobeFoot work={{ id: art.id, title: displayTitle(art) }} />
    </article>
  );
};

export default PiecePage;
