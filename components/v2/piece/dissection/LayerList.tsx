import React from 'react';

import { layerCaption } from './moments';
import type { DissectionLayer } from './types';

/** The numbered rows under the stage, back panel first, captioned "3 of 8 · name · material · thickness". Tapping one brings it forward. */
const LayerList: React.FC<{
  layers: DissectionLayer[];
  active: number | null;
  onSelect: (index: number | null) => void;
}> = ({ layers, active, onSelect }) => (
  <ol className="mt-4 divide-y divide-v2-line border-y border-v2-line" aria-label="Layers, back to front">
    {layers.map((layer, i) => (
      <li key={layer.id}>
        <button
          type="button"
          className="w-full flex items-baseline gap-3 text-left px-1 py-3 v2-data text-v2-ink-muted hover:text-v2-ink aria-pressed:text-v2-ink"
          aria-pressed={active === i}
          onClick={() => onSelect(active === i ? null : i)}
        >
          {layerCaption(i, layers.length, layer)}
        </button>
        {active === i && layer.note && <p className="font-body text-sm text-v2-ink-muted px-1 pb-3">{layer.note}</p>}
      </li>
    ))}
  </ol>
);

export default LayerList;
