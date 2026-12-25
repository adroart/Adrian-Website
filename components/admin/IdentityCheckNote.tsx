import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { askPieceKind } from './PieceKind';

/** The studio check without which every claim on a piece is refused, also by invitation. */
export const identityCheckPath = (keeperPieceId: string) =>
  `/admin/pieces/wizard?${new URLSearchParams({ keeperPieceId, proof: 'identity' })}`;

/** Shown only while the check is missing. */
export const IdentityCheckLine: React.FC<{ keeperPieceId: string; className?: string }> = ({ keeperPieceId, className = '' }) => (
  <p className={`font-body text-sm text-wood-800 ${className}`} role="status" data-identity-check="missing">
    This piece still needs its identity check. Until then their link is refused.{' '}
    <Link className="underline underline-offset-4" to={identityCheckPath(keeperPieceId)}>Verify identity recovery</Link>
  </p>
);

/** The same line for a piece already welcomed, once it is known the check is missing. */
export const IdentityCheckNote: React.FC<{ keeperPieceId: string }> = ({ keeperPieceId }) => {
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let current = true;
    askPieceKind(`/api/admin/piece-kind?keeperPieceId=${encodeURIComponent(keeperPieceId)}`)
      .then((kind) => { if (current) setMissing(!kind.checked && !kind.claimed); })
      .catch(() => { /* not readable here: the piece's own page still says it */ });
    return () => { current = false; };
  }, [keeperPieceId]);
  return missing ? <IdentityCheckLine keeperPieceId={keeperPieceId} /> : null;
};
