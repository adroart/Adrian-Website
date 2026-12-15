import React from 'react';
import { Link } from 'react-router-dom';

import Globe from './Globe';
import { placementSentence, useAtlasField } from './useAtlasField';

/**
 * The foot of every v2 page (spaces.md, The Globe foot): the small gold globe
 * with its lights, the count of placed works in words when there is one, and
 * one link. With no public placements yet only the studio ember is lit and the
 * sentence is absent.
 */
const GlobeFoot: React.FC = () => {
  const { placements } = useAtlasField();
  const sentence = placementSentence(placements);
  const lights = (placements ?? []).map((p) => ({ lat: p.lat, lng: p.lng, kind: 'placed' as const, label: p.city }));
  return (
    <footer
      className="border-t border-v2-line px-5 md:px-8 py-14 flex flex-col items-center text-center gap-5"
      data-v2-furniture="globe-foot"
    >
      <Globe lights={lights} size={140} title="The globe, with one light for each placed work and the studio in Bali" />
      {sentence && <p className="font-body text-sm text-v2-ink-muted">{sentence}</p>}
      <Link to="/atlas" className="v2-caps text-sm text-v2-brass hover:text-v2-ink">Explore the Atlas</Link>
      <p className="v2-data text-v2-ink-muted mt-4">
        <Link to="/privacy" className="hover:text-v2-ink">Privacy</Link>
        {' · '}
        <Link to="/terms" className="hover:text-v2-ink">Terms</Link>
      </p>
    </footer>
  );
};

export default GlobeFoot;
