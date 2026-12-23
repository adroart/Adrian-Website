import React from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { OPEN_BOOK, bookKeyOf } from './AtlasBook';
import type { BoardCard } from '../../../utils/dreamBoard';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import HonestLabel from '../foundation/HonestLabel';
import type { AtlasHere } from '../foundation/globe/GlobeCanvas';
import { altFor, displayTitle } from '../workDisplay';

/** The place in words, city level at most (the studio is named at island level). */
export function herePlace(here: Pick<AtlasHere, 'kind' | 'label'>): string {
  if (here.kind === 'studio') return 'The studio, Bali';
  if (here.kind === 'placeholder') return `${here.label.replace(/^Sample · /, '')} (sample)`;
  return here.label;
}

/** The most works the panel lists before it says how many more there are. */
export const HERE_MAX = 6;

/**
 * Ruling A21 (Adrian, 16 December 2026, Atlas look A): "We need to be doing
 * more interfaces around this as we go in. We can see what's here and it
 * connects to the dreams and the flipping." Zoomed in, the Atlas names the
 * place in the middle of the view and lists the works there, each with its
 * picture. A work's record opens on the board below, where it turns between
 * its dream and its art. Words only for state: "holding a dream", never a badge.
 */
const HerePanel: React.FC<{
  here: AtlasHere;
  cards: BoardCard[];
  onOpen: (key: string) => void;
  onWider: () => void;
  /** whether a piece's guest book holds words, and opening it (canon G67) */
  hasBook: (key: string | null) => boolean;
  onBook: (key: string) => void;
}> = ({ here, cards, onOpen, onWider, hasBook, onBook }) => {
  const works = here.workIds
    .map((id) => ({
      id,
      art: FULL_ARCHIVE.find((a) => a.id === id),
      card: cards.find((c) => c.artworkId === id && hasBook(bookKeyOf(c))) ?? cards.find((c) => c.artworkId === id),
    }))
    .filter((w) => w.art || w.card)
    // The works holding a dream come first: they are what the board turns to.
    .sort((a, b) => Number(!!b.card?.dream) - Number(!!a.card?.dream)
      || Number(!!b.card && hasBook(bookKeyOf(b.card))) - Number(!!a.card && hasBook(bookKeyOf(a.card))));
  const shown = works.slice(0, HERE_MAX);
  const dreams = works.filter((w) => w.card?.dream).length;

  return (
    <aside className="v2-atlas-here" aria-label={`Here: ${herePlace(here)}`} aria-live="polite" data-atlas-here>
      <p className="v2-data text-v2-brass">Here</p>
      <h2 className="v2-heading mt-1" data-here-place>{herePlace(here)}</h2>
      {works.length === 0 && here.kind === 'placeholder' && (
        <HonestLabel kind="placeholder" className="mt-2">A sample light on the preview, no work placed here</HonestLabel>
      )}
      <p className="v2-data text-v2-ink-muted mt-2" data-here-count hidden={works.length === 0}>
        {works.length === 1 ? 'One work' : `${works.length} works`}
        {dreams > 0 && ` · ${dreams === 1 ? 'one holding a dream' : `${dreams} holding dreams`}`}
      </p>
      {shown.length > 0 && <ul className="mt-4 flex flex-col divide-y divide-v2-line border-y border-v2-line">
        {shown.map(({ id, art, card }) => (
          <li key={id} className="py-3 grid grid-cols-[3.5rem_1fr] gap-3 items-center" data-here-work={id}>
            {art?.coverImage ? (
              <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" className="w-14 h-14 object-contain" />
            ) : <span className="w-14 h-14 bg-v2-raised" aria-hidden="true" />}
            <span className="flex flex-col gap-1 min-w-0">
              <span className="font-body text-sm text-v2-ink truncate">{art ? displayTitle(art) : card?.title}</span>
              {card?.dream && <span className="v2-data v2-data-small text-v2-brass">Holding a dream</span>}
              <span className="flex flex-wrap gap-x-4 gap-y-1">
                {card && (
                  <button type="button" className="v2-link font-body text-sm" onClick={() => onOpen(card.key)} data-here-open>
                    {card.dream ? 'Read its dream' : 'Open its record'}
                  </button>
                )}
                {card && hasBook(bookKeyOf(card)) && (
                  <button type="button" className="v2-link font-body text-sm" onClick={() => onBook(bookKeyOf(card) as string)} data-here-book>{OPEN_BOOK}</button>
                )}
                {art && <Link to={piecePath(art)} className="v2-link font-body text-sm">See the piece</Link>}
              </span>
            </span>
          </li>
        ))}
      </ul>}
      {works.length > shown.length && (
        <p className="v2-data text-v2-ink-muted mt-3">{works.length - shown.length} more here, on the board below</p>
      )}
      <button type="button" className="v2-word text-xs mt-4" onClick={onWider} data-here-wider>Zoom out</button>
    </aside>
  );
};

export default HerePanel;
