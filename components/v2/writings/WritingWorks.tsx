import React from 'react';
import { Link } from 'react-router-dom';

import type { Artwork, Story } from '../../../types';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { scopeFor } from '../../../data/v2/stories';
import { img } from '../../../utils/media';
import { piecePath } from '../../../utils/pieceSlug';
import { atlasLightPath } from '../foundation/v2Paths';

/**
 * The works a writing speaks of, at the foot of the writing on version 2, so
 * the writing never floats apart from the art (canon/journeys.md, J14). The
 * same scopes that put a story on a piece page (data/v2/stories.ts) put the
 * pieces back on the story: both directions read one record.
 */
export function worksForStory(story: Pick<Story, 'slug' | 'relatedArtifactId'>, archive: Artwork[] = FULL_ARCHIVE, limit = 6): Artwork[] {
  const scope = scopeFor(story.slug);
  const own = (a: Artwork) => story.relatedArtifactId === a.id || a.relatedStorySlug === story.slug || !!scope?.workIds?.includes(a.id);
  const series = (a: Artwork) => !!a.series && !!scope?.series?.includes(a.series);
  const withPicture = archive.filter((a) => a.coverImage);
  return [...withPicture.filter(own), ...withPicture.filter((a) => !own(a) && series(a))].slice(0, limit);
}

const WritingWorks: React.FC<{ story: Story }> = ({ story }) => {
  const works = worksForStory(story);
  if (!works.length) return null;
  const series = scopeFor(story.slug)?.series?.[0];
  const seriesPath = series ? `/creations?series=${encodeURIComponent(series)}` : null;

  return (
    <section aria-labelledby="writing-works" className="mt-16 pt-12 border-t border-v2-line" data-writing-works>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <span className="flex flex-col gap-1.5">
          <span className="v2-data text-v2-ink-muted">From this writing</span>
          <h3 id="writing-works" className="v2-heading !text-lg md:!text-xl">The works it speaks of</h3>
        </span>
        {seriesPath && (
          <Link to={seriesPath} className="v2-tag-enter v2-tag-go">All of {series} <span aria-hidden="true">→</span></Link>
        )}
      </div>
      <ul className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-8 list-none p-0 m-0">
        {works.map((art) => (
          <li key={art.id} className="flex flex-col gap-2" data-writing-related={art.id}>
            <Link to={piecePath(art)} className="group flex flex-col gap-2 no-underline">
              <span className="v2-writing-work">
                <img src={img(art.coverImage, { w: 480 })} alt={art.title} loading="lazy" />
              </span>
              <span className="font-display text-lg leading-snug text-v2-title group-hover:text-v2-brass transition-colors">{art.title}</span>
            </Link>
            <Link to={atlasLightPath(art.id)} className="v2-data text-v2-ink-muted hover:text-v2-ink" data-writing-light={art.id}>
              Its light on the Atlas →
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default WritingWorks;
