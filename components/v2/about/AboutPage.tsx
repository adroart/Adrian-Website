import React from 'react';
import { Link } from 'react-router-dom';

import { ABOUT_LEAD, ABOUT_SECTIONS } from '../../../data/v2/about';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { img } from '../../../utils/media';
import Globe from '../foundation/Globe';
import GlobeFoot from '../foundation/GlobeFoot';
import Placeholder from '../foundation/Placeholder';

const PERSON_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Adrian Rasmussen',
  url: 'https://adrianrasmussen.com',
  jobTitle: 'Multidimensional Artist',
  description: 'Technician of the Sacred. Multidimensional artist creating sacred geometry sculptures, installations, and spaces.',
  sameAs: ['https://www.instagram.com/adrianrasmussen'],
};

/**
 * Adrian (spaces.md section 14): portrait and one sentence, the story slot, his
 * existing biography unchanged in reading type on the pale ground, where he
 * works, and two links on.
 */
const AboutPage: React.FC = () => {
  useMetaTags({
    title: 'Adrian Rasmussen',
    description: 'Adrian Rasmussen, Technician of the Sacred. Multidimensional wooden sculptures, installations and spaces, made by hand in Bali.',
  });
  return (
    <div data-v2="about">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON_SCHEMA) }} />
      <section className="max-w-6xl mx-auto px-5 md:px-8 pt-8 pb-14 grid md:grid-cols-2 gap-10 items-end">
        <img src={img('path_x92l78', { w: 900, h: 1200 })} alt="Adrian Rasmussen portrait" className="w-full max-h-[70svh] object-cover object-top" />
        <div className="flex flex-col gap-5">
          <h1 className="v2-caps text-2xl md:text-4xl text-v2-ink">Adrian Rasmussen</h1>
          <p className="font-body text-xl text-v2-ink leading-relaxed">{ABOUT_LEAD}</p>
          <Placeholder items={['C20', 'C22']} what="A short film or voice of Adrian introducing himself, and a portrait at the bench." size="min-h-32" />
        </div>
      </section>

      <section className="v2-paper py-16" aria-label="Biography">
        <div className="max-w-[68ch] mx-auto px-5 md:px-8 flex flex-col gap-12">
          {ABOUT_SECTIONS.map((s) => (
            <section key={s.id} aria-labelledby={`about-${s.id}`} className="flex flex-col gap-5">
              <h2 id={`about-${s.id}`} className="v2-caps text-sm text-v2-paper-muted">{s.title}</h2>
              {s.paragraphs.map((p, i) => (
                <p key={i} className="font-body text-lg leading-prose text-v2-paper-ink">{p}</p>
              ))}
            </section>
          ))}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-5 md:px-8 py-14 grid md:grid-cols-2 gap-10 items-center" aria-labelledby="where-heading">
        <div className="flex flex-col gap-4">
          <h2 id="where-heading" className="v2-caps text-base text-v2-ink">Where he works</h2>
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
      <section className="max-w-6xl mx-auto px-5 md:px-8 pb-10">
        <Placeholder items={['C22']} what="The practice in three places: the drawing table, the laser, the bench. Three photographs." size="min-h-32" />
      </section>
      <GlobeFoot />
    </div>
  );
};

export default AboutPage;
