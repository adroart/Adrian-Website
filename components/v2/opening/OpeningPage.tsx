import React, { useEffect } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { HERO_WORK_IDS, OPENING_WORK, physicalFor } from '../../../data/v2/experience';
import { OPENING_INVOCATION } from '../../../data/v2/openingWords';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useOriginals } from '../../../hooks/useOriginals';
import { img } from '../../../utils/media';
import { sizesOf } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import GlobeFoot from '../foundation/GlobeFoot';
import Placeholder from '../foundation/Placeholder';
import StatusLine from '../foundation/StatusLine';
import { altFor, displayTitle, openingWork, sizeSummary } from '../workDisplay';
import { DOORS } from '../commission/doors';
import PullBack, { PIECE_FRAMES, type PieceFrame } from './PullBack';
import TakeApartJourney from '../piece/journey/TakeApartJourney';
import { MANDALA_SIX } from '../../../data/v2/takeApart';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { cutoutAt } from '../../../data/v2/cutouts';
import PieceFeatures from './PieceFeatures';
import { LivingLeft, LivingRight } from './LivingSides';
import OpeningField from './OpeningField';

/** The studio film with Adrian in it (H14), cut from his own clips: laser, airbrushing in the respirator, setting stones, painting, candlelight. */
const HERO_VIDEO = '/v2/film/opening/studio-adrian.mp4';
const HERO_POSTER = '/v2/film/opening/studio-adrian.jpg';

/**
 * Coming back (R21: in and out of pieces "flowing and effortless"): pressing
 * Back from a piece opened on the opening returns to the same place on the
 * page, not to the top. Each history entry keeps its own place.
 */
function useReturnToPlace() {
  const navType = useNavigationType();
  const { key } = useLocation();
  useEffect(() => {
    const store = `v2-opening-y:${key}`;
    let raf = 0;
    if (navType === 'POP') {
      let y = 0;
      try {
        y = Number(sessionStorage.getItem(store)) || 0;
      } catch {
        y = 0;
      }
      let tries = 0;
      // The site scrolls to the top on every new page after this runs, so wait a frame, then hold the place until the page is tall enough.
      const go = () => {
        window.scrollTo(0, y);
        if (Math.abs(window.scrollY - y) > 2 && tries++ < 30) raf = requestAnimationFrame(go);
      };
      if (y > 0) raf = requestAnimationFrame(go);
    }
    return () => {
      if (raf) cancelAnimationFrame(raf);
      try {
        sessionStorage.setItem(store, String(window.scrollY));
      } catch {
        // Private mode: Back lands at the top.
      }
    };
  }, [key, navType]);
}

/**
 * The Opening (spaces.md section 1). Adrian, 16 December 2026: the opening is
 * about the artist, so it starts with the studio film from today's site (R10),
 * with no words laid on the picture (D4). His title sits on a small tag card,
 * like the label beside an artwork, in the film's lower corner and slightly
 * overlapping its edge (R11). The card has its own ground, so nothing is read
 * against the film. One piece follows on the next screen.
 */
const OpeningPage: React.FC = () => {
  const { originals, loaded } = useOriginals();
  useReturnToPlace();
  const reduced = useReducedMotion();
  const work = FULL_ARCHIVE.find((a) => a.id === OPENING_WORK) ?? openingWork(FULL_ARCHIVE);
  const workSize = sizesOf(work).at(-1)!;
  const physical = physicalFor(work, workSize);
  const features = <PieceFeatures work={work} />;
  // Adrian 17 Dec: three ways for the sides to hang beside the piece, tried with ?frame=altar|banners|living.
  const frameParam = new URLSearchParams(useLocation().search).get('frame');
  const frame = (PIECE_FRAMES as string[]).includes(frameParam ?? '') ? (frameParam as PieceFrame) : null;
  // R21: the opening shows the piece, it does not sell it ("not to buy here on main"). One touch opens its page, where it is bought.
  const enter = (
    <div className="v2-opening-enter" data-opening-enter>
      {/* The talk about the piece: a few lines that invoke it, each arriving as it forms, then the way in. */}
      <div className="v2-invocation" data-invocation>
        {OPENING_INVOCATION.lines.map((line, i) => (
          <p key={line} className={`v2-invocation-line font-body ${i === 0 ? 'text-xl' : 'text-lg'}`} style={{ '--i': i } as React.CSSProperties}>{line}</p>
        ))}
      </div>
      <Link to={piecePath(work)} className="v2-link v2-invocation-go font-body" style={{ '--i': OPENING_INVOCATION.lines.length } as React.CSSProperties}>
        {OPENING_INVOCATION.invite} <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
  const heroes = HERO_WORK_IDS.map((id) => FULL_ARCHIVE.find((a) => a.id === id)).filter((a): a is NonNullable<typeof a> => !!a);

  useMetaTags({
    title: 'Adrian Rasmussen | Formless into Form',
    description: 'Original multi-dimensional wooden sculptures by Adrian Rasmussen, layered by hand in Bali. See all works, commission a piece, or explore where the works live.',
  });

  return (
    <div data-v2="opening">
      <section aria-labelledby="opening-heading" className="flex flex-col">
        {/* The studio film from today's site, with nothing laid over it (Adrian, 16 Dec: words on top of the art are hard to read). */}
        {/* R21: the film at its own shape (16:9), never cropped. */}
        <div className="relative bg-v2-raised mx-auto w-full aspect-video max-w-[calc((100svh-9rem)*16/9)] overflow-hidden" data-opening-film>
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
        <div className="bg-v2-ground px-5 md:px-12 pb-8 md:pb-12 mx-auto w-full max-w-[calc((100svh-9rem)*16/9)] flex justify-end">
          {/* The tag card (R11, H14): an artwork label on the right, reaching well up into the film. No links below it (H14). */}
          {/* R21: shorter and wider. R24: the tag is a door: it leads to Adrian, the artist the opening is about. */}
          <Link to="/about" data-v2-tag className="v2-tag v2-tag-wide v2-tag-door group relative z-10 -mt-6 md:-mt-16 w-full max-w-[26rem] md:max-w-[46rem]">
            <span className="v2-tag-title">
              <span className="v2-data text-v2-ink-muted">Adrian Rasmussen · Bali</span>
              <h1 id="opening-heading" className="v2-heading !text-lg md:!text-2xl" data-forming-source>Formless into form</h1>
            </span>
            <span className="v2-tag-body">
              <span className="block font-body text-sm md:text-base leading-relaxed text-v2-ink-muted">
                From intimate talismans to immersive spaces. Woven from light, geometry, and intention.
              </span>
              <span className="v2-tag-enter">Enter <span aria-hidden="true">→</span></span>
            </span>
          </Link>
        </div>
      </section>

      {/* R24, phones: the process sits just before the piece forms, not two screens after it. */}
      {!reduced && (
        <section aria-label="How it is made" className="px-5 pt-2 pb-6" data-pullback-sides-narrow>
          {features}
        </section>
      )}
      <PullBack
        work={work}
        heightCm={physical?.heightCm ?? null}
        left={frame === 'living' ? <LivingLeft work={work} /> : frame ? <PieceFeatures work={work} autoPlay /> : features}
        right={frame === 'living' ? <LivingRight work={work} lines={OPENING_INVOCATION.lines} invite={OPENING_INVOCATION.invite} /> : enter}
        forming={cutoutAt(work, 780)}
        frame={frame}
      />

      <OpeningField work={work} />

      <TakeApartJourney set={MANDALA_SIX} title="Creation Unfolding" />
      <section aria-label="How it is built" className="max-w-4xl mx-auto px-5 md:px-8 py-12 flex flex-col gap-4">
        <p className="font-body text-lg text-v2-ink text-center">These are not decoration. They are portals.</p>
        <p className="text-center">
          <Link to="/making#take-apart" className="v2-link font-body">See how Creation Unfolding is built</Link>
        </p>
      </section>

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
            <Link key={d.to} to={d.to} className="group block">
              <span className="relative block aspect-[4/5] md:aspect-[3/4] max-h-[60svh] overflow-hidden">
                <img src={img(d.image, { w: 900 })} alt={d.alt} className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity" loading="lazy" />
              </span>
              <span className="block pt-4">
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
