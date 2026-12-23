/**
 * The story slot (backlog 2B, features.md FS5). One story per piece: the work's
 * own story first, then a story that serves its whole series, then the studio
 * story that serves every piece. So no piece page is ever without one, even a
 * piece with a single photograph.
 *
 * Two kinds of record live here, and both are data only:
 *
 * 1. STORY_SCOPES says which of Adrian's existing writings (content/stories)
 *    serve which works, and which of his own sentences the slot leads with.
 *    The line is always quoted word for word from that story.
 * 2. STORY_MEDIA holds film and voice. Empty until Adrian records them (C20,
 *    C24). A film or voice record names the story it tells, so when one
 *    arrives it appears on every piece that story serves, with no new code.
 *
 * Nothing here is ever paraphrased: the slot shows his title, subtitle,
 * excerpt and one line from the body.
 */
import type { Artwork, Story } from '../../types';

export type StoryReason = 'own' | 'series' | 'studio';

export interface StoryScope {
  slug: string;
  /** Series this story serves, as the catalogue spells them. */
  series?: string[];
  /** Exact works this story serves, beyond the catalogue's own links. */
  workIds?: string[];
  /** Serves every work that nothing closer serves. Exactly one story has this. */
  studio?: boolean;
  /** One sentence from the story body, word for word, that leads the slot. */
  line: string;
}

export const STORY_SCOPES: StoryScope[] = [
  {
    slug: 'the-universal-language',
    series: ['Universal Language'],
    line: 'There is a language that all of us speak. It exists beyond words and concepts of the mind.',
  },
  {
    slug: 'the-mandala-series',
    series: ['Mandala'],
    line: 'A mandala is not something to look at. It is a place to enter.',
  },
  {
    slug: 'light-codes',
    series: ['Light Codes'],
    line: 'Something was coming through me that I had never created before.',
  },
  {
    slug: 'the-practice-creation',
    studio: true,
    line: 'Art is the experience of listening, bringing what is felt from the whispers into form.',
  },
  {
    slug: 'ye-ming-zhu',
    line: 'Ye Ming Zhu mirrors what is found within and shines inside out.',
  },
  {
    slug: 'path-tea',
    line: 'The patience required to wait for the kettle is the same patience required to sand a piece of walnut to a mirror finish.',
  },
  {
    slug: 'when-poetry-becomes-sound',
    line: 'I have always written. Poetry that lives in notebooks, in margins, in the quiet after ceremony.',
  },
];

export type StoryMediaKind = 'film' | 'voice';

export interface StoryMedia {
  id: string;
  /** The story this recording tells. It appears wherever that story does. */
  storySlug: string;
  kind: StoryMediaKind;
  /** Media key: a full path under /media/ or relative to it (MP4 for film, M4A for voice). */
  src: string;
  /** Poster frame for film, or the photograph a voice plays over. */
  poster?: string;
  /** WebVTT captions. Required for speech (check-experience BP3). */
  captions?: string;
  /** Real duration, printed before the tap. */
  durationSec: number;
  /** Who is speaking or seen, for the honest label. */
  label: string;
}

/** Film and voice, empty until Adrian records them (creation list C20, C24). */
export const STORY_MEDIA: StoryMedia[] = [];

export interface ResolvedStory {
  story: Story;
  reason: StoryReason;
  line: string;
  /** The series name when the story serves a whole series. */
  series?: string;
  media: StoryMedia[];
}

type StoryLike = Pick<Story, 'slug' | 'relatedArtifactId'>;
type WorkLike = Pick<Artwork, 'id' | 'series' | 'relatedStorySlug'>;

export function scopeFor(slug: string, scopes: StoryScope[] = STORY_SCOPES): StoryScope | undefined {
  return scopes.find((s) => s.slug === slug);
}

/** The first sentence of the story body, when no line is chosen. */
export function firstSentence(story: Pick<Story, 'content' | 'excerpt'>): string {
  const text = story.content.find((p) => p.trim() && !p.startsWith('> ')) ?? story.excerpt ?? '';
  const m = text.match(/^(.+?[.!?])(\s|$)/);
  return (m ? m[1] : text).trim();
}

/**
 * The one story for a work, in lookup order: own link, then series, then the
 * studio story. Returns null only when no stories exist at all.
 */
export function resolveStory<S extends StoryLike & Pick<Story, 'content' | 'excerpt'>>(
  art: WorkLike,
  stories: S[],
  scopes: StoryScope[] = STORY_SCOPES,
  media: StoryMedia[] = STORY_MEDIA,
): { story: S; reason: StoryReason; line: string; series?: string; media: StoryMedia[] } | null {
  const pick = (story: S, reason: StoryReason, series?: string) => ({
    story,
    reason,
    series,
    line: scopeFor(story.slug, scopes)?.line ?? firstSentence(story),
    media: media.filter((m) => m.storySlug === story.slug),
  });

  const own = stories.find(
    (s) => s.relatedArtifactId === art.id || art.relatedStorySlug === s.slug || scopeFor(s.slug, scopes)?.workIds?.includes(art.id),
  );
  if (own) return pick(own, 'own');

  if (art.series) {
    const bySeries = stories.find((s) => scopeFor(s.slug, scopes)?.series?.includes(art.series!));
    if (bySeries) return pick(bySeries, 'series', art.series);
  }

  const studio = stories.find((s) => scopeFor(s.slug, scopes)?.studio);
  return studio ? pick(studio, 'studio') : null;
}

/** "1:05" from seconds, for the duration printed before the tap. */
export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Words that say what the slot is before the tap. */
export function slotLabel(r: { reason: StoryReason; series?: string; media: StoryMedia[] }, readMinutes: number): string {
  const film = r.media.find((m) => m.kind === 'film');
  const voice = r.media.find((m) => m.kind === 'voice');
  const what = film
    ? `Watch · ${formatDuration(film.durationSec)}`
    : voice
      ? `Listen · ${formatDuration(voice.durationSec)}`
      : `Read · ${readMinutes} ${readMinutes === 1 ? 'minute' : 'minutes'}`;
  if (r.reason === 'series' && r.series) return `${what} · the ${r.series} series`;
  if (r.reason === 'studio') return `${what} · from the studio`;
  return what;
}
