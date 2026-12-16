import React from 'react';

import { cutoutAt } from '../../../data/v2/cutouts';
import type { Artwork } from '../../../types';
import ArtImage, { type ArtImageProps } from '../../ArtImage';

/**
 * A piece's picture with no white behind it (canon A33, Adrian, 16 December
 * 2026: "remove these whites permanently"): its clean cut-out where one
 * exists (data/v2/cutouts.ts), else its photograph as before. `px` is the
 * widest it is shown, so small places load the small cut-out.
 */
const PieceImage: React.FC<Omit<ArtImageProps, 'publicId'> & { art: Pick<Artwork, 'id' | 'coverImage'>; px: number }> = ({ art, px, variant, className, alt, loading, ...rest }) => {
  const cut = cutoutAt(art, px);
  if (cut) return <img src={cut} alt={alt ?? ''} loading={loading ?? 'lazy'} decoding="async" className={className} data-cutout {...rest} />;
  return <ArtImage publicId={art.coverImage} alt={alt} variant={variant} className={className} loading={loading} {...rest} />;
};

export default PieceImage;
