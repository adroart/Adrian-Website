import React from 'react';
import { Link } from 'react-router-dom';

import { useMetaTags } from '../../../hooks/useMetaTags';
import { img } from '../../../utils/media';
import GlobeFoot from '../foundation/GlobeFoot';
import { DOORS } from './doors';

/** Commission, two doors (spaces.md section 10). Hovering one brightens it and dims the other. */
const DoorsPage: React.FC = () => {
  useMetaTags({
    title: 'Commission a piece',
    description: 'Commission Adrian Rasmussen: a piece for your space, for homes and spaces, or a piece for you, of your own. Every piece begins with a conversation.',
  });
  return (
    <div data-v2="commission">
      <section className="max-w-7xl mx-auto px-5 md:px-8 pt-10 pb-16" aria-labelledby="doors-heading">
        <h1 id="doors-heading" className="v2-caps text-xl md:text-3xl text-v2-ink text-center">Every piece begins with a conversation</h1>
        <div className="mt-10 grid md:grid-cols-2 gap-6 group/doors">
          {DOORS.map((d) => (
            <Link
              key={d.to}
              to={d.to}
              className="group relative block aspect-[4/5] md:aspect-[3/4] max-h-[75svh] overflow-hidden transition-opacity md:group-hover/doors:opacity-60 md:hover:!opacity-100"
            >
              <img src={img(d.image, { w: 1000 })} alt={d.alt} className="absolute inset-0 w-full h-full object-cover opacity-75 group-hover:opacity-95 transition-opacity" />
              <span className="absolute inset-x-0 bottom-0 p-6 md:p-8 bg-v2-ground/80">
                <span className="block v2-caps text-xl text-v2-ink">{d.title}</span>
                <span className="block font-body text-base text-v2-ink-muted mt-2">{d.line}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
      <GlobeFoot />
    </div>
  );
};

export default DoorsPage;
