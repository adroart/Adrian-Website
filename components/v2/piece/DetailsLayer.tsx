import React from 'react';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { formatPrice } from '../../../utils/formatPrice';
import { inquiryHref } from '../../../utils/inquiryLink';
import { availabilityFor, ONE_SIZE, type PublicOriginal } from '../../../utils/originals';
import { pieceSlug } from '../../../utils/pieceSlug';
import StatusLine from '../foundation/StatusLine';
import { useHeld } from '../foundation/useHeld';
import { isHeld } from '../../../utils/v2/held';
import TextSwitch from '../foundation/TextSwitch';

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-[7rem_1fr] gap-4 border-t border-v2-line py-3 items-baseline">
    <dt className="v2-data text-v2-ink-muted">{label}</dt>
    <dd className="font-body text-base text-v2-ink">{children}</dd>
  </div>
);

/**
 * Layer three, the details, set like an engraved plate (spaces.md, the Piece).
 * Size, materials, year, one true status line, the published price, and the
 * actions. Changing the size changes the status, the price, the room link and
 * the inquiry link together.
 */
const DetailsLayer: React.FC<{
  art: Artwork;
  size: string;
  sizes: string[];
  chooseSize: (size: string) => void;
  originals: PublicOriginal[] | null;
  loaded: boolean;
}> = ({ art, size, sizes, chooseSize, originals, loaded }) => {
  const variants = art.sizeVariants ?? art.madeToOrderSizes;
  const variant = variants?.find((v) => v.size === size);
  const status = availabilityFor(art, size, loaded ? originals : null);
  const price = variant?.price ?? (art.availability !== 'SOLD' ? art.price : undefined);
  const sizeParam = size === ONE_SIZE ? undefined : size;

  const askHref = inquiryHref({ pieceId: art.id, size: sizeParam, purchase: status.kind !== 'collected', availability: status.label });
  const primary =
    status.kind === 'made_to_order' ? 'Ask about this size'
      : status.kind === 'collected' ? null
        : 'Ask about this original';
  const roomHref = `/room/${pieceSlug(art)}${sizeParam ? `?size=${encodeURIComponent(sizeParam)}` : ''}`;
  const commissionHref = `/commission/personal?piece=${encodeURIComponent(art.id)}`;
  const held = useHeld();
  const holding = isHeld(held.items, art.id, sizeParam);

  return (
    <section aria-labelledby="details-heading" data-layer="details">
      <h2 id="details-heading" className="v2-heading mb-2">The details</h2>
      <dl>
        <Row label="Size">
          {sizes.length > 1 ? (
            <TextSwitch
              options={sizes.map((s) => ({ value: s, label: s }))}
              value={size}
              onChange={chooseSize}
              label="Size"
              size="text-xs"
            />
          ) : (
            art.dimensions ?? 'Size on request'
          )}
        </Row>
        {art.material && <Row label="Materials">{art.material}</Row>}
        {art.year && <Row label="Year">{art.year}</Row>}
        <Row label="Status">
          <span aria-live="polite">
            <StatusLine art={art} size={size} originals={originals} loaded={loaded} prefix={sizes.length > 1 ? `${size} · ` : ''} />
          </span>
        </Row>
        {price != null && <Row label="Price"><span className="tabular-nums">{formatPrice(price)}</span></Row>}
      </dl>
      <div className="mt-6 flex flex-col items-start gap-4">
        {primary && <Link to={askHref} className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3">{primary}</Link>}
        <button
          type="button"
          className="v2-word text-sm"
          aria-pressed={holding}
          onClick={() => (holding ? held.release(art.id, sizeParam) : held.hold(art.id, sizeParam))}
          data-hold
        >
          {holding ? 'Held' : 'Hold this piece'}
        </button>
        <Link to={roomHref} className="v2-link font-body">View in your room</Link>
        <Link to={commissionHref} className="v2-link font-body">Commission a piece like this</Link>
      </div>
    </section>
  );
};

export default DetailsLayer;
