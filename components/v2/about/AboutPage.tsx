import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { ABOUT_BANDS, ABOUT_CLOSE, ABOUT_GLYPHS, ABOUT_PORTRAIT, ABOUT_PULL, ABOUT_SECTIONS, ABOUT_TAG, type AboutPicture } from '../../../data/v2/about';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { img, mediaUrl } from '../../../utils/media';
import Globe from '../foundation/Globe';
import GlobeFoot from '../foundation/GlobeFoot';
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
 * Adrian. The live About page's order, words and pictures (Adrian, 16
 * December 2026: it "looked really good and felt really good"), set in the
 * version 2 rooms with more life: a section index that follows the reading,
 * pictures that drift as they pass, a timeline for The Path, dark bands for
 * Connection and The Team, and the two full-bleed bands between. Words and
 * pictures are data (data/v2/about.ts); motion is CSS (.v2-rise, .v2-drift)
 * and stops for reduced motion.
 */
const AboutPage: React.FC = () => {
  useMetaTags({
    title: 'About',
    description: 'Adrian Rasmussen, Technician of the Sacred. Multidimensional wooden sculptures, installations and spaces, made by hand in Bali.',
  });
  const reduced = useReducedMotion();
  const current = useCurrentSection(ABOUT_SECTIONS.map((s) => `about-${s.id}`));
  const [hero, ...rest] = ABOUT_SECTIONS;

  return (
    <div data-v2="about">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON_SCHEMA) }} />

      <nav aria-label="On this page" className="v2-about-nav fixed left-6 top-1/3 z-20 flex-col gap-3" data-about-index>
        {ABOUT_SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#about-${s.id}`}
            aria-current={current === `about-${s.id}` ? 'true' : undefined}
            className="v2-about-index v2-data"
          >
            {s.label}
          </a>
        ))}
      </nav>

      {/* H14: his own photograph opens the page beside his name, never a placeholder box. */}
      <section id={`about-${hero.id}`} aria-labelledby="about-name" className="max-w-6xl mx-auto px-5 md:px-8 pt-12 pb-20 flex flex-col gap-12" data-about-hero>
        <div className="grid md:grid-cols-[3fr_2fr] gap-10 md:gap-16 items-end">
          <div className="flex flex-col gap-8">
            <p className="v2-caps text-xs text-v2-brass v2-rise">{ABOUT_TAG}</p>
            <h1 id="about-name" className="v2-about-name v2-rise" aria-label="Adrian Rasmussen">
              <span aria-hidden="true">Adrian<br />Rasmussen</span>
            </h1>
            <p className="font-body text-xl text-v2-title leading-relaxed v2-rise">{hero.paragraphs[0]}</p>
          </div>
          <Picture picture={ABOUT_PORTRAIT} eager data-about-portrait />
        </div>
        <div className="grid md:grid-cols-2 gap-8 lg:gap-16 max-w-5xl">
          {hero.paragraphs.slice(1).map((p, i) => (
            <p key={i} className="font-body text-lg text-v2-ink leading-relaxed v2-rise" style={{ animationDelay: `${0.12 * (i + 1)}s` }}>{p}</p>
          ))}
        </div>
      </section>
      {ABOUT_GLYPHS.intro && <Glyph glyph={ABOUT_GLYPHS.intro} />}

      {rest.map((s) => (
        <React.Fragment key={s.id}>
          <AboutSection section={s} />
          {ABOUT_GLYPHS[s.id] && <Glyph glyph={ABOUT_GLYPHS[s.id]} />}
          {s.id === 'practice' && (
            <blockquote className="max-w-md mx-auto my-14 border-y border-v2-line-strong py-8 px-8 text-center font-display text-2xl md:text-3xl text-v2-title leading-snug v2-rise" data-about-pull>
              “{ABOUT_PULL}”
            </blockquote>
          )}
          {s.id === 'root' && (
            <div className="v2-about-band relative overflow-hidden" aria-hidden="true" data-about-film>
              <video autoPlay={!reduced} loop muted playsInline preload="metadata" className="absolute inset-0 w-full h-full object-cover grayscale opacity-70">
                <source src={mediaUrl(ABOUT_BANDS.film)} type="video/mp4" />
              </video>
            </div>
          )}
          {s.id === 'team' && (
            <div className="grid md:grid-cols-[2fr_3fr] gap-2 md:gap-3" data-about-spaces>
              {ABOUT_BANDS.spaces.map((p) => (
                <div key={p.image} className="v2-about-band relative overflow-hidden">
                  <img src={img(p.image, { w: 1200 })} alt={p.alt} loading="lazy" className="v2-drift absolute inset-0 w-full h-full object-cover" />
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

      <section id="about-close" className="px-5 py-20 text-center flex flex-col items-center gap-8" aria-label="Go deeper">
        <p className="font-body text-xl text-v2-ink max-w-xl leading-relaxed v2-rise">{ABOUT_CLOSE}</p>
        <div className="flex flex-col sm:flex-row items-center gap-8">
          <Link to="/writings" className="v2-word text-xs">Explore the writings</Link>
          <Link to="/commission" className="v2-word text-xs">Inquire about a piece</Link>
        </div>
      </section>
      <GlobeFoot />
    </div>
  );
};

const Glyph: React.FC<{ glyph: string }> = ({ glyph }) => (
  <p aria-hidden="true" className="v2-about-glyph text-center select-none">{glyph}</p>
);

/** A portrait-shaped photograph, cut by the media worker to 900 by 1100 so it arrives sharp and framed. */
const Picture: React.FC<{ picture: AboutPicture; className?: string; eager?: boolean; 'data-about-portrait'?: boolean }> = ({ picture, className = '', eager, ...rest }) => (
  <div className={`relative overflow-hidden aspect-[9/11] bg-v2-raised ${className}`} {...rest}>
    <img src={img(picture.image, { w: 900, h: 1100 })} alt={picture.alt} loading={eager ? 'eager' : 'lazy'} className="v2-drift absolute inset-0 w-full h-full object-cover" />
  </div>
);

const SectionLink: React.FC<{ link?: { to: string; label: string } }> = ({ link }) =>
  link ? <Link to={link.to} className="v2-word text-xs self-start mt-2">{link.label}</Link> : null;

const AboutSection: React.FC<{ section: Section }> = ({ section: s }) => {
  const heading = <h2 id={`about-${s.id}-h`} className="v2-caps text-sm text-v2-brass">{s.title}</h2>;
  const id = `about-${s.id}`;

  if (s.look === 'timeline') {
    return (
      <section id={id} aria-labelledby={`${id}-h`} className="px-5 md:px-8 py-24">
        <div className="max-w-3xl mx-auto flex flex-col gap-8">
          {heading}
          <ol className="v2-timeline flex flex-col gap-10" data-about-timeline>
            {s.paragraphs.map((p, i) => (
              <li key={i} className="v2-rise font-body text-lg text-v2-ink leading-relaxed">{p}</li>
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
      <section id={id} aria-labelledby={`${id}-h`} className="v2-about-dark px-5 py-24">
        <div className="max-w-xl mx-auto text-center flex flex-col items-center gap-7">
          {heading}
          {s.paragraphs.map((p, i) => (
            <p key={i} className={`leading-relaxed v2-rise ${i === last ? 'font-display text-2xl text-v2-title' : 'font-body text-xl text-v2-ink'}`}>{p}</p>
          ))}
        </div>
      </section>
    );
  }

  const dark = s.look === 'dark-beside';
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`px-5 md:px-8 py-24 ${dark ? 'v2-about-dark' : ''}`}>
      <div className={`max-w-6xl mx-auto grid gap-12 md:gap-20 items-start ${s.pictureFirst ? 'md:grid-cols-[2fr_3fr]' : 'md:grid-cols-[3fr_2fr]'}`}>
        <div className="flex flex-col gap-7">
          {heading}
          {s.paragraphs.map((p, i) => (
            <p key={i} className={`v2-rise leading-relaxed ${i === 0 ? 'v2-drop font-body text-xl text-v2-title' : 'font-body text-lg text-v2-ink'}`}>{p}</p>
          ))}
          <SectionLink link={s.link} />
        </div>
        {s.picture && <Picture picture={s.picture} className={`md:sticky md:top-24 ${s.pictureFirst ? 'md:order-first' : ''}`} />}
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
