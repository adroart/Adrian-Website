import React from 'react';
import { Link } from 'react-router-dom';

import type { Story, StoryCategory } from '../../../types';
import { STORIES } from '../../../data/generatedStories';
import { img } from '../../../utils/media';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { CATEGORY_SUBTEXT } from '../../Writings';
import { featuredWritings, hisLine } from './WritingsFeature';

/**
 * Writings on version 2 (Adrian, 23 December 2026: "The writings just look like a
 * block grid of text"). One writing leads, large, with its picture and a line of
 * his own; then the four chapters, each writing a row with its picture, its title
 * and its first line in his voice. Same stories, same chapters and the same
 * chapter lines as the live page (components/Writings.tsx); only the look changes.
 *
 * Pictures keep their own shape: never cropped, never stretched (A43).
 */
const CHAPTERS: StoryCategory[] = ['Living Knowledge', 'Beneath the Surface', 'The Practice', 'The Path'];

const chapterId = (c: StoryCategory) => c.toLowerCase().replace(/\s+/g, '-');

const Row: React.FC<{ s: Story }> = ({ s }) => (
  <li>
    <Link to={`/writings/${s.slug}`} className="v2-wrow" data-writing-row>
      <span className="v2-wrow-pic" aria-hidden={!s.image}>
        {s.image ? (
          <img src={img(s.image, { w: 480 })} alt="" loading="lazy" />
        ) : (
          <span className="v2-wrow-none">{s.tracks?.length ? 'Listen' : 'Words'}</span>
        )}
      </span>
      <span className="flex flex-col gap-2 min-w-0">
        <span className="v2-wrow-title">{s.title}</span>
        <span className="v2-wrow-line">“{hisLine(s)}”</span>
      </span>
      <span className="v2-data text-v2-ink-muted v2-wrow-min">{s.readMinutes} min</span>
    </Link>
  </li>
);

const WritingsPage: React.FC = () => {
  useMetaTags({
    title: 'Writings',
    description: 'Writings by Adrian Rasmussen: living knowledge, the stories beneath each body of work, the practice and the path.',
  });
  const { lead } = featuredWritings();
  const rest = STORIES.filter((s) => s.slug !== lead?.slug);

  return (
    <div className="v2 v2-wpage" data-v2="writings">
      <h1 className="sr-only">Writings</h1>
      {lead && (
        <Link to={`/writings/${lead.slug}`} className="v2-wlead" data-writing-lead>
          {lead.image && (
            <span className="v2-wlead-pic">
              <img
                src={img(lead.image, { w: 1200 })}
                srcSet={`${img(lead.image, { w: 800 })} 800w, ${img(lead.image, { w: 1200 })} 1200w`}
                sizes="(max-width: 64rem) 100vw, 40rem"
                alt={lead.title}
              />
            </span>
          )}
          <span className="flex flex-col gap-4">
            <span className="v2-data text-v2-ink-muted">{lead.category} · {lead.readMinutes} min read</span>
            <span className="v2-title v2-wlead-title">{lead.title}</span>
            <span className="v2-wlead-line">“{hisLine(lead)}”</span>
            {lead.subtitle && <span className="font-body text-v2-ink-muted">{lead.subtitle}</span>}
            <span className="btn btn-outline self-start v2-wlead-go">Read it</span>
          </span>
        </Link>
      )}

      {CHAPTERS.map((c) => {
        const list = rest.filter((s) => s.category === c);
        if (!list.length) return null;
        return (
          <section key={c} id={chapterId(c)} className="v2-wchapter" aria-labelledby={`${chapterId(c)}-h`}>
            <h2 id={`${chapterId(c)}-h`} className="v2-heading">{c}</h2>
            <p className="font-body text-v2-ink-muted">{CATEGORY_SUBTEXT[c]}</p>
            <ul>{list.map((s) => <Row key={s.slug} s={s} />)}</ul>
          </section>
        );
      })}

    </div>
  );
};

export default WritingsPage;
