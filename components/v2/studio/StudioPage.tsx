import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { ABOUT_PORTRAIT, ABOUT_TAG } from '../../../data/v2/about';
import { MAKING_LEAD } from '../../../data/v2/making';
import { OPENING_MAKING } from '../../../data/v2/openingWords';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { img } from '../../../utils/media';
import GlobeFoot from '../foundation/GlobeFoot';
import { featuredWritings, hisLine } from '../writings/WritingsFeature';

/**
 * Studio (Adrian, 23 December 2026, 15:36: "make the studio clickable and
 * linkable to any of those sections"). One page with its three parts, each
 * a picture and a door, each with its own address: /studio#coming-into-form,
 * /studio#writings, /studio#adrian. The words are his or already on the site:
 * the making's lead line and its five handmade steps, his line from the
 * leading writing, and his tag.
 */
const STEPS = Object.values(OPENING_MAKING.steps).map((s) => s.name).join(' · ');

const StudioPage: React.FC = () => {
  useMetaTags({
    title: 'Studio',
    description: 'The studio of Adrian Rasmussen: how each piece comes into form, his writings, and the artist.',
  });
  const { lead } = featuredWritings();
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash]);

  const parts = [
    {
      id: 'coming-into-form',
      to: '/making',
      name: 'Coming into form',
      line: MAKING_LEAD.line,
      meta: STEPS,
      picture: { src: '/v2/film/making/painting.jpg', alt: 'A layer of a piece being airbrushed by hand in the studio', local: true },
    },
    {
      id: 'writings',
      to: '/writings',
      name: 'Writings',
      line: lead ? `“${hisLine(lead)}”` : '',
      meta: lead ? `${lead.title} · ${lead.readMinutes} min read` : '',
      picture: lead?.image ? { src: lead.image, alt: lead.title, local: false } : null,
    },
    {
      id: 'adrian',
      to: '/about',
      name: 'Adrian',
      line: ABOUT_TAG,
      meta: '',
      picture: { src: ABOUT_PORTRAIT.image, alt: ABOUT_PORTRAIT.alt, local: false },
    },
  ];

  return (
    <div data-v2="studio" className="v2-studio">
      <header className="max-w-7xl mx-auto px-5 md:px-8 pt-10 md:pt-14 pb-6">
        <h1 className="v2-title">Studio</h1>
        <nav aria-label="Studio" className="flex flex-wrap gap-x-8 gap-y-2 mt-5" data-studio-index>
          {parts.map((p) => <a key={p.id} href={`#${p.id}`} className="v2-word text-xs">{p.name}</a>)}
        </nav>
      </header>
      {parts.map((p, i) => (
        <section key={p.id} id={p.id} aria-labelledby={`${p.id}-h`} className="v2-studio-part scroll-mt-16" data-studio-part={p.id}>
          <Link to={p.to} className={`v2-studio-door${i % 2 ? ' v2-studio-door-flip' : ''}`}>
            {p.picture && (
              <span className="v2-studio-pic">
                <img
                  src={p.picture.local ? p.picture.src : img(p.picture.src, { w: 1400 })}
                  alt={p.picture.alt}
                  loading={i === 0 ? 'eager' : 'lazy'}
                />
              </span>
            )}
            <span className="v2-studio-words">
              <span id={`${p.id}-h`} className="v2-heading v2-studio-name">{p.name}</span>
              {p.line && <span className="v2-studio-line">{p.line}</span>}
              {p.meta && <span className="v2-data text-v2-ink-muted">{p.meta}</span>}
            </span>
          </Link>
        </section>
      ))}
      <GlobeFoot />
    </div>
  );
};

export default StudioPage;
