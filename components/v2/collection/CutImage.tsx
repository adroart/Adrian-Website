import React, { useEffect, useRef, useState } from 'react';

import { dropWhiteUrl, isReadableUrl } from '../../../utils/dropWhite';

/**
 * A picture of a work with no white behind it: its baked cut-out when it
 * has one (A33), else its photograph with any white backdrop dropped out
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
      // A baked cut-out (data/v2/cutouts.ts) is already clean: show it as it is.
      if (src.startsWith('/v2/cutouts')) {
        setShown(src);
        return;
      }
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
      crossOrigin={shown && isReadableUrl(shown) ? 'anonymous' : undefined}
      alt=""
      decoding="async"
      draggable={false}
      className={`v2-cut ${className}`}
      data-cut={shown === null ? undefined : shown.startsWith('/v2/cutouts') ? 'baked' : shown.startsWith('blob:') ? 'dropped' : shown === src ? 'unread' : 'whole'}
    />
  );
};

export default CutImage;
