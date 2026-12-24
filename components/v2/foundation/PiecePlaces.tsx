import React from 'react';
import { Link, useLocation } from 'react-router-dom';

import { cutoutAt } from '../../../data/v2/cutouts';
import { publicVenueFor } from '../../../data/v2/globe/venues';
import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';
import { cardUrl, currentReading } from '../../../utils/reading';
import { companionCardUrl, ulCardNumber } from '../../../utils/universalLanguage';
import { displayTitle } from '../workDisplay';
import HexagramMark from './HexagramMark';

/*
 * One piece, and every place it lives: the piece, its card, its dream, its fire
 * and its light on the globe, on one line (Adrian, 24 December 2026: "I'm
 * trying to integrate the dream system and the fire and all this together").
 * The same five stand in the same order in each of those places, and each
 * carries this piece, so nobody has to find it twice (canon/journeys.md).
 * Words are the names of the places and nothing more.
 */
export type PiecePlace = 'piece' | 'card' | 'dream' | 'fire' | 'globe';

const SMALL = 96;

export type PlaceStop = { place: PiecePlace; word: string; to: string; away?: boolean };

/** Where each place is for this piece. A work outside the 64 has no card. */
export function placesOf(
  art: Pick<Artwork, 'id' | 'title' | 'series' | 'coverImage'>,
  { lightKey = art.id, bookKey = publicVenueFor(art.id) ? art.id : null, reading = null }: { lightKey?: string; bookKey?: string | null; reading?: number | null } = {},
): PlaceStop[] {
  const light = encodeURIComponent(lightKey);
  const card = companionCardUrl(art) ? ulCardNumber(art.coverImage) : null;
  return [
    { place: 'piece', word: 'Piece', to: piecePath(art) },
    ...(card !== null ? [{ place: 'card' as const, word: reading === card ? 'Reading' : 'Card', to: cardUrl(card), away: true }] : []),
    { place: 'dream', word: 'Dream', to: `/atlas?light=${light}` },
    // A book that can be read opens over the globe; for any other piece, how its fire is fed (G63, G69).
    { place: 'fire', word: 'Fire', to: bookKey ? `/atlas?face=planet&book=${encodeURIComponent(bookKey)}` : `/atlas?light=${light}#feeding` },
    { place: 'globe', word: 'Globe', to: `/atlas?face=planet&light=${light}` },
  ];
}

const Mark: React.FC<{ place: PiecePlace; art: Pick<Artwork, 'id' | 'coverImage'> }> = ({ place, art }) => {
  const cut = cutoutAt(art, SMALL);
  if (place === 'piece' && cut) return <img src={cut} alt="" loading="lazy" />;
  if (place === 'card') return <HexagramMark card={ulCardNumber(art.coverImage) ?? 0} />;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {place === 'piece' && <path d="M12 3.5 20.5 12 12 20.5 3.5 12Z" />}
      {/* a light held inside the piece */}
      {place === 'dream' && <><circle cx="12" cy="12" r="8.5" /><circle className="v2-places-heart" cx="12" cy="12" r="2.4" /></>}
      {place === 'fire' && <path d="M12 3.2c.6 3.6 5.4 5.6 5.4 10.6a5.4 5.4 0 0 1-10.8 0c0-2.4 1.3-3.7 2.3-5.2.5 1.3 1 1.9 1.8 2.3C11.3 8.5 10.9 5.9 12 3.2Z" />}
      {place === 'globe' && <><circle cx="12" cy="12" r="8.5" /><ellipse cx="12" cy="12" rx="3.6" ry="8.5" /><path d="M3.5 12h17" /></>}
    </svg>
  );
};

const PiecePlaces: React.FC<{
  art: Pick<Artwork, 'id' | 'title' | 'series' | 'coverImage'>;
  /** the place this is */
  at: PiecePlace;
  /** the original being looked at, when it is one of several (a dream board card's key) */
  lightKey?: string;
  /** the guest book its fire opens, when one can be read */
  bookKey?: string | null;
  className?: string;
}> = ({ art, at, lightKey, bookKey, className = '' }) => {
  const { search } = useLocation();
  const stops = placesOf(art, { lightKey, reading: currentReading(search), ...(bookKey ? { bookKey } : {}) });
  return (
    <nav aria-label={displayTitle(art as Artwork)} className={`v2-places ${className}`} data-piece-places={art.id}>
      <ol>
        {stops.map((stop) => {
          const inside = <><span className="v2-places-mark"><Mark place={stop.place} art={art} /></span><span className="v2-places-word">{stop.word}</span></>;
          return (
            <li key={stop.place} data-stop={stop.place}>
              {stop.place === at
                ? <span className="v2-places-stop" aria-current="true">{inside}</span>
                : stop.away
                  ? <a className="v2-places-stop" href={stop.to}>{inside}<span className="sr-only"> on Mandala Codes</span></a>
                  : <Link className="v2-places-stop" to={stop.to}>{inside}</Link>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default PiecePlaces;
