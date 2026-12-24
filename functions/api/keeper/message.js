/**
 * /api/keeper/message
 *
 * GET ?publicCode=AR-...
 *   The artist's sealed message for one physical piece (migration 040,
 *   functions/api/_lib/artistMessage.js). Steward-only: the body NEVER
 *   appears in any response to anyone but the piece's active steward. The
 *   design moment (todo/plans/collector-screen-wording.md, the gift
 *   mechanic): "Something was left for you," met right after the vault
 *   opens, before everything else.
 *
 *   The first time the steward reaches this endpoint after the message was
 *   written, the message is revealed here (revealed_at is stamped, once,
 *   forever, by functions/api/_lib/artistMessage.js#revealForKeeper); every
 *   call after that answers the same body with firstReveal:false. Each
 *   keeper has their own first reveal: a new keeper after a passing meets it
 *   as new (revealForKeeperUser); the earlier reveal record stays.
 *
 *   { ok: true, message: { body, sealedAt, revealedAt, firstReveal } }
 *   { ok: true, message: null }   -- no active message exists for this piece
 *
 * Gated behind the `livingLegacy` flag (404 when off), mirroring
 * functions/api/keeper/piece.js's guards: a verified-email Better Auth
 * session, then a steward-of-this-piece check, before any content is read.
 * A piece that is unclaimed, claimed by someone else, or released all
 * answer the same 404 as a piece that does not exist — this endpoint never
 * confirms or denies a piece's steward to anyone but the steward.
 */

import { requireUser } from '../_lib/auth.js';
import { getUserByAuthId } from '../_lib/db.js';
import { isPublicRegistryCode } from '../../../utils/publicRegistry.ts';
import { revealForKeeperUser } from '../_lib/artistMessage.js';
import { pieceIsKeyEnabled } from '../_lib/backupEmail.js';
import {
  legacyEnabled,
  notFound,
  json,
  migrationNotApplied,
  isMissingTableError,
} from '../_lib/keeper.js';

export async function onRequest(context) {
  const { request, env } = context;
  if (!legacyEnabled()) return notFound();

  const auth = await requireUser(request, env);
  if (auth instanceof Response) return auth;
  if (auth.user?.emailVerified !== true) {
    return json({ ok: false, error: 'verified_email_required' }, 403);
  }
  if (!env.DB) return migrationNotApplied();

  const user = await getUserByAuthId(env.DB, auth.userId);
  if (!user) return json({ ok: false, error: 'account_not_synced' }, 409);

  try {
    if (request.method === 'GET') return handleGet(context, auth);
    return json({ ok: false, error: 'method_not_allowed' }, 405);
  } catch (err) {
    if (isMissingTableError(err)) return migrationNotApplied();
    console.error('[keeper/message] error:', err?.message);
    return json({ ok: false, error: 'keeper_message_failed' }, 500);
  }
}

async function handleGet(context, auth) {
  const { request, env } = context;
  const url = new URL(request.url);
  const publicCode = (url.searchParams.get('publicCode') || '').trim();
  if (!isPublicRegistryCode(publicCode)) {
    return json({ ok: false, error: 'valid publicCode is required' }, 400);
  }

  const row = await env.DB
    .prepare(
      `SELECT id, piece_id, edition_number, public_code, keeper_user_id, released_at, claimed_at
         FROM keeper_pieces
        WHERE public_code = ?1`,
    )
    .bind(publicCode)
    .first();

  if (
    !row
    || !hasExactStoredIdentity(row, publicCode)
    || row.keeper_user_id !== auth.userId
    || row.released_at
  ) {
    // Steward only. No distinction is drawn between "no such piece", "not
    // yours", and "released" — the body's very existence is never confirmed
    // to anyone but the steward who may read it.
    return notFound();
  }

  // Each keeper has their own first reveal: firstReveal is true the first
  // time THIS keeper opens the message, whoever opened it before them.
  const met = await revealForKeeperUser(env.DB, row.id, auth.userId, new Date().toISOString(), {
    claimedAt: row.claimed_at,
  });
  const wishes = await giftWords(env, row.id);
  if (!met) return json({ ok: true, message: null, ...(wishes ? { wishes } : {}) });

  return json({
    ok: true,
    message: {
      body: met.row.body,
      sealedAt: met.row.createdAt,
      revealedAt: met.revealedAt,
      firstReveal: met.firstReveal,
    },
    ...(wishes ? { wishes } : {}),
  });
}

/** What the giver sealed into the piece before anyone kept it (migration 069). */
async function giftWords(env, keeperPieceId) {
  if (!pieceIsKeyEnabled()) return null;
  try {
    const row = await env.DB.prepare(
      'SELECT body, created_at FROM piece_gift_words WHERE keeper_piece_id = ?1',
    ).bind(keeperPieceId).first();
    return row ? { body: row.body, sealedAt: row.created_at } : null;
  } catch (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
}

function hasExactStoredIdentity(row, publicCode) {
  return row?.public_code === publicCode
    && typeof row.piece_id === 'string'
    && row.piece_id.length > 0
    && Number.isSafeInteger(row.edition_number)
    && row.edition_number >= 0;
}
