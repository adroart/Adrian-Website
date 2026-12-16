import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { piecePath } from '../../../utils/pieceSlug';
import GlobeCanvas, { useGlobeLights } from '../foundation/globe/GlobeCanvas';
import HonestLabel from '../foundation/HonestLabel';
import DoorInvite from '../door/DoorInvite';
import Placeholder from '../foundation/Placeholder';
import { placementSentence, useAtlasField, type Placement } from '../foundation/useAtlasField';
import DreamBoard from './DreamBoard';
import DreamFire from './DreamFire';
import { useDreamBoard } from './useDreamBoard';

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

  const globe = useGlobeLights();
  const board = useDreamBoard();
  const shining = useMemo(() => board.cards.flatMap((c) => (c.dream ? [c.dream] : [])), [board.cards]);
  const opened = board.openKey ? board.cards.find((c) => c.key === board.openKey) : undefined;
  const focus = opened ? { id: opened.artworkId, title: opened.title } : undefined;
  const toGlobe = () => document.getElementById('atlas-globe')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  const byCity = new Map<string, Placement[]>();
  for (const p of placements ?? []) {
    const key = `${p.city}, ${p.country}`;
    byCity.set(key, [...(byCity.get(key) ?? []), p]);
  }
  const cities = [...byCity.entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <div data-v2="atlas">
      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-8 pb-16 grid md:grid-cols-2 gap-10 md:gap-16 items-start">
        <div id="atlas-globe" className="flex flex-col items-center gap-4">
          <GlobeCanvas mode="atlas" className="v2-atlas-globe" work={focus} />
          <HonestLabel kind="render">Live globe · drag or use the arrow keys to turn it · the grid lines join every light</HonestLabel>
          {globe.sample && <HonestLabel kind="placeholder">Sample lights on the preview, not real placements</HonestLabel>}
        </div>
        <div className="flex flex-col gap-8">
          <header className="flex flex-col gap-4">
            <h1 className="v2-title">The Atlas</h1>
            {sentence && <p className="font-body text-lg text-v2-ink">{sentence}</p>}
            <p className="font-body text-base text-v2-ink-muted max-w-[52ch]">
              Every piece is on a shared map from the day it is made. It begins at the studio in Bali, and comes to rest in the place its caretaker calls home.
            </p>
          </header>

          <section aria-labelledby="cities-heading" className="flex flex-col gap-3">
            <h2 id="cities-heading" className="v2-heading">By city</h2>
            {cities.length > 0 ? (
              <ul className="divide-y divide-v2-line border-y border-v2-line" data-city-list>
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
              <p className="font-body text-base text-v2-ink-muted" data-city-list="empty">
                {loaded && placements === null
                  ? 'The list of places could not be read right now.'
                  : 'No work has been placed on the globe by its caretaker yet. Until then only the studio is lit.'}
              </p>
            )}
            <DoorInvite className="mt-4" />
          </section>

          <Placeholder items={['C33']} what="Works Adrian placed in public venues, each with venue, city and date, drawn as their own kind of light." size="min-h-28" />

          <section aria-labelledby="available-heading" className="flex flex-col gap-2">
            <h2 id="available-heading" className="v2-heading">Available originals</h2>
            <p className="font-body text-base text-v2-ink-muted">A light on the globe never means a work is for sale. The originals that are here now are listed separately.</p>
            <Link to="/creations?view=all&available=1" className="v2-link font-body">See the available originals</Link>
          </section>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-5 md:px-8 pb-16">
        <DreamFire shining={shining} />
        <DreamBoard board={board} onGlobe={toGlobe} />
      </div>
    </div>
  );
};

export default AtlasPage;
