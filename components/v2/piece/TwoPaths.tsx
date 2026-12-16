import React from 'react';
import { Link } from 'react-router-dom';

import { PIECE_WORDS } from '../../../data/v2/pieceWords';
import type { SizeChoice } from '../../../data/v2/sizes';
import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';
import { cutoutAt } from '../../../data/v2/cutouts';
import { availabilityFor, type PublicOriginal } from '../../../utils/originals';

/**
 * Two ways to have a piece (canon P13, P14, S2, S6): Ready now, the exact
 * finished piece waiting for its caretaker, shown only with a counted
 * original; and Made for you, any size the series is made in or your own,
 * painted by hand as its own piece. Each size is drawn as a square to scale
 * beside the others, so the choice is seen before it is read (Adrian, 16
 * December 2026: "this looks like a traditional Shopify buy"; "the goal is for
 * people to pick their size"). This is the page's one size picker: picking a
 * square changes the status, price, room and inquiry together, as before.
 *
 * Rulings S10 and S11 (Adrian, 16 December 2026): "available right now versus
 * available on payment", shown through the buying, not through words. Ready
 * now carries this very piece: its photograph, its size and where it is
 * physically. Made for you shows the chosen size as the piece still to come,
 * a faint drawing of it that a purchase brings into being ("it should
 * actually be seen as a gift that something is being created... Don't say it
 * that way"), with the time it takes.
 */
/** How long a made-to-order piece takes, as shown beside its size. */
export const MADE_IN = 'About two weeks';

const TwoPaths: React.FC<{
  art: Artwork;
  choices: SizeChoice[];
  size: string;
  chooseSize: (size: string) => void;
  originals: PublicOriginal[] | null;
  loaded: boolean;
}> = ({ art, choices, size, chooseSize, originals, loaded }) => {
  const ready = loaded ? choices.filter((c) => c.origin !== 'custom' && availabilityFor(art, c.size, originals).kind === 'available') : [];
  const readySet = new Set(ready.map((c) => c.size));
  const made = choices.filter((c) => !readySet.has(c.size));
  const path = readySet.has(size) ? 'ready' : 'made';
  const maxCm = Math.max(1, ...choices.map((c) => c.cm ?? 0));

  const thumb = cutoutAt(art, 300) ?? img(art.coverImage, { w: 400 });
  const where = (c: SizeChoice) => availabilityFor(art, c.size, originals).dispatchRegion;
  const square = (c: SizeChoice) => {
    const on = c.size === size;
    // Area reads as size: the side grows with the piece, never below a touchable mark.
    const side = c.cm ? Math.round(14 + 46 * (c.cm / maxCm)) : 30;
    return (
      <button
        key={c.size}
        type="button"
        onClick={() => chooseSize(c.size)}
        aria-pressed={on}
        className="v2-path-size"
        data-path-size={c.size}
      >
        <span
          aria-hidden="true"
          className={`v2-path-square${c.origin === 'custom' ? ' v2-path-square-open' : ''}`}
          style={{ width: side, height: side }}
        />
        <span className="v2-data v2-data-small">{c.label}</span>
      </button>
    );
  };

  return (
    <section aria-label="Two ways to have it" className="v2-paths" data-paths={path}>
      <div role="group" aria-label="Size" className="contents">
        <div className="v2-path" data-path="ready" data-on={path === 'ready' || undefined}>
          <p className="v2-caps text-xs text-v2-ink">Ready now</p>
          {ready.length > 0 ? (
            <>
              {/* This very piece: its photograph, the size it is, and where it is now. */}
              <img src={thumb} alt="" aria-hidden="true" className="v2-path-this" data-path-this />
              <div className="v2-path-sizes">{ready.map((c) => square(c))}</div>
              {ready.some((c) => where(c)) && (
                <p className="v2-data v2-data-small text-v2-ink-muted mt-2" data-path-where>
                  {[...new Set(ready.map(where).filter(Boolean))].map((r) => `In ${r}`).join(' · ')}
                </p>
              )}
            </>
          ) : (
            <p className="font-body text-sm text-v2-ink-muted mt-2" data-path-empty>
              {loaded ? 'None of this one finished and waiting.' : 'Checking the studio…'}{' '}
              {loaded && <Link to="/creations?view=all&available=1" className="v2-link">{PIECE_WORDS.seeReady}</Link>}
            </p>
          )}
        </div>
        <div className="v2-path" data-path="made" data-on={path === 'made' || undefined}>
          <p className="v2-caps text-xs text-v2-ink">Made for you</p>
          {/* The piece still to come: a ghost of it, not yet in colour. */}
          <img src={thumb} alt="" aria-hidden="true" className="v2-path-this v2-path-ghost" data-path-ghost />
          <div className="v2-path-sizes">{made.map((c) => square(c))}</div>
          <p className="v2-data v2-data-small text-v2-ink-muted mt-2" data-path-time>{MADE_IN}</p>
        </div>
      </div>
    </section>
  );
};

export default TwoPaths;
