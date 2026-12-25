/**
 * Everything one person wrote, in one place, and the way to keep writing on it
 * (canon/rulings.md G78, migration 072).
 *
 * Who counts as the writer:
 *   - someone signed in: their dreams, their garden answers, what they left at
 *     a fire or wall, and guest words they took into their account
 *   - a guest, on the device they wrote from: what that device left, until
 *     someone takes it into an account
 *
 * A guest takes their words into an account one by one, by saying which are
 * theirs, because a phone or a gallery's tablet can be shared. Two things
 * prove them: the token kept on the device they wrote from, or the email they
 * left with the words and already answered from its own inbox.
 *
 * An addition never changes the home of the words it follows. Under words that
 * shine it is public at once, so it needs the same adult check as shining.
 */
import { requireAdult } from './collectorDreams.js';
import { legacyEnabled } from './keeper.js';
import { refreshPieceRecord } from './pieceRecordRefresh.js';
import { WALL_PER_DAY, WALL_PER_MINUTE, isGuestId, looksAfter, wallFor } from './pieceWall.js';
import { addedMissing, readAdded, withAdded } from './wordsAdded.js';

const LIMIT = 500;
/** As long as the words it may follow: a wall post, or a dream or answer. */
const MAX = { post: 2000, dream: 4000, answer: 4000 };

function coded(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

const rows = (result) => (Array.isArray(result) ? result : (result?.results ?? []));

async function readOr(empty, run) {
  try {
    return await run();
  } catch (error) {
    if (/no such (table|column)/i.test(String(error?.message))) return empty;
    throw error;
  }
}

const POST_STANDS = `post.removed_at IS NULL AND NOT EXISTS (
  SELECT 1 FROM piece_wall_keeper_removals kept WHERE kept.post_id = post.id AND kept.restored_at IS NULL)`;

const POST_COLUMNS = `post.id, 'post' AS kind, post.artwork_id AS wall_key, post.body, post.created_at,
  NULL AS question, CASE WHEN piece.id IS NULL THEN post.artwork_id ELSE piece.piece_id END AS artwork_id, piece.public_code`;

const POST_FROM = `FROM piece_wall_posts post LEFT JOIN keeper_pieces piece ON piece.public_code = post.artwork_id`;

/** Posts this person wrote: under their account, on this device, or taken into their account. */
async function theirPosts(db, writerId, only = null) {
  const one = only ? 'AND post.id = ?2' : '';
  const binds = only ? [writerId, only] : [writerId];
  return readOr([], async () => rows(await db.prepare(
    `SELECT ${POST_COLUMNS} ${POST_FROM}
       LEFT JOIN guest_words_claims claim ON claim.post_id = post.id
      WHERE COALESCE(claim.user_id, post.author_user_id) = ?1 AND ${POST_STANDS} ${one}
      ORDER BY post.created_at DESC, post.id DESC LIMIT ${LIMIT}`,
  ).bind(...binds).all()));
}

/* `down` marks words the studio took down (G77): they are not offered to write on. */
async function theirDreams(db, userId, only = null) {
  const one = only ? 'AND dream.id = ?2' : '';
  const binds = only ? [userId, only] : [userId];
  return readOr([], async () => rows(await db.prepare(
    `SELECT dream.id, 'dream' AS kind, dream.body, dream.created_at, NULL AS question,
            CASE WHEN EXISTS (SELECT 1 FROM collector_historical_dream_publications said WHERE said.dream_id = dream.id)
              THEN 'shine' ELSE dream.tier END AS tier, dream.keeper_piece_id,
            piece.piece_id AS artwork_id, piece.public_code,
            EXISTS (SELECT 1 FROM collector_shine_removals removal WHERE removal.content_id = dream.id) AS down
       FROM collector_dreams dream JOIN keeper_pieces piece ON piece.id = dream.keeper_piece_id
      WHERE dream.author_user_id = ?1 AND piece.plate_status NOT IN ('void', 'superseded') ${one}
      ORDER BY dream.created_at DESC, dream.id DESC LIMIT ${LIMIT}`,
  ).bind(...binds).all()));
}

async function theirAnswers(db, userId, only = null) {
  const one = only ? 'AND answer.id = ?2' : '';
  const binds = only ? [userId, only] : [userId];
  return readOr([], async () => rows(await db.prepare(
    `SELECT answer.id, 'answer' AS kind, answer.body, answer.created_at, answer.question_text AS question, answer.tier,
            piece.piece_id AS artwork_id, piece.public_code,
            EXISTS (SELECT 1 FROM collector_garden_shine_removals removal WHERE removal.answer_id = answer.id) AS down
       FROM collector_garden_answers answer JOIN keeper_pieces piece ON piece.id = answer.keeper_piece_id
      WHERE answer.author_user_id = ?1 AND answer.destroyed_at IS NULL
        AND piece.plate_status NOT IN ('void', 'superseded') ${one}
      ORDER BY answer.created_at DESC, answer.id DESC LIMIT ${LIMIT}`,
  ).bind(...binds).all()));
}

function shape(row, added) {
  return {
    id: row.id,
    kind: row.kind,
    body: row.body,
    question: row.question ?? null,
    writtenAt: row.created_at,
    artworkId: row.artwork_id,
    publicCode: row.public_code ?? null,
    home: row.kind === 'post' ? 'shine' : row.tier,
    ...withAdded(added, row.id),
  };
}

/** Guest words someone signed in may take into their account: from this device, or by the email they left. */
async function claimable(db, { guestId, email }, only = null) {
  const found = new Map();
  const one = only ? 'AND post.id = ?2' : '';
  const read = (sql, first, proof) => readOr(null, async () => {
    for (const row of rows(await db.prepare(sql).bind(first, ...(only ? [only] : [])).all())) {
      if (!found.has(row.id)) found.set(row.id, { row, proof });
    }
  });
  const unclaimed = 'NOT EXISTS (SELECT 1 FROM guest_words_claims claim WHERE claim.post_id = post.id)';
  if (guestId) {
    await read(`SELECT ${POST_COLUMNS} ${POST_FROM}
      WHERE post.author_user_id = ?1 AND ${POST_STANDS} AND ${unclaimed} ${one}
      ORDER BY post.created_at DESC, post.id DESC LIMIT ${LIMIT}`, guestId, 'device');
  }
  if (email) {
    await read(`SELECT ${POST_COLUMNS} ${POST_FROM}
       JOIN piece_wall_guest_ways ways ON ways.post_id = post.id
      WHERE lower(ways.email) = lower(?1) AND ways.confirmed_at IS NOT NULL AND post.author_user_id LIKE 'guest-%'
        AND ${POST_STANDS} AND ${unclaimed} ${one}
      ORDER BY post.created_at DESC, post.id DESC LIMIT ${LIMIT}`, email, 'email');
  }
  return [...found.values()];
}

/**
 * Everything this person wrote, newest first, each with what they added, and
 * for someone signed in the guest words that may be theirs (`waiting`).
 */
export async function readYourWords(env, { userId = null, email = null, guestId = null }) {
  if (!env?.DB) throw coded('db_not_configured');
  const db = env.DB;
  const writer = userId ?? guestId;
  if (!writer) return { ready: true, words: [], waiting: [] };
  try {
    await db.prepare('SELECT 1 FROM words_added LIMIT 1').first();
  } catch (error) {
    if (addedMissing(error)) return { ready: false, words: [], waiting: [] };
    throw error;
  }
  const [posts, dreams, answers, maybe] = await Promise.all([
    theirPosts(db, writer),
    userId ? theirDreams(db, userId) : [],
    userId ? theirAnswers(db, userId) : [],
    userId ? claimable(db, { guestId, email }) : [],
  ]);
  const mine = [...posts, ...dreams, ...answers].filter((row) => !Number(row.down));
  const waiting = maybe.map(({ row }) => row);
  const added = await readAdded(db, [...mine, ...waiting].map((row) => row.id));
  const newest = (a, b) => Date.parse(b.writtenAt) - Date.parse(a.writtenAt) || (a.id < b.id ? 1 : -1);
  return {
    ready: true,
    words: mine.map((row) => shape(row, added)).sort(newest),
    waiting: waiting.map((row) => shape(row, added)).sort(newest),
  };
}

function cleanBody(value, max) {
  if (typeof value !== 'string') throw coded('invalid_post');
  const body = value.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!body || body.length > max) throw coded('invalid_post');
  return body;
}

/** Write on under your own words. What was there stays exactly as it was. */
export async function addToYourWords(env, { userId = null, emailVerified = false, studio = false, guestId = null, to, body, idempotencyKey, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  const writer = userId ?? guestId;
  if (!writer) throw coded('unauthorized');
  if (typeof to !== 'string' || !to || to.length > 128) throw coded('invalid_post');
  if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 8 || idempotencyKey.length > 128) throw coded('invalid_post');
  const db = env.DB;
  try {
    await db.prepare('SELECT 1 FROM words_added LIMIT 1').first();
    const row = (await theirPosts(db, writer, to))[0]
      ?? (userId ? (await theirDreams(db, userId, to))[0] ?? (await theirAnswers(db, userId, to))[0] : null);
    if (!row || Number(row.down)) throw coded('words_not_found');
    const words = cleanBody(body, MAX[row.kind]);
    // A press that was sent twice lands once.
    const alreadyIn = async () => {
      const before = await db.prepare(
        'SELECT id, target_id, body FROM words_added WHERE author_user_id = ?1 AND idempotency_key = ?2',
      ).bind(writer, idempotencyKey).first();
      if (before && (before.target_id !== to || before.body !== words)) throw coded('idempotency_conflict');
      return before ? { id: before.id, publicCode: null } : null;
    };
    const before = await alreadyIn();
    if (before) return before;
    if (row.kind === 'post') {
      if (userId && !emailVerified) throw coded('email_not_verified');
      // A home that closed its fire takes no new words, from anyone but its keeper.
      const wall = await wallFor(env, row.wall_key);
      if (!wall.open && !looksAfter(wall, { userId, studio })) throw coded('fire_closed');
    } else if (row.tier === 'shine') {
      await requireAdult(db, userId, now);
    }
    const recent = await db.prepare(
      'SELECT SUM(created_at > ?2) AS minute, COUNT(*) AS day FROM words_added WHERE author_user_id = ?1 AND created_at > ?3',
    ).bind(writer, new Date(Date.parse(now) - 60_000).toISOString(), new Date(Date.parse(now) - 86_400_000).toISOString()).first();
    if (Number(recent?.minute ?? 0) >= WALL_PER_MINUTE || Number(recent?.day ?? 0) >= WALL_PER_DAY) throw coded('wall_slow_down');
    const id = `wad-${crypto.randomUUID()}`;
    try {
      await db.prepare(
        `INSERT INTO words_added (id, target_kind, target_id, author_user_id, body, idempotency_key, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
      ).bind(id, row.kind, to, writer, words, idempotencyKey, now).run();
    } catch (error) {
      // The same press arrived twice at the same moment, and the other one was first.
      const first = /UNIQUE constraint/i.test(String(error?.message)) ? await alreadyIn() : null;
      if (!first) throw error;
      return first;
    }
    // A dream's own permanent record keeps what was added to it as well.
    if (row.kind === 'dream' && row.tier === 'shine') {
      await refreshPieceRecord(env, { keeperPieceId: row.keeper_piece_id, trigger: 'contribution', generatedAt: now, includeLegacySections: legacyEnabled() });
    }
    return { id, publicCode: row.kind === 'post' ? row.public_code ?? null : null };
  } catch (error) {
    if (addedMissing(error)) throw coded('words_unavailable');
    if (/words_not_yours/.test(String(error?.message))) throw coded('words_not_found');
    throw error;
  }
}

/** "This is mine": words left with no account come into the one they made since. */
export async function claimGuestWords(env, { userId, email = null, guestId = null, postId, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  if (typeof userId !== 'string' || !userId || isGuestId(userId)) throw coded('unauthorized');
  if (typeof postId !== 'string' || !postId) throw coded('invalid_post');
  try {
    const held = await env.DB.prepare('SELECT user_id FROM guest_words_claims WHERE post_id = ?1').bind(postId).first();
    if (held?.user_id === userId) return { claimed: true };
    const [found] = await claimable(env.DB, { guestId, email }, postId);
    if (!found) throw coded('words_not_found');
    await env.DB.prepare(
      'INSERT INTO guest_words_claims (post_id, user_id, proved_by, claimed_at) VALUES (?1, ?2, ?3, ?4)',
    ).bind(postId, userId, found.proof, now).run();
    return { claimed: true };
  } catch (error) {
    if (addedMissing(error)) throw coded('words_unavailable');
    if (/UNIQUE constraint/i.test(String(error?.message))) throw coded('words_not_found');
    throw error;
  }
}
