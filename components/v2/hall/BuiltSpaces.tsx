import React from 'react';
import { Link, Navigate } from 'react-router-dom';

import { BUILT_SPACES } from '../../../data/v2/halls';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { img } from '../../../utils/media';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';

/**
 * Built spaces (spaces.md section 6): spaces Adrian has really built, each a
 * Photograph with venue, date and his role. Hidden until one is documented
 * (C27): no menu line, no link, and the address returns to /gallery.
 */
const BuiltSpaces: React.FC = () => {
  useMetaTags({
    title: 'Built spaces · Spaces',
    description: 'Installations and commissioned rooms Adrian Rasmussen has built, with venue, date and his role.',
  });
  if (BUILT_SPACES.length === 0) return <Navigate to="/gallery" replace />;
  return (
    <div data-v2="built">
      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-8 pb-16 flex flex-col gap-12">
        <header className="flex flex-col gap-3">
          <h1 className="v2-caps text-2xl md:text-3xl text-v2-ink">Built spaces</h1>
          <Link to="/gallery" className="v2-link font-body text-sm">Back to the halls</Link>
        </header>
        {BUILT_SPACES.map((space) => (
          <section key={space.slug} aria-labelledby={`built-${space.slug}`} className="flex flex-col gap-4">
            {space.photographs[0] && (
              <img src={img(space.photographs[0], { w: 1600 })} alt={`${space.title}, ${space.venue}, ${space.city}`} className="w-full max-h-[70svh] object-cover" />
            )}
            <HonestLabel kind="photograph">{space.venue} · {space.city} · {space.date}</HonestLabel>
            <h2 id={`built-${space.slug}`} className="v2-caps text-base text-v2-ink">{space.title}</h2>
            <p className="font-body text-base text-v2-ink-muted">{space.role}</p>
          </section>
        ))}
        <Link to="/commission/spaces" className="v2-link font-body">For your space</Link>
      </div>
      <GlobeFoot />
    </div>
  );
};

export default BuiltSpaces;
