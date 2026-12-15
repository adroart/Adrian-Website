import React, { useEffect, useRef, useState } from 'react';

import HonestLabel from '../../foundation/HonestLabel';
import { useReducedMotion } from '../../foundation/useReducedMotion';
import LayerList from './LayerList';
import LayerShape from './LayerShape';
import { layerOffsets } from './offsets';
import type { DissectionSet } from './types';

/**
 * The Dissection viewer, phase 1 (dissection-and-light.md). Plain DOM and SVG
 * with CSS 3D transforms: each layer is a flat plane pushed along the depth
 * with translateZ, and the stack turns with rotateX and rotateY as it parts.
 * No three.js here; the real-time model arrives in phase 2 behind the same props.
 *
 * A horizontal slider pulls the layers apart and puts them back, so it never
 * fights vertical scroll on a phone. With reduced motion the layers are shown
 * side by side as a still list instead.
 */
const Dissection: React.FC<{
  set: DissectionSet;
  title: string;
  initialSpread?: number;
}> = ({ set, title, initialSpread = 0 }) => {
  const reduced = useReducedMotion();
  const [spread, setSpread] = useState(initialSpread);
  const [active, setActive] = useState<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stagePx, setStagePx] = useState(300);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setStagePx(Math.min(el.clientWidth * 0.55, 380)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [reduced]);

  const label = set.placeholder ? 'Placeholder layers, not the real piece' : '3D construction study';
  const { layers, viewBox } = set;

  if (reduced) {
    return (
      <section aria-label={`${title}, layers`} data-dissection="still">
        <HonestLabel>{label}</HonestLabel>
        <ol className="mt-4 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-3">
          {layers.map((layer, i) => (
            <li key={layer.id} className="flex flex-col gap-2">
              <div className="aspect-square"><LayerShape layer={layer} index={i} viewBox={viewBox} /></div>
              <span className="v2-data text-v2-ink-muted">{String(i + 1).padStart(2, '0')} · {layer.name} · {layer.thicknessMm} mm</span>
            </li>
          ))}
        </ol>
      </section>
    );
  }

  const offsets = layerOffsets(layers.map((l) => l.thicknessMm), spread / 100, stagePx);
  const middle = (offsets.z[0] + offsets.z[offsets.z.length - 1]) / 2;

  return (
    <section aria-label={`${title}, layers`} data-dissection="3d">
      <HonestLabel>{label}</HonestLabel>
      <div ref={stageRef} className="relative mt-3 h-[60svh] max-h-[520px] min-h-72 overflow-hidden [perspective:1400px]">
        <div
          className="absolute left-1/2 top-1/2 [transform-style:preserve-3d] transition-transform duration-300 ease-out motion-reduce:transition-none"
          style={{
            width: stagePx,
            height: stagePx,
            marginLeft: -stagePx / 2,
            marginTop: -stagePx / 2,
            transform: `rotateX(${offsets.rotateX}deg) rotateY(${offsets.rotateY}deg) translateZ(${-middle}px)`,
          }}
        >
          {layers.map((layer, i) => (
            <div
              key={layer.id}
              className="absolute inset-0 transition-[transform,opacity] duration-300 ease-out"
              style={{
                transform: `translateZ(${offsets.z[i] + (active === i ? 30 : 0)}px)`,
                opacity: active === null || active === i ? 1 : 0.25,
              }}
              data-layer-index={i}
            >
              <LayerShape layer={layer} index={i} viewBox={viewBox} />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <span className="v2-data text-v2-ink-muted" aria-hidden="true">Together</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={spread}
          onChange={(e) => setSpread(Number(e.target.value))}
          className="v2-range"
          aria-label="Pull the layers apart"
          aria-valuetext={spread === 0 ? 'Closed' : spread === 100 ? 'Fully apart' : `${spread} percent apart`}
        />
        <span className="v2-data text-v2-ink-muted" aria-hidden="true">Apart</span>
      </div>
      <LayerList layers={layers} active={active} onSelect={setActive} />
    </section>
  );
};

export default Dissection;
