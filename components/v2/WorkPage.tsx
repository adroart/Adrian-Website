import React, { useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../data/mockData';
import { useOriginals } from '../../hooks/useOriginals';
import { useMetaTags } from '../../hooks/useMetaTags';
import { formatPrice } from '../../utils/formatPrice';
import { inquiryHref } from '../../utils/inquiryLink';
import { img } from '../../utils/media';
import { availabilityFor, hasAvailableOriginal, sizesOf, ONE_SIZE } from '../../utils/originals';
import { isLegacyPieceParam, piecePath, resolvePiece } from '../../utils/pieceSlug';
import { ulMetaDescription, ulMetaTitle } from '../../utils/universalLanguage';
import ArtImage from '../ArtImage';
import NotFound from '../NotFound';
import { altFor, displayTitle, metaLine } from './workDisplay';

/**
 * Version 2 work page (todo/plans/rebuild/v2-next.md, step S2).
 * One photo, the facts, sizes as words, the status as one true line, and one
 * action that carries the exact selection into the inquiry.
 */
const WorkPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { originals, loaded } = useOriginals();

  const art = useMemo(() => resolvePiece(FULL_ARCHIVE, id), [id]);

  useEffect(() => {
    if (art && isLegacyPieceParam(art, id)) {
      navigate(piecePath(art) + location.search, { replace: true, state: location.state });
    }
  }, [art, id, navigate, location.search, location.state]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [art?.id]);

  const isUL = art?.series === 'Universal Language';
  useMetaTags({
    title: art ? (isUL ? ulMetaTitle(art) : displayTitle(art)) : undefined,
    description: art
      ? (isUL ? ulMetaDescription(art) : `${displayTitle(art)} by Adrian Rasmussen · ${art.category}${art.dimensions ? ` · ${art.dimensions}` : ''}`)
      : undefined,
    image: art ? `https://adrianrasmussen.com${img(art.coverImage, { w: 1200, h: 630, crop: 'fill', format: 'jpg' })}` : undefined,
  });

  if (!art) return <NotFound />;

  const sizes = sizesOf(art);
  const variants = art.sizeVariants ?? art.madeToOrderSizes;
  const requested = searchParams.get('size');
  const fallbackSize =
    sizes.find((s) => availabilityFor(art, s, originals).kind === 'available')
    ?? sizes.find((s) => variants?.find((v) => v.size === s)?.availability === 'IN_STOCK')
    ?? sizes[0];
  const size = requested && sizes.includes(requested) ? requested : fallbackSize;
  const variant = variants?.find((v) => v.size === size);
  const status = availabilityFor(art, size, loaded ? originals : null);
  const price = variant?.price ?? (art.availability !== 'SOLD' ? art.price : undefined);

  const chooseSize = (next: string) => {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set('size', next);
        return params;
      },
      { replace: true, state: location.state },
    );
  };

  const askHref = inquiryHref({
    pieceId: art.id,
    size: size === ONE_SIZE ? undefined : size,
    purchase: status.kind !== 'collected',
    availability: status.label,
  });
  const commissionHref = inquiryHref({ pieceId: art.id, purchase: false });
  const primaryLabel =
    status.kind === 'available' || status.kind === 'reserved' || status.kind === 'confirm'
      ? 'Ask about this original'
      : status.kind === 'made_to_order'
        ? 'Ask about this size'
        : 'Commission a piece like this';

  const family = FULL_ARCHIVE
    .filter((a) => a.id !== art.id && a.series && a.series === art.series)
    .sort((a, b) => Number(hasAvailableOriginal(b.id, originals)) - Number(hasAvailableOriginal(a.id, originals)))
    .slice(0, 3);

  const back = (location.state as { from?: string } | null)?.from ?? '/collection';
  const story = (art.longDescription || art.description || '').split(/\n{2,}/).filter(Boolean);

  return (
    <article className="bg-surface-page min-h-screen pt-20 md:pt-28 pb-16" data-v2="work-page">
      <div className="max-w-6xl mx-auto md:px-6 md:grid md:grid-cols-12 md:gap-10">
        <div className="md:col-span-7">
          <ArtImage
            publicId={art.coverImage}
            alt={altFor(art)}
            variant="gallery"
            className="max-h-[80svh] w-full object-contain bg-paper-100"
            loading="eager"
          />
        </div>

        <div className="px-5 md:px-0 md:col-span-5 md:sticky md:top-28 md:self-start pt-6 md:pt-0">
          <h1 className="font-display text-4xl leading-tight text-wood-900">{displayTitle(art)}</h1>
          <p className="font-body text-sm text-wood-600 mt-2">{metaLine(art)}</p>

          {sizes.length > 1 && (
            <div className="mt-6">
              <p className="font-label text-xs uppercase tracking-[0.15em] text-wood-600 mb-2" id="size-label">Size</p>
              <div className="flex flex-wrap gap-2" role="group" aria-labelledby="size-label">
                {sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="chip"
                    aria-pressed={s === size}
                    onClick={() => chooseSize(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="font-body text-base text-wood-900 mt-5" aria-live="polite" data-status={status.kind}>
            {sizes.length > 1 ? `${size} · ` : ''}
            {loaded ? status.label : 'Checking availability'}
            {status.dispatchRegion ? ` · ships from ${status.dispatchRegion}` : ''}
          </p>
          {price != null && <p className="font-display text-2xl text-wood-900 mt-1">{formatPrice(price)}</p>}

          <div className="mt-6 flex flex-col gap-3">
            <Link to={askHref} className="btn btn-primary btn-block">{primaryLabel}</Link>
            {primaryLabel !== 'Commission a piece like this' && (
              <Link to={commissionHref} className="btn btn-ghost self-start">Commission a piece like this</Link>
            )}
          </div>

          {art.dimensions && sizes.length <= 1 && (
            <p className="font-body text-sm text-wood-600 mt-6">{art.dimensions}</p>
          )}

          {story.length > 0 && (
            <div className="mt-8 space-y-4 font-body text-base leading-prose text-wood-800 max-w-[62ch]">
              {story.map((p, i) => <p key={i}>{p}</p>)}
            </div>
          )}
        </div>
      </div>

      {family.length > 0 && (
        <section className="max-w-6xl mx-auto px-5 md:px-6 mt-12" aria-labelledby="family-heading">
          <h2 id="family-heading" className="font-display text-2xl text-wood-900 mb-4">More from {art.series}</h2>
          <ul className="grid grid-cols-3 gap-3">
            {family.map((a) => (
              <li key={a.id}>
                <Link to={piecePath(a)} state={{ from: back }} className="block group">
                  <ArtImage publicId={a.coverImage} alt={altFor(a)} variant="tile" />
                  <span className="block font-body text-sm text-wood-800 mt-2">{displayTitle(a)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="max-w-6xl mx-auto px-5 md:px-6 mt-10">
        <Link to={back} className="btn btn-ghost">Back to the collection</Link>
      </div>
    </article>
  );
};

export default WorkPage;
