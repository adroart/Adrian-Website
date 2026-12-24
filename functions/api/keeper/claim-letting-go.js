/**
 * POST /api/keeper/claim-letting-go
 *
 * Body: { publicCode: string }
 *
 * The present keeper's other answer to an open claim, beside claim-refusal.js:
 * let the piece go to the person who asked, now, instead of waiting out the
 * thirty days. It commits the same governed transfer the silence would have
 * (functions/api/_lib/claimSilence.js#letGoToClaimant) and writes to both.
 *
 *   no such piece               -> 404 not_registered
 *   caller does not hold it     -> 403 not_steward
 *   nobody has asked for it     -> 404 no_open_claim
 *   nothing could be committed  -> 503 letting_go_retryable
 *   done                        -> 200 { ok: true, letGo: { publicCode } }
 *
 * The response never says who asked. Gated and authenticated exactly like
 * claim-refusal.js.
 */

import { requireUser } from '../_lib/auth.js';
import { isPublicRegistryCode } from '../../../utils/publicRegistry.ts';
import {
  legacyEnabled, notFound, json, migrationNotApplied, isMissingTableError,
} from '../_lib/keeper.js';
import { letGoToClaimant } from '../_lib/claimSilence.js';

export async function onRequest({ request, env }) {
  if (!legacyEnabled()) return notFound();
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);

  const auth = await requireUser(request, env);
  if (auth instanceof Response) return auth;
  if (auth.user?.emailVerified !== true) {
    return json({ ok: false, error: 'verified_email_required' }, 403);
  }
  if (!env.DB) return migrationNotApplied();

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

  try {
    const row = await env.DB.prepare('SELECT id FROM keeper_pieces WHERE public_code = ?1')
      .bind(publicCode).first();
    if (!row) return json({ ok: false, error: 'not_registered' }, 404);
    const result = await letGoToClaimant(env.DB, env, {
      publicCode, stewardUserId: auth.userId,
    }, new Date().toISOString());
    if (result.status === 'unavailable') return migrationNotApplied();
    if (result.status === 'not_steward') return json({ ok: false, error: 'not_steward' }, 403);
    if (result.status === 'none') return json({ ok: false, error: 'no_open_claim' }, 404);
    if (result.status !== 'passed') return json({ ok: false, error: 'letting_go_retryable' }, 503);
    return json({ ok: true, letGo: { publicCode } });
  } catch (err) {
    if (isMissingTableError(err)) return migrationNotApplied();
    console.error('[keeper/claim-letting-go] error:', err?.message);
    return json({ ok: false, error: 'letting_go_failed' }, 500);
  }
}
