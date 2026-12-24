import React, { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { STORIES } from '../../../data/generatedStories';
import { PIECE_LINES } from '../../../data/v2/pieceLines';
import { formatDuration, resolveStory, type StoryMedia } from '../../../data/v2/stories';
import type { Artwork } from '../../../types';
import { img, mediaUrl } from '../../../utils/media';
import { companionCardUrl, contextualCardReturn, ulCardNumber } from '../../../utils/universalLanguage';
import { cardUrl as urlOfCard, currentReading } from '../../../utils/reading';
import HonestLabel from '../foundation/HonestLabel';
import { useReducedMotion } from '../foundation/useReducedMotion';

/** True when two passages say the same thing (one may be the other cut short). */
export function samePhrase(a: string, b: string): boolean {
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const x = norm(a);
  const y = norm(b);
  return x === y || x.startsWith(y) || y.startsWith(x);
}

/** The large lines under the art: his own, or the piece's own story line, or none. */
export function largeLines(artId: string, own: { reason: string; line: string } | null): string[] {
  const set = PIECE_LINES[artId];
  if (set) return set.lines;
  return own && own.reason === 'own' && own.line ? [own.line] : [];
}

/**
 * Under the art, his words first (Adrian, 23:51 16 December 2026: "anytime
 * it's my words and my story that's first and foremost"). In order: his
 * lines in large type (or silence), the piece's own description, the way into
 * the whole story, then for a Universal Language piece its card on Mandala
 * Codes. Then the page itself says where its light is, with every place the
 * piece lives (PiecePlaces). Each part rises in once as it
 * comes into view, upward only (R25), never replayed.
 */
const WordsLayer: React.FC<{
  art: Pick<Artwork, 'id' | 'series' | 'relatedStorySlug' | 'coverImage' | 'longDescription' | 'description'>;
}> = ({ art }) => {
  const location = useLocation();
  const resolved = resolveStory(art, STORIES);
  const lines = largeLines(art.id, resolved);
  const about = (art.longDescription || art.description || '').split(/\n{2,}/).filter(Boolean);
  const film = resolved?.media.find((m) => m.kind === 'film');
  const voice = resolved?.media.find((m) => m.kind === 'voice');
  const cardUrl = companionCardUrl(art);
  const cardNo = cardUrl ? ulCardNumber(art.coverImage) : null;
  // Their reading is kept for the whole visit, so the way back stays after they have walked on and returned.
  const back = cardUrl ? contextualCardReturn(art, location.search) ?? (cardNo !== null && currentReading(location.search) === cardNo ? urlOfCard(cardNo) : null) : null;
  const intro = PIECE_LINES[art.id]?.intro;

  const root = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    const parts = [...el.querySelectorAll<HTMLElement>('[data-rise]')];
    if (still || typeof IntersectionObserver === 'undefined') {
      parts.forEach((p) => p.setAttribute('data-rise', 'in'));
      return undefined;
    }
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const p = e.target as HTMLElement;
        p.style.transitionDelay = `${n * 80}ms`;
        p.setAttribute('data-rise', 'in');
        io.unobserve(p);
        n += 1;
      }
    }, { threshold: 0.15 });
    parts.forEach((p) => io.observe(p));
    return () => io.disconnect();
  }, [still, art.id]);

  return (
    <section ref={root} aria-labelledby="words-heading" className="v2-piece-words-layer flex flex-col gap-8 max-w-[40rem] mx-auto w-full" data-layer="story" data-story={resolved?.story.slug} data-story-reason={resolved?.reason}>
      <h2 id="words-heading" className="sr-only">About this piece</h2>

      {lines.length > 0 && (
        <blockquote className="v2-piece-words" data-rise data-story-line>
          {lines.map((l, i) => <span key={i} className="block">{l}</span>)}
        </blockquote>
      )}

      {film && <div data-rise><StoryFilm media={film} /></div>}
      {voice && <div data-rise><StoryVoice media={voice} /></div>}

      {about.length > 0 && (
        <div className="space-y-4 font-body text-base leading-prose text-v2-ink-muted max-w-[62ch]" data-rise data-piece-description>
          {about.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )}

      {resolved && (
        <Link to={`/writings/${resolved.story.slug}`} className="group flex items-baseline justify-between gap-4 border-t border-v2-line pt-4" data-rise data-story-read>
          <span className="font-body text-base text-v2-ink group-hover:underline underline-offset-4">
            {resolved.story.title}{resolved.story.subtitle ? <span className="text-v2-ink-muted"> · {resolved.story.subtitle}</span> : null}
          </span>
          <span className="v2-link font-body text-sm whitespace-nowrap">Read the story · {resolved.story.readMinutes} minutes</span>
        </Link>
      )}

      {cardUrl && (
        <div className="border border-v2-line p-6 flex flex-col gap-3" data-rise data-card-door>
          {cardNo !== null && <p className="v2-caps text-xs text-v2-ink-muted">Universal Language {cardNo}</p>}
          {intro && <p className="font-body text-base text-v2-ink max-w-[62ch]" data-card-intro>{intro}</p>}
          <a href={back ?? cardUrl} className="v2-link font-body text-sm" data-card-link={back ? 'return' : 'card'}>
            {back ? 'Return to your reading on Mandala Codes' : 'Explore this piece’s companion card on Mandala Codes'}
          </a>
        </div>
      )}

    </section>
  );
};

/** Film: nothing plays without a tap; captions on by default; the duration is printed first. */
const StoryFilm: React.FC<{ media: StoryMedia }> = ({ media }) => (
  <figure className="flex flex-col gap-2" data-story-media="film">
    <video controls preload="none" playsInline poster={media.poster ? img(media.poster, { w: 1200 }) : undefined} className="w-full bg-v2-raised">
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

export default WordsLayer;
