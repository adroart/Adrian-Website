import React from 'react';

import { GRID_MOMENTS } from '../../../data/v2/gridWords';

/**
 * What comes home with a piece, said before anyone pays (Adrian, 29 December 2026, H35). His name for the living
 * record was "a digital certification system"; a buyer already knows a certificate, so that word leads. The first
 * line is the heading of the keeper's certificate (components/collector/legacy/CertificateScreen.tsx), the second is
 * Adrian's own, from gridWords. No link: nothing under buying leads away from it (H14).
 */
export const CERTIFICATE = 'Certificate of authenticity';

const ComesWith: React.FC<{ image: string }> = ({ image }) => (
  <div className="v2-comes-with" data-comes-with>
    <span className="v2-comes-with-piece" aria-hidden="true"><img src={image} alt="" loading="lazy" /></span>
    <span className="flex flex-col gap-1.5">
      <span className="v2-cfg-name">{CERTIFICATE}</span>
      <span className="v2-cfg-sub">{GRID_MOMENTS.words}</span>
    </span>
  </div>
);

export default ComesWith;
