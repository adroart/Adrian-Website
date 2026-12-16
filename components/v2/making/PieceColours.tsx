import React, { useEffect, useState } from 'react';

import { img } from '../../../utils/media';
import { paletteFrom } from '../../../utils/v2/palette';

/**
 * The colours in this piece, read from its photograph in the visitor's own
 * browser (utils/v2/palette.ts). Shows nothing until the photograph has been
 * read, and nothing at all if it cannot be.
 */
const PieceColours: React.FC<{ publicId: string }> = ({ publicId }) => {
  const [colours, setColours] = useState<string[]>([]);

  useEffect(() => {
    let live = true;
    setColours([]);
    const image = new Image();
    image.onload = () => {
      try {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(image, 0, 0, size, size);
        const found = paletteFrom(ctx.getImageData(0, 0, size, size).data);
        if (live) setColours(found);
      } catch {
        // A photograph that cannot be read simply shows no colours.
      }
    };
    image.src = img(publicId, { w: 200 });
    return () => {
      live = false;
    };
  }, [publicId]);

  if (colours.length < 2) return null;
  return (
    <div className="flex flex-col gap-2" data-piece-colours>
      <p className="v2-data text-v2-ink-muted">The colours in this piece, read from its photograph</p>
      <ul className="flex h-10" aria-label="The colours in this piece">
        {colours.map((c) => (
          <li key={c} className="flex-1" style={{ background: c }} aria-label={c} />
        ))}
      </ul>
    </div>
  );
};

export default PieceColours;
