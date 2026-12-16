import React, { useCallback, useEffect, useRef } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { experienceFor, physicalFor } from '../../../data/v2/experience';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { img } from '../../../utils/media';
import { hasAvailableOriginal, ONE_SIZE } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import { ulMetaDescription, ulMetaTitle } from '../../../utils/universalLanguage';
import ArtImage from '../../ArtImage';
import NotFound from '../../NotFound';
import DoorInvite from '../door/DoorInvite';
import GlobeFoot from '../foundation/GlobeFoot';
import { isPreview } from '../foundation/isPreview';
import { altFor, displayTitle, metaLine } from '../workDisplay';
import CardDoor from './CardDoor';
import DetailsLayer from './DetailsLayer';
import { pieceFacts } from './pieceFacts';
import { DEFAULT_LIGHT, parseLight, type LightMode } from './light/lightModes';
import SizeCompare from './SizeCompare';
import StoryLayer from './StoryLayer';
import { usePieceFromParams, useSelectedSize } from './usePiece';
import { parseView, viewWords } from './views';
import WorkLayer from './WorkLayer';
import AtlasReveal from './AtlasReveal';
import MadeByHand from './MadeByHand';
import PieceWayfinder from './PieceWayfinder';
import TwoPaths from './TwoPaths';
import { usePinchOut, useZoomOut } from './ZoomOut';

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
  const { size, sizes, choices, chooseSize } = useSelectedSize(art, loaded ? originals : null);
  const preview = isPreview();
  const workCol = useRef<HTMLDivElement>(null);
  const zoomOutTo = useZoomOut(art?.id ?? '');
  const zoomOut = useCallback(() => zoomOutTo(), [zoomOutTo]);
  usePinchOut(workCol, zoomOut);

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
  const facts = pieceFacts(art, size, originals, loaded);
  const view = parseView(params.get('view'), viewWords(exp, preview));
  const story = (art.longDescription || art.description || '').split(/\n{2,}/).filter(Boolean);
  const family = FULL_ARCHIVE
    .filter((a) => a.id !== art.id && a.coverImage && a.series && a.series === art.series)
    .sort((a, b) => Number(hasAvailableOriginal(b.id, originals)) - Number(hasAvailableOriginal(a.id, originals)))
    .slice(0, 3);

  return (
    <article data-v2="piece" data-experience={exp ? 'hero' : 'photo'} className="v2-clip-x">
      {/*
        Ruling P23 (Adrian, 16 December 2026, Metamorphosis look A): the piece
        in the middle, bigger, on a smaller planet; the talk around the work on
        the left (its story, and that it is made by hand); the working page on
        the right (sizes, price, the way to buy, where it is). On a phone it is
        one column: the work, the page, then the talk.
      */}
      <div className="max-w-[100rem] mx-auto px-5 md:px-8 pt-8 md:pt-12 pb-16 flex flex-col gap-12 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] lg:gap-10 xl:gap-14" data-piece-stage>
        <div ref={workCol} className="lg:col-start-2 lg:row-start-1 lg:sticky lg:top-20 lg:self-start" data-piece-centre>
          <PieceWayfinder art={art} onOut={zoomOut} />
          <WorkLayer
            art={art}
            heightCm={physical?.heightCm ?? null}
            exp={exp}
            view={view}
            onView={(v) => setParam('view', v === 'front' ? null : v)}
            light={light}
            onLight={(m) => setParam('light', m === DEFAULT_LIGHT ? null : m)}
            preview={preview}
            facts={{ sizeLabel: facts.sizeLabel, statusLabel: facts.status.label, price: facts.price ?? null }}
          />
          {/* What the world under the piece is (P20: "I don't know what relation this has to the globe"). One line, no more. */}
          <p className="v2-data v2-data-small text-v2-ink-muted mt-3 text-center" data-piece-globe-line>
            Its light on the Atlas · touch the world to travel
          </p>
        </div>

        <div className="lg:col-start-3 lg:row-start-1 flex flex-col gap-12" data-piece-side="page">
          <header>
            <h1 className="v2-title">{displayTitle(art)}</h1>
            <p className="v2-data text-v2-ink-muted mt-3">{metaLine(art)}</p>
            <CardDoor art={art} className="mt-3" />
          </header>

          {sizes.length > 1 && (
            <TwoPaths art={art} choices={choices} size={size} chooseSize={chooseSize} originals={originals} loaded={loaded} />
          )}

          <DetailsLayer art={art} size={size} sizes={sizes} chooseSize={chooseSize} originals={originals} loaded={loaded} sizePicker={sizes.length <= 1} />
        </div>

        <div className="lg:col-start-1 lg:row-start-1 flex flex-col gap-12" data-piece-side="talk">
          <StoryLayer art={art} />
          <MadeByHand />
        </div>
      </div>

      {(physical || story.length > 0) && (
        <div className="max-w-7xl mx-auto px-5 md:px-8 pb-16 flex flex-col gap-12 md:grid md:grid-cols-2 md:gap-12">
          {physical && (
            <section aria-labelledby="size-heading" className="flex flex-col gap-4">
              <h2 id="size-heading" className="v2-heading">The size</h2>
              <SizeCompare widthCm={physical.widthCm} heightCm={physical.heightCm} measured={physical.measured} />
            </section>
          )}
          {story.length > 0 && (
            <section aria-label="About this work" className="space-y-4 font-body text-base leading-prose text-v2-ink-muted max-w-[62ch]">
              {story.map((p, i) => <p key={i}>{p}</p>)}
            </section>
          )}
        </div>
      )}

      <AtlasReveal work={{ id: art.id, title: displayTitle(art) }} />

      {family.length > 0 && (
        <section className="max-w-7xl mx-auto px-5 md:px-8 pb-16" aria-labelledby="family-heading">
          <h2 id="family-heading" className="v2-heading mb-6">More from this family</h2>
          <ul className="grid grid-cols-3 gap-4 md:gap-10">
            {family.map((a) => (
              <li key={a.id}>
                <Link to={piecePath(a)} className="block group">
                  <ArtImage publicId={a.coverImage} alt={altFor(a)} variant="tile" className="object-contain" />
                  <span className="block font-body text-sm text-v2-ink mt-2 group-hover:underline underline-offset-4">{displayTitle(a)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="max-w-7xl mx-auto px-5 md:px-8 pb-10">
        <Link to={(location.state as { from?: string } | null)?.from ?? '/creations?view=all'} className="v2-link font-body">Back to All works</Link>
        <DoorInvite workId={art.id} className="mt-6" />
      </div>
      <GlobeFoot work={{ id: art.id, title: displayTitle(art) }} />
    </article>
  );
};

export default PiecePage;
