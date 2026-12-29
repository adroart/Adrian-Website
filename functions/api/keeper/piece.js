/**
 * /api/keeper/piece
 *
 * GET  ?publicCode=AR-...
 *   Tells the signed-in user their relationship to this piece:
 *     { ok: true, kept: boolean, byYou: boolean, contributor: boolean,
 *       currentDisplayLocation?: string, pendingClaim?: {...} }
 *   - kept:  does a governed steward record exist at all (any user)?
 *   - byYou: is the signed-in user the active steward?
 *   - second: true for the piece's second keeper (canon G71), who sees what
 *     the steward sees below, except the steward's own history.
 *   currentDisplayLocation is returned only to the piece's own steward.
 *   pendingClaim is returned only to the piece's own steward (byYou), and
 *   only when a thirty-day silence window is currently open against this
 *   piece (functions/api/_lib/claimSilence.js): { openedAt, deadline,
 *   remindersSent }. remindersSent is a count only; nothing about the
 *   claimant is ever included, matching the boundary refuseSilencePass and
 *   the reminder emails already keep. See functions/api/keeper/claim-refusal.js
 *   for the steward's one door to refuse it.
 *
 * GET  ?work=<artwork id>
 *   Which of this work's pieces the signed-in user looks after now, as main or
 *   second keeper:
 *     { ok: true, mine: string[] }   (their own public codes, oldest first)
 *   Only the asker's own active bindings come back, never anyone else's, and
 *   nothing says whether other pieces of the work are held. The v2 piece page
 *   uses it to dress itself for its caretaker (wording record §5, "One page,
 *   ever": the same page warmed, Add to your piece, no Unlock).
 *
 * GET  ?mine=1
 *   Every piece the signed-in user looks after now, as main or second keeper:
 *     { ok: true, pieces: [{ artworkId, publicCode }] }   (oldest first)
 *   The account page uses it to lead someone back to their piece without the
 *   piece in front of them. Only the asker's own active bindings come back.
 *
 * PUT  { publicCode, currentDisplayLocation }
 *   The steward edits where the piece currently lives. Presentation state only:
 *   it is shown on the certificate's provenance and NEVER enters the ledger
 *   chain. Pass an empty string to clear it.
 *
 * Gated behind the `livingLegacy` flag (404 when off). Auth: Better Auth
 * session (requireUser). This endpoint reads no other steward's data.
 */

import { requireUser } from '../_lib/auth.js';
import { getUserByAuthId } from '../_lib/db.js';
import {
  isPublicRegistryCode,
  projectPublicCreatorHistory,
} from '../../../utils/publicRegistry.ts';
import { readPieceLight } from '../_lib/pieceLight.js';
import {
  legacyEnabled,
  notFound,
  json,
  migrationNotApplied,
  isMissingTableError,
} from '../_lib/keeper.js';
import { deadlineSinceSeen, noteKeeperSeen, secondWaitEnds } from '../_lib/claimSilence.js';
import { pieceIsKeyEnabled } from '../_lib/backupEmail.js';
import { isSecondKeeper, secondKept } from '../_lib/keepTogether.js';

const LOCATION_MAX = 200;

export async function onRequest(context) {
  const { request, env } = context;
  if (!legacyEnabled()) return notFound();

  const auth = await requireUser(request, env);
  if (auth instanceof Response) return auth;
  if (!env.DB) return migrationNotApplied();

  const user = await getUserByAuthId(env.DB, auth.userId);
  if (!user) return json({ ok: false, error: 'account_not_synced' }, 409);

  try {
    if (request.method === 'GET') return handleGet(context, auth);
    if (request.method === 'PUT') return handlePut(context, auth);
    return json({ ok: false, error: 'method_not_allowed' }, 405);
  } catch (err) {
    if (isMissingTableError(err)) return migrationNotApplied();
    console.error('[keeper/piece] error:', err?.message);
    return json({ ok: false, error: 'keeper_piece_failed' }, 500);
  }
}

const WORK_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

async function handleGet(context, auth) {
  const { request, env } = context;
  const url = new URL(request.url);
  if (url.searchParams.get('mine') === '1') {
    const rows = await env.DB
      .prepare(
        `SELECT piece_id, public_code FROM keeper_pieces
          WHERE keeper_user_id = ?1 AND released_at IS NULL AND public_code IS NOT NULL
          ORDER BY claimed_at, id`,
      )
      .bind(auth.userId)
      .all();
    const pieces = [...(rows?.results || []), ...await secondKept(env, { userId: auth.userId })]
      .filter((row) => isPublicRegistryCode(row.public_code))
      .map((row) => ({ artworkId: row.piece_id, publicCode: row.public_code }));
    return json({ ok: true, pieces });
  }
  if (url.searchParams.has('work') && !url.searchParams.has('publicCode')) {
    const work = (url.searchParams.get('work') || '').trim();
    if (!WORK_ID.test(work)) return json({ ok: false, error: 'valid work is required' }, 400);
    const rows = await env.DB
      .prepare(
        `SELECT public_code FROM keeper_pieces
          WHERE piece_id = ?1 AND keeper_user_id = ?2
            AND released_at IS NULL AND public_code IS NOT NULL
          ORDER BY claimed_at, id`,
      )
      .bind(work, auth.userId)
      .all();
    const mine = [...(rows?.results || []), ...await secondKept(env, { artworkId: work, userId: auth.userId })]
      .map((row) => row.public_code)
      .filter((code) => isPublicRegistryCode(code));
    return json({ ok: true, mine });
  }
  const publicCode = (url.searchParams.get('publicCode') || '').trim();
  if (!isPublicRegistryCode(publicCode)) {
    return json({ ok: false, error: 'valid publicCode is required' }, 400);
  }

  const row = await env.DB
    .prepare(
      `SELECT id, piece_id, edition_number, public_code, keeper_user_id,
              current_display_location, released_at
         FROM keeper_pieces
        WHERE public_code = ?1`,
    )
    .bind(publicCode)
    .first();

  if (!row) return json({ ok: true, kept: false, byYou: false, contributor: false });
  if (!hasExactStoredIdentity(row, publicCode)) {
    return json({ ok: false, error: 'identity_integrity_error' }, 409);
  }

  const kept = Boolean(row.keeper_user_id);
  const byYou = kept && !row.released_at && row.keeper_user_id === auth.userId;
  const second = kept && !byYou && !row.released_at && await isSecondKeeper(env, row.id, auth.userId);
  const contributorRow = await env.DB.prepare(
    `SELECT EXISTS (
       SELECT 1
         FROM artwork_contributor_current_access
        WHERE keeper_piece_id = ?1 AND contributor_user_id = ?2
     ) AS is_contributor`,
  ).bind(row.id, auth.userId).first();
  const contributor = !byYou && Number(contributorRow?.is_contributor) === 1;
  const authoredRow = !byYou ? await env.DB.prepare(`
    SELECT EXISTS (
      SELECT 1 FROM collector_dreams
       WHERE keeper_piece_id = ?1 AND author_user_id = ?2
    ) AS has_history
  `).bind(row.id, auth.userId).first() : null;
  const wroteHere = pieceIsKeyEnabled() && !byYou && !second && await wroteInGarden(env, row.id, auth.userId);
  const authorHistory = !byYou && Number(authoredRow?.has_history) === 1;
  let stewardHistory = [];
  let keeperLight = null;
  // Additive: an open silence window against the steward's own piece, if
  // any. Never affects a guest or non-steward response, and a missing
  // migration 038 silently omits the field rather than failing the whole
  // lookup — the same fail-open-on-absence stance evaluateSilence takes.
  let pendingClaim;
  if (byYou || second) {
    const lightRead = await readPieceLight(env, publicCode);
    if (lightRead.light) keeperLight = { ...lightRead.light, hidden: lightRead.hidden };
    const historyRows = await env.DB.prepare(
      `SELECT entry_type AS entryType, title, detail, role, occurred_at AS occurredAt
         FROM artwork_provenance_entries
        WHERE keeper_piece_id = ?1 AND visibility = 'steward' AND removed_at IS NULL
        ORDER BY COALESCE(occurred_at, created_at), created_at, id`,
    ).bind(row.id).all();
    stewardHistory = projectPublicCreatorHistory(historyRows?.results || []);

    try {
      const openWindows = (await env.DB.prepare(
        `SELECT silence.id, silence.opened_at, silence.deadline_at
           FROM claim_silence_windows AS silence
           JOIN artwork_claim_requests AS claim ON claim.id = silence.claim_request_id
          WHERE silence.keeper_piece_id = ?1 AND silence.status IN ('open', 'reminded')
            AND claim.requester_user_id <> ?2
          ORDER BY silence.opened_at`,
      ).bind(row.id, auth.userId).all())?.results ?? [];
      const [openWindow] = openWindows;
      if (openWindow) {
        // Only the main keeper looking begins the thirty days again, for
        // everyone who is asking.
        let laterDeadline = null;
        if (byYou) {
          const now = new Date().toISOString();
          for (const { id } of openWindows) laterDeadline = await noteKeeperSeen(env.DB, id, now);
        } else {
          laterDeadline = await deadlineSinceSeen(env.DB, openWindow.id);
        }
        // Adrian has been asked too: the day it passes by itself.
        const passesOn = await secondWaitEnds(env.DB, openWindow.id);
        const reminderCount = await env.DB.prepare(
          'SELECT COUNT(*) AS count FROM claim_silence_reminders WHERE window_id = ?1',
        ).bind(openWindow.id).first();
        pendingClaim = {
          openedAt: openWindow.opened_at,
          deadline: passesOn || laterDeadline || openWindow.deadline_at,
          ...(passesOn ? { adrianAsked: true } : {}),
          remindersSent: Number(reminderCount?.count ?? 0),
        };
      }
    } catch (err) {
      if (!isMissingTableError(err)) throw err;
      // migration 038 not applied yet: pendingClaim simply stays absent.
    }
  }
  return json({
    ok: true,
    kept,
    byYou,
    contributor,
    // Display location is the steward's own data; only surface it to them.
    ...(second ? { second: true } : {}),
    ...((byYou || second || authorHistory || wroteHere) ? { keeperPieceId: row.id } : {}),
    ...(authorHistory ? { authorHistory: true } : {}),
    ...((byYou || second) ? {
      currentDisplayLocation: row.current_display_location ?? null,
      ...(byYou ? { stewardHistory } : {}),
      // The light inside this piece, for its keeper only. hidden says whether
      // the keeper has kept it off the public record.
      ...(keeperLight ? { light: keeperLight } : {}),
    } : {}),
    ...(pendingClaim ? { pendingClaim } : {}),
  });
}

/** Words left in its garden by someone who no longer looks after it: still theirs to read. */
async function wroteInGarden(env, keeperPieceId, userId) {
  try {
    return Boolean(await env.DB.prepare(
      'SELECT 1 AS yes FROM collector_garden_answers WHERE keeper_piece_id = ?1 AND author_user_id = ?2 LIMIT 1',
    ).bind(keeperPieceId, userId).first());
  } catch (error) {
    if (isMissingTableError(error)) return false;
    throw error;
  }
}

async function handlePut(context, auth) {
  const { request, env } = context;
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }
  const publicCode = typeof body?.publicCode === 'string' ? body.publicCode.trim() : '';
  const location =
    typeof body?.currentDisplayLocation === 'string'
      ? body.currentDisplayLocation.trim().slice(0, LOCATION_MAX)
      : '';
  if (!isPublicRegistryCode(publicCode)) {
    return json({ ok: false, error: 'valid publicCode is required' }, 400);
  }

  const row = await env.DB
    .prepare(
      `SELECT id, piece_id, edition_number, public_code, keeper_user_id,
              current_display_location, released_at
         FROM keeper_pieces
        WHERE public_code = ?1`,
    )
    .bind(publicCode)
    .first();
  if (
    !row
    || !hasExactStoredIdentity(row, publicCode)
    || row.released_at
    || (row.keeper_user_id !== auth.userId && !await isSecondKeeper(env, row.id, auth.userId))
  ) {
    return json({ ok: false, error: 'not_your_piece' }, 403);
  }

  const updated = await env.DB
    .prepare(
      `UPDATE keeper_pieces SET current_display_location = ?1
        WHERE id = ?2 AND keeper_user_id = ?3 AND released_at IS NULL`,
    )
    .bind(location || null, row.id, row.keeper_user_id)
    .run();

  if (!updated?.success || (updated.meta?.changes ?? 0) === 0) {
    // No row updated → caller is not the steward of this piece.
    return json({ ok: false, error: 'not_your_piece' }, 403);
  }
  return json({ ok: true, currentDisplayLocation: location || null });
}

function hasExactStoredIdentity(row, publicCode) {
  return row?.public_code === publicCode
    && typeof row.piece_id === 'string'
    && row.piece_id.length > 0
    && Number.isSafeInteger(row.edition_number)
    && row.edition_number >= 0;
}
