/**
 * Everything one person wrote, client side: the shape of /api/words, a strict
 * reader, and what was added to words wherever they show (canon/rulings.md
 * G78). Rules: functions/api/_lib/yourWords.js.
 */

/** One later addition. It never replaces anything: it stands under what it follows, with its own day. */
export type AddedWords = {
  id: string; body: string; createdAt: string;
  /** only for whoever looks after the fire it is in */
  canTakeDown?: boolean;
};

export type WordsHome = 'shine' | 'keep' | 'seal';

export type YourWordsEntry = {
  id: string;
  /** left at a fire or wall, a dream, or an answer in the garden */
  kind: 'post' | 'dream' | 'answer';
  body: string;
  question: string | null;
  writtenAt: string;
  artworkId: string;
  publicCode: string | null;
  /** who can read it, and so who can read what is added to it */
  home: WordsHome;
  added?: AddedWords[];
};

export type YourWords = { ready: boolean; words: YourWordsEntry[]; waiting: YourWordsEntry[] };

const PUBLIC_CODE = /^AR-[A-Z0-9]{8}$/;

function text(v: unknown, max: number): string | null {
  return typeof v === 'string' && v.trim() && v.length <= max ? v : null;
}

function iso(v: unknown): string | null {
  return typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : null;
}

/** What was added, oldest first; anything malformed is left out. Undefined when there is none. */
export function readAddedWords(value: unknown): AddedWords[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out = value.flatMap((raw): AddedWords[] => {
    const a = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const id = text(a.id, 128);
    const body = text(a.body, 4000);
    const createdAt = iso(a.createdAt);
    return id && body && createdAt ? [{ id, body, createdAt, ...(a.canTakeDown === true ? { canTakeDown: true } : {}) }] : [];
  });
  return out.length ? out : undefined;
}

/** `{ added }` for words that were added to, or nothing, to spread into what a reader builds. */
export function addedPart(value: unknown): { added?: AddedWords[] } {
  const added = readAddedWords(value);
  return added ? { added } : {};
}

function entry(value: unknown): YourWordsEntry | null {
  if (!value || typeof value !== 'object') return null;
  const e = value as Record<string, unknown>;
  const id = text(e.id, 128);
  const body = text(e.body, 4000);
  const writtenAt = iso(e.writtenAt);
  const artworkId = text(e.artworkId, 128);
  const kind = e.kind === 'post' || e.kind === 'dream' || e.kind === 'answer' ? e.kind : null;
  const home = e.home === 'shine' || e.home === 'keep' || e.home === 'seal' ? e.home : null;
  if (!id || !body || !writtenAt || !artworkId || !kind || !home) return null;
  return {
    id, kind, body, writtenAt, artworkId, home,
    question: text(e.question, 300),
    publicCode: typeof e.publicCode === 'string' && PUBLIC_CODE.test(e.publicCode) ? e.publicCode : null,
    ...addedPart(e.added),
  };
}

export function readYourWords(value: unknown): YourWords {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const list = (raw: unknown) => (Array.isArray(raw) ? raw.map(entry).filter((e): e is YourWordsEntry => e !== null) : []);
  return { ready: v.ready === true, words: list(v.words), waiting: list(v.waiting) };
}

/** "24 December 2026": a ledger says the day, not how long ago. */
export function dayOf(value: string): string {
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** What a refused addition says, in plain words. */
export const WORDS_ERRORS: Record<string, string> = {
  email_not_verified: 'Confirm your email first.',
  wall_slow_down: 'That is a lot of words at once. Give it a minute.',
  invalid_post: 'That is too long, or empty.',
  words_not_found: 'These words can no longer be added to.',
  fire_closed: 'This piece is not open to new words right now.',
  adult_status_required: 'Add your birthday first. Only an adult can add to words that everyone can read.',
  minor_publicity_forbidden: 'Only an adult can add to words that everyone can read.',
  unauthorized: 'Sign in to add to your words.',
  words_unavailable: 'Adding is not open yet.',
};

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

/** A key for one addition, kept by the form until it lands, so a second press never writes it twice. */
export function newAdditionKey(): string {
  return `add-${crypto.randomUUID()}`;
}

async function send(fetcher: Fetcher, payload: Record<string, unknown>, guest: string | null): Promise<string | null> {
  const response = await fetcher('/api/words', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(guest ? { 'X-Fire-Guest': guest } : {}) },
    body: JSON.stringify(payload),
  }).catch(() => null);
  if (response?.ok) return null;
  const code = await response?.json().then((b: { error?: string }) => b.error ?? '').catch(() => '');
  return WORDS_ERRORS[code ?? ''] ?? 'That did not go through. Try again in a moment.';
}

/** Null when it landed, else what to say. */
export const addWords = (fetcher: Fetcher, to: string, body: string, key: string, guest: string | null = null) =>
  send(fetcher, { action: 'add', to, body, idempotencyKey: key }, guest);

export const claimWords = (fetcher: Fetcher, postId: string, guest: string | null) =>
  send(fetcher, { action: 'claim', postId }, guest);
