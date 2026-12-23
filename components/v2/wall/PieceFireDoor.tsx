import React from 'react';
import { Link } from 'react-router-dom';

/*
 * The caretaker's way to their piece's fire, from their own piece's page
 * (Adrian, 20 December 2026: "The owner of the piece, of course, is a
 * moderator"). The fire itself, its switches and its card are on
 * /wall/<public code> (components/v2/wall/WallPage.tsx). Words drafted.
 */
const PieceFireDoor: React.FC<{ code: string; className?: string; /** the garden's sample opens the fire as its holder sees it, in preview only */ sample?: boolean }> = ({ code, className, sample }) => (
  <Link to={`/wall/${encodeURIComponent(code)}${sample ? '?as=keeper' : ''}`} className={className ?? 'v2-link font-body text-sm'} data-piece-fire-door>
    Its fire, and the guests who fed it
  </Link>
);

export default PieceFireDoor;
