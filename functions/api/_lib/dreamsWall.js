/**
 * The dreams wall: every word that shines in the Resonant Grid, beside the
 * piece that holds it (canon/rulings.md G32, A12; open conflict 18).
 *
 *   G32 "Getting to see all the dreams from a wall and the art pieces is not
 *       just the experience of the earth floating around."
 *   A12 The ledger is a wall of dreams, with the registry as a second view.
 *   A6  If you can't read the dream it does not exist.
 *
 * What one entry carries, and nothing else:
 *   - the words: a shining dream, or a shining answer from the garden with
 *     the question it answered
 *   - the piece: its artwork, title, series, public code and Light number,
 *     all already public on its own page and in /api/atlas
 *   - its city, only where its caretaker placed it on the grid, by the very
 *     same rule /api/atlas uses (adult, placement on, trusted city, held now)
 *
 *   - links, and two short lines (what they do, what they are open to):
 *     under a signed dream only, when the writer ticked "share my links"
 *     (collectorLinks.js, migration 062). Adrian, 16 December: a place
 *     people connect and share who they are.
 *   - a signature: the writer's name, ONLY on a dream they chose to sign
 *     (visibility 'attributed', name opened, verified email), by the same
 *     rule as the piece page (getPublicCollectorDream). This is the "Sign
 *     your dream" line of Adrian's dream board on Mandala Codes (Ring 4,
 *     2026-07-19). A garden answer is never signed.
 *
 *   - what its writer later wrote on under those words, each with its date (G78)
 *
 * Never: an unsigned name, an author id, a scope, an email, a birth detail,
 * a price, or anything sealed or kept.
 *
 * Read only. Every table past the dreams is optional, so the wall works on a
 * database without migrations 041, 042 or 056.
 */
import { TRUSTED_ATLAS_PLACES } from '../../../data/atlasPlaces.ts';
import { FULL_ARCHIVE } from '../../../data/mockData.ts';
import { readSharedPeople, readTags } from './collectorLinks.js';
import { readAdded, withAdded } from './wordsAdded.js';
import { GARDEN_QUESTIONS } from '../../../utils/gardenQuestions.ts';

const trustedPlaces = new Map(TRUSTED_ATLAS_PLACES.map((place) => [place.id, place]));
const catalogueById = new Map(FULL_ARCHIVE.map((art) => [art.id, art]));

export const WALL_DEFAULT_LIMIT = 60;
export const WALL_MAX_LIMIT = 120;

function rows(result) {
  return Array.isArray(result) ? result : (result?.results ?? []);
}

function missing(error, pattern) {
  return error instanceof Error && pattern.test(error.message);
}

/*
 * The piece, its Light number and its public city. The placement subquery is
 * /api/atlas's consent rule (functions/api/atlas.js), word for word in its
 * conditions, so a city can never show here that the globe would not show.
 * ?1 is the moment of reading, for the adult check.
 */
const PIECE_COLUMNS = `
  piece.piece_id AS artwork_id, piece.public_code, piece.edition_number,
  piece.registration_status, ordinal.claim_ordinal, placed.city_id`;

const PIECE_JOINS = `
  LEFT JOIN collector_claim_ordinals ordinal ON ordinal.keeper_piece_id = piece.id
  LEFT JOIN (
    SELECT privacy.keeper_piece_id, privacy.city_id
      FROM collector_piece_privacy AS privacy
      JOIN keeper_pieces AS held ON held.id = privacy.keeper_piece_id
      JOIN users AS account ON account.id = privacy.user_id
      JOIN profiles AS profile ON profile.user_id = privacy.user_id
      JOIN collector_curated_cities AS city ON city.id = privacy.city_id
     WHERE privacy.share_city = 1
       AND held.plate_status IN ('legacy', 'generated', 'active')
       AND held.keeper_user_id = account.auth_user_id
       AND held.claimed_at IS NOT NULL
       AND held.released_at IS NULL
       AND city.active = 1
       AND date(profile.birth_date) = profile.birth_date
       AND date(profile.birth_date, '+18 years') <= date(?1)
  ) AS placed ON placed.keeper_piece_id = piece.id`;

/*
 * A shining dream, by the rule of getPublicCollectorDream
 * (functions/api/_lib/collectorDreams.js): current, shared, not revoked,
 * written by whoever holds the piece now, and an adult. The adult check here
 * is a day stricter than the piece page's local-time check, so it can only
 * ever leave a dream out, never let one in early.
 */
function dreamSql({ tier, removals, filter }) {
  return `
    SELECT 'dream' AS kind, dream.id, dream.body, NULL AS question,
           dream.public_shared_at AS shared_at,
           CASE WHEN dream.visibility = 'attributed' AND privacy.share_name = 1
                THEN (SELECT substr(trim(signer.name), 1, 200) FROM user signer
                       WHERE signer.id = dream.author_user_id AND signer.emailVerified = 1)
           END AS signed_name,
           CASE WHEN dream.visibility = 'attributed' AND privacy.share_name = 1
                THEN dream.author_user_id END AS signer_key,
           ${PIECE_COLUMNS}
      FROM collector_dreams dream
      JOIN keeper_pieces piece ON piece.id = dream.keeper_piece_id
      JOIN users author ON author.auth_user_id = dream.author_user_id
      JOIN profiles author_profile ON author_profile.user_id = author.id
      LEFT JOIN collector_person_privacy privacy ON privacy.user_id = author.id
      ${removals ? 'LEFT JOIN collector_shine_removals removal ON removal.content_id = dream.id' : ''}
      ${PIECE_JOINS}
     WHERE dream.archived_at IS NULL
       AND dream.visibility IN ('anonymous', 'attributed')
       AND dream.public_shared_at IS NOT NULL
       AND dream.public_revoked_at IS NULL
       ${tier ? "AND dream.tier = 'shine'" : ''}
       ${removals ? 'AND removal.id IS NULL' : ''}
       AND piece.keeper_user_id = dream.author_user_id
       AND piece.claimed_at IS NOT NULL
       AND piece.released_at IS NULL
       AND piece.plate_status NOT IN ('void', 'superseded')
       AND (dream.visibility = 'anonymous' OR privacy.share_name = 1)
       AND date(author_profile.birth_date) = author_profile.birth_date
       AND date(author_profile.birth_date, '+18 years', '+1 day') <= date(?1)
       ${filter}`;
}

/* Garden questions whose answers stay with the piece and never reach the
   public wall (utils/gardenQuestions.ts onWall: false, canon G48). Keys are
   [a-z0-9-] by the table's own check, so quoting them inline is safe. */
export const OFF_WALL_KEYS_SQL = GARDEN_QUESTIONS.filter((q) => q.onWall === false).map((q) => `'${q.key}'`).join(', ') || "''";

/* A shining garden answer. Once it shines it stays shining (G17), so it
   outlives a passing of the piece; Adrian's removals leave it out (G18). */
function answerSql({ filter }) {
  return `
    SELECT 'answer' AS kind, answer.id, answer.body, answer.question_text AS question,
           answer.shone_at AS shared_at, NULL AS signed_name, NULL AS signer_key,
           ${PIECE_COLUMNS}
      FROM collector_garden_answers answer
      JOIN keeper_pieces piece ON piece.id = answer.keeper_piece_id
      LEFT JOIN collector_garden_shine_removals removal ON removal.answer_id = answer.id
      ${PIECE_JOINS}
     WHERE answer.tier = 'shine'
       AND removal.id IS NULL
       AND answer.question_key NOT IN (${OFF_WALL_KEYS_SQL})
       AND piece.plate_status NOT IN ('void', 'superseded')
       ${filter}`;
}

/*
 * A dream that was shining when its piece passed to a new caretaker. Once it
 * shines it stays shining (G17), so it stays readable beside the piece the
 * way a garden answer does (canon/rulings.md G44, system audit finding 11).
 * Never signed: the writer no longer holds the piece, so it carries no name.
 * It is told apart from a dream closed for any other reason by three things:
 * it is shine tier (which a writer cannot take back), it was closed at the
 * very moment it was archived, and no yearly ritual archived it (planting a
 * new dream is the caretaker's own choice to replace the old one). The
 * writer must still have a profile and be an adult, and Adrian's removals
 * leave it out (G18). It rides with the piece as words with no question.
 */
function pastDreamSql({ filter }) {
  return `
    SELECT 'answer' AS kind, dream.id, dream.body, NULL AS question,
           dream.public_shared_at AS shared_at, NULL AS signed_name, NULL AS signer_key,
           1 AS past,
           ${PIECE_COLUMNS}
      FROM collector_dreams dream
      JOIN keeper_pieces piece ON piece.id = dream.keeper_piece_id
      JOIN users author ON author.auth_user_id = dream.author_user_id
      JOIN profiles author_profile ON author_profile.user_id = author.id
      LEFT JOIN collector_shine_removals removal ON removal.content_id = dream.id
      ${PIECE_JOINS}
     WHERE dream.archived_at IS NOT NULL
       AND dream.tier = 'shine'
       AND dream.public_shared_at IS NOT NULL
       AND dream.public_revoked_at = dream.archived_at
       AND removal.id IS NULL
       AND piece.keeper_user_id IS NOT dream.author_user_id
       AND NOT EXISTS (SELECT 1 FROM collector_dream_rituals ritual
                        WHERE ritual.prior_dream_id = dream.id AND ritual.action = 'plant-new')
       AND piece.plate_status NOT IN ('void', 'superseded')
       AND date(author_profile.birth_date) = author_profile.birth_date
       AND date(author_profile.birth_date, '+18 years', '+1 day') <= date(?1)
       ${filter}`;
}

/* Empty on a database without the tier column or the removals table. */
async function readPastDreams(db, now, filter, binds) {
  try {
    return rows(await db.prepare(pastDreamSql({ filter })).bind(now, ...binds).all());
  } catch (error) {
    if (missing(error, /no such (column|table)/i)) return [];
    throw error;
  }
}

async function readDreams(db, now, filter, binds) {
  // Newest schema first, then without the tier column (pre-042), then
  // without the removals table (pre-041).
  const variants = [
    { tier: true, removals: true },
    { tier: false, removals: true },
    { tier: false, removals: false },
  ];
  let lastError;
  for (const variant of variants) {
    try {
      return rows(await db.prepare(dreamSql({ ...variant, filter })).bind(now, ...binds).all());
    } catch (error) {
      if (!missing(error, /no such (column|table)/i)) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

async function readAnswers(db, now, filter, binds) {
  try {
    return rows(await db.prepare(answerSql({ filter })).bind(now, ...binds).all());
  } catch (error) {
    if (missing(error, /no such table:\s*collector_garden/i)) return [];
    throw error;
  }
}

async function registryTitles(db) {
  try {
    const result = rows(await db.prepare('SELECT id, title, series FROM registry_artworks').all());
    return new Map(result.map((row) => [row.id, row]));
  } catch {
    return new Map();
  }
}

function cityFor(cityId) {
  const place = cityId ? trustedPlaces.get(cityId) : null;
  if (!place) return null;
  return { id: cityId, city: place.city, country: place.country, lat: place.lat, lng: place.lng };
}

function entryFromRow(row, titles, links = new Map()) {
  const art = catalogueById.get(row.artwork_id);
  const registry = titles.get(row.artwork_id);
  const ordinal = Number(row.claim_ordinal);
  return {
    id: row.id,
    kind: row.kind,
    body: row.body,
    question: row.kind === 'answer' ? row.question : null,
    sharedAt: row.shared_at,
    artworkId: row.artwork_id,
    title: art?.title ?? registry?.title ?? null,
    series: art?.series ?? registry?.series ?? null,
    publicCode: row.public_code ?? null,
    light: row.registration_status === 'registered' && Number.isSafeInteger(ordinal) && ordinal > 0
      ? ordinal : null,
    city: cityFor(row.city_id),
    ...(Number(row.past) === 1 ? { past: true } : {}),
    signedBy: row.kind === 'dream' && typeof row.signed_name === 'string' && row.signed_name.trim()
      ? signature(row.signed_name.trim(), links.get(row.signer_key))
      : null,
  };
}

/* A signature: the name, and only what the writer ticked to share. */
function signature(name, person) {
  const out = { name, links: person?.links ?? [] };
  if (person?.tag) out.tag = person.tag;
  if (person?.about) out.about = person.about;
  if (person?.openTo) out.openTo = person.openTo;
  return out;
}

/* Who they are, only for writers who signed (signer_key is null otherwise). */
async function signerLinks(db, dreamRows) {
  const ids = dreamRows
    .filter((row) => typeof row.signed_name === 'string' && row.signed_name.trim())
    .map((row) => row.signer_key);
  const [people, tags] = await Promise.all([readSharedPeople(db, ids), readTags(db, ids)]);
  for (const [id, tag] of tags) people.set(id, { links: [], ...(people.get(id) ?? {}), tag });
  return people;
}

function byNewest(a, b) {
  if (a.sharedAt !== b.sharedAt) return a.sharedAt < b.sharedAt ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/**
 * The wall, newest first. `before` is the sharedAt of the last entry already
 * shown, for the next page.
 */
export async function buildDreamsWall(env, {
  now = new Date().toISOString(),
  limit = WALL_DEFAULT_LIMIT,
  before = null,
} = {}) {
  if (!env?.DB) throw new Error('db_not_configured');
  const take = Math.max(1, Math.min(WALL_MAX_LIMIT, Math.floor(Number(limit)) || WALL_DEFAULT_LIMIT));
  const cursor = typeof before === 'string' && Number.isFinite(Date.parse(before)) ? before : null;
  const [dreams, answers, past, titles] = await Promise.all([
    readDreams(env.DB, now, cursor ? 'AND dream.public_shared_at < ?2' : '', cursor ? [cursor] : []),
    readAnswers(env.DB, now, cursor ? 'AND answer.shone_at < ?2' : '', cursor ? [cursor] : []),
    readPastDreams(env.DB, now, cursor ? 'AND dream.public_shared_at < ?2' : '', cursor ? [cursor] : []),
    registryTitles(env.DB),
  ]);
  const links = await signerLinks(env.DB, dreams);
  const all = [...dreams, ...answers, ...past].map((row) => entryFromRow(row, titles, links)).sort(byNewest);
  // The next page starts before the last time shown, so words that shone in the
  // same instant stay on one page, even when that makes it a little longer.
  let end = Math.min(take, all.length);
  while (end < all.length && all[end].sharedAt === all[end - 1].sharedAt) end += 1;
  const added = await readAdded(env.DB, all.slice(0, end).map((entry) => entry.id));
  const entries = all.slice(0, end).map((entry) => ({ ...entry, ...withAdded(added, entry.id) }));
  return {
    entries,
    next: all.length > end ? entries[entries.length - 1].sharedAt : null,
  };
}

/**
 * One opened piece: its shining dream (the largest words wherever it
 * appears, A6) and every answer that shines from its garden, oldest first.
 * Null when the code is unknown or the piece has nothing that shines.
 */
export async function readPieceShine(env, { publicCode, now = new Date().toISOString() }) {
  if (!env?.DB) throw new Error('db_not_configured');
  const [dreams, gardenAnswers, past, titles] = await Promise.all([
    readDreams(env.DB, now, 'AND piece.public_code = ?2', [publicCode]),
    readAnswers(env.DB, now, 'AND piece.public_code = ?2', [publicCode]),
    readPastDreams(env.DB, now, 'AND piece.public_code = ?2', [publicCode]),
    registryTitles(env.DB),
  ]);
  const answers = [...gardenAnswers, ...past];
  if (dreams.length === 0 && answers.length === 0) return null;
  const links = await signerLinks(env.DB, dreams.slice(0, 1));
  const dream = dreams.length ? entryFromRow(dreams[0], titles, links) : null;
  const shining = answers.map((row) => entryFromRow(row, titles))
    .sort((a, b) => -byNewest(a, b));
  const piece = dream ?? shining[0];
  const added = await readAdded(env.DB, [dream, ...shining].filter(Boolean).map((entry) => entry.id));
  return {
    artworkId: piece.artworkId,
    title: piece.title,
    series: piece.series,
    publicCode: piece.publicCode,
    light: piece.light,
    city: piece.city,
    dream: dream ? { id: dream.id, body: dream.body, sharedAt: dream.sharedAt, signedBy: dream.signedBy, ...withAdded(added, dream.id) } : null,
    answers: shining.map((entry) => ({
      id: entry.id, question: entry.question, body: entry.body, sharedAt: entry.sharedAt, ...withAdded(added, entry.id),
    })),
  };
}
