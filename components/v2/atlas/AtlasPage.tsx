import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { piecePath } from '../../../utils/pieceSlug';
import GlobeCanvas, { useGlobeLights, type AtlasHere, type GlobeHandle } from '../foundation/globe/GlobeCanvas';
import HonestLabel from '../foundation/HonestLabel';
import DoorInvite from '../door/DoorInvite';
import Placeholder from '../foundation/Placeholder';
import { placementSentence, useAtlasField, type Placement } from '../foundation/useAtlasField';
import { WORKS_VIEWS } from '../collection/filters';
import TextSwitch from '../foundation/TextSwitch';
import DreamBoard from './DreamBoard';
import FeedYourPiece from './FeedYourPiece';
import HerePanel from './HerePanel';
import { useDreamBoard } from './useDreamBoard';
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
 */
const AtlasPage: React.FC = () => {
  const { placements, loaded } = useAtlasField();
  const sentence = placementSentence(placements);

  useMetaTags({
    title: 'The Atlas',
    description: 'Where the works of Adrian Rasmussen live: a globe with one light for each placed work, at city level, and the studio in Bali.',
  });

  const navigate = useNavigate();
  const globe = useGlobeLights();
  const board = useDreamBoard();
  const opened = board.openKey ? board.cards.find((c) => c.key === board.openKey) : undefined;
  // A dream sent to the globe without opening its record (Adrian, 16 December:
  // "The planet needs to link into the dreams effortlessly and back and forth").
  const [sent, setSent] = useState<BoardCard | null>(null);
  const shown = opened ?? sent ?? undefined;
  const focus = shown ? { id: shown.artworkId, title: shown.title } : undefined;
  const [here, setHere] = useState<AtlasHere | null>(null);
  const globeRef = useRef<GlobeHandle | null>(null);
  const openOnBoard = (key: string) => {
    board.open(key);
    document.querySelector('[data-v2="dream-board"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const toGlobe = (card: BoardCard) => {
    setSent(card);
    document.getElementById('atlas-globe')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  // And back: from the light on the globe to its words on the board.
  const backToWords = (card: BoardCard) => {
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
      {/* The globe is the page (Adrian, 16 December 2026: "too much text... it
          should be more visually impacted"). One small tag card in the corner,
          like a work's label; the places list folds away until asked for. */}
      <section id="atlas-globe" className="v2-atlas-stage" aria-labelledby="atlas-title">
        {/* Touch a light to open its work on the board below (journeys J5). */}
        <GlobeCanvas
          ref={globeRef}
          mode="atlas"
          className="v2-atlas-globe"
          work={focus}
          onPickWork={(id) => {
            const card = board.cards.find((c) => c.artworkId === id);
            if (card) openOnBoard(card.key);
          }}
          onHere={setHere}
        />
        {/* Zoomed in, what is here and how it joins the dreams (ruling A21). */}
        {here && <HerePanel here={here} cards={board.cards} onOpen={openOnBoard} onWider={() => globeRef.current?.zoomBy(1 / 3)} />}
        {/* The same three words as All works: the grid and the globe are one place (journeys J4). */}
        <TextSwitch
          options={WORKS_VIEWS}
          value="globe"
          onChange={(v) => { if (v !== 'globe') navigate(`/creations?view=${v}`); }}
          label="View"
          className="v2-atlas-switch"
        />
        <div className="v2-atlas-tag">
          <h1 id="atlas-title" className="v2-heading">The Atlas</h1>
          {sentence && <p className="v2-data text-v2-ink-muted mt-2">{sentence}</p>}
          {globe.sample && <HonestLabel kind="placeholder">Sample lights</HonestLabel>}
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

      <div className="max-w-6xl mx-auto px-5 md:px-8 pb-10 flex flex-wrap items-baseline gap-x-8 gap-y-3">
        <details className="v2-atlas-places min-w-[16rem]">
          <summary className="v2-word text-xs cursor-pointer">Places</summary>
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
          <a href="https://mandalacodes.com/atlas" className="underline underline-offset-4 hover:text-v2-ink">
            The 64 as cards, and this grid seen through them · mandalacodes.com
          </a>
        </p>
      </div>
      <Placeholder items={['C33']} what="Works in public venues, as their own kind of light." size="min-h-16" className="max-w-6xl mx-auto px-5 md:px-8 mb-10" />
      <div className="max-w-6xl mx-auto px-5 md:px-8 pb-16 flex flex-col gap-24">
        <DreamBoard
          board={board}
          onGlobe={toGlobe}
          onFeed={() => document.querySelector('[data-v2="feed-your-piece"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        />
        <FeedYourPiece />
      </div>
    </div>
  );
};

export default AtlasPage;
