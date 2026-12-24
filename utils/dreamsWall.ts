/**
 * The dreams wall, client side: the shape of /api/atlas/dreams, a strict
 * reader for it, and the placeholder wall the v2 preview shows while the
 * registry has nothing shining yet.
 *
 * The reader drops anything it does not expect rather than showing it: the
 * wall is a public surface, so an unknown field (a name, an id) never reaches
 * a component by accident. See functions/api/_lib/dreamsWall.js for what the
 * server carries and why.
 */

import { addedPart, type AddedWords } from './yourWords';
import { readLine, readSharedLinks, type Signature } from './sharedLinks';

export type WallCity = { id: string; city: string; country: string; lat: number; lng: number };

export type WallEntry = {
  id: string;
  kind: 'dream' | 'answer';
  body: string;
  /** the question an answer answered, exactly as it was asked; null for a dream */
  question: string | null;
  sharedAt: string;
  artworkId: string;
  title: string | null;
  series: string | null;
  publicCode: string | null;
  /** its Light number, "You are Light 47" */
  light: number | null;
  /** only where its caretaker placed it on the grid */
  city: WallCity | null;
  /**
   * "Sign your dream": the writer's name, only on a dream they chose to sign,
   * with the links they chose to share (none unless they ticked it).
   */
  signedBy?: Signature | null;
  /** what its writer added later, oldest first (G78) */
  added?: AddedWords[];
};

export type DreamsWallPage = { entries: WallEntry[]; next: string | null };

export type PieceShine = {
  artworkId: string;
  title: string | null;
  series: string | null;
  publicCode: string | null;
  light: number | null;
  city: WallCity | null;
  dream: { id: string; body: string; sharedAt: string; signedBy?: Signature | null; added?: AddedWords[] } | null;
  answers: Array<{ id: string; question: string | null; body: string; sharedAt: string; added?: AddedWords[] }>;
};

const PUBLIC_CODE = /^AR-[A-Z0-9]{8}$/;

function text(value: unknown, max = 4000): string | null {
  return typeof value === 'string' && value.trim() && value.length <= max ? value : null;
}

function iso(value: unknown): string | null {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
}

function city(value: unknown): WallCity | null {
  if (!value || typeof value !== 'object') return null;
  const c = value as Record<string, unknown>;
  const id = text(c.id, 120);
  const name = text(c.city, 240);
  const country = text(c.country, 240);
  if (!id || !name || !country || typeof c.lat !== 'number' || typeof c.lng !== 'number') return null;
  return { id, city: name, country, lat: c.lat, lng: c.lng };
}

function signature(value: unknown): Signature | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const name = text(v.name, 200);
  if (!name) return null;
  const out: Signature = { name: name.trim(), links: readSharedLinks(v.links) };
  const about = readLine(v.about);
  const openTo = readLine(v.openTo);
  if (about) out.about = about;
  if (openTo) out.openTo = openTo;
  if (typeof v.tag === 'string' && /^[a-z0-9._]{2,30}$/.test(v.tag)) out.tag = v.tag;
  return out;
}

function light(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** One entry, rebuilt from only the fields the wall may show; null when malformed. */
export function readWallEntry(value: unknown): WallEntry | null {
  if (!value || typeof value !== 'object') return null;
  const e = value as Record<string, unknown>;
  const kind = e.kind === 'dream' || e.kind === 'answer' ? e.kind : null;
  const id = text(e.id, 128);
  const body = text(e.body);
  const sharedAt = iso(e.sharedAt);
  const artworkId = text(e.artworkId, 128);
  if (!kind || !id || !body || !sharedAt || !artworkId) return null;
  const publicCode = typeof e.publicCode === 'string' && PUBLIC_CODE.test(e.publicCode) ? e.publicCode : null;
  return {
    id,
    kind,
    body,
    question: kind === 'answer' ? text(e.question, 300) : null,
    sharedAt,
    artworkId,
    title: text(e.title, 300),
    series: text(e.series, 200),
    publicCode,
    light: light(e.light),
    city: city(e.city),
    signedBy: kind === 'dream' ? signature(e.signedBy) : null,
    ...addedPart(e.added),
  };
}

export function readDreamsWall(value: unknown): DreamsWallPage {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const entries = Array.isArray(v.entries)
    ? v.entries.map(readWallEntry).filter((entry): entry is WallEntry => entry !== null)
    : [];
  return { entries, next: iso(v.next) };
}

export function readPieceShine(value: unknown): PieceShine | null {
  if (!value || typeof value !== 'object') return null;
  const p = value as Record<string, unknown>;
  const artworkId = text(p.artworkId, 128);
  if (!artworkId) return null;
  const dreamRaw = p.dream as Record<string, unknown> | null | undefined;
  const dreamBody = dreamRaw ? text(dreamRaw.body) : null;
  const dreamId = dreamRaw ? text(dreamRaw.id, 128) : null;
  const dreamAt = dreamRaw ? iso(dreamRaw.sharedAt) : null;
  const answers = Array.isArray(p.answers)
    ? p.answers.flatMap((a) => {
      const r = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>;
      const id = text(r.id, 128);
      const body = text(r.body);
      const sharedAt = iso(r.sharedAt);
      return id && body && sharedAt ? [{ id, body, sharedAt, question: text(r.question, 300), ...addedPart(r.added) }] : [];
    })
    : [];
  return {
    artworkId,
    title: text(p.title, 300),
    series: text(p.series, 200),
    publicCode: typeof p.publicCode === 'string' && PUBLIC_CODE.test(p.publicCode) ? p.publicCode : null,
    light: light(p.light),
    city: city(p.city),
    dream: dreamBody && dreamId && dreamAt
      ? { id: dreamId, body: dreamBody, sharedAt: dreamAt, signedBy: signature(dreamRaw?.signedBy), ...addedPart(dreamRaw?.added) }
      : null,
    answers,
  };
}

export async function fetchDreamsWall(before?: string | null, fetcher: typeof fetch = fetch): Promise<DreamsWallPage> {
  const url = before ? `/api/atlas/dreams?before=${encodeURIComponent(before)}` : '/api/atlas/dreams';
  const response = await fetcher(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('dreams_unavailable');
  return readDreamsWall(await response.json());
}

export async function fetchPieceShine(publicCode: string, fetcher: typeof fetch = fetch): Promise<PieceShine | null> {
  if (!PUBLIC_CODE.test(publicCode)) return null;
  const response = await fetcher(`/api/atlas/dreams?code=${encodeURIComponent(publicCode)}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error('dreams_unavailable');
  const body = await response.json() as { piece?: unknown };
  return readPieceShine(body.piece);
}

/** Which opened piece an entry belongs to: its public code, or its artwork for a placeholder. */
export function pieceKey(entry: Pick<WallEntry, 'publicCode' | 'artworkId'>): string {
  return entry.publicCode ?? `artwork:${entry.artworkId}`;
}

/** The opened piece of a wall entry, built from what the wall already holds. */
export function shineFromEntries(entries: readonly WallEntry[], key: string): PieceShine | null {
  const mine = entries.filter((e) => pieceKey(e) === key);
  if (!mine.length) return null;
  const dream = mine.find((e) => e.kind === 'dream') ?? null;
  const first = dream ?? mine[0];
  return {
    artworkId: first.artworkId,
    title: first.title,
    series: first.series,
    publicCode: first.publicCode,
    light: first.light,
    city: first.city,
    dream: dream ? { id: dream.id, body: dream.body, sharedAt: dream.sharedAt, signedBy: dream.signedBy ?? null, ...addedPart(dream.added) } : null,
    answers: mine.filter((e) => e.kind === 'answer')
      .sort((a, b) => (a.sharedAt < b.sharedAt ? -1 : 1))
      .map((e) => ({ id: e.id, question: e.question, body: e.body, sharedAt: e.sharedAt, ...addedPart(e.added) })),
  };
}

/**
 * Placeholder words for the v2 preview only, shown under a PLACEHOLDER label
 * and never on the live site. They are not anyone's dream. The artworks are
 * real catalogue works so the wall can be judged with real photographs.
 */
const SAMPLE_CITIES: Record<string, WallCity> = {
  denpasar: { id: 'denpasar-id', city: 'Denpasar', country: 'Indonesia', lat: -8.65, lng: 115.22 },
  ubud: { id: 'ubud-id', city: 'Ubud', country: 'Indonesia', lat: -8.51, lng: 115.26 },
  lisbon: { id: 'lisbon-pt', city: 'Lisbon', country: 'Portugal', lat: 38.72, lng: -9.14 },
  kyoto: { id: 'kyoto-jp', city: 'Kyoto', country: 'Japan', lat: 35.01, lng: 135.77 },
  bergen: { id: 'bergen-no', city: 'Bergen', country: 'Norway', lat: 60.39, lng: 5.32 },
};

// Placeholder people, invented to test the layout; none of them exists. Every
// link points at example.com, .net or .org, which belong to nobody, so the
// preview never sends a visitor to a stranger's real account. The Instagram
// one shows as "@miriam" the way a real one would.
const SAMPLE_PEOPLE: Record<string, Omit<Signature, 'name'>> = {
  Miriam: {
    tag: 'miriam',
    links: [
      { kind: 'instagram', url: 'https://example.com/@miriam' },
      { kind: 'website', url: 'https://example.net/' },
    ],
    about: 'Teaches the youngest class at the village school.',
    openTo: 'Other families raising children under art.',
  },
  Kenji: {
    links: [{ kind: 'website', url: 'https://example.org/' }],
    about: 'Builds furniture slowly, mostly from fallen trees.',
    openTo: 'Long letters, and anyone learning a craft late.',
  },
  Ingrid: {
    tag: 'ingrid.workshop',
    links: [{ kind: 'instagram', url: 'https://example.org/@ingrid.workshop' }],
    about: 'Runs a glass workshop by the harbour.',
    openTo: 'Coffee at seven, before the furnace is hot.',
  },
};

// Dreams at their real length, never one line (canon/rulings.md G41).
export const SAMPLE_WALL: readonly WallEntry[] = Object.freeze(([
  ['UL-102', 'dream', null, 'That the children who grow up under it never doubt they were wanted. We hung it in the room where everyone ends up at the end of the day, so it sees the arguments and the making up, the homework and the birthday candles.\n\nI want it to hold that steadiness for them when we are not in the room. If they ever leave and come back, I hope it is the first thing they look for.', 'denpasar', 'Miriam'],
  ['UL-102', 'answer', 'What you hope it outlives', 'Every argument we ever had in this room, and the habit of keeping score.', 'denpasar', null],
  ['UL-102', 'answer', 'A day in this house', 'Above the table where we eat. In the late afternoon the light comes across the floor and climbs the wall until it reaches the centre, and for about ten minutes the whole thing looks lit from inside.', 'denpasar', null],
  ['UL-100', 'answer', 'Why you brought it home', 'It was the first thing in the house that felt like ours rather than something we had inherited or settled for. We stood in front of it for a long time without saying anything, which is not like us.', 'lisbon', null],
  ['SIG-107', 'dream', null, 'A slower year, and enough quiet to hear what comes next. I have spent a long time being useful to everyone at once. I would like this piece to remind me, every morning, that the centre holds even when I step back from the edges.', 'kyoto', 'Kenji'],
  ['MAN-004', 'dream', null, 'Healing for my mother, and the courage to ask for help when I need it instead of after.\n\nShe painted when she was young and stopped when we were born. This hangs where she sits now, and some days she traces the pattern with her eyes the way she used to follow a brush.', 'ubud', null],
  ['MAN-004', 'answer', 'What you were living through', 'The year the house was full of boxes and nobody knew where to sit. We unpacked this before the kettle.', 'ubud', null],
  ['LC-100', 'dream', null, 'That this light keeps finding the people who need it. The workshop is cold most of the year and we keep odd hours. When someone new comes in, I want the first thing they see to tell them they are allowed to make something here.', 'bergen', 'Ingrid'],
] as const).map(([artworkId, kind, question, body, cityId, signer], index) => Object.freeze({
  id: `sample-${index + 1}`,
  kind,
  body,
  question,
  sharedAt: new Date(Date.UTC(2026, 11, 14 - index)).toISOString(),
  artworkId,
  title: null,
  series: null,
  publicCode: null,
  light: null,
  city: cityId ? SAMPLE_CITIES[cityId] : null,
  signedBy: signer ? { name: signer, ...(SAMPLE_PEOPLE[signer] ?? { links: [] }) } : null,
} as WallEntry)));
