/**
 * The one-tap links in the letters about a claim (migration 073, canon G75).
 * The keeper's opens a page with both answers; Adrian's does the same once the
 * keeper has been silent for thirty days. The inbox is the proof, as it is for
 * signing in. Opening a link changes nothing; the button on the page does.
 */
import { answerLinkUrl, answerTokenHash, mintAnswerToken, pieceIsKeyEnabled } from './backupEmail.js';
import { isMissingTableError } from './keeper.js';

/** A fresh link for this question, or null while there is nowhere to keep it. */
export async function createClaimAnswerLink(db, env, { windowId, userId = null, now }) {
  if (!pieceIsKeyEnabled()) return null;
  const token = mintAnswerToken();
  try {
    await db.prepare(
      `INSERT INTO claim_answer_links (token_hash, window_id, answers_for, user_id, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5)`,
    ).bind(await answerTokenHash(token), windowId, userId ? 'keeper' : 'adrian', userId, now).run();
  } catch (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
  return answerLinkUrl(env, token);
}

/**
 * What a link is about while its question is still open, or null. The keeper's
 * works only for whoever keeps the piece now; Adrian's only while Adrian is
 * being asked, so it stops when the keeper turns out to be there.
 */
export async function openClaimAnswerLink(env, token) {
  const hash = await answerTokenHash(token);
  if (!hash) return null;
  try {
    return await env.DB.prepare(
      `SELECT link.answers_for, link.user_id, silence.claim_request_id,
              piece.piece_id, piece.public_code
         FROM claim_answer_links AS link
         JOIN claim_silence_windows AS silence ON silence.id = link.window_id
         JOIN keeper_pieces AS piece ON piece.id = silence.keeper_piece_id
         LEFT JOIN claim_second_waits AS wait ON wait.window_id = silence.id
        WHERE link.token_hash = ?1 AND silence.status IN ('open', 'reminded')
          AND ((link.answers_for = 'keeper' AND piece.keeper_user_id = link.user_id)
            OR (link.answers_for = 'adrian' AND wait.window_id IS NOT NULL))`,
    ).bind(hash).first();
  } catch (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
}
