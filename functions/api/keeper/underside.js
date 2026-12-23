/**
 * POST /api/keeper/underside, what the scanned underside can do before anyone
 * has an account.
 *
 * { publicCode, ownershipCode }         is the code true, and is the piece kept
 * { publicCode, ownershipCode, words }  a giver seals words into a piece nobody
 *                                       keeps yet; its first keeper opens them
 *
 * Holding the true code is the proof. It binds nobody and moves nothing: that
 * is keeper/bind.js, with a verified email. Whether a piece is kept is already
 * public in its lineage. A wrong code is slowed and recorded, as in bind.
 */
import { isSameOrigin } from '../_lib/auth.js';
import { constantTimeEqual, writeOwnershipAudit } from '../_lib/admin.js';
import { validateArtistMessageBody } from '../_lib/artistMessage.js';
import { pieceIsKeyEnabled } from '../_lib/backupEmail.js';
import {
  hashRecoveryCode, isMissingTableError, json, migrationNotApplied, notFound,
} from '../_lib/keeper.js';
import { handOverIsOpen } from '../_lib/handOver.js';
import { clientIp, rateLimit } from '../_lib/ratelimit.js';
import { isPublicRegistryCode } from '../../../utils/publicRegistry.ts';

export async function onRequest({ request, env }) {
  if (!pieceIsKeyEnabled()) return notFound();
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
  if (!isSameOrigin(request)) return json({ ok: false, error: 'origin_forbidden' }, 403);
  if (!env.DB) return migrationNotApplied();

  const body = await request.json().catch(() => null);
  const publicCode = typeof body?.publicCode === 'string' ? body.publicCode.trim() : '';
  const ownershipCode = typeof body?.ownershipCode === 'string' ? body.ownershipCode : '';
  if (!isPublicRegistryCode(publicCode) || !ownershipCode) {
    return json({ ok: false, error: 'publicCode and ownershipCode are required' }, 400);
  }
  if (!rateLimit(`underside:${clientIp(request)}`, { max: 30, windowMs: 3_600_000 }).allowed) {
    return json({ ok: false, error: 'too_many' }, 429);
  }

  const now = new Date().toISOString();
  try {
    const piece = await env.DB.prepare(
      'SELECT id, recovery_code_hash, claimed_at, keeper_user_id FROM keeper_pieces WHERE public_code = ?1',
    ).bind(publicCode).first();
    if (!piece?.recovery_code_hash) return json({ ok: false, error: 'not_registered' }, 404);
    if (!constantTimeEqual(await hashRecoveryCode(ownershipCode), piece.recovery_code_hash)) {
      await writeOwnershipAudit(env, {
        keeperPieceId: piece.id, action: 'bind_mismatch', outcome: 'mismatch', createdAt: now,
      }).catch((error) => console.error('[keeper/underside] audit error:', error?.message));
      return json({ ok: false, error: 'code_mismatch' }, 403);
    }
    const kept = Boolean(piece.claimed_at || piece.keeper_user_id);
    if (body.words === undefined) {
      return json({ ok: true, kept, handed: kept && await handOverIsOpen(env, { keeperPieceId: piece.id, now }) });
    }

    if (kept) return json({ ok: false, error: 'already_kept' }, 409);
    let words;
    try {
      // The house's one rule for sealed words; a giver's line breaks become spaces.
      words = validateArtistMessageBody(String(body.words).replace(/\s+/g, ' '));
    } catch {
      return json({ ok: false, error: 'invalid_words' }, 400);
    }
    await env.DB.prepare(
      `INSERT INTO piece_gift_words (keeper_piece_id, body, created_at) VALUES (?1, ?2, ?3)
       ON CONFLICT(keeper_piece_id) DO UPDATE SET body = excluded.body, created_at = excluded.created_at`,
    ).bind(piece.id, words, now).run();
    return json({ ok: true, kept, sealed: true });
  } catch (error) {
    if (isMissingTableError(error)) return migrationNotApplied();
    console.error('[keeper/underside] error:', error?.message);
    return json({ ok: false, error: 'underside_failed' }, 500);
  }
}
