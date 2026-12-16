import React from 'react';
import { Link } from 'react-router-dom';

import { STORIES } from '../../../data/generatedStories';
import { formatDuration, resolveStory, slotLabel, type StoryMedia } from '../../../data/v2/stories';
import type { Artwork } from '../../../types';
import { img, mediaUrl } from '../../../utils/media';
import HonestLabel from '../foundation/HonestLabel';
import Placeholder from '../foundation/Placeholder';

/**
 * Layer two, the story slot (backlog 2B.2, features.md S5). Every piece has
 * one: its own story, else its series story, else the studio story, all from
 * Adrian's existing writings (data/v2/stories.ts). It says what it is before
 * the tap. A film or voice record for that story plays in place, never on its
 * own, with its real duration and captions. The look lives in this file only;
 * which story serves which piece lives in the data.
 */
const StoryLayer: React.FC<{ art: Pick<Artwork, 'id' | 'series' | 'relatedStorySlug'> }> = ({ art }) => {
  const resolved = resolveStory(art, STORIES);
  if (!resolved) return null;
  const { story, line, media } = resolved;
  const film = media.find((m) => m.kind === 'film');
  const voice = media.find((m) => m.kind === 'voice');

  return (
    <section aria-labelledby="story-heading" className="flex flex-col gap-5" data-layer="story" data-story={story.slug} data-story-reason={resolved.reason}>
      <h2 id="story-heading" className="v2-heading">The story</h2>
      <p className="v2-data text-v2-brass">{slotLabel(resolved, story.readMinutes)}</p>

      {film ? (
        <StoryFilm media={film} />
      ) : story.image ? (
        <Link to={`/writings/${story.slug}`} className="block overflow-hidden" tabIndex={-1} aria-hidden="true">
          <img src={img(story.image, { w: 900, h: 560 })} alt="" loading="lazy" className="w-full aspect-[16/10] object-cover opacity-90 hover:opacity-100 transition-opacity" />
        </Link>
      ) : null}

      <blockquote className="font-display text-2xl md:text-3xl leading-snug text-v2-title" data-story-line>
        {line}
      </blockquote>

      {voice && <StoryVoice media={voice} />}

      <Link to={`/writings/${story.slug}`} className="group flex flex-col gap-1 border-t border-v2-line pt-4">
        <span className="font-body text-lg text-v2-ink group-hover:underline underline-offset-4">{story.title}</span>
        {story.subtitle && <span className="font-body text-sm text-v2-ink-muted">{story.subtitle}</span>}
        <span className="font-body text-base text-v2-ink-muted mt-2 max-w-[62ch]">{story.excerpt}</span>
        <span className="v2-link font-body text-sm mt-2">Read the story</span>
      </Link>

      {!film && !voice && (
        <Placeholder
          items={['C20', 'C24']}
          what="A film or a voice recording for this story. When one exists, it plays here on every piece the story serves."
          size="min-h-24"
        />
      )}
    </section>
  );
};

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
