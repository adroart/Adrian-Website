import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import type { PieceShine } from '../../../utils/dreamsWall';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import { altFor } from '../workDisplay';
import { aliveIn, entryTitle } from './DreamsWall';

const archiveById = new Map(FULL_ARCHIVE.map((art) => [art.id, art]));

/** Where "Open this piece" goes: the original's own page, else the work's page. */
export function openPieceHref(piece: Pick<PieceShine, 'publicCode' | 'artworkId' | 'title'>): string | null {
  if (piece.publicCode) return `/works/${piece.publicCode}`;
  const art = archiveById.get(piece.artworkId);
  return art ? piecePath(art) : null;
}

/**
 * An opened piece on the Atlas: the small certificate from the totality
 * (canon/why/totality.md, Atlas row): the photograph, its title, "alive in"
 * its city, its Light number, its dream as the largest text, and one action,
 * "Open this piece". Below the dream, every answer that shines from its
 * garden, each under the question it answered. No name, ever.
 *
 * PLACEHOLDER LOOK: a sheet over the page. The state (which piece, its words)
 * comes from useDreamsWall; only this view changes with Adrian's taste.
 */
const OpenedPiece: React.FC<{ piece: PieceShine; onClose: () => void; sample?: boolean }> = ({ piece, onClose, sample = false }) => {
  const art = archiveById.get(piece.artworkId);
  const closeRef = useRef<HTMLButtonElement>(null);
  const href = sample ? null : openPieceHref(piece);
  const place = aliveIn(piece.city);
  const facts = [piece.light ? `Light ${piece.light}` : null, place].filter(Boolean).join(' · ');

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" data-v2="opened-piece">
      <button type="button" aria-label="Close" tabIndex={-1} className="absolute inset-0 bg-v2-ground/80" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="opened-piece-title"
        className="relative h-full w-full max-w-xl overflow-y-auto bg-v2-ground border-l border-v2-line p-6 md:p-10 flex flex-col gap-6"
      >
        <button ref={closeRef} type="button" onClick={onClose} className="v2-word self-end v2-tap">Close</button>
        {art?.coverImage && (
          <div className="bg-v2-raised">
            <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="product" className="w-full h-auto object-contain" />
          </div>
        )}
        <header className="flex flex-col gap-1">
          <h2 id="opened-piece-title" className="v2-heading">{entryTitle(piece)}</h2>
          {facts && <p className="v2-data text-v2-ink-muted">{facts}</p>}
        </header>
        {piece.dream && (
          <p className="font-body text-3xl md:text-4xl leading-tight text-v2-title whitespace-pre-line" data-opened-dream>
            {piece.dream.body}
          </p>
        )}
        {piece.answers.length > 0 && (
          <ul className="flex flex-col gap-6 border-t border-v2-line pt-6" data-opened-answers>
            {piece.answers.map((answer) => (
              <li key={answer.id} className="flex flex-col gap-2">
                {answer.question && <span className="v2-data text-v2-ink-muted">{answer.question}</span>}
                <span className="font-body text-xl leading-snug text-v2-ink whitespace-pre-line">{answer.body}</span>
              </li>
            ))}
          </ul>
        )}
        {href && <Link to={href} className="v2-link font-body v2-tap self-start">Open this piece</Link>}
      </div>
    </div>
  );
};

export default OpenedPiece;
