/**
 * Handing a piece over in person (canon G74). The keeper says so first, on
 * their own phone; for the next half hour the person who scans the underside
 * becomes its keeper at once, through the same governed transfer as any other
 * yes. The code still moves nothing by itself (G21): the keeper's word does.
 */
import { hasKeptPieceBefore } from './elevatedOwnershipClaim.js';
import { isMissingTableError } from './keeper.js';

export const HAND_OVER_MINUTES = 30;

const HELD = `SELECT piece.id FROM keeper_pieces piece
  WHERE piece.public_code = ?1 AND piece.keeper_user_id = ?2
    AND piece.claimed_at IS NOT NULL AND piece.released_at IS NULL`;

/** Returns when it closes by itself, or null when this person does not keep the piece. */
export async function openHandOver(env, { publicCode, userId, now }) {
  const closesAt = new Date(Date.parse(now) + HAND_OVER_MINUTES * 60_000).toISOString();
  const written = await env.DB.prepare(
    `INSERT INTO piece_hand_overs (keeper_piece_id, keeper_user_id, opened_at, closes_at)
     SELECT held.id, ?2, ?3, ?4 FROM (${HELD}) held WHERE true
     ON CONFLICT(keeper_piece_id) DO UPDATE SET keeper_user_id = excluded.keeper_user_id,
       opened_at = excluded.opened_at, closes_at = excluded.closes_at`,
  ).bind(publicCode, userId, now, closesAt).run();
  return Number(written?.meta?.changes) === 1 ? closesAt : null;
}

export async function closeHandOver(env, { publicCode, userId }) {
  await env.DB.prepare(
    `DELETE FROM piece_hand_overs WHERE keeper_user_id = ?2
       AND keeper_piece_id = (SELECT id FROM keeper_pieces WHERE public_code = ?1)`,
  ).bind(publicCode, userId).run();
}

const LIVE = `keeper_piece_id = ?1 AND julianday(closes_at) > julianday(?2)
  AND keeper_user_id = (SELECT keeper_user_id FROM keeper_pieces WHERE id = ?1)`;

/** Whether its present keeper is handing it over right now. */
export async function handOverIsOpen(env, { keeperPieceId, now }) {
  try {
    return Boolean(await env.DB.prepare(`SELECT 1 AS open FROM piece_hand_overs WHERE ${LIVE}`)
      .bind(keeperPieceId, now).first());
  } catch (error) {
    if (isMissingTableError(error)) return false;
    throw error;
  }
}

/**
 * Uses the hand-over up, once, for this person. A past keeper may still know
 * the code from far away, so they are asked about like anyone else.
 */
export async function takeHandOver(env, { keeperPieceId, userId, now }) {
  if (!await handOverIsOpen(env, { keeperPieceId, now })) return false;
  if (await hasKeptPieceBefore(env.DB, keeperPieceId, userId)) return false;
  const taken = await env.DB.prepare(`DELETE FROM piece_hand_overs WHERE ${LIVE}`)
    .bind(keeperPieceId, now).run();
  return Number(taken?.meta?.changes) === 1;
}
