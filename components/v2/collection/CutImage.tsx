import React, { useEffect, useRef, useState } from 'react';

import { dropWhiteUrl } from '../../../utils/dropWhite';

/**
 * A photograph of a work with any white backdrop dropped out
 * (utils/dropWhite.ts), so the piece stands on the dark canvas by its own
 * outline. It fades in once it is known whether there is white to drop, so a
 * white square never flashes first; a sharper picture swaps in under the one
 * already showing.
 */
const CutImage: React.FC<{ src: string; className?: string; wait?: number }> = ({ src, className = '', wait = 0 }) => {
  const [shown, setShown] = useState<string | null>(null);
  // `wait` holds back only the first picture, so a canvas can load from its centre outward.
  const first = useRef(true);
  useEffect(() => {
    let current = true;
    const load = () => {
      dropWhiteUrl(src).then((url) => {
        if (current) setShown(url);
      });
    };
    const timer = first.current && wait > 0 ? window.setTimeout(load, wait) : (load(), 0);
    first.current = false;
    return () => {
      current = false;
      if (timer) window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
