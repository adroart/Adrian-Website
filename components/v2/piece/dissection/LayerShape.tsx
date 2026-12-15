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

const LayerShape: React.FC<{ layer: DissectionLayer; index: number; viewBox: string; className?: string }> = ({ layer, index, viewBox, className = '' }) => {
  if (!layer.svgPath && layer.url) {
    return <img src={layer.url} alt="" className={`w-full h-full object-contain ${className}`} draggable={false} />;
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
