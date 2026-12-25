/**
 * What the studio says about one original (functions/api/_lib/legacyPieces.js).
 * Admin with the registry unlocked only.
 *
 * GET ?keeperPieceId=            { legacy, commissioned, claimed }
 * POST { keeperPieceId, commissioned }   made for one person, or not
 * POST { keeperPieceId, legacy: true }   from before the grid; only while
 *      nobody has claimed it, because it decides which side of zero it counts on
 */
import { jsonResponse, requireDb, requireRegistryUnlock } from '../_lib/admin.js';
import { markLegacy, setCommissioned } from '../_lib/legacyPieces.js';

const ID = /^[A-Za-z0-9_:-]{1,128}$/;

async function read(env, id) {
  return env.DB.prepare(
    `SELECT EXISTS (SELECT 1 FROM legacy_pieces mark WHERE mark.keeper_piece_id = piece.id) AS legacy,
            EXISTS (SELECT 1 FROM commissioned_pieces made WHERE made.keeper_piece_id = piece.id) AS commissioned,
            EXISTS (SELECT 1 FROM collector_claim_ordinals held WHERE held.keeper_piece_id = piece.id) AS claimed
       FROM keeper_pieces piece WHERE piece.id = ?1`,
  ).bind(id).first();
}

const view = (row) => ({ ok: true, legacy: row.legacy === 1, commissioned: row.commissioned === 1, claimed: row.claimed === 1 });

export async function onRequest({ request, env }) {
  if (!['GET', 'POST'].includes(request.method)) {
    return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'GET, POST' });
  }
  const authorization = await requireRegistryUnlock(request, env);
  if (authorization instanceof Response) return authorization;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;
  try {
    let body = null;
    if (request.method === 'POST') {
      try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: 'invalid_json' }, 400); }
    }
    const id = body ? body.keeperPieceId : new URL(request.url).searchParams.get('keeperPieceId');
    if (typeof id !== 'string' || !ID.test(id)) return jsonResponse({ ok: false, error: 'invalid_request' }, 400);
    const before = await read(env, id);
    if (!before) return jsonResponse({ ok: false, error: 'piece_not_found' }, 404);
    if (!body) return jsonResponse(view(before));
    if (typeof body.commissioned === 'boolean') {
      await setCommissioned(env, { keeperPieceId: id, commissioned: body.commissioned, userId: authorization.userId });
    } else if (body.legacy === true) {
      if (before.claimed && !before.legacy) return jsonResponse({ ok: false, error: 'already_claimed' }, 409);
      await markLegacy(env, id, 'studio');
    } else {
      return jsonResponse({ ok: false, error: 'invalid_request' }, 400);
    }
    return jsonResponse(view(await read(env, id)));
  } catch (error) {
    if (/no such table/i.test(String(error?.message))) return jsonResponse({ ok: false, error: 'not_ready' }, 503);
    return jsonResponse({ ok: false, error: 'piece_kind_failed' }, 500);
  }
}
