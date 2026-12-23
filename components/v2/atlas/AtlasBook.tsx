import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { useAccount } from '../../../lib/account/useAccount';
import { piecePath } from '../../../utils/pieceSlug';
import { WALL_ERRORS, isPieceFireKey, readGuestBooks, readPieceWall, sampleFire, type PieceWall } from '../../../utils/pieceWall';
import { PUBLIC_VENUES, publicVenueFor } from '../../../data/v2/globe/venues';
import type { BoardCard } from '../../../utils/dreamBoard';
import { isPreview } from '../foundation/isPreview';
import { displayTitle } from '../workDisplay';
import { GlassCard, GuestReader, PieceRoom, type Reading, type SendLetter } from '../wall/GuestBook';

/*
 * A piece's guest book, opened from its light on the globe (Adrian, 14:27 UTC
 * 23 December 2026: "put it in the two places it belongs, one in the scanning
 * area and then the other in the big globe"; canon G63: public pieces "and
 * what they are fed, show well in the Atlas"). Here it is read, and people can
 * reach each other; leaving words stays with those who stand before the piece.
 */

/** Drafted, not Adrian's words yet. */
const WORDS = {
  title: 'Its guest book',
  open: 'Open its guest book',
  empty: 'Nobody has left words here yet.',
  unread: 'Its guest book could not be opened right now.',
  how: 'Words are left here by those who stand with the piece.',
  dream: 'Read its dream',
  piece: 'See the piece',
  wall: 'Leave words here',
  close: 'Close',
};
export const OPEN_BOOK = WORDS.open;

/** The key of the book a card's light opens: a public wall by its work, a held piece by its code, only where its keeper placed it on the map. */
export function bookKeyOf(card: Pick<BoardCard, 'artworkId' | 'publicCode' | 'place'>): string | null {
  if (card.publicCode) return card.place ? card.publicCode : null;
  return publicVenueFor(card.artworkId) ? card.artworkId : null;
}

/** Which lights have a book with words in it. On the preview, before any are open, the public pieces show a sample. */
export function useGuestBooks(): { has: (key: string | null) => boolean } {
  const [books, setBooks] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    let current = true;
    fetch('/api/wall', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((value) => {
        if (!current) return;
        const found = readGuestBooks(value);
        setBooks(new Set(found.length || !isPreview() ? found : PUBLIC_VENUES.map((v) => v.workId)));
      });
    return () => { current = false; };
  }, []);
  return { has: useCallback((key) => key !== null && books.has(key), [books]) };
}

type Load = { state: 'loading' | 'failed' } | { state: 'ready'; wall: PieceWall; sample: boolean };

const AtlasBook: React.FC<{
  bookKey: string | null;
  art?: Artwork;
  /** where it is, at city level */
  place: string | null;
  onClose: () => void;
  /** set when the piece also holds its keeper's dream */
  onDream?: () => void;
}> = ({ bookKey, art, place, onClose, onDream }) => {
  const box = useRef<HTMLDialogElement>(null);
  const account = useAccount();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [reading, setReading] = useState<Reading>(null);
  const fetchAuthed = useRef(account.fetchAuthed);
  fetchAuthed.current = account.fetchAuthed;
  const artworkId = art?.id;

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    if (!bookKey) { if (el.open) el.close(); return undefined; }
    // The book itself takes the focus, not its first button, so it opens without a ring.
    if (!el.open) { el.showModal(); el.focus(); }
    let current = true;
    setReading(null);
    setLoad({ state: 'loading' });
    const sample = (): Load => (isPreview() && artworkId && !isPieceFireKey(bookKey) ? { state: 'ready', wall: sampleFire(artworkId), sample: true } : { state: 'failed' });
    fetchAuthed.current(`/api/wall/${encodeURIComponent(bookKey)}`, { headers: { Accept: 'application/json' } })
      .then(async (r) => (r.ok ? readPieceWall(await r.json()) : null))
      .catch(() => null)
      .then((wall) => {
        if (!current) return;
        if (!wall) setLoad(sample());
        else {
          const stand = wall.posts.length === 0 ? sample() : null;
          setLoad(stand?.state === 'ready' ? stand : { state: 'ready', wall, sample: false });
        }
      });
    return () => { current = false; };
  }, [bookKey, artworkId]);

  const send: SendLetter = async (postId, letter) => {
    if (!bookKey || (load.state === 'ready' && load.sample)) return 'These are sample words on the preview, so nothing is sent yet.';
    const response = await fetchAuthed.current(`/api/wall/${encodeURIComponent(bookKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ action: 'write', postId, from: letter.from, words: letter.words, ...(letter.name ? { name: letter.name } : {}), ...(letter.fax ? { fax: letter.fax } : {}) }),
    }).catch(() => null);
    if (response?.ok) return null;
    const code = await response?.json().then((b: { error?: string }) => b.error ?? '').catch(() => '');
    return WALL_ERRORS[code ?? ''] ?? 'Something went wrong. Try again in a moment.';
  };

  return (
    <dialog ref={box} tabIndex={-1} className="v2-atlas-book" aria-labelledby="atlas-book-title" data-atlas-book={bookKey ?? undefined}
      // the reader inside is a dialog too; only this one's own closing counts
      onClose={(e) => { if (e.target === box.current) onClose(); }}>
      {bookKey && (
        <>
          {art && <PieceRoom art={art} />}
          <div className="v2-book-inner">
            <header className="v2-book-head">
              <div>
                <h2 id="atlas-book-title" className="v2-heading">{art ? displayTitle(art) : WORDS.title}</h2>
                <p className="v2-glass-when">{[WORDS.title, place].filter(Boolean).join(' · ')}</p>
                {load.state === 'ready' && load.sample && <span className="v2-sample-stamp mt-2" data-sample-stamp data-honest-label="placeholder">Sample</span>}
              </div>
              <button type="button" className="v2-word" onClick={() => box.current?.close()} data-book-close>{WORDS.close}</button>
            </header>
            {load.state === 'ready' && load.wall.posts.length > 0 && (
              <ol className="v2-glass-cards" data-book-posts>
                {load.wall.posts.map((post) => (
                  <li key={post.id}>
                    <GlassCard words={post.body} writer={post.writer} createdAt={post.createdAt} first={post.first}
                      onRead={() => setReading({ post })} onWrite={() => setReading({ post, writing: true })} />
                  </li>
                ))}
              </ol>
            )}
            {load.state === 'ready' && load.wall.posts.length === 0 && <p className="v2-glass-words">{WORDS.empty}</p>}
            {load.state === 'failed' && <p className="v2-glass-words" role="status">{WORDS.unread}</p>}
            <footer className="v2-book-foot">
              <p className="v2-glass-when">{WORDS.how}</p>
              <p className="flex flex-wrap gap-x-6 gap-y-1">
                {onDream && <button type="button" className="v2-glass-way" onClick={onDream} data-book-dream>{WORDS.dream}</button>}
                {art && <Link to={piecePath(art)} className="v2-glass-way">{WORDS.piece}</Link>}
                {!isPieceFireKey(bookKey) && <Link to={`/wall/${encodeURIComponent(bookKey)}`} className="v2-glass-way" data-book-wall>{WORDS.wall}</Link>}
              </p>
            </footer>
          </div>
          <GuestReader reading={reading} onClose={() => setReading(null)} onSend={send} />
        </>
      )}
    </dialog>
  );
};

export default AtlasBook;
