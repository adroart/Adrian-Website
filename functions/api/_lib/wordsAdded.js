/**
 * What people later added to words they left (migration 072, canon/rulings.md
 * G78). Adrian, 24 December 2026: "they cannot remove it, but they can add to
 * it... This is a living ledger."
 *
 * An addition is read exactly where the words it follows are read, and by
 * exactly the same people, so every reader here is handed the ids of words it
 * has already decided to show. Nothing in this file decides who may read.
 *
 * Until 072 is applied, reading answers nothing and everything else works.
 */

function coded(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

export function addedMissing(error) {
  return /no such table:\s*(words_added|guest_words_claims)/i.test(String(error?.message));
}

const rows = (result) => (Array.isArray(result) ? result : (result?.results ?? []));

/** Added words that may be read: not destroyed (G76), not taken down as abuse. */
export const ADDED_STANDING = `added.destroyed_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM words_added_removals gone WHERE gone.added_id = added.id AND gone.restored_at IS NULL)`;

export const isAddedId = (id) => typeof id === 'string' && id.startsWith('wad-');

/** What was added to each of these words, oldest first, by the id of the words. */
export async function readAdded(db, ids) {
  const found = new Map();
  if (!ids.length) return found;
  try {
    const result = rows(await db.prepare(
      `SELECT added.id, added.target_id, added.body, added.created_at FROM words_added added
        WHERE added.target_id IN (SELECT value FROM json_each(?1)) AND ${ADDED_STANDING}
        ORDER BY added.created_at ASC, added.id ASC`,
    ).bind(JSON.stringify(ids)).all());
    for (const row of result) {
      const list = found.get(row.target_id) ?? [];
      list.push({ id: row.id, body: row.body, createdAt: row.created_at });
      found.set(row.target_id, list);
    }
  } catch (error) {
    if (!addedMissing(error)) throw error;
  }
  return found;
}

/** `{ added: [...] }` for words that were added to, or nothing at all. */
export function withAdded(found, id) {
  const list = found.get(id);
  return list?.length ? { added: list } : {};
}

/** Which of these guest posts their writer has taken into an account, by post. */
export async function readClaims(db, postIds) {
  const claims = new Map();
  if (!postIds.length) return claims;
  try {
    for (const row of rows(await db.prepare(
      'SELECT post_id, user_id FROM guest_words_claims WHERE post_id IN (SELECT value FROM json_each(?1))',
    ).bind(JSON.stringify(postIds)).all())) claims.set(row.post_id, row.user_id);
  } catch (error) {
    if (!addedMissing(error)) throw error;
  }
  return claims;
}

/** Take one addition down as abuse, leaving the words before and after it. The row stays. */
export async function removeAdded(env, { addedId, by, userId, reason, now }) {
  const why = typeof reason === 'string' ? reason.trim() : '';
  if (!why || why.length > 500) throw coded('invalid_request');
  const row = await env.DB.prepare(`SELECT added.id FROM words_added added WHERE added.id = ?1 AND ${ADDED_STANDING}`).bind(addedId).first();
  if (!row) throw coded('post_not_found');
  await env.DB.prepare(
    `INSERT INTO words_added_removals (id, added_id, removed_by, removed_by_user_id, reason, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT DO NOTHING`,
  ).bind(`war-${crypto.randomUUID()}`, addedId, by, userId, why, now).run();
  return { removed: true };
}

/** The studio puts back an addition a keeper took down that was not abuse. */
export async function restoreAdded(env, { addedId, now }) {
  const result = await env.DB.prepare(
    `UPDATE words_added_removals SET restored_at = ?2
      WHERE added_id = ?1 AND removed_by = 'caretaker' AND restored_at IS NULL`,
  ).bind(addedId, now).run();
  if (!result?.meta?.changes) throw coded('post_not_found');
  return { restored: true };
}

/**
 * Every addition others can read, newest first, for the studio's screen.
 * Words kept private are never listed, not even to the studio.
 */
export async function listAddedForStudio(env, { limit = 300 } = {}) {
  try {
    return rows(await env.DB.prepare(
      `SELECT added.id, added.body, added.created_at,
              COALESCE(post.body, dream.body, answer.body) AS first_words,
              COALESCE(CASE WHEN post.artwork_id LIKE 'AR-%' THEN held.piece_id ELSE post.artwork_id END, piece.piece_id) AS artwork_id,
              gone.removed_by, gone.reason, gone.created_at AS removed_at
         FROM words_added added
         LEFT JOIN piece_wall_posts post ON added.target_kind = 'post' AND post.id = added.target_id
         LEFT JOIN keeper_pieces held ON held.public_code = post.artwork_id
         LEFT JOIN collector_dreams dream ON added.target_kind = 'dream' AND dream.id = added.target_id AND dream.public_shared_at IS NOT NULL
         LEFT JOIN collector_garden_answers answer ON added.target_kind = 'answer' AND answer.id = added.target_id AND answer.tier = 'shine'
         LEFT JOIN keeper_pieces piece ON piece.id = COALESCE(dream.keeper_piece_id, answer.keeper_piece_id)
         LEFT JOIN words_added_removals gone ON gone.added_id = added.id AND gone.restored_at IS NULL
        WHERE added.destroyed_at IS NULL AND COALESCE(post.id, dream.id, answer.id) IS NOT NULL
        ORDER BY added.created_at DESC, added.id DESC LIMIT ?1`,
    ).bind(limit).all()).map((row) => ({
      id: row.id, body: row.body, createdAt: row.created_at, firstWords: row.first_words, artworkId: row.artwork_id,
      removedAt: row.removed_at ?? null, removedBy: row.removed_by ?? null, removedReason: row.reason ?? null,
    }));
  } catch (error) {
    if (addedMissing(error)) return [];
    throw error;
  }
}
