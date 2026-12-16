import React from 'react';

import type { DissectionLayer } from './types';

/** Fills by depth, from the v2 palette, so placeholder layers read as wood and brass. */
const FILLS = [
  'var(--color-v2-raised)',
  'var(--color-v2-brass-deep)',
  'var(--color-v2-line-strong)',
  'var(--color-v2-brass)',
  'var(--color-v2-ink-muted)',
  'var(--color-v2-brass-deep)',
  'var(--color-v2-ink)',
];

/** Depth of the edge behind a real layer picture, in px. */
const EDGE_STEPS = [1, 2, 3, 4];

const LayerShape: React.FC<{ layer: DissectionLayer; index: number; viewBox: string; className?: string }> = ({ layer, index, viewBox, className = '' }) => {
  if (!layer.svgPath && layer.url) {
    // A real layer picture. A few darkened copies sit just behind it so the
    // sheet reads as solid wood with an edge, not a flat card.
    return (
      <div className={`relative w-full h-full [transform-style:preserve-3d] ${className}`}>
        {EDGE_STEPS.map((z) => (
          <img
            key={z}
            src={layer.url}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="absolute inset-0 w-full h-full object-contain"
            style={{ transform: `translateZ(${-z}px)`, filter: 'brightness(0.38)' }}
          />
        ))}
        <img src={layer.url} alt="" className="absolute inset-0 w-full h-full object-contain" draggable={false} />
      </div>
    );
  }
  return (
    <svg viewBox={viewBox} className={`w-full h-full ${className}`} aria-hidden="true">
      <path
        d={layer.svgPath}
        fillRule="evenodd"
        style={{ fill: layer.fill ?? FILLS[index % FILLS.length], stroke: 'var(--color-v2-brass)' }}
        strokeWidth={0.4}
      />
    </svg>
  );
};

export default LayerShape;
