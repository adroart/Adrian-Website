import React, { useEffect, useState } from 'react';

import { dropWhiteUrl } from '../../../utils/dropWhite';

/**
 * A photograph of a work with any white backdrop dropped out
 * (utils/dropWhite.ts), so the piece stands on the dark canvas by its own
 * outline. It fades in once it is known whether there is white to drop, so a
 * white square never flashes first; a sharper picture swaps in under the one
 * already showing.
 */
const CutImage: React.FC<{ src: string; className?: string }> = ({ src, className = '' }) => {
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    dropWhiteUrl(src).then((url) => {
      if (current) setShown(url);
    });
    return () => {
      current = false;
    };
  }, [src]);
  return (
    <img
      src={shown ?? undefined}
      alt=""
      decoding="async"
      draggable={false}
      className={`v2-cut ${className}`}
      data-cut={shown === null ? undefined : shown === src ? 'whole' : 'dropped'}
    />
  );
};

export default CutImage;
