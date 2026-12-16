import React from 'react';
import { Link } from 'react-router-dom';

import { CHAPTERS, makingFor, makingPath } from '../../../data/v2/making';
import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';

/**
 * How it is made, as a door (Adrian, 16 December 2026, H14: "how it is made
 * should go into another type of page"). One still from his studio film,
 * the airbrush for a painted piece or the laser for an engraving, opens the
 * piece's own making page (components/v2/making/PieceMakingPage.tsx, owned by
 * the making thread). Real footage only (P27).
 */
const MakingDoor: React.FC<{ art: Artwork; className?: string }> = ({ art, className = '' }) => {
  const engraved = makingFor(art).some((e) => e.key === 'engraving');
  const still = (engraved ? CHAPTERS.cutting : CHAPTERS.painting).poster;
  return (
    <Link to={makingPath(piecePath(art))} className={`v2-making-door group ${className}`} data-open-making>
      {still && <img src={still} alt="" aria-hidden="true" loading="lazy" />}
      <span className="v2-caps text-sm text-v2-ink group-hover:text-v2-brass">How it is made</span>
    </Link>
  );
};

export default MakingDoor;
