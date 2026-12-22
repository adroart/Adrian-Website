import React, { useState } from 'react';

import { DETAIL_SOURCES } from '../../../data/v2/detailSources';
import { CUTOUTS, cutoutFor } from '../../../data/v2/cutouts';
import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';

/**
 * The sharp photograph under a detail. The cut-out the frame shows is about
 * 800 pixels, so a detail of it alone is soft. Once the visitor first goes
 * closer, the full photograph loads and is laid exactly over the cut-out
 * (its box in data/v2/detailSources.ts) and clipped to the cut-out's own
 * outline, so no backdrop ever shows. It fades in only once it has decoded,
 * and stays for the rest of the visit, so going in again is instant.
 */
const DetailSharp: React.FC<{ art: Pick<Artwork, 'id' | 'coverImage'>; on: boolean }> = ({ art, on }) => {
  const [wanted, setWanted] = useState(false);
  const [ready, setReady] = useState(false);
  const cut = cutoutFor(art);
  // The boxes were measured on the cut-outs in CUTOUTS; a piece shown with another cut-out keeps it alone.
  const box = cut && cut === CUTOUTS[art.id] ? DETAIL_SOURCES[art.id] : undefined;
  if (on && !wanted && box) setWanted(true);
  if (!box || !cut || !wanted) return null;
  const [x, y, w, h] = box;
  return (
    <div
      className={`v2-piece-sharp${ready && on ? ' is-ready' : ''}`}
      style={{ maskImage: `url("${cut}")`, WebkitMaskImage: `url("${cut}")` }}
      aria-hidden="true"
      data-detail-sharp
    >
      <img
        src={img(art.coverImage, { w: 2400 })}
        alt=""
        draggable={false}
        decoding="async"
        onLoad={() => setReady(true)}
        style={{ left: `${(-x / w) * 100}%`, top: `${(-y / h) * 100}%`, width: `${100 / w}%`, height: `${100 / h}%` }}
      />
    </div>
  );
};

export default DetailSharp;
