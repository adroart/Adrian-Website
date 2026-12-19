import React, { useEffect } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { OPENING_WORK, physicalFor } from '../../../data/v2/experience';
import { OPENING_ATLAS, OPENING_COMMISSION, OPENING_INVOCATION, OPENING_WRITINGS } from '../../../data/v2/openingWords';
import { STORIES } from '../../../data/generatedStories';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { sizesOf } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import { useAccount } from '../../../lib/account/useAccount';
import { openingWork } from '../workDisplay';
import PullBack from './PullBack';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { cutoutAt } from '../../../data/v2/cutouts';
import PieceFeatures, { OPENING_STEPS } from './PieceFeatures';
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
  useReturnToPlace();
  const { isSignedIn } = useAccount();
  const reduced = useReducedMotion();
  const work = FULL_ARCHIVE.find((a) => a.id === OPENING_WORK) ?? openingWork(FULL_ARCHIVE);
  const workSize = sizesOf(work).at(-1)!;
  const physical = physicalFor(work, workSize);
  const features = <PieceFeatures work={work} steps={OPENING_STEPS} autoPlay />;
  // R21: the opening shows the piece, it does not sell it ("not to buy here on main"). One touch opens its page, where it is bought.
  const enter = (
    <div className="v2-opening-enter" data-opening-enter>
      <p className="v2-plate-head" data-forming-clear>{OPENING_INVOCATION.head}</p>
      {/* The talk about the piece: a few lines that invoke it, each arriving as it forms, then the way in. */}
      <div className="v2-invocation" data-invocation>
        {OPENING_INVOCATION.lines.map((line, i) => (
          <p key={line} className="v2-invocation-line font-body" style={{ '--i': i } as React.CSSProperties}>{line}</p>
        ))}
      </div>
      <Link to={piecePath(work)} className="v2-plate-go v2-invocation-go" style={{ '--i': OPENING_INVOCATION.lines.length } as React.CSSProperties}>
        {OPENING_INVOCATION.invite} <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
  // His writings: the featured ones first, then the rest, three in all.
  const writings = [...STORIES.filter((w) => w.isFeatured), ...STORIES.filter((w) => !w.isFeatured)].slice(0, 3);
  // 3 · The Atlas, told as the piece becomes its light: high over the globe, in the same tag box, with working ways in.
  const atlas = (
    <div className="v2-tag v2-tag-wide v2-tag-top w-full max-w-[46rem] text-left" data-opening-atlas>
      <span className="v2-tag-title">
        <span className="v2-data text-v2-ink-muted">{OPENING_ATLAS.eyebrow}</span>
        <span className="v2-heading !text-lg md:!text-2xl">{OPENING_ATLAS.title}</span>
        <span className="v2-atlas-ways-title">
          <Link to="/atlas?face=planet" className="v2-tag-enter v2-tag-go" data-atlas-go-wide="planet">{OPENING_ATLAS.walk} <span aria-hidden="true">→</span></Link>
          <Link to="/atlas#dreams" className="v2-tag-enter v2-tag-go" data-atlas-go-wide="dreams">{OPENING_ATLAS.dreams} <span aria-hidden="true">→</span></Link>
        </span>
      </span>
      <span className="v2-tag-body">
        <span className="block font-body text-base md:text-lg leading-relaxed text-v2-ink">{OPENING_ATLAS.his}</span>
        <span className="block font-body text-sm md:text-base leading-relaxed text-v2-ink-muted">{OPENING_ATLAS.what}</span>
        <span className="v2-atlas-ways v2-atlas-ways-body flex flex-wrap gap-x-8 gap-y-2 pt-1">
          <Link to="/atlas?face=planet" className="v2-tag-enter v2-tag-go" data-atlas-go="planet">{OPENING_ATLAS.walk} <span aria-hidden="true">→</span></Link>
          <Link to="/atlas#dreams" className="v2-tag-enter v2-tag-go" data-atlas-go="dreams">{OPENING_ATLAS.dreams} <span aria-hidden="true">→</span></Link>
        </span>
      </span>
    </div>
  );

  useMetaTags({
    title: 'Adrian Rasmussen | Bringing the formless into form',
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
        <div className="bg-v2-ground px-5 md:px-12 pb-8 md:pb-12 mx-auto w-full max-w-[calc((100svh-9rem)*16/9)] flex justify-center">
          {/* The tag card (R11, H14): an artwork label, centred under the film (R32), reaching well up into it. No links below it (H14). */}
          {/* R21: shorter and wider. R24: the tag is a door: it leads to Adrian, the artist the opening is about. */}
          <Link to="/about" data-v2-tag className="v2-tag v2-tag-wide v2-tag-door group relative z-10 -mt-6 md:-mt-16 w-full max-w-[26rem] md:max-w-[46rem]">
            <span className="v2-tag-title">
              <span className="v2-data text-v2-ink-muted">Adrian Rasmussen · Bali</span>
              <h1 id="opening-heading" className="v2-heading !text-lg md:!text-2xl" data-forming-source>Bringing the <br />formless into form</h1>
            </span>
            <span className="v2-tag-body">
              <span className="block font-body text-sm md:text-base leading-relaxed text-v2-ink-muted">
                From intimate talismans to immersive spaces. Woven from light, geometry, and intention.
              </span>
              <span className="v2-tag-enter">Meet the artist <span aria-hidden="true">→</span></span>
            </span>
          </Link>
        </div>
      </section>

      {/* R24, phones: the process sits just before the piece forms, not two screens after it. */}
      {!reduced && (
        <section aria-label="How it is made" className="px-5 pt-2 pb-6" data-pullback-sides-narrow>
          <div className="v2-plate">{features}</div>
        </section>
      )}
      <PullBack
        work={work}
        heightCm={physical?.heightCm ?? null}
        left={<PieceFeatures work={work} steps={OPENING_STEPS} autoPlay />}
        right={enter}
        forming={cutoutAt(work, 780)}
        ending={atlas}
      />

      {/* 4 · The collection: every work opens around the one piece, and its tag rises in as the field settles. */}
      <OpeningField work={work} />

      {/* 5 · His writings, led by his statement. */}
      <section aria-labelledby="writings-heading" className="max-w-5xl mx-auto px-5 md:px-8 py-20 md:py-28 flex flex-col items-center gap-10" data-opening-writings>
        <blockquote className="font-body text-xl md:text-2xl leading-relaxed text-v2-ink text-center max-w-[44ch] border-0 pl-0">
          {OPENING_WRITINGS.quote}
          <footer className="v2-data text-v2-ink-muted mt-5 not-italic">Adrian Rasmussen</footer>
        </blockquote>
        <div className="v2-tag v2-tag-wide v2-tag-top w-full max-w-[46rem]">
          <span className="v2-tag-title">
            <span className="v2-data text-v2-ink-muted">{OPENING_WRITINGS.eyebrow}</span>
            <h2 id="writings-heading" className="v2-heading !text-lg md:!text-2xl">From the writings</h2>
          </span>
          <span className="v2-tag-body">
            <span className="block font-body text-sm md:text-base leading-relaxed text-v2-ink-muted">{OPENING_WRITINGS.line}</span>
            <ul className="flex flex-col gap-1.5">
              {writings.map((w) => (
                <li key={w.slug}>
                  <Link to={`/writings/${w.slug}`} className="v2-link font-body text-sm md:text-base" data-opening-writing>{w.title}</Link>
                </li>
              ))}
            </ul>
            <Link to="/writings" className="v2-tag-enter">{OPENING_WRITINGS.go} <span aria-hidden="true">→</span></Link>
          </span>
        </div>
      </section>

      {/* 6 · Last: your own piece. One door into the commission, not two (03:07). */}
      <section aria-labelledby="commission-heading" className="max-w-5xl mx-auto px-5 md:px-8 pb-24 md:pb-32 flex justify-center" data-opening-commission>
        <Link to="/commission" className="v2-tag v2-tag-wide v2-tag-top v2-tag-door w-full max-w-[46rem]">
          <span className="v2-tag-title">
            <span className="v2-data text-v2-ink-muted">{OPENING_COMMISSION.eyebrow}</span>
            <h2 id="commission-heading" className="v2-heading !text-lg md:!text-2xl whitespace-normal">Your own piece</h2>
          </span>
          <span className="v2-tag-body">
            <span className="block font-body text-base md:text-lg text-v2-ink">{OPENING_COMMISSION.title}</span>
            <span className="block font-body text-sm md:text-base leading-relaxed text-v2-ink-muted">{OPENING_COMMISSION.line}</span>
            <span className="v2-tag-enter">{OPENING_COMMISSION.go} <span aria-hidden="true">→</span></span>
          </span>
        </Link>
      </section>

      {/* 03:07: the page ends on commissioning your own piece; the globe was told above, so no second globe here. */}
      <footer className="border-t border-v2-line py-6 text-center" data-opening-foot>
        <p className="v2-data text-v2-ink-muted">
          <Link to="/account" className="hover:text-v2-ink" data-foot-account>{isSignedIn ? 'Your account' : 'Sign in'}</Link>
          {' · '}
          <Link to="/privacy" className="hover:text-v2-ink">Privacy</Link>
          {' · '}
          <Link to="/terms" className="hover:text-v2-ink">Terms</Link>
        </p>
      </footer>
    </div>
  );
};

export default OpeningPage;
