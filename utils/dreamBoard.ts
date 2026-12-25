/**
 * The dream board: every piece Adrian has released, as one card each, with
 * whatever its caretakers chose to let shine. Pure, so the rules are tested
 * directly and any look can be laid over it.
 *
 * This follows Adrian's own dream board, "The wall" on the Mandala Codes
 * Atlas (adroart/mandalacodes components/atlas/TheWall.tsx and ledgerRow.ts):
 * pieces first, every piece a card, the dream read inside the opened piece,
 * filtered by kind, status and words, with the signature line under a signed
 * dream. Adrian, 16 December 2026: "the level of information and data, as
 * well as how people put in their dreams and their information, is very
 * important to me." Its row grammar is kept here, with two changes this site
 * needs:
 *   - a work no caretaker has registered reads "at the studio in Bali", never
 *     "available" (canon/rulings.md G6 and S2: nothing reads available
 *     without a counted original);
 *   - the garden's shining answers ride with the dream (migration 056).
 */
import type { Artwork } from '../types';
import { bandOf, legacyPhotoUrl, matchesKind, type Arrival, type PieceKind, type SizeBand, type Sorted } from './arrivals';
import { GRID_EMBER_GLOW, longestSideCm, pieceSizing } from './resonantGrid';
import type { CollectorFieldState } from './collectorField';
import type { WallEntry } from './dreamsWall';
import type { Signature } from './sharedLinks';
import type { AddedWords } from './yourWords';
import { OFF_WALL_QUESTIONS } from './gardenQuestions';
import { ulCardNumber } from './universalLanguage';

export type BoardStatus = 'anchored' | 'waiting-dream' | 'held-private' | 'at-studio';

export type BoardPlace = { city: string; country: string; lat: number; lng: number };

export type BoardAnswer = { id: string; question: string | null; body: string; sharedAt: string; added?: AddedWords[] };

export type BoardCard = Sorted & {
  /** `${artworkId}` for a work nobody has registered; `${artworkId}:${publicCode}` for an original */
  key: string;
  artworkId: string;
  publicCode: string | null;
  title: string;
  /** the family a visitor filters by: its series, Signature Pieces, or its category */
  group: string;
  /** 1 to 64 for a Universal Language piece */
  code: number | null;
  coverImage: string | null;
  year: string | null;
  dimensions: string | null;
  material: string | null;
  status: BoardStatus;
  /** "alive in {city}", only where its caretaker placed it */
  city: string | null;
  /** where on the planet it is, at city level, only where its caretaker placed it (G41) */
  place: BoardPlace | null;
  /** its glow on the globe: what people have put into it (G2, G84, G86) */
  glow: number;
  /** when and where it came to its keeper, and their photograph of it, where they chose to show them (G83) */
  came: { when: string | null; where: string | null } | null;
  photo: string | null;
  /** a stand-in arrival on the preview */
  sampleArrival?: true;
  /** its number: below zero for a legacy piece (G82) */
  light: number | null;
  dream: string | null;
  /** what its writer added to the dream later (G78) */
  dreamAdded?: AddedWords[];
  signedBy: Signature | null;
  answers: BoardAnswer[];
  /** when its newest words began to shine, for the "newest words" order */
  shoneAt: string | null;
  /** its order in the catalogue, for "record order" */
  order: number;
};

/* ─── Kinds, status, sort: the controls' vocabulary ─────────────────────── */

export const STATUS_OPTIONS: ReadonlyArray<{ value: BoardStatus | 'all'; label: string }> = [
  { value: 'all', label: 'any status' },
  { value: 'anchored', label: 'holding a dream' },
  { value: 'waiting-dream', label: 'waiting for a dream' },
  { value: 'held-private', label: 'held, location private' },
  { value: 'at-studio', label: 'at the studio in Bali' },
];

export type BoardSort = 'dreams' | 'alive' | 'record' | 'recent' | 'title' | 'place';

export const SORT_OPTIONS: ReadonlyArray<{ value: BoardSort; label: string }> = [
  { value: 'dreams', label: 'dreams first' },
  { value: 'alive', label: 'brightest first' },
  { value: 'recent', label: 'newest words' },
  { value: 'record', label: 'record order' },
  { value: 'title', label: 'title, a to z' },
  { value: 'place', label: 'place, a to z' },
];

export type BoardDensity = 'near' | 'mid' | 'far';

export function isBoardStatus(value: unknown): value is BoardStatus | 'all' {
  return STATUS_OPTIONS.some((option) => option.value === value);
}

export function isBoardSort(value: unknown): value is BoardSort {
  return SORT_OPTIONS.some((option) => option.value === value);
}

/** The one line under a card's title. */
export function statusLine(card: Pick<BoardCard, 'status' | 'city'>): string {
  if (card.city) return `alive in ${card.city}`;
  if (card.status === 'held-private') return 'held, location private';
  if (card.status === 'at-studio') return 'at the studio in Bali';
  return 'waiting for a dream';
}

/** "8.65° S · 115.22° E": the place on the planet, at city level. */
export function coordinates(place: Pick<BoardPlace, 'lat' | 'lng'>): string {
  const lat = `${Math.abs(place.lat).toFixed(2)}° ${place.lat < 0 ? 'S' : 'N'}`;
  const lng = `${Math.abs(place.lng).toFixed(2)}° ${place.lng < 0 ? 'W' : 'E'}`;
  return `${lat} · ${lng}`;
}

/* ─── Building the board ────────────────────────────────────────────────── */

function groupOf(art: Pick<Artwork, 'series' | 'isSignaturePiece' | 'category'>): string {
  return art.series ?? (art.isSignaturePiece ? 'Signature Pieces' : art.category);
}

function displayTitle(title: string): string {
  return title.replace(/\s*-\s*\d+$/, '');
}

function codeOf(art: Pick<Artwork, 'series' | 'coverImage'>): number | null {
  if (art.series !== 'Universal Language' || !art.coverImage) return null;
  const n = ulCardNumber(art.coverImage);
  return n !== null && n >= 1 && n <= 64 ? n : null;
}

function statusOf(registered: boolean, city: string | null, dream: string | null, light: number | null): BoardStatus {
  if (!registered) return 'at-studio';
  if (!city && light !== null) return 'held-private';
  return dream ? 'anchored' : 'waiting-dream';
}

type Words = { dream: string | null; dreamAdded?: AddedWords[]; signedBy: Signature | null; answers: BoardAnswer[]; shoneAt: string | null };

function wordsFor(entries: readonly WallEntry[]): Words {
  const dream = entries.find((e) => e.kind === 'dream') ?? null;
  const answers = entries.filter((e) => e.kind === 'answer' && !(e.question && OFF_WALL_QUESTIONS.has(e.question)))
    .sort((a, b) => (a.sharedAt < b.sharedAt ? -1 : 1))
    .map((e) => ({ id: e.id, question: e.question, body: e.body, sharedAt: e.sharedAt, ...(e.added ? { added: e.added } : {}) }));
  const shoneAt = entries.reduce<string | null>((max, e) => (!max || e.sharedAt > max ? e.sharedAt : max), null);
  return { dream: dream?.body ?? null, ...(dream?.added ? { dreamAdded: dream.added } : {}), signedBy: dream?.signedBy ?? null, answers, shoneAt };
}

type Identity = CollectorFieldState['lights'][number]['identity'][number];

/** The heading a legacy keeper's story stands under: Adrian's own words, 25 December 2026. */
export const LEGACY_QUESTION = "What it's been in your life";

/** The story a keeper of an older piece chose to show stands with the dreams, as one more answer (G83). */
function withStory(words: Words, identity: Identity): Words {
  const came = identity.came;
  if (!came?.story) return words;
  return {
    ...words,
    answers: [{ id: `came-${identity.publicCode}`, question: LEGACY_QUESTION, body: came.story, sharedAt: came.at }, ...words.answers],
    shoneAt: !words.shoneAt || came.at > words.shoneAt ? came.at : words.shoneAt,
  };
}

function heldFacts(identity: Identity, art: Artwork | null) {
  const { came } = identity;
  const edition = Number(/\d+$/.exec(identity.editionLabel ?? '')?.[0] ?? 0);
  return {
    legacy: identity.legacy === true,
    commission: identity.commission === true,
    claimed: true,
    band: bandOf(longestSideCm(came?.size) ?? pieceSizing(art, edition).cm),
    glow: identity.brightness,
    came: came && (came.when || came.where) ? { when: came.when, where: came.where } : null,
    photo: came?.photo && identity.publicCode ? legacyPhotoUrl(identity.publicCode) : null,
  };
}

/** The preview's stand-in arrivals, laid over the works they borrow, so the numbers and filters can be judged. */
export function withSampleArrivals(cards: readonly BoardCard[], arrivals: readonly Arrival[], sampleWords: boolean): BoardCard[] {
  const byWork = new Map(arrivals.map((a) => [a.artworkId, a]));
  return cards.map((card) => {
    const a = card.publicCode ? undefined : byWork.get(card.artworkId);
    // Nothing invented is ever laid over words someone really wrote.
    if (!a || (!sampleWords && hasWords(card))) return card;
    return {
      ...card, light: a.number, legacy: a.legacy, commission: a.commission, claimed: true, glow: a.glow,
      came: a.when || a.where ? { when: a.when, where: a.where } : null,
      place: a.place, city: a.place?.city ?? null, status: card.dream ? 'anchored' : 'waiting-dream', sampleArrival: true,
    };
  });
}

/**
 * Every piece as a card: each registered original of a work is its own card
 * (two people with the same design are two lights); a work with no registered
 * original is one card resting at the studio. Words from the wall attach by
 * the original's public code, or by the work for an entry with no code (the
 * preview's placeholder words).
 */
export function buildBoard(
  archive: readonly Artwork[],
  field: CollectorFieldState | null,
  entries: readonly WallEntry[],
): BoardCard[] {
  const byCode = new Map<string, WallEntry[]>();
  const byWork = new Map<string, WallEntry[]>();
  for (const entry of entries) {
    const map = entry.publicCode ? byCode : byWork;
    const key = entry.publicCode ?? entry.artworkId;
    map.set(key, [...(map.get(key) ?? []), entry]);
  }
  const signature = new Set(archive.filter((art) => art.isSignaturePiece).map((art) => art.id));
  const identities = new Map<string, CollectorFieldState['lights'][number]['identity']>();
  for (const light of field?.lights ?? []) identities.set(light.artworkId, light.identity);

  const cards: BoardCard[] = [];
  let order = 0;
  const base = (art: Artwork) => ({
    artworkId: art.id,
    title: displayTitle(art.title),
    group: groupOf(art),
    code: codeOf(art),
    coverImage: art.coverImage || null,
    year: art.year || null,
    dimensions: art.dimensions ?? null,
    material: art.material ?? null,
    signature: art.isSignaturePiece === true,
    commission: false,
    legacy: false,
    claimed: false,
    band: bandOf(pieceSizing(art).cm),
    glow: GRID_EMBER_GLOW as number,
    came: null,
    photo: null,
  });

  for (const art of archive) {
    if (!art.coverImage) continue;
    const registered = (identities.get(art.id) ?? [])
      .filter((identity) => identity.status !== 'unregistered' && identity.publicCode);
    if (registered.length === 0) {
      const words = wordsFor(byWork.get(art.id) ?? []);
      const sampleAt = (byWork.get(art.id) ?? []).find((e) => e.city)?.city ?? null;
      const sampleCity = sampleAt?.city ?? null;
      const hasWords = Boolean(words.dream || words.answers.length);
      cards.push({
        ...base(art),
        glow: (identities.get(art.id) ?? []).find((i) => i.warmth)?.warmth ?? GRID_EMBER_GLOW,
        key: art.id,
        publicCode: null,
        // Placeholder words (preview only) stand on a work as if it were held,
        // so the board can be judged with words on it.
        status: hasWords ? statusOf(true, sampleCity, words.dream, null) : 'at-studio',
        city: sampleCity,
        place: sampleAt ? { city: sampleAt.city, country: sampleAt.country, lat: sampleAt.lat, lng: sampleAt.lng } : null,
        light: null,
        ...words,
        order: order++,
      });
      continue;
    }
    for (const identity of registered) {
      const code = identity.publicCode as string;
      const words = withStory(wordsFor(byCode.get(code) ?? []), identity);
      const city = identity.city ? identity.city.label.split(',')[0].trim() : null;
      cards.push({
        ...base(art),
        key: `${art.id}:${code}`,
        publicCode: code,
        status: statusOf(true, city, words.dream, identity.ordinal),
        city,
        place: identity.city && city ? { city, country: identity.city.country, lat: identity.city.lat, lng: identity.city.lng } : null,
        light: identity.number ?? identity.ordinal,
        ...heldFacts(identity, art),
        ...words,
        order: order++,
      });
    }
  }
  // Words whose piece the catalogue does not know (a work registered only in
  // the registry) still belong on the board.
  // A piece from before the grid, never in the catalogue, stands here too (G81), in its keeper's photograph.
  for (const work of field?.lights ?? []) {
    if (archive.some((art) => art.id === work.artworkId && art.coverImage)) continue;
    for (const identity of work.identity) {
      const code = identity.publicCode;
      if (!code || identity.ordinal === null) continue;
      const words = withStory(wordsFor(byCode.get(code) ?? []), identity);
      const city = identity.city ? identity.city.label.split(',')[0].trim() : null;
      cards.push({
        key: `${work.artworkId}:${code}`, artworkId: work.artworkId, publicCode: code, title: work.title,
        group: work.series ?? 'Other works', code: null, coverImage: null, year: null, dimensions: identity.came?.size ?? null, material: null,
        status: statusOf(true, city, words.dream, identity.ordinal),
        city,
        place: identity.city && city ? { city, country: identity.city.country, lat: identity.city.lat, lng: identity.city.lng } : null,
        light: identity.number ?? identity.ordinal,
        signature: signature.has(work.artworkId),
        ...heldFacts(identity, null),
        ...words,
        order: order++,
      });
    }
  }
  for (const [code, list] of byCode) {
    if (cards.some((card) => card.publicCode === code)) continue;
    const first = list[0];
    cards.push({
      key: `${first.artworkId}:${code}`,
      artworkId: first.artworkId,
      publicCode: code,
      title: first.title ?? first.artworkId,
      group: first.series ?? 'Other works',
      code: null,
      coverImage: null,
      year: null,
      dimensions: null,
      material: null,
      signature: signature.has(first.artworkId), commission: false, legacy: false, claimed: true, band: null, glow: GRID_EMBER_GLOW, came: null, photo: null,
      ...wordsFor(list),
      status: statusOf(true, first.city?.city ?? null, list.find((e) => e.kind === 'dream')?.body ?? null, first.light),
      city: first.city?.city ?? null,
      place: first.city ? { city: first.city.city, country: first.city.country, lat: first.city.lat, lng: first.city.lng } : null,
      light: first.light,
      order: order++,
    });
  }
  return cards;
}

/* ─── Narrowing and ordering ────────────────────────────────────────────── */

export type BoardQuery = {
  group: string | 'all';
  status: BoardStatus | 'all';
  search: string;
  sort: BoardSort;
  /** a word thread: only pieces whose words carry this word (see wordsOf) */
  word?: string;
  /** only pieces whose words answer this question (OWN_WORDS for a dream) */
  question?: string;
  /** only pieces in this city */
  place?: string;
  /** legacy, new, signature or commission (G81, G85) */
  kind?: PieceKind;
  /** by the piece's own size */
  size?: SizeBand;
};

/** The label a dream stands under, beside the garden's questions (the trial's words). */
export const OWN_WORDS = 'In their own words';

/** Every words a piece holds, each under its question, the dream first. */
export function wordsWithQuestions(card: Pick<BoardCard, 'dream' | 'answers'>): Array<{ question: string; body: string }> {
  return [
    ...(card.dream ? [{ question: OWN_WORDS, body: card.dream }] : []),
    ...card.answers.map((a) => ({ question: a.question ?? OWN_WORDS, body: a.body })),
  ];
}

/** The questions the board's words answer, a dream's first, then in the order first met. */
export function questionOptions(cards: readonly BoardCard[]): string[] {
  const seen = new Set<string>();
  for (const card of cards) for (const w of wordsWithQuestions(card)) seen.add(w.question);
  return [...seen].sort((a, b) => (a === OWN_WORDS ? -1 : b === OWN_WORDS ? 1 : 0));
}

/** The cities where pieces holding words live, by name. */
export function placeOptions(cards: readonly BoardCard[]): string[] {
  return [...new Set(cards.filter((c) => wordsWithQuestions(c).length && c.city).map((c) => c.city as string))]
    .sort((a, b) => a.localeCompare(b));
}

/** The words a card leads with: the one answering the chosen question, else the dream, else the first answer. */
export function leadWords(card: Pick<BoardCard, 'dream' | 'answers'>, question?: string): { question: string; body: string } | null {
  const all = wordsWithQuestions(card);
  return (question ? all.find((w) => w.question === question) : undefined) ?? all[0] ?? null;
}

export function matchesSearch(card: BoardCard, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [card.title, card.group, card.city, card.dream, card.signedBy?.name, card.signedBy?.about, card.signedBy?.openTo, ...(card.dreamAdded ?? []).map((a) => a.body),
    ...card.answers.map((a) => `${a.question ?? ''} ${a.body} ${(a.added ?? []).map((more) => more.body).join(' ')}`)]
    .filter(Boolean).join('  ').toLowerCase().includes(q);
}

function hasWords(card: BoardCard): boolean {
  return Boolean(card.dream) || card.answers.length > 0;
}

export function sortBoard(cards: readonly BoardCard[], sort: BoardSort): BoardCard[] {
  const out = cards.slice();
  const byTitle = (a: BoardCard, b: BoardCard) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
  const byRecord = (a: BoardCard, b: BoardCard) => a.order - b.order;
  if (sort === 'record') return out.sort(byRecord);
  if (sort === 'title') return out.sort((a, b) => byTitle(a, b) || byRecord(a, b));
  if (sort === 'place') {
    return out.sort((a, b) => {
      if (!a.city && !b.city) return byRecord(a, b);
      if (!a.city) return 1;
      if (!b.city) return -1;
      return a.city.localeCompare(b.city) || byTitle(a, b);
    });
  }
  if (sort === 'recent') {
    return out.sort((a, b) => {
      if (a.shoneAt !== b.shoneAt) {
        if (!a.shoneAt) return 1;
        if (!b.shoneAt) return -1;
        return b.shoneAt.localeCompare(a.shoneAt);
      }
      return byRecord(a, b);
    });
  }
  if (sort === 'alive') return out.sort((a, b) => b.glow - a.glow || byRecord(a, b));
  // dreams first: pieces holding words, the ones most is put into first (G86), then newest, then lights, then the rest in record order
  const rank = (c: BoardCard) => (hasWords(c) ? 0 : c.status === 'at-studio' ? 2 : 1);
  return out.sort((a, b) => rank(a) - rank(b)
    || (hasWords(a) && hasWords(b) ? b.glow - a.glow || (b.shoneAt ?? '').localeCompare(a.shoneAt ?? '') : 0)
    || byRecord(a, b));
}

export function narrowBoard(cards: readonly BoardCard[], query: BoardQuery): BoardCard[] {
  const thread = query.word ? threadWord(query.word) : null;
  return sortBoard(cards.filter((card) => (query.group === 'all' || card.group === query.group)
    && (query.status === 'all' || card.status === query.status)
    && matchesSearch(card, query.search)
    && (!query.question || wordsWithQuestions(card).some((w) => w.question === query.question))
    && (!query.place || card.city === query.place)
    && matchesKind(card, query.kind, query.size)
    && (!thread || wordsOf(card).has(thread))), query.sort);
}

/* ─── How pieces connect: word threads and kin ──────────────────────────── */
/*
 * Adrian, 16 December 2026: "the pieces are interconnected to each other. It
 * doesn't look like random tendrils." Every connection here has a reason a
 * visitor can read: the same words in two dreams, the same place, the same
 * family of work. Nothing is invented, nothing is a count of people.
 */

/** Small words that carry no thread between two dreams. */
const QUIET_WORDS = new Set((
  'about after again also always among another around because been before being between both came come could does down each even ever every from have here into just keep know like made make many more most much must never only other over same should since some still such than that their them then there these they this those through under until upon very want were what when where which while will with within without would your yours ours mine'
).split(' '));

/** One word as a thread: lower case, letters only, quiet words and short words dropped. */
export function threadWord(raw: string): string | null {
  const w = raw.toLowerCase().normalize('NFKD').replace(/[^\p{L}]/gu, '');
  if (w.length < 4 || QUIET_WORDS.has(w)) return null;
  return w;
}

/** Every thread word a piece's shining words carry: its dream and its answers. */
export function wordsOf(card: Pick<BoardCard, 'dream' | 'answers'>): Set<string> {
  const out = new Set<string>();
  const texts = [card.dream ?? '', ...card.answers.map((a) => a.body)];
  for (const text of texts) {
    for (const raw of text.split(/\s+/)) {
      const w = threadWord(raw);
      if (w) out.add(w);
    }
  }
  return out;
}

export type Kin = {
  card: BoardCard;
  /** plain reasons, strongest first: 'shares "light"', 'also in Ubud', 'same kind of work' */
  bonds: string[];
};

/**
 * The pieces most connected to one piece, each with why. Shared words weigh
 * most (two caretakers reaching for the same word), then the same place, then
 * the same family of work. A piece with no bond is not kin.
 */
export function kinOf(card: BoardCard, cards: readonly BoardCard[], limit = 6): Kin[] {
  const mine = wordsOf(card);
  const scored: Array<Kin & { score: number }> = [];
  for (const other of cards) {
    if (other.key === card.key) continue;
    const bonds: string[] = [];
    let score = 0;
    const shared = [...wordsOf(other)].filter((w) => mine.has(w)).sort();
    if (shared.length) {
      score += 3 * shared.length;
      bonds.push(`shares ${shared.slice(0, 2).map((w) => `"${w}"`).join(' and ')}`);
    }
    if (card.city && other.city === card.city) {
      score += 2;
      bonds.push(`also in ${card.city}`);
    }
    if (other.group === card.group && other.artworkId !== card.artworkId) {
      score += 1;
      bonds.push(`same kind of work`);
    }
    if (other.artworkId === card.artworkId) {
      score += 2;
      bonds.push('same work');
    }
    if (!bonds.length) continue;
    // A piece that holds words of its own is a living bond; weigh it a little higher.
    if (other.dream || other.answers.length) score += 0.5;
    scored.push({ card: other, bonds, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.card.order - b.card.order)
    .slice(0, limit)
    .map(({ card: c, bonds }) => ({ card: c, bonds }));
}

/** The families present, in a stable order, each with how many pieces it holds. */
export function groupOptions(cards: readonly BoardCard[]): Array<{ value: string; label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const card of cards) counts.set(card.group, (counts.get(card.group) ?? 0) + 1);
  const order = ['Universal Language', 'Mandala', 'Signature Pieces', 'Light Codes'];
  const groups = [...counts.keys()].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
  return [{ value: 'all', label: 'every kind', count: cards.length }, ...groups.map((g) => ({ value: g, label: g, count: counts.get(g) ?? 0 }))];
}
