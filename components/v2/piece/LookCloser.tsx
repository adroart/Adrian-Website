import React from 'react';

import { img } from '../../../utils/media';

/** Three areas of the existing photograph, as background positions. */
const CROPS = ['30% 30%', '50% 50%', '70% 68%'] as const;

/**
 * Look closer: three details cropped from the one photograph the piece
 * already has, so a page with a single photograph still opens up. No new
 * photography is needed (Adrian, 16 December). Each detail is the same
 * picture at a larger scale, shown as a crop, labelled as a detail.
 */
const LookCloser: React.FC<{ src: string; title: string }> = ({ src, title }) => {
  const url = img(src, { w: 1600 });
  return (
    <section aria-label="Look closer" data-look-closer className="mt-6 flex flex-col gap-3">
      <p className="v2-caps text-xs text-v2-ink-muted">Look closer</p>
      <ul className="grid grid-cols-3 gap-2 md:gap-3">
        {CROPS.map((pos, i) => (
          <li key={pos}>
            <div
              role="img"
              aria-label={`${title}, detail ${i + 1} of 3 from the photograph`}
              className="v2-detail aspect-square w-full"
              style={{ backgroundImage: `url("${url}")`, backgroundPosition: pos }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
};

export default LookCloser;
