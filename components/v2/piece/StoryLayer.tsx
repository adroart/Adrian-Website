import React from 'react';
import { Link } from 'react-router-dom';

import { STORIES } from '../../../data/generatedStories';
import { formatDuration, resolveStory, slotLabel, type StoryMedia } from '../../../data/v2/stories';
import type { Artwork } from '../../../types';
import { img, mediaUrl } from '../../../utils/media';
import HonestLabel from '../foundation/HonestLabel';

/**
 * Layer two, the story slot (backlog 2B.2, features.md S5). Every piece has
 * one: its own story, else its series story, else the studio story, all from
 * Adrian's existing writings (data/v2/stories.ts). It says what it is before
 * the tap. A film or voice record for that story plays in place, never on its
 * own, with its real duration and captions. The look lives in this file only;
 * which story serves which piece lives in the data.
 */
const StoryLayer: React.FC<{ art: Pick<Artwork, 'id' | 'series' | 'relatedStorySlug'>; lead?: string[] }> = ({ art, lead = [] }) => {
  const resolved = resolveStory(art, STORIES);
  if (!resolved) return null;
  const { story, line, media } = resolved;
  const film = media.find((m) => m.kind === 'film');
  const voice = media.find((m) => m.kind === 'voice');

  return (
    <section aria-labelledby="story-heading" className="flex flex-col gap-5" data-layer="story" data-story={story.slug} data-story-reason={resolved.reason}>
      <h2 id="story-heading" className="v2-heading">The story</h2>
      <p className="v2-data text-v2-brass">{slotLabel(resolved, story.readMinutes)}</p>

      {/* P25: the story is words. A film plays only when there is a bigger story to tell. */}
      {film && <StoryFilm media={film} />}

      <blockquote className="font-display text-xl leading-snug text-v2-title" data-story-line>
        {line}
      </blockquote>

      {voice && <StoryVoice media={voice} />}

      {/* Adrian 15:17: the details and the story did not feel put together. One telling:
          the line, the piece's own words, then the way into the whole story. The excerpt is
          left out when it only repeats the line above it. */}
      {lead.length > 0 && (
        <div aria-label="About this work" className="space-y-4 font-body text-base leading-prose text-v2-ink-muted max-w-[62ch]" data-piece-description>
          {lead.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )}
      {story.excerpt && !samePhrase(story.excerpt, line) && (
        <p className="font-body text-base text-v2-ink-muted max-w-[62ch]" data-story-excerpt>{story.excerpt}</p>
      )}

      <Link to={`/writings/${story.slug}`} className="group flex items-baseline justify-between gap-4 border-t border-v2-line pt-4" data-story-read>
        <span className="font-body text-base text-v2-ink group-hover:underline underline-offset-4">{story.title}{story.subtitle ? <span className="text-v2-ink-muted"> · {story.subtitle}</span> : null}</span>
        <span className="v2-link font-body text-sm whitespace-nowrap">Read the story</span>
      </Link>

    </section>
  );
};

/** True when two passages say the same thing (one may be the other cut short). */
export function samePhrase(a: string, b: string): boolean {
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const x = norm(a);
  const y = norm(b);
  return x === y || x.startsWith(y) || y.startsWith(x);
}

/** Film: nothing plays without a tap; captions on by default; the duration is printed first. */
const StoryFilm: React.FC<{ media: StoryMedia }> = ({ media }) => (
  <figure className="flex flex-col gap-2" data-story-media="film">
    <video
      controls
      preload="none"
      playsInline
      poster={media.poster ? img(media.poster, { w: 1200 }) : undefined}
      className="w-full bg-v2-raised"
    >
      <source src={mediaUrl(media.src)} type="video/mp4" />
      {media.captions && <track kind="captions" src={mediaUrl(media.captions)} srcLang="en" label="English" default />}
    </video>
    <figcaption><HonestLabel kind="photograph">Film · {media.label} · {formatDuration(media.durationSec)}</HonestLabel></figcaption>
  </figure>
);

const StoryVoice: React.FC<{ media: StoryMedia }> = ({ media }) => (
  <figure className="flex flex-col gap-2" data-story-media="voice">
    <audio controls preload="none" className="w-full">
      <source src={mediaUrl(media.src)} type="audio/mp4" />
      {media.captions && <track kind="captions" src={mediaUrl(media.captions)} srcLang="en" label="English" default />}
    </audio>
    <figcaption className="v2-data text-v2-ink-muted">Voice · {media.label} · {formatDuration(media.durationSec)}</figcaption>
  </figure>
);

export default StoryLayer;
