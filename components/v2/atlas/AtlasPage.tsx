import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { ATLAS_LINES } from '../../../data/v2/openingWords';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { piecePath } from '../../../utils/pieceSlug';
import { pieceOfCard, readingIn } from '../../../utils/reading';
import GlobeCanvas, { useGlobeLights, type AtlasHere, type GlobeHandle } from '../foundation/globe/GlobeCanvas';
import DoorInvite from '../door/DoorInvite';
import Placeholder from '../foundation/Placeholder';
import { placementSentence, useAtlasField, type Placement } from '../foundation/useAtlasField';
import { WORKS_VIEWS } from '../collection/filters';
import TextSwitch from '../foundation/TextSwitch';
import AtlasBook, { bookKeyOf, useGuestBooks } from './AtlasBook';
import Arrivals, { useArrivals } from './Arrivals';
import DreamBoard from './DreamBoard';
import FeedYourPiece from './FeedYourPiece';
import HerePanel from './HerePanel';
import { useDreamBoard } from './useDreamBoard';
import { publicVenueFor } from '../../../data/v2/globe/venues';
import type { BoardCard } from '../../../utils/dreamBoard';

/**
 * The Atlas (spaces.md section 9): the same globe as every page foot, turning,
 * with the brass grid lines joining every light, and the same data as a plain
 * list by city. A light
 * appears only where a caretaker placed a work, at city level, from /api/atlas.
 * The studio in Bali is one ember. A light never means for sale.
 *
 * Below the globe, the dream board (canon/rulings.md G32: "Getting to see all
 * the dreams from a wall and the art pieces is not just the experience of the
 * earth floating around."), built after Adrian's own board on Mandala Codes.
 * Opening a piece grows its record in place, and the globe turns to that work.
 *
 * H14 (Adrian, 16 December 2026, picked the trial's Atlas): the planet and the
 * dreams are one place, and the globe never reloads between them. On a wide
 * screen the Dreams face holds the globe on the left with the board beside
 * it; the Planet face lets the globe take the room, with Closer, Further and
 * Whole planet, and what is here beside it. Zooming in or "The whole planet"
 * opens the Planet face; touching a light or "Dreams" slides the board back.
 * The face is in the URL (?face=planet). Lights only, never art on the globe
 * (A34). On a phone the two stack.
 */
const AtlasPage: React.FC = () => {
  const { placements, loaded } = useAtlasField();
  const sentence = placementSentence(placements);

  useMetaTags({
    title: 'The Atlas',
    description: 'Where the works of Adrian Rasmussen live: a globe with one light for each placed work, at city level, and the studio in Bali.',
  });

  const navigate = useNavigate();
  const location = useLocation();
  const globe = useGlobeLights();
  const board = useDreamBoard();
  const opened = board.openKey ? board.cards.find((c) => c.key === board.openKey) : undefined;
  // A dream sent to the globe without opening its record (Adrian, 16 December:
  // "The planet needs to link into the dreams effortlessly and back and forth").
  const [sent, setSent] = useState<BoardCard | null>(null);
  const shown = opened ?? sent ?? undefined;
  // The piece being read or pointed at on the board: the globe turns to it
  // without opening anything (round 8 trial, H14).
  const [hot, setHot] = useState<BoardCard | null>(null);
  const turnTo = shown ?? hot ?? undefined;
  const focus = turnTo ? { id: turnTo.artworkId, title: turnTo.title } : undefined;
  const [here, setHere] = useState<AtlasHere | null>(null);
  const globeRef = useRef<GlobeHandle | null>(null);
  const [params, setParams] = useSearchParams();
  // Where the planet and the board stack, the numbers stand by the lights as well.
  const [narrow] = useState(() => typeof window !== 'undefined' && !window.matchMedia('(min-width: 1024px)').matches);
  const face: 'planet' | 'dreams' = params.get('face') === 'planet' ? 'planet' : 'dreams';
  const setFace = (f: 'planet' | 'dreams') =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (f === 'planet') p.set('face', 'planet');
      else p.delete('face');
      return p;
    }, { replace: true });
  const arrivals = useArrivals(board, globeRef, face === 'planet' || narrow);
  // Zoomed in on a place, the planet takes the room to say what is here.
  useEffect(() => {
    if (here && face === 'dreams' && window.matchMedia('(min-width: 1024px)').matches) setFace('planet');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here]);
  // The opening's "Read the dreams" (R29) lands on the board itself, on a phone too, where it sits below the globe.
  useEffect(() => {
    if (window.location.hash !== '#dreams') return undefined;
    const t = window.setTimeout(() => document.querySelector('[data-v2="dream-board"]')?.scrollIntoView({ block: 'start' }), 400);
    return () => window.clearTimeout(t);
  }, []);
  const openOnBoard = (key: string) => {
    // One change of address: two in a row would each start from the old one, and the first would be lost.
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      p.delete('face');
      p.set('light', key);
      return p;
    }, { preventScrollReset: true });
    document.querySelector('[data-v2="dream-board"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  // A piece's guest book opens over the globe (Adrian, 14:27 UTC 23 December 2026), and
  // lives in the address, so it can be shared and the back button closes it.
  const books = useGuestBooks();
  const book = params.get('book');
  const setBook = (key: string | null) =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (key) p.set('book', key);
      else p.delete('book');
      return p;
    }, { replace: !key, preventScrollReset: true });
  const bookCard = book ? board.cards.find((c) => bookKeyOf(c) === book) : undefined;
  const bookArt = bookCard ? FULL_ARCHIVE.find((a) => a.id === bookCard.artworkId) : undefined;
  // Arriving from a card's reading with no piece named: open on the piece that card is.
  const from = readingIn(location.search);
  useEffect(() => {
    const art = from !== null && !params.has('light') && !params.has('book') ? pieceOfCard(from) : null;
    if (art) setParams((prev) => { const p = new URLSearchParams(prev); p.set('light', art.id); return p; }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from]);
  // "Fire" on a piece with no book to read yet leads to how a fire is fed, below the board.
  useEffect(() => {
    if (location.hash !== '#feeding') return undefined;
    const t = window.setTimeout(() => document.getElementById('feeding')?.scrollIntoView({ block: 'start' }), 400);
    return () => window.clearTimeout(t);
  }, [location.hash, location.key]);
  // "Globe" on a piece's thread: the planet, turned to this piece's light, which stays named when its record closes.
  const openedKey = opened?.key;
  useEffect(() => {
    if (!opened || face !== 'planet') return;
    setSent(opened);
    document.getElementById('atlas-globe')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedKey, face]);
  // And back: from the light on the globe to its words on the board.
  const backToWords = (card: BoardCard) => {
    setFace('dreams');
    const entry = document.querySelector(`[data-dream-entry="${CSS.escape(card.key)}"]`);
    if (entry && !opened) {
      entry.scrollIntoView({ behavior: 'smooth', block: 'center' });
      (entry.querySelector('button') as HTMLButtonElement | null)?.focus({ preventScroll: true });
    } else {
      openOnBoard(card.key);
    }
  };

  const byCity = new Map<string, Placement[]>();
  for (const p of placements ?? []) {
    const key = `${p.city}, ${p.country}`;
    byCity.set(key, [...(byCity.get(key) ?? []), p]);
  }
  const cities = [...byCity.entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <div data-v2="atlas">
      <div className="v2-world" data-face={face} data-atlas-face={face}>
      {/* The globe is the page (Adrian, 16 December 2026: "too much text... it
          should be more visually impacted"). One small tag card in the corner,
          like a work's label; the places list folds away until asked for. */}
      <section id="atlas-globe" className="v2-atlas-stage" aria-labelledby="atlas-title" data-atlas-turned={focus?.id}>
        {/* Touch a light to open its work on the board below (journeys J5). */}
        <GlobeCanvas
          ref={globeRef}
          mode="atlas"
          className="v2-atlas-globe"
          work={focus}
          onPickWork={(id) => {
            const cards = board.cards.filter((c) => c.artworkId === id);
            // A light whose guests left words opens its guest book; any other opens its record.
            const written = cards.find((c) => books.has(bookKeyOf(c)));
            if (written) setBook(bookKeyOf(written));
            else if (cards[0]) openOnBoard(cards[0].key);
          }}
          onPickLight={(key) => { setFace('planet'); arrivals.choose(key); }}
          arrangement={arrivals.arrangement}
          onHere={setHere}
          zoomWords={false}
        />
        {/* Zoomed in, what is here and how it joins the dreams (ruling A21). */}
        {here && !arrivals.chosen && <HerePanel here={here} cards={board.cards} onOpen={openOnBoard} onWider={() => globeRef.current?.zoomBy(1 / 3)} hasBook={books.has} onBook={setBook} />}
        {/* The trial's controls (H14): plain words, each plainly a button. */}
        <div className="v2-world-ctl" role="group" aria-label="The planet">
          <button type="button" className="v2-word text-xs" data-ctl="zoom" onClick={() => globeRef.current?.zoomBy(1.9)} data-globe-closer>Closer</button>
          <button type="button" className="v2-word text-xs" data-ctl="zoom" onClick={() => globeRef.current?.zoomBy(1 / 1.9)} data-globe-further>Further</button>
          <button type="button" className="v2-word text-xs" data-ctl="zoom" onClick={() => globeRef.current?.home()} data-globe-home>Whole planet</button>
          {face === 'planet'
            ? <button type="button" className="v2-word text-xs" data-ctl="face" onClick={() => setFace('dreams')} data-face-to="dreams">Dreams</button>
            : <button type="button" className="v2-word text-xs" data-ctl="face" onClick={() => setFace('planet')} data-face-to="planet">The whole planet</button>}
        </div>
        {/* The same three words as All works: the grid and the globe are one place (journeys J4). */}
        <TextSwitch
          options={WORKS_VIEWS}
          value="globe"
          onChange={(v) => { if (v !== 'globe') navigate(`/creations?view=${v}`); }}
          label="View"
          className="v2-atlas-switch"
        />
        <div className="v2-atlas-tag" data-bare={!sentence && !shown ? '' : undefined}>
          <h1 id="atlas-title" className="v2-heading">The Atlas</h1>
          <ol className="v2-atlas-lines">{ATLAS_LINES.map((line) => <li key={line}>{line}</li>)}</ol>
          {sentence && <p className="v2-data text-v2-ink-muted mt-2">{sentence}</p>}
          {globe.sample && <span className="v2-sample-stamp mt-2" data-honest-label="placeholder">Sample lights</span>}
          {shown && (
            <p className="mt-3 border-t border-v2-line pt-3 flex flex-col gap-1" data-globe-shows={shown.key}>
              <span className="font-body text-v2-ink">{shown.title}</span>
              {shown.place && <span className="v2-data text-v2-ink-muted">{shown.place.city}, {shown.place.country}</span>}
              <button type="button" className="self-start v2-link font-body text-sm" onClick={() => backToWords(shown)}>
                {shown.dream ? 'read its dream' : 'its words'}
              </button>
            </p>
          )}
        </div>
      </section>
      <Arrivals board={board} state={arrivals} onOpen={openOnBoard} />
      {/* On a phone the tag gives its room to the globe, so the three lines stand between the globe and the dreams. */}
      <ol className="v2-atlas-lines v2-atlas-lines-phone" aria-hidden="true">{ATLAS_LINES.map((line) => <li key={line}>{line}</li>)}</ol>

      <div className="v2-world-wall" data-world-wall>
        <div className="flex flex-col gap-24">
          <DreamBoard
            board={board}
            onHot={setHot}
            hasBook={books.has}
            onBook={setBook}
            onFeed={() => document.querySelector('[data-v2="feed-your-piece"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          />
          <FeedYourPiece piece={shown ? FULL_ARCHIVE.find((a) => a.id === shown.artworkId) : undefined} />
        </div>
      </div>
      </div>

      <div className="max-w-6xl mx-auto px-5 md:px-8 py-10 flex flex-wrap items-baseline gap-x-8 gap-y-3">
        <details className="v2-atlas-places min-w-[16rem]">
          <summary className="v2-word text-xs cursor-pointer v2-places-summary">Places</summary>
          {cities.length > 0 ? (
            <ul className="mt-3 divide-y divide-v2-line border-y border-v2-line" data-city-list>
              {cities.map(([city, list]) => (
                <li key={city} className="py-3 flex flex-col gap-1">
                  <span className="v2-data text-v2-ink-muted">{city}</span>
                  {list.map((p, i) => {
                    const art = FULL_ARCHIVE.find((a) => a.id === p.artworkId);
                    return art ? (
                      <Link key={i} to={piecePath(art)} className="v2-link font-body">{p.title}</Link>
                    ) : (
                      <span key={i} className="font-body text-v2-ink">{p.title}</span>
                    );
                  })}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 font-body text-sm text-v2-ink-muted" data-city-list="empty">
              {loaded && placements === null ? 'The places could not be read right now.' : 'Only the studio is lit so far.'}
            </p>
          )}
        </details>
        <Link to="/creations?view=all&available=1" className="v2-link font-body text-sm">Available originals</Link>
        <DoorInvite />
        {/* The other window onto the same grid (journeys J3, J11). Stand-in words until Adrian writes his. */}
        <p className="v2-data text-v2-ink-muted" data-mandala-door>
          <a href={shown ? `https://mandalacodes.com/atlas?piece=${encodeURIComponent(shown.artworkId)}` : 'https://mandalacodes.com/atlas'} className="underline underline-offset-4 hover:text-v2-ink">
            The 64 as cards, and this grid seen through them · mandalacodes.com
          </a>
        </p>
      </div>
      <AtlasBook
        bookKey={bookCard ? book : null}
        art={bookArt}
        place={bookCard?.place ? `${bookCard.place.city}, ${bookCard.place.country}` : bookCard && publicVenueFor(bookCard.artworkId)?.city || null}
        onClose={() => setBook(null)}
        lightKey={bookCard?.key}
      />
      <Placeholder items={['C33']} what="Works in public venues, as their own kind of light." size="min-h-16" className="max-w-6xl mx-auto px-5 md:px-8 mb-10" />
    </div>
  );
};

export default AtlasPage;
