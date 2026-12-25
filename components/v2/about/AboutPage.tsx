import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { ABOUT_BANDS, ABOUT_CLOSE, ABOUT_GLYPHS, ABOUT_PATH_WORKS, ABOUT_PORTRAIT, ABOUT_PULL, ABOUT_SECTIONS, ABOUT_TAG, ABOUT_WORKS, type AboutPicture } from '../../../data/v2/about';
import { cutoutAt } from '../../../data/v2/cutouts';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { img, mediaUrl } from '../../../utils/media';
import Globe from '../foundation/Globe';
import GlobeFoot from '../foundation/GlobeFoot';
import { passWords, usePassages } from '../foundation/usePassages';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { WordsRow } from '../words/KindWords';

const PERSON_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Adrian Rasmussen',
  url: 'https://adrianrasmussen.com',
  jobTitle: 'Multidimensional Artist',
  description: 'Technician of the Sacred. Multidimensional artist creating sacred geometry sculptures, installations, and spaces.',
  sameAs: ['https://www.instagram.com/adrianrasmussen'],
};

type Section = (typeof ABOUT_SECTIONS)[number];

/**
 * Adrian (H22: Adrian, 23 December 2026, 15:36, "Really go into all of the
 * pictures and all of the elements and make that about significantly better").
 * The live About's order, words and pictures (16 December: it "looked really
 * good and felt really good"), set as one film:
 *   - the first screen is his photograph at the bench, full height, beside his
 *     name, with the page's chapters under it;
 *   - his works pass in a slow row, as themselves;
 *   - The Root's mountain stays behind the words while they are read;
 *   - The Path lights each step as it is reached, its works beside it;
 *   - Connection, The Team and Practice open their photographs like windows;
 *   - the lines that carry the page light up word by word, as on the front page.
 * Motion is the site's one way of moving (usePassages, D21): transform and
 * opacity only, at rest with less motion. No block holding a globe is marked.
 * Words are data (data/v2/about.ts), owned by the book; this file only sets them.
 */
const AboutPage: React.FC = () => {
  useMetaTags({
    title: 'About',
    description: 'Adrian Rasmussen, Technician of the Sacred. Multidimensional wooden sculptures, installations and spaces, made by hand in Bali.',
  });
  const reduced = useReducedMotion();
  const pageRef = useRef<HTMLDivElement>(null);
  usePassages(pageRef);
  const current = useCurrentSection(ABOUT_SECTIONS.map((s) => `about-${s.id}`));
  const [hero, ...rest] = ABOUT_SECTIONS;
  const statement = hero.paragraphs[hero.paragraphs.length - 1];

  return (
    <div data-v2="about" ref={pageRef}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON_SCHEMA) }} />

      <nav aria-label="On this page" className="v2-about-nav fixed left-6 top-1/3 z-20 flex-col gap-3" data-about-index>
        {ABOUT_SECTIONS.map((s) => (
          <a key={s.id} href={`#about-${s.id}`} aria-current={current === `about-${s.id}` ? 'true' : undefined} className="v2-about-index v2-data">
            {s.label}
          </a>
        ))}
      </nav>

      {/* The first screen: his photograph full height beside his name (H14), the chapters under it. */}
      <section id={`about-${hero.id}`} aria-labelledby="about-name" className="v2-about-hero" data-about-hero>
        <div className="v2-about-hero-words">
          <p className="v2-caps text-xs text-v2-brass v2-about-in" style={{ '--d': 0 } as React.CSSProperties}>{ABOUT_TAG}</p>
          <h1 id="about-name" className="v2-about-name v2-about-in" style={{ '--d': 1 } as React.CSSProperties} aria-label="Adrian Rasmussen">
            <span aria-hidden="true">Adrian<br />Rasmussen</span>
          </h1>
          <p className="font-body text-xl text-v2-title leading-relaxed max-w-[34ch] v2-about-in" style={{ '--d': 2 } as React.CSSProperties}>{hero.paragraphs[0]}</p>
          <ol className="v2-about-chapters v2-about-in" style={{ '--d': 3 } as React.CSSProperties} aria-label="Chapters" data-about-chapters>
            {rest.map((s) => (
              <li key={s.id}><a href={`#about-${s.id}`} className="v2-data v2-hit">{s.label}</a></li>
            ))}
          </ol>
        </div>
        <div className="v2-about-hero-picture" data-about-portrait>
          <img src={img(ABOUT_PORTRAIT.image, { w: 1400 })} alt={ABOUT_PORTRAIT.alt} loading="eager" />
        </div>
      </section>

      {/* His works, as themselves, drifting past slowly: what the words above are about. */}
      <WorksRow />

      <section className="max-w-5xl mx-auto px-5 md:px-8 py-20 md:py-28 flex flex-col gap-16" aria-label="The art and the connection">
        {/* what the art is for, met first */}
        <Lit text={statement} className="font-display text-2xl md:text-4xl leading-snug text-center max-w-[30ch] mx-auto" />
        <div className="grid md:grid-cols-2 gap-8 lg:gap-16 v2-pass v2-pass-rise" data-pass>
          {hero.paragraphs.slice(1, -1).map((p, i) => (
            <p key={i} className="font-body text-lg md:text-xl text-v2-ink leading-relaxed md:col-span-2 max-w-2xl mx-auto text-center">{p}</p>
          ))}
        </div>
      </section>
      {ABOUT_GLYPHS.intro && <Glyph glyph={ABOUT_GLYPHS.intro} />}

      {rest.map((s) => (
        <React.Fragment key={s.id}>
          <AboutSection section={s} />
          {ABOUT_GLYPHS[s.id] && <Glyph glyph={ABOUT_GLYPHS[s.id]} />}
          {s.id === 'practice' && (
            <figure className="max-w-3xl mx-auto px-5 my-16 md:my-24 text-center" data-about-pull>
              <span className="v2-pass v2-pass-thread" data-pass aria-hidden="true" />
              <Lit text={`“${ABOUT_PULL}”`} className="font-display text-3xl md:text-5xl leading-tight mt-10" />
            </figure>
          )}
          {s.id === 'root' && (
            <div className="v2-about-band v2-about-film relative overflow-hidden" aria-hidden="true" data-about-film>
              <video autoPlay={!reduced} loop muted playsInline preload="metadata" className="absolute inset-0 w-full h-full object-cover">
                <source src={mediaUrl(ABOUT_BANDS.film)} type="video/mp4" />
              </video>
            </div>
          )}
          {s.id === 'team' && (
            <div className="v2-about-spaces px-2 md:px-3" data-about-spaces>
              {ABOUT_BANDS.spaces.map((p) => (
                <div key={p.image} className="v2-about-band v2-pass v2-pass-window" data-pass>
                  <img src={img(p.image, { w: 1400 })} alt={p.alt} loading="lazy" />
                </div>
              ))}
            </div>
          )}
        </React.Fragment>
      ))}

      <WordsRow />

      <section className="max-w-6xl mx-auto px-5 md:px-8 py-16 grid md:grid-cols-2 gap-10 items-center" aria-labelledby="where-heading">
        <div className="flex flex-col gap-4">
          <h2 id="where-heading" className="v2-heading">Where he works</h2>
          <p className="font-body text-lg text-v2-ink">The studio is in Bali.</p>
          <div className="flex gap-8 mt-2">
            <Link to="/making" className="v2-link font-body">Coming into form</Link>
            <Link to="/commission" className="v2-link font-body">Commission</Link>
          </div>
        </div>
        <div className="flex justify-center">
          <Globe lights={[]} size={220} view={{ lat: -8, lng: 115 }} title="The studio ember in Bali" />
        </div>
      </section>

      <section id="about-close" className="px-5 py-20 text-center v2-pass v2-pass-rise" data-pass aria-label="Go deeper">
        <div className="flex flex-col items-center gap-8">
          <p className="font-body text-xl text-v2-ink max-w-xl leading-relaxed">{ABOUT_CLOSE}</p>
          <div className="flex flex-col sm:flex-row items-center gap-8">
            <Link to="/writings" className="v2-word text-xs">Explore the writings</Link>
            <Link to="/commission" className="v2-word text-xs">Inquire about a piece</Link>
          </div>
        </div>
      </section>
      <GlobeFoot />
    </div>
  );
};

/** His words lit one after another as they reach the middle of the screen; readable before they are lit. */
const Lit: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => (
  <p className={`v2-pass v2-pass-words ${className}`} data-pass>
    <span className="sr-only">{text}</span>
    <span aria-hidden="true">
      {passWords(text).map((w) => (
        <span key={w.i} style={{ '--i': w.i / w.n } as React.CSSProperties}>{w.word} </span>
      ))}
    </span>
  </p>
);

const ART_BY_ID = new Map(FULL_ARCHIVE.map((a) => [a.id, a]));

/** A work as itself, its cut-out, linking to its page. */
const Work: React.FC<{ id: string; px: number; hidden?: boolean }> = ({ id, px, hidden }) => {
  const art = ART_BY_ID.get(id);
  const src = art && cutoutAt(art, px);
  if (!art || !src) return null;
  return (
    <Link to={`/creations/${art.id}`} className="v2-about-work" data-about-work={art.id} tabIndex={hidden ? -1 : undefined}>
      {/* The repeat is hidden from screen readers by its row; its links still carry a name, so no tool finds a nameless link. */}
      <img src={src} alt={art.title} loading="lazy" decoding="async" />
    </Link>
  );
};

/** The row of works under the opening. It drifts on its own, slowly; it rests with less motion and while a hand is on it. */
const WorksRow: React.FC = () => (
  <div className="v2-about-works" data-about-works>
    <div className="v2-about-works-track">
      {[0, 1].map((copy) => (
        <div key={copy} className="v2-about-works-set" aria-hidden={copy === 1 ? true : undefined}>
          {ABOUT_WORKS.map((id) => <Work key={id} id={id} px={300} hidden={copy === 1} />)}
        </div>
      ))}
    </div>
  </div>
);

const Glyph: React.FC<{ glyph: string }> = ({ glyph }) => (
  <p aria-hidden="true" className="v2-about-glyph text-center select-none v2-pass" data-pass>{glyph}</p>
);

/** A photograph that opens like a window as it arrives (the site's one way of moving). */
const Picture: React.FC<{ picture: AboutPicture; className?: string }> = ({ picture, className = '' }) => (
  <div className={`relative aspect-[4/5] bg-v2-raised v2-pass v2-pass-window ${className}`} data-pass data-about-picture>
    <img src={img(picture.image, { w: 1100 })} alt={picture.alt} loading="lazy" />
  </div>
);

const SectionLink: React.FC<{ link?: { to: string; label: string } }> = ({ link }) =>
  link ? <Link to={link.to} className="v2-word text-xs self-start mt-2">{link.label}</Link> : null;

const Para: React.FC<{ text: string; lead?: boolean; drop?: boolean }> = ({ text, lead, drop }) => (
  <div className="v2-pass v2-pass-rise" data-pass>
    <p className={`leading-relaxed ${drop ? 'v2-drop ' : ''}${lead ? 'font-body text-xl text-v2-title' : 'font-body text-lg text-v2-ink'}`}>{text}</p>
  </div>
);

const AboutSection: React.FC<{ section: Section }> = ({ section: s }) => {
  const heading = <h2 id={`about-${s.id}-h`} className="v2-caps text-sm text-v2-brass">{s.title}</h2>;
  const id = `about-${s.id}`;

  // The Root: the mountain stays behind the words while they are read.
  if (s.id === 'root' && s.picture) {
    return (
      <section id={id} aria-labelledby={`${id}-h`} className="v2-about-held" data-about-held>
        <div className="v2-about-held-picture">
          <img src={img(s.picture.image, { w: 1800 })} alt={s.picture.alt} loading="lazy" />
        </div>
        <div className="v2-about-held-words">
          <div className="v2-about-held-panel flex flex-col gap-7">
            {heading}
            {s.paragraphs.map((p, i) => <Para key={i} text={p} lead={i === 0} />)}
          </div>
        </div>
      </section>
    );
  }

  if (s.look === 'timeline') {
    return (
      <section id={id} aria-labelledby={`${id}-h`} className="px-5 md:px-8 py-24">
        <div className="max-w-5xl mx-auto flex flex-col gap-10">
          {heading}
          <ol className="v2-timeline flex flex-col gap-14" data-about-timeline>
            {s.paragraphs.map((p, i) => (
              <li key={i} className="v2-pass v2-about-step" data-pass>
                <p className="font-body text-lg text-v2-ink leading-relaxed">{p}</p>
                {ABOUT_PATH_WORKS[i] && (
                  <div className="v2-about-step-works">
                    {ABOUT_PATH_WORKS[i].map((w) => <Work key={w} id={w} px={300} />)}
                  </div>
                )}
              </li>
            ))}
          </ol>
          <SectionLink link={s.link} />
        </div>
      </section>
    );
  }

  if (s.look === 'dark-centre') {
    const last = s.paragraphs.length - 1;
    return (
      <section id={id} aria-labelledby={`${id}-h`} className="v2-about-dark px-5 py-24 md:py-32">
        <div className="max-w-2xl mx-auto text-center flex flex-col items-center gap-8">
          {heading}
          {s.paragraphs.slice(0, last).map((p, i) => <Para key={i} text={p} />)}
          <Lit text={s.paragraphs[last]} className="font-display text-3xl md:text-4xl leading-snug" />
        </div>
      </section>
    );
  }

  const dark = s.look === 'dark-beside';
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`px-5 md:px-8 py-24 md:py-32 ${dark ? 'v2-about-dark' : ''}`}>
      <div className={`max-w-6xl mx-auto grid gap-12 md:gap-20 items-center ${s.pictureFirst ? 'md:grid-cols-2' : 'md:grid-cols-[5fr_4fr]'}`}>
        <div className="flex flex-col gap-7">
          {heading}
          {s.paragraphs.map((p, i) => <Para key={i} text={p} lead={i === 0} drop={i === 0} />)}
          <SectionLink link={s.link} />
        </div>
        {s.picture && <Picture picture={s.picture} className={s.pictureFirst ? 'md:order-first' : ''} />}
      </div>
    </section>
  );
};

/** The id of the section being read, for the index. */
function useCurrentSection(ids: string[]): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (seen[0]) setCurrent(seen[0].target.id);
      },
      { rootMargin: '-35% 0px -55% 0px' },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [ids.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return current;
}

export default AboutPage;
