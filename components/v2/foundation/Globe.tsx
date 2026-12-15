import React, { useId, useMemo, useRef, useState } from 'react';

import { LAND } from '../../../data/v2/globe/land';
import { STUDIO_EMBER } from '../../../data/v2/globe/venues';
import { linePath, project, type GlobeView } from './projection';

export interface GlobeLight {
  lat: number;
  lng: number;
  kind: 'placed' | 'venue' | 'studio';
  label: string;
}

/**
 * The still globe (phase 1): a dark bronze body, the graticule and coarse
 * coastlines engraved as gold lines, and one small warm light per placed work.
 * Drawn in SVG, no 3D. With `turnable` a sideways drag turns it.
 */
const Globe: React.FC<{
  lights: GlobeLight[];
  size?: number;
  view?: GlobeView;
  turnable?: boolean;
  className?: string;
  title: string;
}> = ({ lights, size = 220, view: initialView = { lat: 12, lng: 100 }, turnable = false, className = '', title }) => {
  const [view, setView] = useState<GlobeView>(initialView);
  const drag = useRef<{ x: number; lng: number } | null>(null);
  const gradientId = useId().replace(/:/g, '');
  const r = 100;

  const graticule = useMemo(() => {
    const lines: string[] = [];
    for (let lng = -180; lng < 180; lng += 20) {
      const pts: Array<[number, number]> = [];
      for (let lat = -80; lat <= 80; lat += 10) pts.push([lng, lat]);
      lines.push(linePath(pts, view, r, false, 2));
    }
    for (let lat = -60; lat <= 60; lat += 20) {
      const pts: Array<[number, number]> = [];
      for (let lng = -180; lng <= 180; lng += 10) pts.push([lng, lat]);
      lines.push(linePath(pts, view, r, false, 2));
    }
    return lines;
  }, [view]);

  const land = useMemo(() => LAND.map((shape) => linePath(shape, view, r, true, 4)), [view]);

  const all: GlobeLight[] = [
    ...lights,
    { lat: STUDIO_EMBER.lat, lng: STUDIO_EMBER.lng, kind: 'studio', label: STUDIO_EMBER.label },
  ];

  const onPointerDown = (e: React.PointerEvent) => {
    if (!turnable) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, lng: view.lng };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const lng = drag.current.lng - (e.clientX - drag.current.x) * 0.5;
    setView((v) => ({ ...v, lng: ((lng + 540) % 360) - 180 }));
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  return (
    <svg
      viewBox="-110 -110 220 220"
      width={size}
      height={size}
      role="img"
      aria-label={title}
      className={`block max-w-full h-auto ${turnable ? 'cursor-grab touch-pan-y' : ''} ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      data-globe
    >
      <defs>
        <radialGradient id={`g${gradientId}`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" style={{ stopColor: 'var(--color-v2-brass-deep)' }} />
          <stop offset="70%" style={{ stopColor: 'var(--color-v2-raised)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--color-v2-ground)' }} />
        </radialGradient>
      </defs>
      <circle r={r} fill={`url(#g${gradientId})`} style={{ stroke: 'var(--color-v2-brass-deep)' }} strokeWidth={0.8} />
      <g fill="none" style={{ stroke: 'var(--color-v2-brass)' }} strokeWidth={0.35} opacity={0.45}>
        {graticule.map((d, i) => <path key={i} d={d} />)}
      </g>
      <g fill="none" style={{ stroke: 'var(--color-v2-brass)' }} strokeWidth={0.9} strokeLinejoin="round" opacity={0.9}>
        {land.map((d, i) => <path key={i} d={d} />)}
      </g>
      <g>
        {all.map((light, i) => {
          const p = project(light.lat, light.lng, view);
          if (!p) return null;
          const studio = light.kind === 'studio';
          return (
            <circle
              key={i}
              cx={p.x * r}
              cy={p.y * r}
              r={studio ? 3.2 : 2.4}
              style={{ fill: studio ? 'var(--color-v2-brass)' : 'var(--color-v2-ink)' }}
              opacity={studio ? 0.75 : 1}
              data-light={light.kind}
            >
              <title>{light.label}</title>
            </circle>
          );
        })}
      </g>
    </svg>
  );
};

export default Globe;
