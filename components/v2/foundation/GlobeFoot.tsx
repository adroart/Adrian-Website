import FootLine from './FootLine';
import React, { useId, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useAccount } from '../../../lib/account/useAccount';
import GlobeCanvas, { useGlobeLights, type GlobeHandle } from './globe/GlobeCanvas';
import GlobeZoom from './globe/GlobeZoom';
import HonestLabel from './HonestLabel';
import { placementSentence, useAtlasField } from './useAtlasField';
import { atlasLightPath } from './v2Paths';

/**
 * The foot of every v2 page: the horizon (Adrian, 16 December 2026, render
 * G2). The curve of a huge dark world along the bottom, bronze-gold land, a
 * warm glow on the limb and every work's light on it. The words above it and a
 * touch on the Earth both lead to the Atlas. On a piece page the globe turns
 * to that work's light.
 *
 * Adrian, 30 December 2026: "the bottom area should be over the earth so the
 * earth is the last thing you see". The email, Sign in, Privacy and Terms lie
 * on the Earth, which runs to the very end of the page. It can be pinched and
 * turned where it stands.
 */
const GlobeFoot: React.FC<{ work?: { id: string; title: string } }> = ({ work }) => {
  const { placements } = useAtlasField();
  const sentence = placementSentence(placements);
  const globe = useGlobeLights(work);
  const describedBy = useId();
  const navigate = useNavigate();
  const earth = useRef<GlobeHandle | null>(null);
  const down = useRef<{ x: number; y: number; id: number } | null>(null);
  // The way in for someone who lives with a piece (canon/journeys.md, gap J7).
  const { isSignedIn } = useAccount();
  const to = work ? atlasLightPath(work.id) : '/atlas';
  return (
    <footer className="v2-foot border-t border-v2-line" data-v2-furniture="globe-foot">
      <Link to={to} className="group v2-foot-way" aria-describedby={describedBy} data-globe-foot-link>
        {sentence && <span className="font-body text-sm text-v2-ink-muted">{sentence}</span>}
        <span className="v2-caps text-sm text-v2-brass group-hover:text-v2-ink">Explore the Atlas</span>
      </Link>
      <p id={describedBy} className="sr-only">{globe.description}</p>
      <div className="v2-foot-earth">
        {/* A touch goes to the Atlas, as the words above do; a drag or a pinch stays here and moves the planet. */}
        <div
          onPointerDown={(e) => { down.current = down.current ? { ...down.current, id: -1 } : { x: e.clientX, y: e.clientY, id: e.pointerId }; }}
          onPointerUp={(e) => {
            const from = down.current;
            down.current = null;
            if (from && from.id === e.pointerId && e.button === 0 && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) navigate(to);
          }}
          onPointerCancel={() => { down.current = null; }}
          data-globe-foot-earth
        >
          <GlobeCanvas ref={earth} mode="horizon" work={work} className="v2-horizon" decorative />
        </div>
        <GlobeZoom globe={earth} className="v2-foot-zoom" />
        <div className="v2-foot-line">
          {globe.sample && (
            <HonestLabel kind="placeholder" className="px-5">Sample lights on the preview, not real placements</HonestLabel>
          )}
          <p className="v2-data text-v2-ink px-5">
            <FootLine isSignedIn={isSignedIn} />
          </p>
        </div>
      </div>
    </footer>
  );
};

export default GlobeFoot;
