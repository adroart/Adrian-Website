import React from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { HERO_WORK_IDS, OPENING_WORK, physicalFor } from '../../../data/v2/experience';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { img } from '../../../utils/media';
import { sizesOf } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import GlobeFoot from '../foundation/GlobeFoot';
import { isPreview } from '../foundation/isPreview';
import MeasuredRule from '../foundation/MeasuredRule';
import Placeholder from '../foundation/Placeholder';
import StatusLine from '../foundation/StatusLine';
import { altFor, displayTitle, metaLine, openingWork, sizeSummary } from '../workDisplay';
import { DOORS } from '../commission/doors';
import { useReducedMotion } from '../foundation/useReducedMotion';

/** The studio film from the current site's Hero (same files, same poster). */
const HERO_VIDEO = '/media/video/adrian-website/site/hero/studio-creation-process.mp4';
const HERO_POSTER = '/media/image/video-posters/adrian-website/site/hero/studio-creation-process';

/**
 * The Opening (spaces.md section 1). Adrian, 16 December 2026: the opening is
 * about the artist, so it starts with the studio film from today's site, full
 * bleed with nothing laid over it, and his own two lines on a solid band beside
 * it (below it on a phone). One piece follows on the next screen.
 */
const OpeningPage: React.FC = () => {
  const { originals, loaded } = useOriginals();
  const preview = isPreview();
  const reduced = useReducedMotion();
  const work = FULL_ARCHIVE.find((a) => a.id === OPENING_WORK) ?? openingWork(FULL_ARCHIVE);
  const workSize = sizesOf(work).at(-1)!;
  const physical = physicalFor(work, workSize);
  const heroes = HERO_WORK_IDS.map((id) => FULL_ARCHIVE.find((a) => a.id === id)).filter((a): a is NonNullable<typeof a> => !!a);

  useMetaTags({
    title: 'Adrian Rasmussen | Bringing the Formless into Form',
    description: 'Original multi-dimensional wooden sculptures by Adrian Rasmussen, layered by hand in Bali. See all works, commission a piece, or explore where the works live.',
  });

  return (
    <div data-v2="opening">
      <section aria-labelledby="opening-heading" className="grid md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] md:min-h-[calc(100svh-4rem)]">
        {/* The studio film from today's site, with nothing laid over it (Adrian, 16 Dec: words on top of the art are hard to read). */}
        <div className="relative bg-v2-raised h-[34svh] md:h-auto overflow-hidden">
          <video
            className="absolute inset-0 w-full h-full object-cover"
            autoPlay={!reduced}
            muted
            loop
            playsInline
            preload="metadata"
            poster={HERO_POSTER}
            aria-hidden="true"
          >
            <source src={HERO_VIDEO} type="video/mp4" />
          </video>
        </div>
        <div className="bg-v2-ground flex flex-col justify-center gap-4 md:gap-6 px-5 md:px-12 py-6 md:py-16">
          <h1 id="opening-heading" className="v2-title">Bringing the formless into form</h1>
          <p className="font-body text-base md:text-lg leading-relaxed text-v2-ink-muted max-w-[34ch]">
            From intimate talismans to immersive spaces. Woven from light, geometry, and intention.
          </p>
          <nav aria-label="Ways in" className="flex flex-wrap md:flex-col gap-x-5 md:gap-3">
            <Link to="/creations?view=all&available=1" className="v2-word text-xs inline-flex items-center min-h-11">Available originals</Link>
            <Link to="/commission" className="v2-word text-xs inline-flex items-center min-h-11">Commission a piece</Link>
            <Link to="/atlas" className="v2-word text-xs inline-flex items-center min-h-11">Explore the Atlas</Link>
          </nav>
          <p className="v2-data text-v2-ink-muted">Film · Adrian in the studio, Bali</p>
        </div>
      </section>

      <section aria-labelledby="featured-heading" className="max-w-7xl mx-auto px-5 md:px-8 pt-16 pb-10">
        <h2 id="featured-heading" className="v2-heading text-center">One piece</h2>
        <div className="mt-8 flex items-stretch justify-center gap-4">
          <MeasuredRule cm={physical?.heightCm ?? null} className="py-6" />
          <Link to={piecePath(work)} className="block w-full max-w-[640px] v2-rise">
            <ArtImage publicId={work.coverImage} alt={altFor(work)} variant="gallery" className="max-h-[70svh] w-full object-contain" />
          </Link>
        </div>
        <p className="v2-data text-v2-ink-muted text-center mt-4">
          <Link to={piecePath(work)} className="hover:text-v2-ink">{displayTitle(work)}</Link> · {metaLine(work)}
        </p>
      </section>

      {preview && (
        <section aria-label="How it is built" className="max-w-4xl mx-auto px-5 md:px-8 py-12 flex flex-col gap-4">
          <Placeholder
            items={['C17', 'C05', 'C08']}
            what="The parting: the opening work turns a little and parts into its layers, then closes. Until the layer pictures exist, the side photograph stands here."
            size="min-h-64"
          />
          <p className="font-body text-lg text-v2-ink text-center">These are not decoration. They are portals.</p>
          <p className="text-center">
            <Link to={`${piecePath(work)}?show=layers`} className="v2-link font-body">See how this piece is built</Link>
          </p>
        </section>
      )}

      <section aria-label="Hands" className="max-w-4xl mx-auto px-5 md:px-8 py-12 flex flex-col gap-5">
        <Placeholder items={['C23']} what="A close film frame of Adrian's hands at the bench, with its real duration." size="min-h-64" />
        <blockquote className="font-body text-lg md:text-xl leading-relaxed text-v2-ink text-center max-w-[48ch] mx-auto">
          Art is the experience of listening, bringing what is felt from the whispers into form.
        </blockquote>
      </section>

      <section aria-labelledby="originals-heading" className="max-w-7xl mx-auto px-5 md:px-8 py-12">
        <div className="flex items-baseline justify-between gap-4 mb-8">
          <h2 id="originals-heading" className="v2-heading">Five originals</h2>
          <Link to="/creations?view=all" className="v2-link font-body text-sm">See all</Link>
        </div>
        <ul className="flex gap-10 md:gap-16 overflow-x-auto pb-4 snap-x">
          {heroes.map((a) => {
            const sizes = sizesOf(a);
            const shown = sizes.at(-1)!;
            return (
              <li key={a.id} className="snap-start shrink-0 w-44 md:w-56">
                <Link to={piecePath(a)} className="block group">
                  <ArtImage publicId={a.coverImage} alt={altFor(a)} variant="tile" className="object-contain" />
                  <span className="block font-body text-sm text-v2-ink mt-3 group-hover:underline underline-offset-4">{displayTitle(a)}</span>
                </Link>
                <span className="block v2-data text-v2-ink-muted mt-1">{sizeSummary(a)}</span>
                <span className="block font-body text-xs text-v2-ink-muted mt-1">
                  <StatusLine art={a} size={shown} originals={originals} loaded={loaded} prefix={sizes.length > 1 ? `${shown} · ` : ''} />
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="doors-heading" className="max-w-7xl mx-auto px-5 md:px-8 py-12">
        <h2 id="doors-heading" className="font-body text-lg text-v2-ink text-center mb-8">Every piece begins with a conversation.</h2>
        <div className="grid md:grid-cols-2 gap-6">
          {DOORS.map((d) => (
            <Link key={d.to} to={d.to} className="group relative block aspect-[4/5] md:aspect-[3/4] max-h-[70svh] overflow-hidden">
              <img src={img(d.image, { w: 900 })} alt={d.alt} className="absolute inset-0 w-full h-full object-cover opacity-70 group-hover:opacity-90 transition-opacity" loading="lazy" />
              <span className="absolute inset-x-0 bottom-0 p-6 bg-v2-ground/80">
                <span className="block v2-caps text-lg text-v2-ink">{d.title}</span>
                <span className="block font-body text-sm text-v2-ink-muted mt-1">{d.line}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="From the Journal" className="max-w-4xl mx-auto px-5 md:px-8 py-12">
        <Placeholder items={['C21']} what="From the Journal: the latest dated bench entry." size="min-h-40" />
      </section>

      <GlobeFoot />
    </div>
  );
};

export default OpeningPage;
