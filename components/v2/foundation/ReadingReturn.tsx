import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import { cardUrl, currentReading, keepReading } from '../../../utils/reading';
import HexagramMark from './HexagramMark';

/**
 * For someone who came from a card on Mandala Codes: the way back to their
 * reading stands in every room of the visit, with that card's own sign: in the
 * bar on a wide screen, at the lower right on a phone. The words are the ones the piece page already used for it.
 */
const ReadingReturn: React.FC = () => {
  const { search } = useLocation();
  useEffect(() => keepReading(search), [search]);
  const card = currentReading(search);
  if (card === null) return null;
  return (
    <a href={cardUrl(card)} className="v2-reading-return" aria-label="Return to your reading on Mandala Codes" data-reading-return={card}>
      <HexagramMark card={card} />
      <span className="v2-reading-long">Return to your reading</span>
      <span className="v2-reading-short" aria-hidden="true">Your reading</span>
    </a>
  );
};

export default ReadingReturn;
