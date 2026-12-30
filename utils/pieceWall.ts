/**
 * A piece's wall, client side: the shape of /api/wall/<artworkId>, a strict
 * reader (an unexpected field never reaches the page), and labelled sample
 * words for the preview while the wall's table is not yet in the database.
 * Rules: functions/api/_lib/pieceWall.js.
 */
import { readLine, readSharedLinks, type SharedLink } from './sharedLinks';
import { addedPart, type AddedWords } from './yourWords';

export type WallWriter = { name: string; tag: string | null; links: SharedLink[]; about?: string; openTo?: string; /** left with no account (G62) */ guest?: boolean; /** they said yes to being written to; the address never leaves the server (G67) */ letters?: boolean; /** left from anywhere, not standing with the piece (G89) */ afar?: boolean };
export type WallPost = {
  id: string; body: string; createdAt: string; writer: WallWriter; mine?: boolean;
  /** the first words this piece ever held (G62) */
  first?: boolean;
  /** only for whoever looks after a piece's fire: how many people marked it, and whether it is theirs to take down as abuse */
  flags?: number; canTakeDown?: boolean;
  /** left for this piece on Mandala Codes, and looked after there (functions/api/_lib/mandalaWords.js) */
  from?: 'mandalacodes';
  /** the fire these words stand in, on a page that gathers several: an answer goes there */
  book?: string;
  /** what they wrote on under these words later, oldest first (G78) */
  added?: AddedWords[];
};
export type WallThread = WallPost & { answers: WallPost[] };
/** A physical piece's fire (migration 064): open to new words from guests, and who holds it. */
export type PieceFire = { open: boolean; holder: 'caretaker' | 'studio' };

/** The only grounds a holder may take words down on (functions/api/_lib/pieceWall.js ABUSE). Drafted words. */
export const ABUSE_KINDS = [
  { key: 'hateful', label: 'Hateful or harassing' },
  { key: 'sexual', label: 'Sexual' },
  { key: 'spam', label: 'Spam or a scam' },
  { key: 'private', label: 'Someone’s private details' },
] as const;
export type PieceWall = {
  artworkId: string; posts: WallThread[]; next: string | null;
  /** set when this wall is one physical piece's fire, named by the code its QR opens */
  publicCode?: string; fire?: PieceFire;
  /** the viewer looks after this fire */
  keeper?: boolean;
};

const PUBLIC_CODE = /^AR-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

/** A wall address is a catalogue work id, or one piece's public code (its fire). */
export function isPieceFireKey(key: string): boolean {
  return PUBLIC_CODE.test(key);
}

function fire(v: unknown): PieceFire | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const f = v as Record<string, unknown>;
  if (typeof f.open !== 'boolean') return undefined;
  if (f.holder !== 'caretaker' && f.holder !== 'studio') return undefined;
  return { open: f.open, holder: f.holder };
}

const TAG = /^[a-z0-9._]{2,30}$/;

function text(v: unknown, max: number): string | null {
  return typeof v === 'string' && v.trim() && v.length <= max ? v : null;
}

function writer(v: unknown): WallWriter {
  const w = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const out: WallWriter = {
    name: text(w.name, 80)?.trim() ?? 'Someone',
    tag: typeof w.tag === 'string' && TAG.test(w.tag) ? w.tag : null,
    links: readSharedLinks(w.links),
  };
  const about = readLine(w.about);
  const openTo = readLine(w.openTo);
  if (about) out.about = about;
  if (openTo) out.openTo = openTo;
  if (w.guest === true) out.guest = true;
  if (w.letters === true) out.letters = true;
  if (w.afar === true) out.afar = true;
  return out;
}

function post(v: unknown): WallPost | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Record<string, unknown>;
  const id = text(p.id, 128);
  const body = text(p.body, 2000);
  const createdAt = typeof p.createdAt === 'string' && Number.isFinite(Date.parse(p.createdAt)) ? p.createdAt : null;
  if (!id || !body || !createdAt) return null;
  return {
    id, body, createdAt, writer: writer(p.writer),
    ...(p.mine === true ? { mine: true } : {}),
    ...(p.first === true ? { first: true } : {}),
    ...(p.canTakeDown === true ? { canTakeDown: true } : {}),
    ...addedPart(p.added),
    ...(typeof p.book === 'string' && PUBLIC_CODE.test(p.book) ? { book: p.book } : {}),
    ...(p.from === 'mandalacodes' ? { from: 'mandalacodes' as const } : {}),
    ...(typeof p.flags === 'number' && Number.isSafeInteger(p.flags) && p.flags > 0 ? { flags: p.flags } : {}),
  };
}

export function readPieceWall(value: unknown): PieceWall | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const artworkId = text(v.artworkId, 64);
  if (!artworkId) return null;
  const posts = Array.isArray(v.posts)
    ? v.posts.flatMap((raw) => {
      const top = post(raw);
      if (!top) return [];
      const answers = Array.isArray((raw as Record<string, unknown>).answers)
        ? ((raw as Record<string, unknown>).answers as unknown[]).map(post).filter((a): a is WallPost => a !== null)
        : [];
      return [{ ...top, answers }];
    })
    : [];
  const next = typeof v.next === 'string' && Number.isFinite(Date.parse(v.next)) ? v.next : null;
  const out: PieceWall = { artworkId, posts, next };
  if (typeof v.publicCode === 'string' && PUBLIC_CODE.test(v.publicCode)) {
    out.publicCode = v.publicCode;
    const f = fire(v.fire);
    if (f) out.fire = f;
    if (v.keeper === true) out.keeper = true;
  }
  return out;
}

/** The walls and fires that hold words now, by key (/api/wall). */
export function readGuestBooks(value: unknown): string[] {
  const books = value && typeof value === 'object' ? (value as Record<string, unknown>).books : null;
  return Array.isArray(books) ? books.filter((key): key is string => typeof key === 'string' && key.length > 0 && key.length <= 64) : [];
}

/**
 * Whose words to answer before leaving your own (G89): someone nobody has
 * answered yet comes first, the one who waited longest. Null when there is
 * nobody to answer, or they have answered since they last left their own.
 */
export function toAnswer(posts: WallThread[]): WallThread | null {
  const others = posts.filter((p) => !p.mine && !p.from);
  if (!others.length) return null;
  const at = (p: WallPost) => Date.parse(p.createdAt);
  const own = Math.max(0, ...posts.filter((p) => p.mine).map(at));
  if (posts.some((p) => p.answers.some((a) => a.mine && at(a) > own))) return null;
  const waiting = others.filter((p) => !p.answers.length);
  return waiting.length ? waiting.reduce((a, b) => (at(b) < at(a) ? b : a)) : others[0];
}

/** "@tag" when they chose one, else nothing. */
export function tagLabel(w: Pick<WallWriter, 'tag'>): string | null {
  return w.tag ? `@${w.tag}` : null;
}

/** "just now", "12 minutes ago", "3 days ago", then the date. */
export function whenSaid(iso: string, now = Date.now()): string {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 90) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? 'an hour ago' : `${h} hours ago`;
  const d = Math.round(h / 24);
  if (d < 14) return d === 1 ? 'yesterday' : `${d} days ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** What a failed post says, in plain words. */
export const WALL_ERRORS: Record<string, string> = {
  email_not_verified: 'Confirm your email first, then your words can go up.',
  wall_slow_down: 'That is a lot of words at once. Give it a minute.',
  invalid_post: 'Words between one letter and two thousand, please.',
  post_not_found: 'That post is no longer on the wall.',
  wall_unavailable: 'The wall is not open yet.',
  unauthorized: 'Sign in to leave your words.',
  fire_closed: 'This piece is not open to guests right now.',
  not_keeper: 'Only whoever holds this piece can do that.',
  before_your_time: 'These words were left before the piece came to you. They stay with it.',
  abuse_required: 'Say which kind of abuse it is.',
  invalid_website: 'That does not look like a web address. Something like yourname.com.',
  invalid_email: 'That does not look like an email address.',
  ways_unavailable: 'Websites and emails are not open yet. Leave your words without them for now.',
  letters_unavailable: 'Letters are not open yet.',
  letters_closed: 'They are not taking letters right now.',
  letters_link_invalid: 'This link no longer works.',
  letter_failed: 'Your letter did not go through. Try again in a moment.',
  invalid_instagram: 'That does not look like an Instagram name. Letters, numbers, dots and underscores.',
  answer_first: 'Answer someone first, then leave your own.',
  no_addresses: 'Leave your words without a web address, please.',
  guests_unavailable: 'Words from guests are not open yet. Sign in to leave yours.',
};

/*
 * Placeholder words for the v2 preview only, shown under a PLACEHOLDER label
 * and never on the live site. Nobody wrote these; the links point at example
 * domains that belong to nobody.
 */
export function sampleWall(artworkId: string, now = Date.now()): PieceWall {
  const at = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  return {
    artworkId,
    next: null,
    posts: [
      {
        id: 'sample-1', createdAt: at(14), body: 'Came for coffee, stayed for this. I keep finding a new shape in the middle every time I step back.',
        added: [{ id: 'sample-1b', createdAt: at(3), body: 'Still here. The coffee is cold.' }],
        writer: { name: 'Lena', tag: 'lena.walks', links: [{ kind: 'instagram', url: 'https://example.com/@lena.walks' }], about: 'Walks the city with a sketchbook.' },
        answers: [
          { id: 'sample-2', createdAt: at(9), body: 'The star in the centre? I saw it too. It shifts when the sun moves.', writer: { name: 'Ketut', tag: 'ketut', links: [] } },
        ],
      },
      {
        id: 'sample-3', createdAt: at(60 * 26), body: 'That my mother gets well. I come past here on the way to the hospital and it has become the place I stop and breathe.\n\nIf you read this, send her a little light.',
        writer: { name: 'Someone', tag: null, links: [] },
        answers: [
          { id: 'sample-4', createdAt: at(60 * 20), body: 'Sending it. From a stranger in the queue for the bus.', writer: { name: 'Jo', tag: 'jo_reads', links: [{ kind: 'website', url: 'https://example.org/' }] } },
          { id: 'sample-5', createdAt: at(60 * 3), body: 'Light from here too.', writer: { name: 'Made', tag: null, links: [] } },
        ],
      },
      {
        id: 'sample-6', createdAt: at(60 * 24 * 4), body: 'We got engaged in front of it. Nobody else noticed. That felt right.',
        writer: { name: 'Sam and Ilya', tag: 'samandilya', links: [], openTo: 'A dinner, if you are passing through.' },
        answers: [],
      },
    ],
  };
}

/*
 * The same sample words as a piece's fire in someone's home, for the preview
 * only: `keeper` shows it as its caretaker sees it (one word marked by a
 * guest; the oldest left before it came to them). Stamped Sample; nothing is sent.
 */
export function sampleFire(artworkId: string, { keeper = false, now = Date.now() } = {}): PieceWall {
  const at = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  const posts: WallThread[] = [
    {
      id: 'fire-1', createdAt: at(40), body: 'We sat under it all night talking about Dad.\n\nI kept finding new doorways in it. Every time the conversation went quiet, one of us would point at another one. By the end we were laughing the way he used to make us laugh.\n\nI want some of that evening to stay in here with it.',
      writer: { name: 'Mara', tag: 'mara.k', links: [{ kind: 'instagram', url: 'https://example.com/@mara.k' }], guest: true, letters: true },
      answers: [],
      ...(keeper ? { canTakeDown: true } : {}),
    },
    {
      id: 'fire-2', createdAt: at(60 * 30), body: 'For the two of you, and the house you are building. May it hold every dinner, every argument and every making up.\n\nWith love from the other side of the table.',
      writer: { name: 'Tom and Ines', tag: null, links: [{ kind: 'website', url: 'https://example.org/' }], guest: true },
      answers: [
        { id: 'fire-3', createdAt: at(60 * 22), body: 'This made me cry. Thank you.', writer: { name: 'Lia', tag: 'lia', links: [] }, ...(keeper ? { canTakeDown: true } : {}) },
      ],
      ...(keeper ? { canTakeDown: true } : {}),
    },
    {
      id: 'fire-4', createdAt: at(60 * 24 * 6), body: 'My grandmother would have loved this. I am leaving her a little light here.',
      writer: { name: 'Someone', tag: null, links: [], guest: true },
      first: true,
      answers: [],
      // Left before it came to them: it stays with the piece.
      ...(keeper ? { flags: 1 } : {}),
    },
  ];
  return {
    artworkId,
    next: null,
    posts,
    publicCode: 'AR-SAMPLE22',
    fire: { open: true, holder: 'caretaker' },
    ...(keeper ? { keeper: true } : {}),
  };
}
