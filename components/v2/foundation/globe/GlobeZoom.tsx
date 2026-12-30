import React from 'react';

import type { GlobeHandle } from './renderer';

/**
 * Closer and further, always in sight beside a planet (Adrian, 30 December
 * 2026: "the globe and the Atlas doesn't let you zoom into it"). Fingers and a
 * trackpad pinch do the same; these say that it can be done.
 */
const GlobeZoom: React.FC<{ globe: React.RefObject<GlobeHandle | null>; className?: string }> = ({ globe, className = '' }) => (
  <div className={`v2-globe-zoom ${className}`} role="group" aria-label="Zoom the planet" data-globe-zoom>
    <button type="button" aria-label="Closer" onClick={() => globe.current?.zoomBy(2.2)} data-globe-closer>+</button>
    <button type="button" aria-label="Further" onClick={() => globe.current?.zoomBy(1 / 2.2)} data-globe-further>−</button>
  </div>
);

export default GlobeZoom;
