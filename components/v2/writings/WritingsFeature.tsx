import React from 'react';
import { Link } from 'react-router-dom';

import type { Story } from '../../../types';
import { STORIES } from '../../../data/generatedStories';
import { scopeFor, firstSentence } from '../../../data/v2/stories';
import { img } from '../../../utils/media';

/**
 * His writings as a feature, not a list of links (Adrian, 19 December: "The
 * writing section on the current site looks so much better ... How do we
 * integrate the writing even more so and allow it to be a feature for my
 * expressions?").
 *
 * Borrowed from the live home page's "From the Writings" (components/Home.tsx,
 * ruling: v2 reuses his built code): the same stories in the same order, one
 * featured story large with its picture, three beside it with theirs, each with
 * his title, subtitle and excerpt. Set in the v2 tag look. The featured story
 * leads with one sentence of his own, word for word from the story
 * (data/v2/stories.ts), so his voice is the first thing read.
 *
 * Pictures keep their own shape: never cropped, never stretched (his hard rule
 * of 16 December). The featured picture stands at its natural ratio; the small
 * ones sit whole inside a square.
 */

/** The live home page's picks: the first featured story, then the first three others. */
export function featuredWritings(stories: Story[] = STORIES): { lead: Story | undefined; more: Story[] } {
  return {
    lead: stories.find((s) => s.isFeatured),
    more: stories.filter((s) => !s.isFeatured).slice(0, 3),
  };
}

/** One sentence of his own for a story: the chosen line, else the story's first sentence. */
export function hisLine(story: Story): string {
  return scopeFor(story.slug)?.line ?? firstSentence(story);
}

const WritingsFeature: React.FC<{ headingId?: string; eyebrow: string; title: string; line: string; go: string }> = ({
  headingId = 'writings-heading',
  eyebrow,
  title,
  line,
  go,
}) => {
  const { lead, more } = featuredWritings();

  return (
    <div className="v2-writings w-full" data-writings-feature>
      <header className="v2-writings-head">
        <span className="flex flex-col gap-1.5">
          <span className="v2-data text-v2-ink-muted">{eyebrow}</span>
          <h2 id={headingId} className="v2-heading !text-lg md:!text-2xl">{title}</h2>
          <span className="font-body text-sm md:text-base leading-relaxed text-v2-ink-muted">{line}</span>
        </span>
        <Link to="/writings" className="v2-tag-enter v2-tag-go v2-writings-all" data-writings-all>{go} <span aria-hidden="true">→</span></Link>
      </header>

      <div className="v2-writings-grid">
        {lead && (
          <Link to={`/writings/${lead.slug}`} className="v2-tag v2-tag-door v2-writing-lead" data-opening-writing data-writing-lead>
            {lead.image && (
              <span className="v2-writing-lead-picture">
                <img
                  src={img(lead.image, { w: 1200 })}
                  srcSet={`${img(lead.image, { w: 800 })} 800w, ${img(lead.image, { w: 1200 })} 1200w`}
                  sizes="(max-width: 64rem) 100vw, 40rem"
                  alt={lead.title}
                  loading="lazy"
                />
              </span>
            )}
            <span className="flex flex-col gap-3">
              <span className="v2-data text-v2-ink-muted">{lead.category}</span>
              <span className="v2-writing-his font-body" data-writing-his-line>{hisLine(lead)}</span>
              <span className="font-display text-2xl md:text-3xl leading-snug text-v2-title">{lead.title}</span>
              {lead.subtitle && <span className="font-body text-sm md:text-base text-v2-ink-muted">{lead.subtitle}</span>}
              <span className="font-body text-sm md:text-base leading-relaxed text-v2-ink-muted line-clamp-3">{lead.excerpt}</span>
              <span className="v2-tag-enter">Read · {lead.readMinutes} minutes <span aria-hidden="true">→</span></span>
            </span>
          </Link>
        )}

        <ul className="v2-writings-more">
          {more.map((s) => (
            <li key={s.slug}>
              <Link to={`/writings/${s.slug}`} className="v2-tag v2-tag-door v2-writing-card" data-opening-writing>
                {s.image && (
                  <span className="v2-writing-thumb">
                    <img src={img(s.image, { w: 360 })} alt={s.title} loading="lazy" />
                  </span>
                )}
                <span className="flex flex-col gap-1 min-w-0">
                  <span className="font-display text-lg md:text-xl leading-snug text-v2-title">{s.title}</span>
                  {s.subtitle && <span className="font-body text-sm text-v2-ink-muted">{s.subtitle}</span>}
                  <span className="font-body text-sm leading-relaxed text-v2-ink-muted line-clamp-2">{s.excerpt}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default WritingsFeature;
