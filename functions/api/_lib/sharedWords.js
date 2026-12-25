/**
 * The words people left where everyone can read them, for the copy that lasts
 * (canon/rulings.md G80): fires, walls and garden answers that shine. Dreams and
 * shared notes come with the piece records instead (scripts/copies/run.mjs).
 *
 * Read by the same rules as the pages that show them, so nothing private,
 * waiting or taken down is ever here. Never a name, a tag, a way to reach
 * someone, or an account: the queries do not ask for them. Garden answers that
 * stay beside their piece and never reach the public wall (G48) stay out.
 */
import { OFF_WALL_KEYS_SQL } from './dreamsWall.js';
import { SHOWN } from './pieceWall.js';
import { readAdded } from './wordsAdded.js';

export const WORDS_PAGE = 500;

const QUERIES = {
  // An answer whose first words were taken down is not shown on the site either.
  posts: {
    at: 'post.created_at',
    id: 'post.id',
    sql: `SELECT post.id, post.parent_id AS parent, post.body, post.created_at AS at, NULL AS question,
                 CASE WHEN post.artwork_id LIKE 'AR-%' THEN post.artwork_id END AS code,
                 CASE WHEN post.artwork_id LIKE 'AR-%' THEN piece.piece_id ELSE post.artwork_id END AS work
            FROM piece_wall_posts post
            LEFT JOIN keeper_pieces piece ON piece.public_code = post.artwork_id
           WHERE ${SHOWN}
             AND (post.parent_id IS NULL OR post.parent_id IN (SELECT post.id FROM piece_wall_posts post WHERE ${SHOWN}))`,
  },
  answers: {
    at: 'answer.shone_at',
    id: 'answer.id',
    sql: `SELECT answer.id, NULL AS parent, answer.body, answer.shone_at AS at, answer.question_text AS question,
                 piece.public_code AS code, piece.piece_id AS work
            FROM collector_garden_answers answer
            JOIN keeper_pieces piece ON piece.id = answer.keeper_piece_id
            LEFT JOIN collector_garden_shine_removals removal ON removal.answer_id = answer.id
           WHERE answer.tier = 'shine' AND removal.id IS NULL
             AND answer.question_key NOT IN (${OFF_WALL_KEYS_SQL})
             AND piece.plate_status NOT IN ('void', 'superseded')`,
  },
};

function coded(code) { return Object.assign(new Error(code), { code }); }

/** One page, oldest first, and where the next one starts (null at the end). */
export async function readSharedWords(env, { kind, after = null, limit = WORDS_PAGE }) {
  if (!env?.DB) throw coded('db_not_configured');
  const query = Object.hasOwn(QUERIES, kind ?? '') ? QUERIES[kind] : null;
  if (!query) throw coded('unknown_words');
  const [at, id] = after ? after.split('~') : [];
  if (after && !id) throw coded('unknown_words');
  // A table that is missing fails here on purpose: an empty answer would look like nobody ever wrote.
  const { results } = await env.DB.prepare(
    `${query.sql} ${after ? `AND (${query.at}, ${query.id}) > (?2, ?3)` : ''} ORDER BY ${query.at}, ${query.id} LIMIT ?1`,
  ).bind(limit + 1, ...(after ? [at, id] : [])).all();
  const page = results.slice(0, limit);
  const added = await readAdded(env.DB, page.map((row) => row.id));
  const last = page.at(-1);
  return {
    words: page.map((row) => ({
      id: row.id, parent: row.parent, code: row.code, work: row.work, on: row.at, question: row.question, words: row.body,
      added: (added.get(row.id) ?? []).map((more) => ({ words: more.body, addedAt: more.createdAt })),
    })),
    next: results.length > limit ? `${last.at}~${last.id}` : null,
  };
}
