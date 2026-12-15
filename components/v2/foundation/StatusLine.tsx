import React from 'react';

import type { Artwork } from '../../../types';
import { availabilityFor, type PublicOriginal } from '../../../utils/originals';

/**
 * One true line about one size of one work (features.md F6). The words come
 * from availabilityFor, so "available" only ever appears for a counted original,
 * and an unreadable stock record reads as "Confirm availability".
 */
const StatusLine: React.FC<{
  art: Pick<Artwork, 'id' | 'availability' | 'sizeVariants' | 'madeToOrderSizes'>;
  size: string;
  originals: PublicOriginal[] | null;
  loaded: boolean;
  className?: string;
  prefix?: string;
}> = ({ art, size, originals, loaded, className = '', prefix }) => {
  const status = availabilityFor(art, size, loaded ? originals : null);
  return (
    <span className={className} data-status={loaded ? status.kind : 'checking'}>
      {prefix}
      {loaded ? status.label : 'Checking availability'}
      {loaded && status.dispatchRegion ? ` · ships from ${status.dispatchRegion}` : ''}
    </span>
  );
};

export default StatusLine;
