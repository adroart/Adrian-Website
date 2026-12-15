import React from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { PUBLIC_VENUES } from '../../../data/v2/globe/venues';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { piecePath } from '../../../utils/pieceSlug';
import Globe, { type GlobeLight } from '../foundation/Globe';
import HonestLabel from '../foundation/HonestLabel';
import Placeholder from '../foundation/Placeholder';
import { placementSentence, useAtlasField, type Placement } from '../foundation/useAtlasField';

/**
 * The Atlas (spaces.md section 9), phase 1: the still globe, gold and bronze
 * with engraved lines, and the same data as a plain list by city. A light
 * appears only where a caretaker placed a work, at city level, from /api/atlas.
 * The studio in Bali is one ember. A light never means for sale.
 */
const AtlasPage: React.FC = () => {
  const { placements, loaded } = useAtlasField();
  const sentence = placementSentence(placements);

  useMetaTags({
    title: 'The Atlas',
    description: 'Where the works of Adrian Rasmussen live: a globe with one light for each placed work, at city level, and the studio in Bali.',
  });

  const lights: GlobeLight[] = [
    ...(placements ?? []).map((p) => ({ lat: p.lat, lng: p.lng, kind: 'placed' as const, label: `${p.city}, ${p.country}` })),
    ...PUBLIC_VENUES.map((v) => ({ lat: v.lat, lng: v.lng, kind: 'venue' as const, label: `${v.venue}, ${v.city}` })),
  ];

  const byCity = new Map<string, Placement[]>();
  for (const p of placements ?? []) {
    const key = `${p.city}, ${p.country}`;
    byCity.set(key, [...(byCity.get(key) ?? []), p]);
  }
  const cities = [...byCity.entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <div data-v2="atlas">
      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-8 pb-16 grid md:grid-cols-2 gap-10 md:gap-16 items-start">
        <div className="flex flex-col items-center gap-4">
          <Globe lights={lights} size={440} turnable title="The globe. Drag sideways to turn it." />
          <HonestLabel kind="render">Still globe · drag to turn · studio ember in Bali</HonestLabel>
        </div>
        <div className="flex flex-col gap-8">
          <header className="flex flex-col gap-4">
            <h1 className="v2-caps text-2xl md:text-3xl text-v2-ink">The Atlas</h1>
            {sentence && <p className="font-body text-lg text-v2-ink">{sentence}</p>}
            <p className="font-body text-base text-v2-ink-muted max-w-[52ch]">
              Every piece is on a shared map from the day it is made. It begins at the studio in Bali, and comes to rest in the place its keeper calls home.
            </p>
          </header>

          <section aria-labelledby="cities-heading" className="flex flex-col gap-3">
            <h2 id="cities-heading" className="v2-caps text-base text-v2-ink">By city</h2>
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
          </section>

          <Placeholder items={['C33']} what="Works Adrian placed in public venues, each with venue, city and date, drawn as their own kind of light." size="min-h-28" />

          <section aria-labelledby="available-heading" className="flex flex-col gap-2">
            <h2 id="available-heading" className="v2-caps text-base text-v2-ink">Available originals</h2>
            <p className="font-body text-base text-v2-ink-muted">A light on the globe never means a work is for sale. The originals that are here now are listed separately.</p>
            <Link to="/creations?view=all&available=1" className="v2-link font-body">See the available originals</Link>
          </section>
        </div>
      </div>
    </div>
  );
};

export default AtlasPage;
