import React from 'react';

import { hexagramLines } from '../../../utils/reading';

/** A card's own sign, drawn in six lines. */
const HexagramMark: React.FC<{ card: number; className?: string }> = ({ card, className }) => {
  const lines = hexagramLines(card);
  if (!lines) return null;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" data-hexagram={card}>
      {lines.map((whole, i) => {
        const y = 20 - i * 3.2;
        return whole
          ? <path key={i} d={`M4 ${y}H20`} />
          : <path key={i} d={`M4 ${y}H10.4M13.6 ${y}H20`} />;
      })}
    </svg>
  );
};

export default HexagramMark;
