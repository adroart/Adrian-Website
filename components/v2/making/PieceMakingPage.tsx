import React, { useEffect } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { CHAPTERS, makingFor, makingPath, type MakingElement } from '../../../data/v2/making';
import { takeApartFor } from '../../../data/v2/takeApart';
import { useMetaTags } from '../../../hooks/useMetaTags';
import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';
import { isLegacyPieceParam, piecePath, pieceSlug, resolvePiece } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import NotFound from '../../NotFound';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';
import Dissection from '../piece/dissection/Dissection';
import { Hung } from '../piece/MakingSteps';
import { altFor, displayTitle } from '../workDisplay';
import ChapterFilm from './ChapterFilm';
import PieceColours from './PieceColours';
import PieceSketch from './PieceSketch';

/**
 * How one piece is made, as its own page (ruling P25: "should actually be a
 * page that opens up that depicts the different elements of the art"). It
 * opens from the left of the piece page and walks the same steps in the same
 * order (makingFor, P27). Every picture is real (P26): this piece's own
 * photograph (with its drawing around it, its colours, a close detail, hung on
 * a wall) and chapters of the studio film, labelled as the studio at work and
 * not this piece. The take-apart appears only on the piece that has one
 * (Creation Unfolding, P16). The piece's story is not repeated here: it is
 * words, under the art, on the piece page (P24).
 */
const PieceMakingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const art = resolvePiece(FULL_ARCHIVE, id);

  useMetaTags({
    title: art ? `How ${displayTitle(art)} is made` : undefined,
    description: art
      ? `How ${displayTitle(art)} by Adrian Rasmussen is made by hand in the studio in Bali, from the sketch to the finished piece.`
      : undefined,
  });

  // Arriving on a step (#painting) from the left of the piece lands on it.
  useEffect(() => {
    const key = location.hash.slice(1);
    const el = key ? document.getElementById(key) : null;
    if (el) el.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
  }, [art?.id, location.hash]);

  if (!art) return <NotFound />;
  if (isLegacyPieceParam(art, id)) return <Navigate to={`${makingPath(piecePath(art))}${location.hash}`} replace />;

  const steps = makingFor(art);
  const home = piecePath(art);
  const more = art.images.filter((p) => p && p !== art.coverImage);

  return (
    <article data-v2="piece-making" className="v2-clip-x">
      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-8 md:pt-12 pb-16 flex flex-col gap-12 md:gap-16">
        <header className="flex flex-col gap-4">
          <Link to={home} className="v2-link font-body text-sm self-start" data-back-to-piece>Back to {displayTitle(art)}</Link>
          <p className="v2-caps text-sm text-v2-brass">How it is made</p>
          <h1 className="v2-title">{displayTitle(art)}</h1>
          {art.material && <p className="v2-data text-v2-ink-muted">{art.material.split(',').map((m) => m.trim()).join(' · ')}</p>}
          <nav aria-label="The steps" className="flex flex-wrap gap-x-6 gap-y-2 border-t border-v2-line pt-4 mt-2">
            {steps.map((s, i) => (
              <a key={s.key} href={`#${s.key}`} className="v2-link font-body text-sm">{i + 1} · {s.name}</a>
            ))}
          </nav>
        </header>

        <ol className="flex flex-col gap-16 md:gap-24">
          {steps.map((s, i) => (
            <li key={s.key} id={s.key} data-element={s.key} className="scroll-mt-24 flex flex-col gap-6 md:grid md:grid-cols-12 md:gap-12 md:items-start border-t border-v2-line pt-8">
              <div className="md:col-span-4 flex flex-col gap-4 md:sticky md:top-24">
                <p className="v2-caps text-sm text-v2-brass">{i + 1} of {steps.length}</p>
                <h2 className="v2-heading">{s.name}</h2>
                <p className="font-display text-2xl leading-snug text-v2-title" data-element-line>{s.line}</p>
                {s.material && <p className="v2-data text-v2-ink-muted" data-element-material>In this piece · {s.material}</p>}
              </div>
              <div className="md:col-span-8 flex flex-col gap-6">
                <ElementPictures step={s} art={art} />
              </div>
            </li>
          ))}
        </ol>

        {more.length > 0 && (
          <section aria-labelledby="more-heading" className="flex flex-col gap-4 border-t border-v2-line pt-8">
            <h2 id="more-heading" className="v2-heading">More photographs of this piece</h2>
            <ul className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-6">
              {more.map((p) => (
                <li key={p}><ArtImage publicId={p} alt={altFor(art)} variant="tile" className="w-full object-contain" /></li>
              ))}
            </ul>
          </section>
        )}

        <footer className="flex flex-wrap gap-x-8 gap-y-3 border-t border-v2-line pt-6">
          <Link to={home} className="v2-link font-body">Back to {displayTitle(art)}</Link>
          <Link to="/making" className="v2-link font-body">See the studio at work</Link>
        </footer>
      </div>
      <GlobeFoot work={{ id: art.id, title: displayTitle(art) }} />
    </article>
  );
};

const Film: React.FC<{ film: (typeof CHAPTERS)[keyof typeof CHAPTERS] }> = ({ film }) => (
  <figure className="flex flex-col gap-2">
    <ChapterFilm film={film} className="w-full aspect-[4/3] object-cover bg-v2-raised" />
    <figcaption><HonestLabel kind="photograph">Film · {film.label}</HonestLabel></figcaption>
  </figure>
);

/** The pictures for one step: what is real for it, for this piece. */
const ElementPictures: React.FC<{ step: MakingElement; art: Artwork }> = ({ step, art }) => {
  const title = displayTitle(art);
  const apart = takeApartFor(art.id);
  switch (step.key) {
    case 'sketch':
      return (
        <figure className="flex flex-col gap-2">
          <PieceSketch art={art} className="relative w-full aspect-square md:aspect-[4/3]" />
          <figcaption><HonestLabel kind="photograph">{title}, finished, with the lines of a drawing laid out around it by the page</HonestLabel></figcaption>
        </figure>
      );
    case 'cutting':
    case 'engraving':
      return (
        <>
          {step.film && <Film film={step.film} />}
          {apart && (
            <div className="flex flex-col gap-3" data-element-apart>
              <Dissection set={apart} title={title} />
            </div>
          )}
        </>
      );
    case 'painting':
      return (
        <>
          {step.film && <Film film={step.film} />}
          <PieceColours publicId={art.coverImage} />
        </>
      );
    case 'gluing':
      return (
        <>
          {step.film && <Film film={step.film} />}
          {step.crystals && <Film film={CHAPTERS.crystals} />}
          <figure className="flex flex-col gap-2">
            <div
              role="img"
              aria-label={`${title}, the centre of the photograph, close`}
              className="v2-detail w-full aspect-[16/9]"
              style={{ backgroundImage: `url("${img(art.coverImage, { w: 1600 })}")`, backgroundPosition: '50% 50%' }}
            />
            <figcaption><HonestLabel kind="photograph">{title} · the centre, close</HonestLabel></figcaption>
          </figure>
        </>
      );
    case 'wall':
      return (
        <figure className="flex flex-col gap-3">
          <div className="relative w-full aspect-[4/3] overflow-hidden"><Hung art={art} /></div>
          <figcaption><Link to={`/room/${pieceSlug(art)}`} className="v2-link font-body text-sm">See it on your wall</Link></figcaption>
        </figure>
      );
    default:
      return (
        <figure className="flex flex-col gap-2">
          <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="gallery" className="w-full object-contain" />
          <figcaption><HonestLabel kind="photograph">{title} · finished</HonestLabel></figcaption>
        </figure>
      );
  }
};

export default PieceMakingPage;
