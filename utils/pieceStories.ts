/**
 * The story a piece carries: Adrian's own words, his voice, a film, and one of
 * his writings that speaks of it. He gives it in Studio (/admin/piece-story),
 * for any work, whether it was built into the site or added there
 * (utils/addedWorks.ts), and the work's own page tells it under the art.
 *
 * Kept as one list in the registry's private storage
 * (functions/api/_lib/pieceStories.js). A page asks only for its own work's
 * story, at /api/piece-stories?work=.
 *
 * Pure: the browser, the functions and the tests share it.
 */
export type RecordingKind = 'voice' | 'film';

export interface Recording {
  /** Names the stored file. Made once, never reused for another recording. */
  id: string;
  /** Whole seconds, printed before anything is played. */
  seconds: number;
  /** What is said in it, for people who read instead of listen. */
  said: string;
}

export interface PieceStory {
  /** The work it belongs to. */
  id: string;
  words: string;
  voice: Recording | null;
  film: Recording | null;
  /** The slug of one of his writings. */
  writing: string | null;
  shown: boolean;
  updatedAt: string;
}

export type PublicPieceStory = Pick<PieceStory, 'id' | 'words' | 'voice' | 'film' | 'writing'>;

export const STORY_WORDS_MAX = 20_000;
export const SAID_MAX = 40_000;
/** The same as a video that joins a piece's permanent record. */
export const RECORDING_MAX_BYTES = 200 * 1024 * 1024;
/** A recording is sent in parts of this size: one request may not carry a whole film. */
export const RECORDING_PART_BYTES = 8 * 1024 * 1024;
export const RECORDING_BASE = '/api/piece-stories/recording/';

/** Every recording is kept in the one family of files that iPhones, Macs, Windows and Android all play. */
export const RECORDING_FILES: Record<RecordingKind, { ext: string; type: string }> = {
  voice: { ext: 'm4a', type: 'audio/mp4' },
  film: { ext: 'mp4', type: 'video/mp4' },
};

export const isWorkId = (value: unknown): value is string => typeof value === 'string' && /^[A-Z]{2,3}-[0-9]{3}$/.test(value) && !value.startsWith('AR-');
export const isRecordingId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);
export const isRecordingKind = (value: unknown): value is RecordingKind => value === 'voice' || value === 'film';

export const recordingPath = (kind: RecordingKind, id: string) => `${RECORDING_BASE}${id}.${RECORDING_FILES[kind].ext}`;

/** True when these first bytes begin an MP4, M4A or MOV file. */
export function beginsAsRecording(bytes: Uint8Array): boolean {
  return bytes.length >= 12 && String.fromCharCode(...bytes.subarray(4, 8)) === 'ftyp';
}

function prose(value: unknown, max: number): string | null {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') return null;
  const text = value.replace(/\r\n?/g, '\n').trim();
  return text.length <= max ? text : null;
}

function recording(value: unknown): Recording | null | 'wrong' {
  if (value === undefined || value === null) return null;
  const raw = value as Record<string, unknown>;
  const seconds = Math.round(Number(raw.seconds));
  const said = prose(raw.said, SAID_MAX);
  if (!isRecordingId(raw.id) || !(seconds > 0 && seconds < 6 * 3600) || said === null) return 'wrong';
  return { id: raw.id, seconds, said };
}

/** What Studio sent, checked and put in one shape. Dates and `shown` are the server's to say. */
export function cleanPieceStory(input: unknown): { value: PublicPieceStory } | { error: string } {
  if (!input || typeof input !== 'object') return { error: 'invalid_story' };
  const raw = input as Record<string, unknown>;
  if (!isWorkId(raw.id)) return { error: 'unknown_work' };
  const words = prose(raw.words, STORY_WORDS_MAX);
  if (words === null) return { error: 'words_too_long' };
  const voice = recording(raw.voice);
  const film = recording(raw.film);
  if (voice === 'wrong' || film === 'wrong') return { error: 'invalid_recording' };
  const writing = typeof raw.writing === 'string' && raw.writing ? raw.writing : null;
  if (writing !== null && !/^[a-z0-9-]{1,120}$/.test(writing)) return { error: 'unknown_writing' };
  return { value: { id: raw.id, words, voice, film, writing } };
}

export const isEmptyStory = (story: PublicPieceStory): boolean => !story.words && !story.voice && !story.film && !story.writing;

/* Trying a story on the work's page before anyone else can see it, as in utils/addedWorks.ts. */
export const STORY_PREVIEW_KEY = 'studio-story-preview';
export const STORY_PREVIEW_PARAM = 'studio-story';

/** The story Studio just opened this page to try, or null. */
export function previewedStory(workId: string): PublicPieceStory | null {
  if (typeof window === 'undefined') return null;
  try {
    if (new URLSearchParams(window.location.search).get(STORY_PREVIEW_PARAM) !== workId) return null;
    const checked = cleanPieceStory(JSON.parse(window.localStorage.getItem(STORY_PREVIEW_KEY) ?? 'null'));
    return 'value' in checked && checked.value.id === workId ? checked.value : null;
  } catch {
    return null;
  }
}
