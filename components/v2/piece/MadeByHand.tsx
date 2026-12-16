import React from 'react';
import { Link } from 'react-router-dom';

import { MAKING_BAND, STATIONS } from '../../../data/v2/making';
import ArtImage from '../../ArtImage';
import HonestLabel from '../foundation/HonestLabel';

/**
 * Ruling P23 and H12 (Adrian, 16 December 2026): the piece page shows the work
 * is made by hand, not by AI. A real photograph of Adrian at the bench, then
 * the five stations of Coming into form in his own words (data/v2/making.ts,
 * word for word from his writings), leading to the Making page. No render
 * stands in here: only the photograph that already exists.
 */
const MadeByHand: React.FC = () => (
  <section aria-labelledby="hand-heading" className="flex flex-col gap-4" data-made-by-hand>
    <h2 id="hand-heading" className="v2-heading">Made by hand</h2>
    <figure className="flex flex-col gap-2">
      <ArtImage publicId={MAKING_BAND.left.image} alt={MAKING_BAND.left.alt} variant="tile" className="w-full aspect-[4/3] object-cover" />
      <figcaption><HonestLabel kind="photograph">In the studio, Bali</HonestLabel></figcaption>
    </figure>
    <ol className="flex flex-col">
      {STATIONS.map((s) => (
        <li key={s.stage} className="border-t border-v2-line py-3 flex flex-col gap-1">
          <span className="v2-data text-v2-brass">{s.stage}</span>
          <span className="font-body text-sm text-v2-ink-muted">{s.line}</span>
        </li>
      ))}
    </ol>
    <Link to="/making" className="v2-link font-body text-sm">See how a piece comes into form</Link>
  </section>
);

export default MadeByHand;
