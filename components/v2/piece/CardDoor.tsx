import React from 'react';
import { useLocation } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { companionCardUrl, contextualCardReturn } from '../../../utils/universalLanguage';

/**
 * The card (canon/why/totality.md, connector 6; canon/journeys.md, gap J2).
 * Each of the 64 Universal Language sculptures is also a card on Mandala
 * Codes. One door out to that card, by name and showing where it leads, and
 * for someone who came here from a reading, the way back to it. Both lines are
 * the ones the live piece page already carries. Nothing shows for other series.
 */
const CardDoor: React.FC<{ art: Artwork; className?: string }> = ({ art, className = '' }) => {
  const location = useLocation();
  const cardUrl = companionCardUrl(art);
  if (!cardUrl) return null;
  const origin = (location.state as { oracleOrigin?: unknown } | null)?.oracleOrigin;
  const back = contextualCardReturn(art, location.search, origin);
  return (
    <p className={`v2-data text-v2-ink-muted ${className}`} data-card-door>
      <a href={back ?? cardUrl} className="v2-link" data-card-link={back ? 'return' : 'card'}>
        {back ? 'Return to your reading on Mandala Codes' : 'Explore this piece’s companion card on Mandala Codes'}
      </a>
    </p>
  );
};

export default CardDoor;
