import React from 'react';
import { Link } from 'react-router-dom';

/*
 * The caretaker's way to their piece's fire, from their own piece's page
 * (Adrian, 20 December 2026: "The owner of the piece, of course, is a
 * moderator"). The fire itself, its switches and its card are on
 * /wall/<public code> (components/v2/wall/WallPage.tsx). Words drafted.
 */
const PieceFireDoor: React.FC<{ code: string; className?: string }> = ({ code, className }) => (
  <Link to={`/wall/${encodeURIComponent(code)}`} className={className ?? 'v2-link font-body text-sm'} data-piece-fire-door>
    Its fire, and the guests who fed it
  </Link>
);

export default PieceFireDoor;
