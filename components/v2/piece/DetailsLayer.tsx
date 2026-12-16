import React from 'react';

import type { Artwork } from '../../../types';
import type { PublicOriginal } from '../../../utils/originals';
import { pieceFacts } from './pieceFacts';
import StatusLine from '../foundation/StatusLine';
import { originLine } from '../../../data/v2/originLine';

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-[7rem_1fr] gap-4 border-t border-v2-line py-3 items-baseline">
    <dt className="v2-data text-v2-ink-muted">{label}</dt>
    <dd className="font-body text-base text-v2-ink">{children}</dd>
  </div>
);

/**
 * The details, set like an engraved plate: materials, year, the one true
 * status line for the chosen size, and where each piece of the design comes
 * from. The sizes, the price and the way to have it live in the configurator
 * above it (components/v2/buy/Configurator.tsx, H14); nothing here is a link.
 */
const DetailsLayer: React.FC<{
  art: Artwork;
  size: string;
  sizes: string[];
  originals: PublicOriginal[] | null;
  loaded: boolean;
}> = ({ art, size, sizes, originals, loaded }) => {
  const { choice } = pieceFacts(art, size, originals, loaded);
  return (
    <section aria-label="The details" data-layer="details">
      <dl>
        {art.material && <Row label="Materials">{art.material}</Row>}
        {art.year && <Row label="Year">{art.year}</Row>}
        <Row label="Status">
          <span aria-live="polite">
            <StatusLine art={art} size={size} originals={originals} loaded={loaded} prefix={sizes.length > 1 ? `${choice?.label ?? size} · ` : ''} />
          </span>
        </Row>
      </dl>
      <p className="mt-4 font-body text-sm text-v2-ink-muted max-w-[52ch]" data-origin-line>{originLine(art, size)}</p>
    </section>
  );
};

export default DetailsLayer;
