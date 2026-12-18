import React from 'react';
import { Link } from 'react-router-dom';

import { CHAPTERS, MAKING_PATH, opensMaking } from '../../../data/v2/making';
import type { Artwork } from '../../../types';

/**
 * How it is made, as a door (Adrian, 16 December 2026, H14: "how it is made
 * should go into another type of page"). One still from his studio film opens
 * the making, his process, at /making. It is not on every piece (P35: "The how
 * it is made is not supposed to be for every single piece"): only the pieces
 * named in MAKING_DOORS carry it. Real footage only (P27).
 */
const MakingDoor: React.FC<{ art: Artwork; className?: string }> = ({ art, className = '' }) => {
  if (!opensMaking(art)) return null;
  const still = CHAPTERS.painting.poster;
  return (
    <Link to={MAKING_PATH} className={`v2-making-door group ${className}`} data-open-making>
      {still && <img src={still} alt="" aria-hidden="true" loading="lazy" />}
      <span className="v2-caps text-sm text-v2-ink group-hover:text-v2-brass">How it is made</span>
    </Link>
  );
};

export default MakingDoor;
