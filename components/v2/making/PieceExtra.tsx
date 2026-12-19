import React from 'react';
import { Link } from 'react-router-dom';

import type { MakingElement } from '../../../data/v2/making';
import type { Artwork } from '../../../types';
import { pieceSlug } from '../../../utils/pieceSlug';
import PieceColours from './PieceColours';

/** What the piece the process is shown on adds to a step: its colours, the way onto a wall. */
const PieceExtra: React.FC<{ step: MakingElement; art: Artwork }> = ({ step, art }) => {
  switch (step.key) {
    case 'painting':
      return <PieceColours publicId={art.coverImage} />;
    case 'wall':
      return <Link to={`/room/${pieceSlug(art)}`} className="v2-link font-body text-sm self-start" data-to-room>See it on your wall</Link>;
    default:
      return null;
  }
};

export default PieceExtra;
