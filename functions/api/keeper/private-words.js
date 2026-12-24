/**
 * /api/keeper/private-words
 *
 * What happens to a keeper's private words when their piece passes on
 * (canon/rulings.md G76): the next keeper reads them, which is what happens
 * when nobody chose, or they are destroyed. The destroying itself is done by
 * the database at the moment of passing (migration 070).
 *
 * GET  ?publicCode=...                       { ok: true, atPassing }
 * POST { publicCode, atPassing }             { ok: true, atPassing }
 *   atPassing is 'share' or 'destroy'.
 *
 * Only the current keeper reads or changes it; everyone else answers 403.
 * Gated behind `livingLegacy` like every keeper endpoint.
 */

import { requireUser } from '../_lib/auth.js';
import { isPublicRegistryCode } from '../../../utils/publicRegistry.ts';
import { rateLimit } from '../_lib/ratelimit.js';
import {
  isMissingTableError,
  json,
  legacyEnabled,
  migrationNotApplied,
  notFound,
} from '../_lib/keeper.js';

const CHOICE_LIMIT = { max: 30, windowMs: 10 * 60 * 1000 };
const HELD = `keeper_user_id = ?2 AND claimed_at IS NOT NULL AND released_at IS NULL
  AND plate_status NOT IN ('void', 'superseded')`;

export async function onRequest({ request, env }) {
  if (!legacyEnabled()) return notFound();
  if (request.method !== 'GET' && request.method !== 'POST') {
    return json({ ok: false, error: 'method_not_allowed' }, 405);
  }
  const auth = await requireUser(request, env);
  if (auth instanceof Response) return auth;
  if (!env.DB) return migrationNotApplied();

  const input = request.method === 'GET'
    ? { publicCode: new URL(request.url).searchParams.get('publicCode') }
    : await request.json().catch(() => null);
  if (!isPublicRegistryCode(input?.publicCode)) {
    return json({ ok: false, error: 'valid publicCode is required' }, 400);
  }

  try {
    const piece = await env.DB
      .prepare(`SELECT id FROM keeper_pieces WHERE public_code = ?1 AND ${HELD}`)
      .bind(input.publicCode, auth.userId)
      .first();
    if (!piece) return json({ ok: false, error: 'not_your_piece' }, 403);

    if (request.method === 'GET') {
      const choice = await env.DB
        .prepare(`SELECT at_passing FROM keeper_private_words_choices
                   WHERE keeper_piece_id = ?1 AND keeper_user_id = ?2`)
        .bind(piece.id, auth.userId)
        .first();
      return json({ ok: true, atPassing: choice?.at_passing ?? 'share' });
    }

    if (input.atPassing !== 'share' && input.atPassing !== 'destroy') {
      return json({ ok: false, error: 'atPassing must be share or destroy' }, 400);
    }
    const limit = rateLimit(`keeper-private-words:${auth.userId}`, CHOICE_LIMIT);
    if (!limit.allowed) {
      return json({ ok: false, error: 'rate_limited', retryAfter: limit.retryAfter }, 429);
    }
    // Checked again inside the write, so a piece that passed a moment ago
    // never takes a choice from the person who just let it go.
    const saved = await env.DB
      .prepare(`INSERT INTO keeper_private_words_choices
          (keeper_piece_id, keeper_user_id, at_passing, chosen_at)
        SELECT id, ?2, ?3, ?4 FROM keeper_pieces WHERE id = ?1 AND ${HELD}
        ON CONFLICT(keeper_piece_id, keeper_user_id)
          DO UPDATE SET at_passing = excluded.at_passing, chosen_at = excluded.chosen_at
        RETURNING at_passing`)
      .bind(piece.id, auth.userId, input.atPassing, new Date().toISOString())
      .first();
    if (!saved) return json({ ok: false, error: 'not_your_piece' }, 403);
    return json({ ok: true, atPassing: saved.at_passing });
  } catch (error) {
    if (isMissingTableError(error)) return migrationNotApplied();
    console.error('[keeper/private-words] error:', error?.message);
    return json({ ok: false, error: 'private_words_failed' }, 500);
  }
}
