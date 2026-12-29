import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { STORIES } from '../../../data/generatedStories';
import { PIECE_LINES } from '../../../data/v2/pieceLines';
import { formatDuration, resolveStory, type StoryMedia } from '../../../data/v2/stories';
import type { Artwork } from '../../../types';
import { usePieceStory } from '../../../hooks/usePieceStory';
import { img, mediaUrl } from '../../../utils/media';
import { recordingPath, type Recording, type RecordingKind } from '../../../utils/pieceStories';
import { companionCardUrl, contextualCardReturn, ulCardNumber } from '../../../utils/universalLanguage';
import { cardUrl as urlOfCard, currentReading } from '../../../utils/reading';
import { withMount } from '../../../utils/v2/mount';
import HexagramMark from '../foundation/HexagramMark';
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
 * What he says of the whole series, for a piece that belongs to one: his own
 * text, word for word, up to where it turns to the other systems and the cards,
 * which have their own place on Mandala Codes.
 */
export function seriesWords(text?: string): string {
  return (text ?? '').split(' If you want to dive deeper into the knowledge')[0].trim();
}

/** This piece's own reading, brought in only when a Universal Language page is open. */
function useCardReading(card: number | null): string[] {
  const [reading, setReading] = useState<{ card: number; text: string[] } | null>(null);
  useEffect(() => {
    if (card === null) return undefined;
    let here = true;
    import('../../../data/v2/cardReadings.json')
      .then(({ default: all }) => { if (here) setReading({ card, text: (all as Record<string, string[]>)[card] ?? [] }); })
      .catch(() => { /* the page stands without it, and the card is one press away */ });
    return () => { here = false; };
  }, [card]);
  return reading && reading.card === card ? reading.text : [];
}

/**
 * Under the art, his words first (Adrian, 23:51 16 December 2026: "anytime
 * it's my words and my story that's first and foremost"). In order: his
 * lines in large type (or silence), the story he gave this piece in Studio
 * (utils/pieceStories.ts: words, film, voice), the piece's own description, the
 * way into the whole story, then for a Universal Language piece its own reading (the
 * first section of its card, P55), what the 64 are, and its card on Mandala Codes. Then the page itself says where its light is, with every place the
 * piece lives (PiecePlaces). Each part rises in once as it
 * comes into view, upward only (R25), never replayed.
 */
const WordsLayer: React.FC<{
  art: Pick<Artwork, 'id' | 'series' | 'relatedStorySlug' | 'coverImage' | 'longDescription' | 'description' | 'seriesDescription'>;
}> = ({ art }) => {
  const location = useLocation();
  const story = usePieceStory(art.id);
  // A writing he chose for this piece in Studio comes before any the catalogue links.
  const chosen = story?.writing ? STORIES.find((s) => s.slug === story.writing) : undefined;
  const resolved = chosen ? resolveStory({ ...art, relatedStorySlug: chosen.slug }, [chosen]) : resolveStory(art, STORIES);
  const lines = largeLines(art.id, resolved);
  const cardUrl = companionCardUrl(art);
  const cardNo = cardUrl ? ulCardNumber(art.coverImage) : null;
  const reading = useCardReading(cardNo);
  // "Number 32 in the series" is said by the reading's own heading.
  const about = (art.longDescription || (reading.length > 0 ? '' : art.description) || '').split(/\n{2,}/).filter(Boolean);
  const ofSeries = seriesWords(art.seriesDescription);
  const film = story?.film ? asMedia('film', story.film) : resolved?.media.find((m) => m.kind === 'film');
  const voice = story?.voice ? asMedia('voice', story.voice) : resolved?.media.find((m) => m.kind === 'voice');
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
  }, [still, art.id, story, reading]);

  return (
    <section ref={root} aria-labelledby="words-heading" className="v2-piece-words-layer flex flex-col gap-8 max-w-[40rem] mx-auto w-full" data-layer="story" data-story={resolved?.story.slug} data-story-reason={resolved?.reason}>
      <h2 id="words-heading" className="sr-only">About this piece</h2>

      {lines.length > 0 && (
        <blockquote className="v2-piece-words" data-rise data-story-line>
          {lines.map((l, i) => <span key={i} className="block">{l}</span>)}
        </blockquote>
      )}

      {story?.words && <StoryWords key={art.id} words={story.words} />}
      {film && (
        <div data-rise>
          <StoryFilm media={film} />
          <WhatIsSaid said={story?.film?.said} />
        </div>
      )}
      {voice && (
        <div data-rise>
          <StoryVoice media={voice} />
          <WhatIsSaid said={story?.voice?.said} />
        </div>
      )}

      {about.length > 0 && (
        <div className="space-y-4 font-body text-base leading-prose text-v2-ink-muted max-w-[62ch]" data-rise data-piece-description>
          {about.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )}

      {cardNo !== null && reading.length > 0 && (
        <section aria-labelledby="reading-heading" className="flex flex-col gap-5" data-rise data-piece-reading>
          <h3 id="reading-heading" className="v2-heading flex items-center gap-4"><HexagramMark card={cardNo} className="w-7 h-7 shrink-0 fill-none stroke-current stroke-[1.4]" />Universal Language {cardNo}</h3>
          <div className="space-y-4 font-body text-base leading-prose text-v2-ink max-w-[62ch]">
            {reading.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </section>
      )}

      {ofSeries && (
        <section aria-labelledby="series-heading" className="flex flex-col gap-5" data-rise data-piece-series>
          <h3 id="series-heading" className="v2-heading">The 64</h3>
          <p className="font-body text-base leading-prose text-v2-ink-muted max-w-[62ch]">{ofSeries}</p>
        </section>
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
          {cardNo !== null && reading.length === 0 && <p className="v2-caps text-xs text-v2-ink-muted">Universal Language {cardNo}</p>}
          {intro && <p className="font-body text-base text-v2-ink max-w-[62ch]" data-card-intro>{intro}</p>}
          <a href={back ?? cardUrl} className="v2-link font-body text-sm" data-card-link={back ? 'return' : 'card'}>
            {back ? 'Return to your reading on Mandala Codes' : 'Explore this piece’s companion card on Mandala Codes'}
          </a>
        </div>
      )}

    </section>
  );
};

const paragraphs = (text: string) => text.split(/\n{2,}/).filter((one) => one.trim());

/** A recording he gave this piece, in the shape the players below know. */
const asMedia = (kind: RecordingKind, one: Recording): Pick<StoryMedia, 'src' | 'durationSec' | 'poster' | 'captions' | 'label'> => ({
  src: withMount(recordingPath(kind, one.id)), durationSec: one.seconds, label: '',
});

/** Beyond this many letters a story begins, and the rest waits for a tap. */
const BEGINNING = 900;

/** The story he wrote for this piece, as he wrote it. A long one shows whole paragraphs first. */
const StoryWords: React.FC<{ words: string }> = ({ words }) => {
  const [whole, setWhole] = useState(false);
  const all = paragraphs(words);
  let letters = 0;
  const beginning = all.filter((one, i) => { const fits = i === 0 || letters < BEGINNING; letters += one.length; return fits; });
  const shown = whole ? all : beginning;
  return (
    <div className="space-y-4 font-body text-base leading-prose text-v2-ink max-w-[62ch] whitespace-pre-line" data-rise data-piece-own-story>
      {shown.map((one, i) => <p key={i}>{one}</p>)}
      {shown.length < all.length && <button type="button" className="v2-link v2-hit text-sm" onClick={() => setWhole(true)}>Read the whole story</button>}
    </div>
  );
};

/** For people who read instead of listen. */
const WhatIsSaid: React.FC<{ said?: string }> = ({ said }) => (said ? (
  <details className="mt-3 font-body text-base text-v2-ink-muted" data-said>
    <summary className="v2-link v2-hit cursor-pointer text-sm">Read what is said</summary>
    <div className="mt-3 space-y-4 leading-prose max-w-[62ch] whitespace-pre-line">{paragraphs(said).map((one, i) => <p key={i}>{one}</p>)}</div>
  </details>
) : null);

type Playable = ReturnType<typeof asMedia>;
const mediaLine = (what: string, media: Playable) => [what, media.label, formatDuration(media.durationSec)].filter(Boolean).join(' · ');

/** Film: nothing plays without a tap; captions on by default; the duration is printed first. */
const StoryFilm: React.FC<{ media: Playable }> = ({ media }) => (
  <figure className="flex flex-col gap-2" data-story-media="film">
    <video controls preload={media.poster ? 'none' : 'metadata'} playsInline poster={media.poster ? img(media.poster, { w: 1200 }) : undefined} className="w-full max-h-[80vh] bg-v2-raised">
      {/* With no still of its own, the film shows its first moment (#t is what makes an iPhone draw it). */}
      <source src={media.poster ? mediaUrl(media.src) : `${mediaUrl(media.src)}#t=0.1`} type="video/mp4" />
      {media.captions && <track kind="captions" src={mediaUrl(media.captions)} srcLang="en" label="English" default />}
    </video>
    <figcaption>{media.poster
      ? <HonestLabel kind="photograph">{mediaLine('Film', media)}</HonestLabel>
      : <p className="v2-data text-v2-ink-muted">{mediaLine('Film', media)}</p>}</figcaption>
  </figure>
);

const StoryVoice: React.FC<{ media: Playable }> = ({ media }) => (
  <figure className="flex flex-col gap-2" data-story-media="voice">
    <audio controls preload="none" className="w-full">
      <source src={mediaUrl(media.src)} type="audio/mp4" />
      {media.captions && <track kind="captions" src={mediaUrl(media.captions)} srcLang="en" label="English" default />}
    </audio>
    <figcaption className="v2-data text-v2-ink-muted">{mediaLine('Voice', media)}</figcaption>
  </figure>
);

export default WordsLayer;
