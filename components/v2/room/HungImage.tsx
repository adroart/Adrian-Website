import React from 'react';

import { cutoutFor, FIT_TO_MEASURE } from '../../../data/v2/cutouts';
import type { Artwork } from '../../../types';
import { imageSrc } from '../../../utils/media';
import ArtImage from '../../ArtImage';

/**
 * A piece as it hangs in a room: its clean cut-out when it has one
 * (data/v2/cutouts.ts), else its photograph cropped to fill its true-size box,
 * so a photograph's background never makes the piece look smaller than it is.
 */
const HungImage: React.FC<{ art: Pick<Artwork, 'id' | 'coverImage'>; alt: string }> = ({ art, alt }) => {
  const cut = cutoutFor(art);
  // The measurement wins over the photo's shape where Adrian said so (S9).
  const fit = FIT_TO_MEASURE.has(art.id) ? 'object-fill' : 'object-contain';
  if (cut) return <img src={imageSrc(cut, { w: 1400 })} alt={alt} className={`w-full h-full ${fit} pointer-events-none`} draggable={false} data-cutout />;
  return <ArtImage publicId={art.coverImage} alt={alt} variant="product" className="object-cover pointer-events-none" draggable={false} />;
};

export default HungImage;
