import React, { useCallback, useEffect, useRef } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { experienceFor, physicalFor } from '../../../data/v2/experience';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { img } from '../../../utils/media';
import { ONE_SIZE } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import { ulMetaDescription, ulMetaTitle } from '../../../utils/universalLanguage';
import NotFound from '../../NotFound';
import GlobeFoot from '../foundation/GlobeFoot';
import { isPreview } from '../foundation/isPreview';
import { displayTitle, metaLine } from '../workDisplay';
import CardDoor from './CardDoor';
import DetailsLayer from './DetailsLayer';
import { DEFAULT_LIGHT, parseLight, type LightMode } from './light/lightModes';
import StoryLayer from './StoryLayer';
import { usePieceFromParams, useSelectedSize } from './usePiece';
import { parseView, viewWords } from './views';
import WorkLayer from './WorkLayer';
import AtlasReveal, { type RelatedPiece } from './AtlasReveal';
import { relatedFor } from './related';
import ClaimOrBuy from './ClaimOrBuy';
import GridIntro from './GridIntro';
import PieceFollower from './PieceFollower';
import { placeWords } from './PieceOnGlobe';
import { useGlobeLights } from '../foundation/globe/GlobeCanvas';
import MakingDoor from './MakingDoor';
import PieceWayfinder from './PieceWayfinder';
import Configurator from '../buy/Configurator';
import { usePinchOut, usePullBackOut, useZoomOut } from './ZoomOut';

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
  usePinchOut(workCol, zoomOut);
  // At the head of the page, scrolling up again pulls back out to the canvas.
  usePullBackOut(zoomOut);
  const globe = useGlobeLights(art ? { id: art.id, title: displayTitle(art) } : undefined);
  const here = globe.lights[globe.focus];
  const place = !here || here.kind === 'studio' ? 'At the studio in Bali' : here.kind === 'venue' ? placeWords(here.kind, here.label) : `In ${here.label}`;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [art?.id]);

  const isUL = art?.series === 'Universal Language';
  useMetaTags({
    title: art ? (isUL ? ulMetaTitle(art) : displayTitle(art)) : undefined,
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
  const view = parseView(params.get('view'), viewWords(exp, preview));
  const story = (art.longDescription || art.description || '').split(/\n{2,}/).filter(Boolean);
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
    <article data-v2="piece" data-experience={exp ? 'hero' : 'photo'} className="v2-clip-x v2-follows">
      {/*
        Ruling P23 (Adrian, 16 December 2026, Metamorphosis look A): the piece
        in the middle, bigger, on a smaller planet; the talk around the work on
        the left (P24: how it is made, sketch to wall; its story sits under the art); the working page on
        the right (sizes, price, the way to buy, where it is). On a phone it is
        one column: the work, the page, then the talk.
      */}
      <div ref={stageRef} className="max-w-[100rem] mx-auto px-5 md:px-8 pt-8 md:pt-12 pb-16 flex flex-col gap-12 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] lg:gap-10 xl:gap-14" data-piece-stage>
        {/* H14: on a phone the order is the work, the way to have it, then the story and how it is made (the centre column lets its children take their own place). */}
        <div ref={workCol} className="max-lg:contents lg:col-start-2 lg:row-start-1 lg:sticky lg:top-20 lg:self-start" data-piece-centre>
          <div className="max-lg:order-1">
          {/* R21 (Adrian 12:26): the way back out is in sight on a phone too, as the line just above the art, never over it. */}
          <PieceWayfinder art={art} onOut={zoomOut} keys={false} className="lg:hidden mb-3" where="phone" />
          <WorkLayer
            art={art}
            heightCm={physical?.heightCm ?? null}
            exp={exp}
            view={view}
            onView={(v) => setParam('view', v === 'front' ? null : v)}
            light={light}
            onLight={(m) => setParam('light', m === DEFAULT_LIGHT ? null : m)}
            preview={preview}
          />
          </div>
          {/* P24: under the art is its story, not the globe. */}
          {/* P25: under the art, the story in words: its own description, then its longer story. */}
          <div className="max-lg:order-3 lg:mt-10 flex flex-col gap-6" data-piece-story>
            {story.length > 0 && (
              <section aria-label="About this work" className="space-y-4 font-body text-base leading-prose text-v2-ink-muted max-w-[62ch] mx-auto" data-piece-description>
                {story.map((p, i) => <p key={i}>{p}</p>)}
              </section>
            )}
            <StoryLayer art={art} />
          </div>
        </div>

        <div id="piece-page" className="max-lg:order-2 lg:col-start-3 lg:row-start-1 flex flex-col gap-12 scroll-mt-24" data-piece-side="page">
          <header className="v2-piece-head">
            <PieceWayfinder art={art} onOut={zoomOut} className="max-lg:hidden" />
            <h1 className="v2-title v2-piece-title">{displayTitle(art)}</h1>
            <p className="v2-data text-v2-ink-muted mt-3">{metaLine(art)}</p>
            <CardDoor art={art} className="mt-3" />
          </header>

          {/* H14: one configurator: buy this one, or begin yours and watch the price as you choose. */}
          <Configurator art={art} size={size} chooseSize={chooseSize} originals={originals} loaded={loaded} />

          <DetailsLayer art={art} size={size} sizes={sizes} originals={originals} loaded={loaded} />
        </div>

        {/* H14: on the left, one door to how it is made, its own page. */}
        <div className="max-lg:order-4 lg:col-start-1 lg:row-start-1 lg:sticky lg:top-20 lg:self-start flex flex-col gap-12" data-piece-side="talk">
          <MakingDoor art={art} />
        </div>
      </div>

      {/* P25: the mandala follows the page down, behind the words, and brightens over the map. */}
      <PieceFollower art={art} stageRef={stageRef} place={place} />

      <AtlasReveal work={{ id: art.id, title: displayTitle(art) }} related={related} />

      <GridIntro workId={art.id} />


      <ClaimOrBuy workId={art.id} title={displayTitle(art)} />

      <div className="max-w-7xl mx-auto px-5 md:px-8 pb-10">
        <Link to={(location.state as { from?: string } | null)?.from ?? '/creations?view=all'} className="v2-link font-body">Back to All works</Link>
      </div>
      <GlobeFoot work={{ id: art.id, title: displayTitle(art) }} />
    </article>
  );
};

export default PiecePage;
