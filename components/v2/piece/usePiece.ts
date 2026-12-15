import { useEffect, useMemo } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import type { Artwork } from '../../../types';
import { availabilityFor, sizesOf, type PublicOriginal } from '../../../utils/originals';
import { isLegacyPieceParam, pieceSlug, resolvePiece } from '../../../utils/pieceSlug';

/** The piece named in the URL. Old id URLs (/creations/UL-102) move to the slug, keeping the query. */
export function usePieceFromParams(base: '/creations' | '/room'): Artwork | undefined {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const art = useMemo(() => resolvePiece(FULL_ARCHIVE, id), [id]);
  useEffect(() => {
    if (art && isLegacyPieceParam(art, id)) {
      navigate(`${base}/${pieceSlug(art)}${location.search}`, { replace: true, state: location.state });
    }
  }, [art, id, navigate, base, location.search, location.state]);
  return art;
}

/**
 * The selected size, from ?size= when it names a real size, otherwise the first
 * size with a counted original, then the first the catalogue has in stock,
 * then the first. Changing it rewrites the URL in place.
 */
export function useSelectedSize(art: Artwork | undefined, originals: PublicOriginal[] | null) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  if (!art) return { size: '', sizes: [] as string[], chooseSize: () => undefined };
  const sizes = sizesOf(art);
  const variants = art.sizeVariants ?? art.madeToOrderSizes;
  const requested = searchParams.get('size');
  const fallback =
    sizes.find((s) => availabilityFor(art, s, originals).kind === 'available')
    ?? sizes.find((s) => variants?.find((v) => v.size === s)?.availability === 'IN_STOCK')
    ?? sizes[0];
  const size = requested && sizes.includes(requested) ? requested : fallback;
  const chooseSize = (next: string) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('size', next);
        return p;
      },
      { replace: true, state: location.state },
    );
  return { size, sizes, chooseSize };
}
