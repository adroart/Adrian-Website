import React from 'react';
import { Link } from 'react-router-dom';

import { STORIES } from '../../../data/generatedStories';
import type { Artwork } from '../../../types';
import { storyLinksArtwork } from '../../shared/StoryBody';
import Placeholder from '../foundation/Placeholder';

/**
 * Layer two, the story slot (features.md S5). Phase 1 holds the existing
 * writings already linked to the work. It says what it is before the tap.
 * Film and voice wait for C20 and C24; matching more writings waits for C29.
 */
const StoryLayer: React.FC<{ art: Artwork }> = ({ art }) => {
  const stories = STORIES.filter((s) => storyLinksArtwork(s, art));
  return (
    <section aria-labelledby="story-heading" className="flex flex-col gap-4" data-layer="story">
      <h2 id="story-heading" className="v2-caps text-base text-v2-ink">The story</h2>
      {stories.map((s) => (
        <Link key={s.slug} to={`/writings/${s.slug}`} className="group flex flex-col gap-1 border-t border-v2-line pt-4">
          <span className="v2-data text-v2-brass">Read · {s.readMinutes} {s.readMinutes === 1 ? 'minute' : 'minutes'}</span>
          <span className="font-body text-lg text-v2-ink group-hover:underline underline-offset-4">{s.title}</span>
        </Link>
      ))}
      {stories.length === 0 && (
        <Placeholder
          items={['C20', 'C24', 'C29']}
          what="The story slot: one film, a voice recording over the photograph, or a text. A series talk can serve every piece in the series."
        />
      )}
    </section>
  );
};

export default StoryLayer;
