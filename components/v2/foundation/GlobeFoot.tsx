import React, { useId } from 'react';
import { Link } from 'react-router-dom';

import { useAccount } from '../../../lib/account/useAccount';
import GlobeCanvas, { useGlobeLights } from './globe/GlobeCanvas';
import HonestLabel from './HonestLabel';
import { placementSentence, useAtlasField } from './useAtlasField';
import { atlasLightPath } from './v2Paths';

/**
 * The foot of every v2 page: the horizon (Adrian, 16 December 2026, render
 * G2). The curve of a huge dark world along the bottom, bronze-gold land, a
 * warm glow on the limb, and every work's light joined by thin brass grid
 * lines. The whole horizon leads to the Atlas. On a piece page the globe turns
 * to that work's light and its lines are brighter. With no public placements
 * only the studio ember is lit and the sentence is absent; the v2 preview adds
 * a labelled sample set instead.
 */
const GlobeFoot: React.FC<{ work?: { id: string; title: string } }> = ({ work }) => {
  const { placements } = useAtlasField();
  const sentence = placementSentence(placements);
  const globe = useGlobeLights(work);
  const describedBy = useId();
  // The way in for someone who lives with a piece (canon/journeys.md, gap J7).
  const { isSignedIn } = useAccount();
  return (
    <footer className="border-t border-v2-line flex flex-col items-center text-center" data-v2-furniture="globe-foot">
      <Link to={work ? atlasLightPath(work.id) : '/atlas'} className="group block w-full pt-14" aria-describedby={describedBy} data-globe-foot-link>
        <span className="flex flex-col items-center gap-3 px-5">
          {sentence && <span className="font-body text-sm text-v2-ink-muted">{sentence}</span>}
          <span className="v2-caps text-sm text-v2-brass group-hover:text-v2-ink">Explore the Atlas</span>
        </span>
        <GlobeCanvas mode="horizon" work={work} className="v2-horizon" decorative />
      </Link>
      <p id={describedBy} className="sr-only">{globe.description}</p>
      {globe.sample && (
        <HonestLabel kind="placeholder" className="px-5 pt-3">Sample lights on the preview, not real placements</HonestLabel>
      )}
      <p className="v2-data text-v2-ink-muted py-6">
        <Link to="/account" className="hover:text-v2-ink" data-foot-account>{isSignedIn ? 'Your account' : 'Sign in'}</Link>
        {' · '}
        <Link to="/privacy" className="hover:text-v2-ink">Privacy</Link>
        {' · '}
        <Link to="/terms" className="hover:text-v2-ink">Terms</Link>
      </p>
    </footer>
  );
};

export default GlobeFoot;
