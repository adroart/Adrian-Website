import React from 'react';

import { FULL_ARCHIVE } from '../../../data/mockData';
import type { WallEntry } from '../../../utils/dreamsWall';
import ArtImage from '../../ArtImage';
import HonestLabel from '../foundation/HonestLabel';
import { altFor, displayTitle } from '../workDisplay';
import type { DreamsWallState } from './useDreamsWall';

const archiveById = new Map(FULL_ARCHIVE.map((art) => [art.id, art]));

/** The work's title as the catalogue writes it, else the registry's. */
export function entryTitle(entry: Pick<WallEntry, 'artworkId' | 'title'>): string {
  const art = archiveById.get(entry.artworkId);
  return art ? displayTitle(art) : entry.title ?? entry.artworkId;
}

/** "alive in Denpasar" (ratified Atlas words, canon/rulings.md A11), or null. */
export function aliveIn(city: WallEntry['city']): string | null {
  return city ? `alive in ${city.city}` : null;
}

/**
 * One word on the wall, beside its piece. The words are the largest thing
 * (A6: "if you can't read the dream it does not exist"); the piece is a
 * small photograph and one line of data under them. Pressing it opens the
 * piece. No name, no count, nothing that ranks one dream above another.
 *
 * PLACEHOLDER LOOK: the layout is a first pass for Adrian's taste. Everything
 * it shows comes from useDreamsWall, so a new look is a new view of the same
 * state.
 */
export const DreamCard: React.FC<{ entry: WallEntry; onOpen: (entry: WallEntry) => void }> = ({ entry, onOpen }) => {
  const art = archiveById.get(entry.artworkId);
  const place = aliveIn(entry.city);
  return (
    <li className="break-inside-avoid mb-6" data-wall-entry={entry.kind}>
      <button
        type="button"
        onClick={() => onOpen(entry)}
        className="group w-full text-left flex flex-col gap-4 border border-v2-line hover:border-v2-line-strong p-5 md:p-6 transition-colors"
      >
        {entry.question && <span className="v2-data text-v2-ink-muted">{entry.question}</span>}
        <span className="font-body text-xl md:text-2xl leading-snug text-v2-ink whitespace-pre-line line-clamp-[10]">{entry.body}</span>
        <span className="flex items-center gap-3">
          {art?.coverImage && (
            <span className="size-12 shrink-0 overflow-hidden bg-v2-raised">
              <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" className="w-full h-full object-cover" />
            </span>
          )}
          <span className="flex flex-col">
            <span className="v2-data text-v2-ink">{entryTitle(entry)}</span>
            {place && <span className="v2-data text-v2-ink-muted">{place}</span>}
          </span>
        </span>
      </button>
    </li>
  );
};

/**
 * The dreams wall (canon/rulings.md G32, A12): every word that shines in the
 * Resonant Grid, beside the piece that holds it, newest first.
 */
const DreamsWall: React.FC<{ wall: DreamsWallState }> = ({ wall }) => (
  <section aria-labelledby="dreams-heading" className="flex flex-col gap-6" data-v2="dreams-wall">
    <header className="flex flex-col gap-2">
      <h2 id="dreams-heading" className="v2-heading">The dreams</h2>
      <p className="font-body text-base text-v2-ink-muted max-w-[60ch]">
        What the caretakers chose to let shine, each beside the piece that holds it. Touch one to open its piece.
      </p>
      {wall.sample && <HonestLabel kind="placeholder">Sample words on the preview, not anyone's dream</HonestLabel>}
    </header>
    {wall.entries.length > 0 ? (
      <ul className="columns-1 md:columns-2 xl:columns-3 gap-6" data-wall-list>
        {wall.entries.map((entry) => <DreamCard key={entry.id} entry={entry} onOpen={wall.open} />)}
      </ul>
    ) : (
      <p className="font-body text-base text-v2-ink-muted" data-wall-list="empty">
        {wall.status === 'loading'
          ? ''
          : wall.status === 'unavailable'
            ? 'The dreams could not be read right now.'
            : 'No dream shines here yet. When a caretaker lets one shine, it is read here, beside its piece.'}
      </p>
    )}
    {wall.hasMore && (
      <button type="button" onClick={wall.loadMore} className="v2-link font-body self-start v2-tap">
        More dreams
      </button>
    )}
  </section>
);

export default DreamsWall;
