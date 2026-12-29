import FootLine from '../foundation/FootLine';
import React, { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { OPENING_WORK, physicalFor } from '../../../data/v2/experience';
import { ATLAS_LINES, OPENING_ATLAS, OPENING_CLOSE, OPENING_FIRST, OPENING_COMMISSION, OPENING_INVOCATION, OPENING_WRITINGS } from '../../../data/v2/openingWords';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { sizesOf } from '../../../utils/originals';
import { piecePath } from '../../../utils/pieceSlug';
import { useAccount } from '../../../lib/account/useAccount';
import { displayTitle, openingWork } from '../workDisplay';
import PullBack from './PullBack';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { cutoutAt } from '../../../data/v2/cutouts';
import PieceFeatures, { OPENING_STEPS } from './PieceFeatures';
import OpeningField from './OpeningField';
import YourLayer from './YourLayer';
import WholeDoors from '../foundation/WholeDoors';
import WritingsFeature from '../writings/WritingsFeature';
import { passWords, usePassages } from '../foundation/usePassages';

/**
 * The studio film with Adrian in it (H14), cut from his own clips. It begins where his fingers set a stone into the
 * wood (R48), then painting, candlelight, the laser and airbrushing in the respirator, and round again.
 */
const HERO_VIDEO = '/v2/film/opening/studio-crystal.mp4';
/** The same film at 960px for phones: 0.8 MB instead of 3 MB (audit, 25 December). */
const HERO_VIDEO_PHONE = '/v2/film/opening/studio-crystal-960.mp4';
const HERO_POSTER = '/v2/film/opening/studio-crystal.jpg';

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
      {/* Adrian 23 Dec 09:09: the name belongs with its words, as on a gallery label, not floating above the frame. */}
      <p className="v2-plate-title" aria-hidden="true" data-forming-clear>{displayTitle(work)}</p>
      <p className="v2-plate-meta v2-data" data-forming-clear>{OPENING_INVOCATION.kind}</p>
      {/* The talk about the piece: a few lines that invoke it, each arriving as it forms, then the way in. */}
      <div className="v2-invocation" style={{ '--n': OPENING_INVOCATION.lines.length } as React.CSSProperties} data-invocation>
        {OPENING_INVOCATION.lines.map((line, i) => (
          <p key={line} className="v2-invocation-line font-body" style={{ '--i': i } as React.CSSProperties}>{line}</p>
        ))}
      </div>
      <Link to={piecePath(work)} className="v2-plate-go v2-invocation-go" style={{ '--i': OPENING_INVOCATION.lines.length } as React.CSSProperties}>
        {OPENING_INVOCATION.invite} <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
  // 3 · The Atlas, told as the piece becomes its light: high over the globe, in the same tag box, with working ways in.
  const atlas = (
    <div className="v2-tag v2-tag-wide v2-tag-top v2-label w-full text-left" data-opening-atlas>
      <span className="v2-tag-title">
        <span className="v2-data text-v2-ink-muted">{OPENING_ATLAS.eyebrow}</span>
        <span className="v2-heading !text-lg md:!text-2xl">{OPENING_ATLAS.title}</span>
        <span className="v2-atlas-ways-title">
          <Link to="/atlas?face=planet" className="v2-tag-enter v2-tag-go v2-label-main" data-atlas-go-wide="planet">{OPENING_ATLAS.walk} <span aria-hidden="true">→</span></Link>
          <Link to="/atlas#dreams" className="v2-tag-enter v2-tag-go" data-atlas-go-wide="dreams">{OPENING_ATLAS.dreams} <span aria-hidden="true">→</span></Link>
        </span>
      </span>
      <span className="v2-tag-body">
        <span className="block font-body text-base md:text-lg leading-relaxed text-v2-ink">{OPENING_ATLAS.his}</span>
        <span className="block font-body text-sm md:text-base leading-relaxed text-v2-ink-muted">{OPENING_ATLAS.what}</span>
        <span className="v2-atlas-ways v2-atlas-ways-body flex flex-wrap gap-x-8 gap-y-2 pt-1">
          <Link to="/atlas?face=planet" className="v2-tag-enter v2-tag-go v2-label-main" data-atlas-go="planet">{OPENING_ATLAS.walk} <span aria-hidden="true">→</span></Link>
          <Link to="/atlas#dreams" className="v2-tag-enter v2-tag-go" data-atlas-go="dreams">{OPENING_ATLAS.dreams} <span aria-hidden="true">→</span></Link>
        </span>
      </span>
    </div>
  );

  // The passages after the field: the works into the commission, into his words, into the writings (Adrian, 23 December 15:37).
  const pageRef = useRef<HTMLDivElement>(null);
  usePassages(pageRef);
  useMetaTags({
    title: 'Adrian Rasmussen | Multidimensional art',
    description: 'Original multi-dimensional wooden sculptures by Adrian Rasmussen, layered by hand. See all works, commission a piece, or explore where the works live.',
  });

  return (
    <div data-v2="opening" ref={pageRef}>
      <section aria-labelledby="opening-heading" className="v2-opening-first">
        {/* The studio film from today's site, with nothing laid over it (Adrian, 16 Dec: words on top of the art are hard to read). */}
        {/* R21: the film at its own shape (16:9), never cropped. */}
        <div className="v2-first-film relative bg-v2-raised aspect-video overflow-hidden" data-opening-film>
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
            <source src={HERO_VIDEO_PHONE} type="video/mp4" media="(max-width: 47.99rem)" />
            <source src={HERO_VIDEO} type="video/mp4" />
          </video>
        </div>
        {/* R36 (19 Dec): above the fold says who, what and where to go. A title band as wide as the film and
            wholly under it, never on it (D4): his name, his line, then the works (the main way in) and a commission. */}
        <div data-v2-tag className="v2-first-band">
          <div className="v2-first-who">
            <span className="v2-data text-v2-ink-muted">{OPENING_FIRST.eyebrow}</span>
            <h1 id="opening-heading" className="v2-title v2-first-name" data-forming-source>{OPENING_FIRST.name}</h1>
          </div>
          {/* His line, word for word; each of its sentences keeps to its own lines. */}
          <p className="v2-first-line font-body text-v2-ink">
            {OPENING_FIRST.line.split(/(?<=\.)\s+/).map((sentence) => <span key={sentence}>{sentence} </span>)}
            <span className="v2-first-key" data-first-key>{OPENING_FIRST.feel}</span>
          </p>
          <div className="v2-first-ways">
            <Link to={OPENING_FIRST.works.to} className="v2-first-way v2-first-way-main" data-first-way="works">{OPENING_FIRST.works.label} <span aria-hidden="true">→</span></Link>
            <Link to={OPENING_FIRST.artist.to} className="v2-first-way" data-first-way="artist">{OPENING_FIRST.artist.label} <span aria-hidden="true">→</span></Link>
          </div>
          {/* On a phone the screen has room left under the two ways: one line to the person looking, and a thread leading down to the piece. */}
          <p className="v2-first-feel font-body text-v2-ink" data-first-feel>{OPENING_FIRST.feel}</p>
        </div>
      </section>

      <PullBack
        work={work}
        heightCm={physical?.heightCm ?? null}
        left={features}
        right={enter}
        forming={cutoutAt(work, 780)}
        kind={OPENING_INVOCATION.kind}
        telling={ATLAS_LINES}
        ending={atlas}
      />

      {/* The piece comes back out of its light and asks (28 December): a few words, from anywhere, become one of its layers. */}
      <YourLayer work={work} />

      {/* 4 · The collection: every work opens around the one piece, and its tag rises in as the field settles. */}
      <OpeningField work={work} />

      {/* A thread of light draws down from one part to the next, the same line that fills under a piece as it arrives (P50). */}
      <span className="v2-pass v2-pass-thread" data-pass aria-hidden="true" />
      {/* 5 · R40 (Adrian 19 Dec): from the collection straight to the commission: or have him make something one of a kind. */}
      <section aria-labelledby="commission-heading" className="max-w-5xl mx-auto px-5 md:px-8 pt-6 md:pt-10 pb-4 flex justify-center v2-pass v2-pass-rise" data-opening-commission data-pass>
        <Link to="/commission" className="v2-tag v2-tag-wide v2-tag-top v2-tag-door v2-label v2-label-media w-full">
          {/* Adrian 19 Dec 23:23: the commission carries a picture of him making, from the studio film already on the site.
              It opens like a window as it arrives (23 Dec 15:37). */}
          <span className="v2-label-picture v2-pass-window">
            <img src="/v2/film/making/painting.jpg" alt="Adrian's hands airbrushing colour onto a cut layer in the studio" loading="lazy" decoding="async" data-commission-picture />
          </span>
          <span className="v2-tag-title">
            <span className="v2-data text-v2-ink-muted">{OPENING_COMMISSION.eyebrow}</span>
            <h2 id="commission-heading" className="v2-heading !text-lg md:!text-2xl whitespace-normal">{OPENING_COMMISSION.heading}</h2>
          </span>
          <span className="v2-tag-body">
            <span className="block font-body text-base md:text-lg text-v2-ink">{OPENING_COMMISSION.title}</span>
            <span className="block font-body text-sm md:text-base leading-relaxed text-v2-ink-muted">{OPENING_COMMISSION.line}</span>
            <span className="v2-tag-enter v2-label-main">{OPENING_COMMISSION.go} <span aria-hidden="true">→</span></span>
          </span>
        </Link>
      </section>

      <span className="v2-pass v2-pass-thread" data-pass aria-hidden="true" />
      {/* 6 · His writings, led by his statement. */}
      <section aria-labelledby="writings-heading" className="max-w-6xl mx-auto px-5 md:px-8 py-20 md:py-28 flex flex-col items-center gap-12" data-opening-writings>
        {/* His words light up one after another as they reach the middle of the screen (23 Dec 15:37). */}
        <blockquote className="font-body text-xl md:text-2xl leading-relaxed text-v2-ink text-center max-w-[44ch] border-0 pl-0 v2-pass v2-pass-words" data-pass aria-label={OPENING_WRITINGS.quote}>
          <span aria-hidden="true">
            {passWords(OPENING_WRITINGS.quote).map((w) => (
              <span key={w.i} style={{ '--i': w.i / w.n } as React.CSSProperties}>{w.word} </span>
            ))}
          </span>
          <footer className="v2-data text-v2-ink-muted mt-5 not-italic">Adrian Rasmussen</footer>
        </blockquote>
        {/* Borrowed from the live home page (19 Dec): the featured story large with its picture, three beside it. */}
        <div className="w-full v2-pass v2-pass-rise v2-pass-opens" data-pass>
          <WritingsFeature eyebrow={OPENING_WRITINGS.eyebrow} title="From the writings" line={OPENING_WRITINGS.line} go={OPENING_WRITINGS.go} />
        </div>
      </section>

      <span className="v2-pass v2-pass-thread" data-pass aria-hidden="true" />
      {/* 7 · His last line, then the three ways in: the art, the cards and the tea. */}
      <section aria-label="The art, the cards and the tea" className="max-w-6xl mx-auto px-5 md:px-8 pt-10 md:pt-14 pb-20 md:pb-28 flex flex-col items-center gap-16 md:gap-20" data-opening-whole>
        <p className="font-body text-xl md:text-2xl leading-relaxed text-v2-title text-center text-balance max-w-[34ch]" data-opening-close>{OPENING_CLOSE}</p>
        <div className="w-full">
          <WholeDoors />
        </div>
      </section>

      {/* The globe was told above, so no second globe here. */}
      <footer className="border-t border-v2-line py-6 px-5 text-center" data-opening-foot>
        <p className="v2-data text-v2-ink-muted">
          <FootLine isSignedIn={isSignedIn} />
        </p>
      </footer>
    </div>
  );
};

export default OpeningPage;
