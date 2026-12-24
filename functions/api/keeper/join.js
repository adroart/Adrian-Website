/**
 * POST /api/keeper/join, the link in an invitation to a piece (canon G71).
 *
 * { token }                what it asks: { role, from, title, email, ... }
 * { token, answer: true }  yes, from someone signed in with that same address
 *
 * Looking needs no sign in and changes nothing.
 */
import { isSameOrigin, requireUser } from '../_lib/auth.js';
import { json, notFound, migrationNotApplied, isMissingTableError } from '../_lib/keeper.js';
import { clientIp, rateLimit } from '../_lib/ratelimit.js';
import { pieceIsKeyEnabled } from '../_lib/backupEmail.js';
import { acceptInvitation, describeInvitation, openInvitation } from '../_lib/keepTogether.js';

const STATUS = { other_email: 403, own_email: 409, asking_for_it: 409, second_exists: 409 };

export async function onRequest({ request, env }) {
  if (!pieceIsKeyEnabled()) return notFound();
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
  if (!isSameOrigin(request)) return json({ ok: false, error: 'origin_forbidden' }, 403);
  if (!env.DB) return migrationNotApplied();
  if (!rateLimit(`piece-join:${clientIp(request)}`, { max: 30, windowMs: 3_600_000 }).allowed) {
    return json({ ok: false, error: 'too_many' }, 429);
  }
  const body = await request.json().catch(() => null);
  const now = new Date().toISOString();

  try {
    const invitation = await openInvitation(env, body?.token, now);
    if (!invitation) return json({ ok: false, error: 'link_over' }, 404);
    const about = await describeInvitation(env, invitation);
    if (body.answer !== true) return json({ ok: true, ...about });

    const auth = await requireUser(request, env);
    if (auth instanceof Response) return auth;
    if (auth.user?.emailVerified !== true) return json({ ok: false, error: 'verified_email_required' }, 403);
    await acceptInvitation(env, invitation, {
      userId: auth.userId, email: String(auth.email ?? '').trim().toLowerCase(), now,
    });
    return json({ ok: true, done: true, ...about });
  } catch (error) {
    if (STATUS[error?.code]) return json({ ok: false, error: error.code }, STATUS[error.code]);
    if (isMissingTableError(error)) return migrationNotApplied();
    console.error('[keeper/join] error:', error?.message);
    return json({ ok: false, error: 'join_failed' }, 500);
  }
}
