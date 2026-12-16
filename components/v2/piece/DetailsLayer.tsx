import React from 'react';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { formatPrice } from '../../../utils/formatPrice';
import { inquiryHref } from '../../../utils/inquiryLink';
import { ONE_SIZE, type PublicOriginal } from '../../../utils/originals';
import { pieceFacts } from './pieceFacts';
import { pieceSlug } from '../../../utils/pieceSlug';
import StatusLine from '../foundation/StatusLine';
import { PIECE_WORDS } from '../../../data/v2/pieceWords';
import { originLine } from '../../../data/v2/originLine';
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
  /** False when the page's size picker is elsewhere (TwoPaths): the plate then names the chosen size. */
  sizePicker?: boolean;
}> = ({ art, size, sizes, chooseSize, originals, loaded, sizePicker = true }) => {
  // A published price only for the piece's own sizes (S1); other sizes are made to order, price on request.
  const { choices, choice, ownSize, custom, status, price } = pieceFacts(art, size, originals, loaded);
  const sizeParam = size === ONE_SIZE ? undefined : size;

  const askHref = inquiryHref({ pieceId: art.id, size: sizeParam, purchase: status.kind !== 'collected', availability: status.label });
  const primary =
    status.kind === 'made_to_order' ? 'Ask about this size'
      : status.kind === 'collected' ? null
        : 'Ask about this original';
  const roomHref = `/room/${pieceSlug(art)}${sizeParam ? `?size=${encodeURIComponent(sizeParam)}` : ''}`;
  const commissionHref = `/commission/personal?piece=${encodeURIComponent(art.id)}${sizeParam ? `&size=${encodeURIComponent(sizeParam)}` : ''}`;
  const held = useHeld();
  const holding = isHeld(held.items, art.id, sizeParam);

  return (
    <section aria-labelledby="details-heading" data-layer="details">
      <h2 id="details-heading" className="v2-heading mb-2">The details</h2>
      <dl>
        <Row label="Size">
          {sizePicker && sizes.length > 1 ? (
            <TextSwitch
              options={choices.filter((c) => sizes.includes(c.size)).map((c) => ({ value: c.size, label: c.label }))}
              value={size}
              onChange={chooseSize}
              label="Size"
              size="text-xs"
            />
          ) : (
            (sizes.length > 1 ? choice?.label : null) ?? art.dimensions ?? 'Size on request'
          )}
        </Row>
        {art.material && <Row label="Materials">{art.material}</Row>}
        {art.year && <Row label="Year">{art.year}</Row>}
        <Row label="Status">
          <span aria-live="polite">
            <StatusLine art={art} size={size} originals={originals} loaded={loaded} prefix={sizes.length > 1 ? `${choice?.label ?? size} · ` : ''} />
          </span>
        </Row>
        {price != null && <Row label="Price"><span className="tabular-nums">{formatPrice(price)}</span></Row>}
        {price == null && !ownSize && <Row label="Price">On request</Row>}
      </dl>
      <p className="mt-5 font-body text-sm text-v2-ink max-w-[52ch]" data-origin-line>{originLine(art, size)}</p>
      {(status.kind === 'available' || status.kind === 'made_to_order') && (
        <p className="mt-5 font-body text-sm text-v2-ink-muted max-w-[52ch]" data-piece-words={status.kind === 'available' ? 'ready' : 'made-for-you'}>
          {status.kind === 'available' ? PIECE_WORDS.ready : PIECE_WORDS.madeForYou}{' '}
          {status.kind === 'made_to_order' && <Link to="/creations?view=all&available=1" className="v2-link">{PIECE_WORDS.seeReady}</Link>}
        </p>
      )}
      <div className="mt-6 flex flex-col items-start gap-4">
        {custom && <p className="font-body text-sm text-v2-ink-muted max-w-[52ch]" data-custom-size>Made significantly bigger than the sizes above, by commission.</p>}
        {custom && <Link to={commissionHref} className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3">Ask for a custom size</Link>}
        {!custom && primary && <Link to={askHref} className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3">{primary}</Link>}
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
