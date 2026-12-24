/**
 * /api/keeper/hand-over, for the keeper alone (canon G74).
 *
 * POST   { publicCode }  the next person to scan the underside becomes its keeper,
 *                        for half an hour: { closesAt }
 * DELETE { publicCode }  not after all
 */
import { requireUser } from '../_lib/auth.js';
import { json, notFound, migrationNotApplied, isMissingTableError } from '../_lib/keeper.js';
import { pieceIsKeyEnabled } from '../_lib/backupEmail.js';
import { closeHandOver, openHandOver } from '../_lib/handOver.js';
import { isPublicRegistryCode } from '../../../utils/publicRegistry.ts';

export async function onRequest({ request, env }) {
  if (!pieceIsKeyEnabled()) return notFound();
  if (request.method !== 'POST' && request.method !== 'DELETE') {
    return json({ ok: false, error: 'method_not_allowed' }, 405);
  }
  const auth = await requireUser(request, env);
  if (auth instanceof Response) return auth;
  if (auth.user?.emailVerified !== true) return json({ ok: false, error: 'verified_email_required' }, 403);
  if (!env.DB) return migrationNotApplied();
  const body = await request.json().catch(() => null);
  const publicCode = typeof body?.publicCode === 'string' ? body.publicCode.trim() : '';
  if (!isPublicRegistryCode(publicCode)) return json({ ok: false, error: 'valid publicCode is required' }, 400);

  try {
    if (request.method === 'DELETE') {
      await closeHandOver(env, { publicCode, userId: auth.userId });
      return json({ ok: true });
    }
    const closesAt = await openHandOver(env, { publicCode, userId: auth.userId, now: new Date().toISOString() });
    return closesAt ? json({ ok: true, closesAt }) : json({ ok: false, error: 'not_steward' }, 403);
  } catch (error) {
    if (isMissingTableError(error)) return migrationNotApplied();
    console.error('[keeper/hand-over] error:', error?.message);
    return json({ ok: false, error: 'hand_over_failed' }, 500);
  }
}
