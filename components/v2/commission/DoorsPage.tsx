import React from 'react';
import { Link } from 'react-router-dom';

import { useMetaTags } from '../../../hooks/useMetaTags';
import { img } from '../../../utils/media';
import GlobeFoot from '../foundation/GlobeFoot';
import { isPreview } from '../foundation/isPreview';
import CommissionFoot, { HappensNext } from './CommissionFoot';
import { DOORS, INQUIRE_WORDS, PERSONAL_FLOW, SPACES_FLOW } from './doors';

/** His own description of each door, from the live page's two path cards. */
const WORDS: Record<string, string> = {
  '/commission/spaces': SPACES_FLOW.lead,
  '/commission/personal': PERSONAL_FLOW.lead,
};

/** Where a door has no photograph of a built work, the preview shows its labelled idea of scale. */
const IDEAS: Record<string, { src: string; alt: string } | undefined> = isPreview() ? { '/commission/spaces': SPACES_FLOW.idea } : {};

/**
 * Commission (spaces.md section 10), the live inquiry page carried over: his
 * words beside the title, then the two doors edge to edge. Like the live
 * page's two cards, the door being looked at opens wider and comes into full
 * colour while the other draws back. Then past commissions, what happens
 * next, the common questions and the hello line.
 */
const DoorsPage: React.FC = () => {
  useMetaTags({
    title: 'Commission a piece',
    description: 'Commission Adrian Rasmussen: installations, public, architectural and sculptural work for businesses and public places, or artworks, fine art and visionary pieces in the size you choose. Every piece begins with a conversation.',
  });
  return (
    <div data-v2="commission">
      <header className="max-w-7xl mx-auto px-5 md:px-8 pt-10 md:pt-16 pb-10 md:pb-14 grid lg:grid-cols-12 gap-x-8 gap-y-8" data-inquire-words>
        <div className="lg:col-span-5 flex flex-col gap-4">
          <h1 id="doors-heading" className="v2-title">{INQUIRE_WORDS.title}</h1>
          <p className="font-body text-lg text-v2-ink-muted">{INQUIRE_WORDS.subtitle}</p>
        </div>
        <div className="lg:col-span-7 flex flex-col gap-5 max-w-[60ch] font-body text-lg leading-relaxed">
          <p className="text-v2-ink">{INQUIRE_WORDS.intro}</p>
          <span aria-hidden="true" className="block w-10 h-px bg-v2-brass/60" />
          <p className="text-v2-ink-muted">{INQUIRE_WORDS.selective}</p>
          <p className="text-v2-ink">{INQUIRE_WORDS.pull}</p>
        </div>
      </header>

      <nav aria-labelledby="doors-heading" className="v2c-doors" data-doors>
        {DOORS.map((d) => (
          <Link key={d.to} to={d.to} className="v2c-door group" data-door>
            <span className="v2c-door-name v2-heading">{d.title}</span>
            <span className="v2c-door-picture" data-whole={IDEAS[d.to] ? '' : undefined}>
              <img src={IDEAS[d.to]?.src ?? img(d.image, { w: 1400 })} alt={IDEAS[d.to]?.alt ?? d.alt} />
              {IDEAS[d.to] && <span className="v2c-door-label v2-data" data-honest-label="render">Render · an idea of scale</span>}
            </span>
            <span className="v2c-door-words">
              <span className="font-body text-lg text-v2-ink leading-relaxed block">{WORDS[d.to]}</span>
              <span className="font-body text-sm text-v2-ink-muted block">{d.line}</span>
              <span className="v2c-door-enter v2-data">{INQUIRE_WORDS.selectPath}</span>
            </span>
          </Link>
        ))}
      </nav>

      <div className="max-w-7xl mx-auto px-5 md:px-8 pb-16 flex flex-col">
        <section className="v2c-band" data-past-commissions>
          <h2 className="v2-heading lg:col-span-4">{INQUIRE_WORDS.pastLabel}</h2>
          <p className="lg:col-span-8 font-body text-lg text-v2-ink leading-relaxed max-w-[62ch]">{INQUIRE_WORDS.past}</p>
        </section>
        <HappensNext />
        <CommissionFoot />
      </div>
      <GlobeFoot />
    </div>
  );
};

export default DoorsPage;
