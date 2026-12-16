import React from 'react';
import { Link } from 'react-router-dom';

import { useMetaTags } from '../../../hooks/useMetaTags';
import { img } from '../../../utils/media';
import GlobeFoot from '../foundation/GlobeFoot';
import CommissionFoot from './CommissionFoot';
import { DOORS, INQUIRE_WORDS } from './doors';

/** Commission, two doors (spaces.md section 10). Hovering one brightens it and dims the other. */
const DoorsPage: React.FC = () => {
  useMetaTags({
    title: 'Commission a piece',
    description: 'Commission Adrian Rasmussen: installations, public, architectural and sculptural work for businesses and public places, or artworks, fine art and visionary pieces in the size you choose. Every piece begins with a conversation.',
  });
  return (
    <div data-v2="commission">
      <section className="max-w-7xl mx-auto px-5 md:px-8 pt-10 pb-16" aria-labelledby="doors-heading">
        <header className="flex flex-col items-center text-center gap-5 max-w-2xl mx-auto" data-inquire-words>
          <h1 id="doors-heading" className="v2-title">{INQUIRE_WORDS.title}</h1>
          <p className="font-body text-lg text-v2-ink-muted">{INQUIRE_WORDS.subtitle}</p>
          <p className="font-display text-xl md:text-2xl text-v2-ink leading-relaxed">{INQUIRE_WORDS.intro}</p>
          <span aria-hidden className="block w-10 h-px bg-v2-brass/50" />
          <p className="font-body text-lg text-v2-ink-muted leading-relaxed">{INQUIRE_WORDS.selective}</p>
          <p className="font-body text-lg text-v2-ink leading-relaxed">{INQUIRE_WORDS.pull}</p>
        </header>
        <div className="mt-10 grid md:grid-cols-2 gap-6 group/doors">
          {DOORS.map((d) => (
            <Link
              key={d.to}
              to={d.to}
              className="group block transition-opacity md:group-hover/doors:opacity-60 md:hover:!opacity-100"
            >
              <span className="relative block aspect-[4/5] md:aspect-[3/4] max-h-[65svh] overflow-hidden">
                <img src={img(d.image, { w: 1000 })} alt={d.alt} className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity" />
              </span>
              <span className="block pt-5">
                <span className="block v2-caps text-xl text-v2-ink">{d.title}</span>
                <span className="block font-body text-base text-v2-ink-muted mt-2">{d.line}</span>
              </span>
            </Link>
          ))}
        </div>
        <div className="max-w-2xl mx-auto text-center py-12 flex flex-col gap-3" data-past-commissions>
          <p className="v2-data text-v2-ink-muted">{INQUIRE_WORDS.pastLabel}</p>
          <p className="font-body text-lg text-v2-ink">{INQUIRE_WORDS.past}</p>
        </div>
        <div className="flex flex-col items-center gap-16 [&>section]:w-full">
          <CommissionFoot />
        </div>
      </section>
      <GlobeFoot />
    </div>
  );
};

export default DoorsPage;
