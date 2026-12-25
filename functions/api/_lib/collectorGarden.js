/**
 * The garden: many answers, each with its own home (migration 056).
 *
 * canon/rulings.md G13 (a garden of chosen questions), G17 (three homes: Let
 * it shine, Keep it with the piece, Seal it; once it shines it stays shining),
 * G18 (no approval step before it shows; Adrian tends after), G5 (glow cannot
 * be farmed), and open conflict 17 (the garden held one answer).
 *
 * Who reads what:
 *   shine  anyone who meets the piece, as words with no name
 *   keep   whoever holds the piece now, and the writer; the writer alone when
 *          they turned "the ones who come after may share this" off
 *   seal   the writer alone, forever ("only the writer keeps access to their
 *          own words, every tier including seal, even after the piece transfers")
 *
 * Who may move what:
 *   the writer, while they hold the piece: keep -> shine, keep -> seal, seal -> shine
 *   the writer, after passing it on: keep -> seal only (G19: only the caretaker
 *          who holds a piece lets words shine from it)
 *   the caretaker who holds it now, when the writer left "heirs may share" on:
 *          keep -> shine
 *   shine never moves.
 *
 * A keeper may instead have their private answers destroyed when the piece
 * passes on (G76, migration 070). Those rows stay, emptied, because the light
 * they fed belongs to the piece; nobody is ever shown one.
 *
 * Every function tolerates a database where 056 has not been applied yet:
 * writes answer `garden_unavailable`, public reads answer nothing.
 */
import {
  OWN_QUESTION_KEY,
  distinctQuestionsAnswered,
  resolveGardenQuestion,
} from '../../../utils/gardenQuestions.ts';
import { readAdded, withAdded } from './wordsAdded.js';
import { requireAdult } from './collectorDreams.js';
import { isSecondKeeper, secondKeeperOf } from './keepTogether.js';

export const GARDEN_TIERS = new Set(['shine', 'keep', 'seal']);
const MAX_BODY = 4000;

function requiredDatabase(env) {
  if (!env?.DB) throw new Error('db_not_configured');
  return env.DB;
}

function requiredText(value, code, max) {
  if (typeof value !== 'string') throw new Error(code);
  const text = value.trim();
  if (!text || text.length > max) throw new Error(code);
  return text;
}

function validIso(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)
    && Number.isFinite(Date.parse(value));
}

function rows(result) {
  return Array.isArray(result) ? result : (result?.results ?? []);
}

function missingTable(error) {
  return error instanceof Error && /no such table:\s*collector_garden/i.test(error.message);
}

function answerId() {
  return `cga-${crypto.randomUUID().replaceAll('-', '')}`;
}

function removalId() {
  return `cgr-${crypto.randomUUID().replaceAll('-', '')}`;
}

async function pieceRow(db, keeperPieceId) {
  return db.prepare(`
    SELECT id, keeper_user_id, claimed_at, released_at, plate_status
      FROM keeper_pieces WHERE id = ?1
  `).bind(keeperPieceId).first();
}

function heldBy(piece, userId) {
  return Boolean(piece && piece.keeper_user_id === userId && piece.claimed_at
    && !piece.released_at && !['void', 'superseded'].includes(piece.plate_status));
}

/** Whether this person looks after the piece now: its main keeper or its second (canon G71). */
async function caresFor(db, piece, userId) {
  if (heldBy(piece, userId)) return true;
  return Boolean(piece) && isSecondKeeper({ DB: db }, piece.id, userId);
}

function answerFromRow(row, viewerId) {
  return {
    id: row.id,
    questionKey: row.question_key,
    question: row.question_text,
    body: row.body,
    tier: row.tier,
    heirsMayShare: Number(row.heirs_may_share) === 1,
    placedAt: row.created_at,
    shoneAt: row.shone_at ?? null,
    yours: row.author_user_id === viewerId,
  };
}

/**
 * What the garden of one piece shows to one signed in person: the answers
 * they may read, oldest first, and the number of distinct questions among them. Throws piece_not_held for a person who
 * neither holds the piece nor wrote anything in it.
 */
export async function getGardenState(env, { userId, keeperPieceId }) {
  const db = requiredDatabase(env);
  const viewer = requiredText(userId, 'invalid_user', 128);
  const pieceId = requiredText(keeperPieceId, 'invalid_keeper_piece_id', 128);
  const piece = await pieceRow(db, pieceId);
  if (!piece) throw new Error('piece_not_held');
  const holds = await caresFor(db, piece, viewer);
  let all;
  try {
    all = rows(await db.prepare(`
      SELECT * FROM collector_garden_answers
       WHERE keeper_piece_id = ?1 ORDER BY created_at ASC, id ASC
    `).bind(pieceId).all());
  } catch (error) {
    if (missingTable(error)) throw new Error('garden_unavailable');
    throw error;
  }
  const readable = all.filter((row) => !row.destroyed_at && (row.author_user_id === viewer
    || (holds && (row.tier === 'shine'
      || (row.tier === 'keep' && Number(row.heirs_may_share) === 1)))));
  if (!holds && readable.length === 0) throw new Error('piece_not_held');
  const added = await readAdded(db, readable.map((row) => row.id));
  // Left by someone who looked after the piece before, not by whoever shares it now.
  const second = holds ? (await secondKeeperOf({ DB: db }, pieceId))?.userId : null;
  const earlier = (row) => holds && row.author_user_id !== viewer
    && row.author_user_id !== second && !heldBy(piece, row.author_user_id);
  return {
    keeperPieceId: pieceId,
    holds,
    answers: readable.map((row) => ({ ...answerFromRow(row, viewer), earlier: earlier(row), ...withAdded(added, row.id) })),
    // Only what this person may read: a number must not tell them something is closed to them.
    questionsAnswered: distinctQuestionsAnswered(readable.map((row) => row.question_key)),
  };
}

/**
 * Place one answer in the garden. The body is fixed from this moment.
 * Placing at shine is the choice to show it, so a minor cannot place at
 * shine (the same rule as the dream). Idempotent on (writer, key).
 */
export async function placeGardenAnswer(env, input) {
  const db = requiredDatabase(env);
  const userId = requiredText(input?.userId, 'invalid_user', 128);
  const keeperPieceId = requiredText(input?.keeperPieceId, 'invalid_keeper_piece_id', 128);
  const body = requiredText(input?.body, 'invalid_garden_body', MAX_BODY);
  const idempotencyKey = requiredText(input?.idempotencyKey, 'invalid_idempotency_key', 128);
  if (idempotencyKey.length < 8) throw new Error('invalid_idempotency_key');
  if (!validIso(input?.now)) throw new Error('invalid_timestamp');
  const question = resolveGardenQuestion(input?.questionKey, input?.ownQuestion);
  if (!question) throw new Error('invalid_garden_question');
  if (input?.questionKey !== OWN_QUESTION_KEY && input?.ownQuestion !== undefined) {
    throw new Error('invalid_garden_question');
  }
  const tier = input?.tier;
  if (!GARDEN_TIERS.has(tier)) throw new Error('invalid_garden_tier');
  const heirsMayShare = input?.heirsMayShare === undefined ? true : input.heirsMayShare;
  if (typeof heirsMayShare !== 'boolean') throw new Error('invalid_heirs_choice');

  const piece = await pieceRow(db, keeperPieceId);
  if (!await caresFor(db, piece, userId)) throw new Error('piece_not_held');

  let replay;
  try {
    replay = await db.prepare(`
      SELECT * FROM collector_garden_answers
       WHERE author_user_id = ?1 AND idempotency_key = ?2
    `).bind(userId, idempotencyKey).first();
  } catch (error) {
    if (missingTable(error)) throw new Error('garden_unavailable');
    throw error;
  }
  if (replay) {
    if (replay.keeper_piece_id !== keeperPieceId || replay.body !== body
      || replay.question_key !== question.key || replay.tier !== tier) {
      throw new Error('idempotency_conflict');
    }
    return getGardenState(env, { userId, keeperPieceId });
  }
  if (tier === 'shine') await requireAdult(db, userId, input.now);
  const storedHeirs = tier === 'seal' ? 0 : (heirsMayShare ? 1 : 0);
  await db.prepare(`
    INSERT INTO collector_garden_answers
      (id, keeper_piece_id, author_user_id, question_key, question_text, body,
       tier, heirs_may_share, idempotency_key, created_at, updated_at, shone_at)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, ?11)
  `).bind(
    answerId(), keeperPieceId, userId, question.key, question.text, body,
    tier, storedHeirs, idempotencyKey, input.now, tier === 'shine' ? input.now : null,
  ).run();
  return getGardenState(env, { userId, keeperPieceId });
}

/**
 * Move one answer to another home. Moving to the tier it already has is a
 * quiet success, which makes a retried request harmless.
 */
export async function setGardenAnswerTier(env, input) {
  const db = requiredDatabase(env);
  const userId = requiredText(input?.userId, 'invalid_user', 128);
  const id = requiredText(input?.answerId, 'invalid_garden_answer', 128);
  if (!validIso(input?.now)) throw new Error('invalid_timestamp');
  const tier = input?.tier;
  if (!GARDEN_TIERS.has(tier)) throw new Error('invalid_garden_tier');
  let row;
  try {
    row = await db.prepare('SELECT * FROM collector_garden_answers WHERE id = ?1').bind(id).first();
  } catch (error) {
    if (missingTable(error)) throw new Error('garden_unavailable');
    throw error;
  }
  if (!row || row.destroyed_at) throw new Error('garden_answer_missing');
  const piece = await pieceRow(db, row.keeper_piece_id);
  const writer = row.author_user_id === userId;
  const holder = await caresFor(db, piece, userId);
  if (!writer && !(holder && (row.tier === 'shine'
    || (row.tier === 'keep' && Number(row.heirs_may_share) === 1)))) throw new Error('garden_answer_missing');
  const state = () => getGardenState(env, { userId, keeperPieceId: row.keeper_piece_id });
  if (row.tier === tier) return state();
  if (row.tier === 'shine') throw new Error('shine_is_permanent');
  if (tier === 'keep') throw new Error('forbidden_tier_transition');
  // The caretaker who holds the piece now is the one approver of what shines
  // from it (canon/rulings.md G19). A writer who has passed the piece on still
  // reads their own words and may seal them, but can no longer make them
  // public on someone else's piece; the dream has the same rule.
  if (tier === 'shine' && !holder) throw new Error('forbidden_tier_transition');
  // The caretaker who holds it now may only let a kept answer shine. One its
  // writer closed to those who come after never got this far.
  if (!writer && tier !== 'shine') throw new Error('forbidden_tier_transition');
  // Between two keepers of one piece, each lets only their own words shine.
  if (!writer && await caresFor(db, piece, row.author_user_id)) throw new Error('forbidden_tier_transition');
  if (tier === 'seal' && row.tier !== 'keep') throw new Error('forbidden_tier_transition');
  if (tier === 'shine') await requireAdult(db, userId, input.now);
  await db.prepare(`
    UPDATE collector_garden_answers
       SET tier = ?2, updated_at = ?3,
           shone_at = CASE WHEN ?2 = 'shine' THEN ?3 ELSE shone_at END,
           heirs_may_share = CASE WHEN ?2 = 'seal' THEN 0 ELSE heirs_may_share END
     WHERE id = ?1 AND tier = ?4
  `).bind(id, tier, input.now, row.tier).run();
  return state();
}

/**
 * Every shone answer of one piece, oldest first, as words with no name.
 * Answers Adrian removed are left out. Empty, never an error, when the
 * garden table does not exist yet.
 */
export async function listPublicGardenAnswers(env, { keeperPieceId }) {
  const db = requiredDatabase(env);
  const pieceId = requiredText(keeperPieceId, 'invalid_keeper_piece_id', 128);
  try {
    return rows(await db.prepare(`
      SELECT answer.id, answer.question_key, answer.question_text, answer.body, answer.shone_at
        FROM collector_garden_answers answer
        JOIN keeper_pieces piece ON piece.id = answer.keeper_piece_id
        LEFT JOIN collector_garden_shine_removals removal ON removal.answer_id = answer.id
       WHERE answer.keeper_piece_id = ?1
         AND answer.tier = 'shine'
         AND removal.id IS NULL
         AND piece.plate_status NOT IN ('void', 'superseded')
       ORDER BY answer.shone_at ASC, answer.id ASC
    `).bind(pieceId).all()).map((row) => ({
      id: row.id,
      questionKey: row.question_key,
      question: row.question_text,
      body: row.body,
      shoneAt: row.shone_at,
    }));
  } catch (error) {
    if (missingTable(error)) return [];
    throw error;
  }
}

/**
 * Adrian tends after publication (G18): stop one shone answer from showing.
 * The answer itself is never touched. Removing twice is a quiet success.
 */
export async function removeShoneGardenAnswer(env, { answerId: id, reason, removedByUserId, now }) {
  const db = requiredDatabase(env);
  const target = requiredText(id, 'invalid_garden_answer', 128);
  const why = requiredText(reason, 'invalid_reason', 500);
  const by = requiredText(removedByUserId, 'invalid_user', 128);
  if (!validIso(now)) throw new Error('invalid_timestamp');
  const row = await db.prepare(
    'SELECT id, tier FROM collector_garden_answers WHERE id = ?1',
  ).bind(target).first();
  if (!row) throw new Error('garden_answer_missing');
  if (row.tier !== 'shine') throw new Error('garden_answer_not_shining');
  await db.prepare(`
    INSERT INTO collector_garden_shine_removals
      (id, answer_id, removed_reason, removed_by_user_id, removed_at)
    VALUES (?1, ?2, ?3, ?4, ?5)
    ON CONFLICT(answer_id) DO NOTHING
  `).bind(removalId(), target, why, by, now).run();
  return { answerId: target, removed: true };
}
