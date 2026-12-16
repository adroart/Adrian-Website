import React, { useEffect } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { CHAPTERS, LAST_PIECE_KEY, makingPath, type MakingElement } from '../../../data/v2/making';
import { takeApartFor } from '../../../data/v2/takeApart';
import { useMetaTags } from '../../../hooks/useMetaTags';
import type { Artwork } from '../../../types';
import { isLegacyPieceParam, piecePath, pieceSlug, resolvePiece } from '../../../utils/pieceSlug';
import NotFound from '../../NotFound';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';
import Dissection from '../piece/dissection/Dissection';
import { displayTitle } from '../workDisplay';
import ChapterFilm from './ChapterFilm';
import MakingScroll from './MakingScroll';
import PieceColours from './PieceColours';

/**
 * How one piece is made, as its own page (rulings P25, P29). It is the same
 * scroll as the studio's making page, on this piece: its own outline drawn and
 * coming into form beside one roll of footage per step. The way back to the
 * piece stays in view the whole way down. Under a step sits what only this
 * piece has: its colours, its crystals, its take-apart (Creation Unfolding
 * only, P16), the way into a room. The piece's story is not repeated here.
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

  useEffect(() => {
    if (!art) return;
    // The studio's making page shows the piece the visitor last opened here.
    try { window.sessionStorage.setItem(LAST_PIECE_KEY, art.id); } catch { /* private mode */ }
    const key = location.hash.slice(1);
    const el = key ? document.getElementById(key) : null;
    if (el) el.scrollIntoView({ block: 'center' });
    else window.scrollTo(0, 0);
  }, [art, location.hash]);

  if (!art) return <NotFound />;
  if (isLegacyPieceParam(art, id)) return <Navigate to={`${makingPath(piecePath(art))}${location.hash}`} replace />;

  const home = piecePath(art);

  return (
    <article data-v2="piece-making">
      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-8 md:pt-10 pb-16 flex flex-col gap-8">
        <header className="flex flex-col gap-3">
          <p className="v2-caps text-sm text-v2-brass">How it is made</p>
          <h1 className="v2-title">{displayTitle(art)}</h1>
          {art.material && <p className="v2-data text-v2-ink-muted">{art.material.split(',').map((m) => m.trim()).join(' · ')}</p>}
        </header>
        <MakingScroll
          art={art}
          back={<Link to={home} className="v2-link font-body text-sm" data-back-to-piece>Back to {displayTitle(art)}</Link>}
          extra={(step) => <PieceExtra step={step} art={art} />}
        />
        <footer className="flex flex-wrap gap-x-8 gap-y-3 border-t border-v2-line pt-6">
          <Link to={home} className="v2-link font-body">Back to {displayTitle(art)}</Link>
          <Link to="/making" className="v2-link font-body">See the studio at work</Link>
        </footer>
      </div>
      <GlobeFoot work={{ id: art.id, title: displayTitle(art) }} />
    </article>
  );
};

/** What only this piece adds to a step. */
export const PieceExtra: React.FC<{ step: MakingElement; art: Artwork }> = ({ step, art }) => {
  const apart = takeApartFor(art.id);
  switch (step.key) {
    case 'cutting':
      return apart ? <div className="flex flex-col gap-3" data-element-apart><Dissection set={apart} title={displayTitle(art)} /></div> : null;
    case 'painting':
      return <PieceColours publicId={art.coverImage} />;
    case 'gluing':
      return step.crystals ? (
        <figure className="flex flex-col gap-2">
          <ChapterFilm film={CHAPTERS.crystals} className="w-full aspect-[4/3] object-cover bg-v2-raised" />
          <figcaption><HonestLabel kind="photograph">Film · {CHAPTERS.crystals.label}</HonestLabel></figcaption>
        </figure>
      ) : null;
    case 'wall':
      return <Link to={`/room/${pieceSlug(art)}`} className="v2-link font-body text-sm self-start" data-to-room>See it on your wall</Link>;
    default:
      return null;
  }
};

export default PieceMakingPage;
