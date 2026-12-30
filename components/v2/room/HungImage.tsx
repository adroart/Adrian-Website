import React from 'react';

import { cutoutFor } from '../../../data/v2/cutouts';
import type { Artwork } from '../../../types';
import { imageSrc } from '../../../utils/media';
import ArtImage from '../../ArtImage';
import DetailSharp from '../piece/DetailSharp';

/**
 * A piece as it hangs in a room: its clean cut-out when it has one
 * (data/v2/cutouts.ts), else its photograph cropped to fill its true-size box,
 * so a photograph's background never makes the piece look smaller than it is.
 */
const HungImage: React.FC<{ art: Pick<Artwork, 'id' | 'coverImage'>; alt: string; /** Seen from close by (S16): the full photograph is laid over the cut-out. */ close?: boolean }> = ({ art, alt, close = false }) => {
  const cut = cutoutFor(art);
  // The picture always keeps its own shape inside the box: art is never stretched (A43).
  if (cut) return (
    <>
      <img src={imageSrc(cut, { w: 1400 })} alt={alt} className="w-full h-full object-contain pointer-events-none" draggable={false} data-cutout />
      <DetailSharp art={art} on={close} />
    </>
  );
  return <ArtImage publicId={art.coverImage} alt={alt} variant="product" className="object-cover pointer-events-none" draggable={false} />;
};

export default HungImage;
