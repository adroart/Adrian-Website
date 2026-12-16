import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { fetchCollectorField, type CollectorFieldState } from '../utils/collectorField';

/** A piece counts as "at rest" once it is registered to a keeper, whether or
 *  not that keeper has shared a city: `identity.status !== 'unregistered'`,
 *  the same line the field draws between a lit light and the dim ember. */
function countPiecesAtRest(state: CollectorFieldState): number {
  let count = 0;
  for (const artwork of state.lights) {
    for (const identity of artwork.identity) {
      if (identity.status !== 'unregistered') count += 1;
    }
  }
  return count;
}

function countWorks(state: CollectorFieldState): number {
  let count = 0;
  for (const artwork of state.lights) count += Math.max(artwork.identity.length, 1);
  return count;
}

/** Until a keeper registers a piece it rests with the others at the studio in
 *  Bali, which is where the Mandala Codes globe shows it. */
function restingLine(atRest: number, total: number): string {
  const atStudio = Math.max(total - atRest, 0);
  const studio = atStudio === 1
    ? 'One piece rests at the studio in Bali.'
    : `${atStudio} pieces rest at the studio in Bali.`;
  if (atRest === 0) return atStudio > 0 ? studio : 'No piece has come to rest yet.';
  const kept = atRest === 1 ? 'One piece has come to rest with its caretaker.' : `${atRest} pieces have come to rest with their caretakers.`;
  return atStudio > 0 ? `${kept} ${studio}` : kept;
}

/** The atlas record lives on mandalacodes.com; the globe stays there. This
 *  page is the quiet local mention: what the atlas is, and a link across.
 *  The count below reads the same public ledger the mandalacodes proxy
 *  consumes (GET /api/atlas, this site's own database). When that ledger
 *  can't be reached, the line is left off rather than shown broken. */
const AtlasPage: React.FC = () => {
  const [counts, setCounts] = useState<{ atRest: number; total: number } | null>(null);

  useEffect(() => {
    let current = true;
    fetchCollectorField()
      .then((state) => {
        if (current) setCounts({ atRest: countPiecesAtRest(state), total: countWorks(state) });
      })
      .catch(() => {
        // Decoration, not the point of the page. Say nothing rather than
        // show a broken count.
      });
    return () => {
      current = false;
    };
  }, []);

  return (
    <section className="bg-surface-page min-h-screen pt-32 pb-32 px-6">
      <div className="max-w-3xl mx-auto animate-fade-in">
        <h1 className="font-serif text-5xl text-wood-900 mb-8 font-medium">Atlas</h1>

        <p className="font-serif text-xl text-wood-700 leading-prose font-light max-w-[62ch]">
          Every piece is on a shared map from the day it is made. It begins at the studio in Bali, and comes to rest in the place its caretaker calls home.
        </p>

        {counts !== null && (
          <p className="font-serif text-base text-wood-600 mt-6">
            {restingLine(counts.atRest, counts.total)}
          </p>
        )}

        <p className="font-serif text-base text-wood-600 mt-6 max-w-[62ch]">
          The map itself is kept on Mandala Codes, as a globe you can turn. Caretaker registration is not open yet.
        </p>

        <div className="mt-12 flex flex-wrap gap-x-10 gap-y-4">
          <a
            href="https://mandalacodes.com/atlas"
            className="font-serif text-lg text-bronze-600 underline underline-offset-4 decoration-1 hover:text-bronze-800 transition-colors"
          >
            See the atlas
          </a>
          <Link
            to="/creations"
            className="font-serif text-lg text-bronze-600 underline underline-offset-4 decoration-1 hover:text-bronze-800 transition-colors"
          >
            See the artwork
          </Link>
        </div>
      </div>
    </section>
  );
};

export default AtlasPage;
