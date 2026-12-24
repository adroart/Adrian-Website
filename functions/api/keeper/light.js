/**
 * /api/keeper/light
 *
 * POST { publicCode, hidden: boolean }
 *   The current keeper of a plate hides the light on the public record
 *   (hidden: true) or shows it again (hidden: false). Sets or clears
 *   piece_lights.hidden_at and nothing else.
 *     { ok: true, hidden: boolean }
 *
 * Only the active keeper of that plate may change it; anyone else, and a
 * released or unclaimed plate, answers the same 403. A piece with no light
 * (or a database without migration 053) answers 404 no_light.
 *
 * Gated behind the `livingLegacy` flag (404 when off) like every keeper
 * endpoint. Auth: Better Auth session (requireUser, which also enforces
 * same-origin on writes). Rate limited per user.
 */

import { requireUser } from '../_lib/auth.js';
import { getUserByAuthId } from '../_lib/db.js';
import { isPublicRegistryCode } from '../../../utils/publicRegistry.ts';
import { rateLimit } from '../_lib/ratelimit.js';
import { setPieceLightHidden } from '../_lib/pieceLight.js';
import {
  legacyEnabled,
  notFound,
  json,
  migrationNotApplied,
} from '../_lib/keeper.js';
import { isSecondKeeper } from '../_lib/keepTogether.js';

const LIGHT_HIDE_LIMIT = { max: 30, windowMs: 10 * 60 * 1000 };

export async function onRequest(context) {
  const { request, env } = context;
  if (!legacyEnabled()) return notFound();
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);

  const auth = await requireUser(request, env);
  if (auth instanceof Response) return auth;
  if (!env.DB) return migrationNotApplied();

  const user = await getUserByAuthId(env.DB, auth.userId);
  if (!user) return json({ ok: false, error: 'account_not_synced' }, 409);

  const limit = rateLimit(`keeper-light:${auth.userId}`, LIGHT_HIDE_LIMIT);
  if (!limit.allowed) {
    return json({ ok: false, error: 'rate_limited', retryAfter: limit.retryAfter }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }
  const publicCode = typeof body?.publicCode === 'string' ? body.publicCode.trim() : '';
  if (!isPublicRegistryCode(publicCode)) {
    return json({ ok: false, error: 'valid publicCode is required' }, 400);
  }
  if (typeof body?.hidden !== 'boolean') {
    return json({ ok: false, error: 'hidden must be true or false' }, 400);
  }

  try {
    const row = await env.DB
      .prepare(
        `SELECT id, keeper_user_id, released_at, claimed_at
           FROM keeper_pieces WHERE public_code = ?1`,
      )
      .bind(publicCode)
      .first();
    if (!row || !row.keeper_user_id || row.released_at || !row.claimed_at
      || (row.keeper_user_id !== auth.userId && !await isSecondKeeper(env, row.id, auth.userId))) {
      return json({ ok: false, error: 'not_your_piece' }, 403);
    }
    const outcome = await setPieceLightHidden(env, publicCode, body.hidden);
    if (outcome === 'no_light') return json({ ok: false, error: 'no_light' }, 404);
    return json({ ok: true, hidden: body.hidden });
  } catch (err) {
    console.error('[keeper/light] error:', err?.message);
    return json({ ok: false, error: 'keeper_light_failed' }, 500);
  }
}
