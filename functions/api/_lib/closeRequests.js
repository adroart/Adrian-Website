/**
 * A piece moved, so every request made of its last keeper ends with it. Left
 * open, a request would hang on the new keeper with the days already counted,
 * and asking again would only find the old one and reach nobody.
 */
import { pieceTitle, registryLetter, sendRegistryEmail } from './registryMail.js';

/**
 * For the same batch that moves the piece, before its transfer statements. The
 * request of the person it moves to is answered yes, every other one no.
 * `exceptWindowId` leaves one window for the silence to mark as passed.
 */
export function closeRequestsStatements(db, {
  keeperPieceId, toUserId, byUserId, at, exceptWindowId = null,
}) {
  return [
    db.prepare(
      `UPDATE artwork_claim_requests
          SET status = CASE WHEN requester_user_id = ?2 THEN 'approved' ELSE 'declined' END,
              resolved_at = ?3, resolved_by_user_id = ?4
        WHERE keeper_piece_id = ?1 AND status = 'pending'`,
    ).bind(keeperPieceId, toUserId, at, byUserId),
    db.prepare(
      `UPDATE claim_silence_windows SET status = 'superseded'
        WHERE keeper_piece_id = ?1 AND id IS NOT ?2 AND status IN ('open', 'reminded')`,
    ).bind(keeperPieceId, exceptWindowId),
  ];
}

/** Tells everyone whose request ended with that move. Soft: the move stands. */
export async function tellClosedRequests(env, { keeperPieceId, pieceId, byUserId, at }) {
  try {
    const closed = await env.DB.prepare(
      `SELECT id, requester_email FROM artwork_claim_requests
        WHERE keeper_piece_id = ?1 AND status = 'declined'
          AND resolved_at = ?2 AND resolved_by_user_id = ?3
        ORDER BY created_at, id`,
    ).bind(keeperPieceId, at, byUserId).all();
    const requests = closed?.results ?? [];
    if (requests.length === 0) return;
    const title = await pieceTitle(env, pieceId);
    for (const request of requests) {
      await sendRegistryEmail(env, {
        to: request.requester_email,
        subject: `${title} has a new keeper`,
        html: registryLetter({
          heading: `${title} has a new keeper`,
          paragraphs: [
            `You asked to become the keeper of ${title}. It has passed to someone else, so your request has ended.`,
            'If the piece is with you, scan the code on its underside again and we will ask its new keeper.',
          ],
        }),
        idempotencyKey: `claim-closed:${request.id}`,
      });
    }
  } catch (error) {
    console.error('[closeRequests] people who asked were not told:', error?.message);
  }
}
