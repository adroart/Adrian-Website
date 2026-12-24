/**
 * /api/keeper/people, who is on a piece (canon G71).
 *
 * GET  ?publicCode=                                 the main keeper's list
 * POST { publicCode, action: 'invite', email, role }  writes to them, or writes again
 * POST { publicCode, action: 'take-off', id }         a person, or a letter still waiting
 * POST { publicCode, action: 'step-back' }            the person themselves
 */
import { requireUser } from '../_lib/auth.js';
import { json, notFound, migrationNotApplied, isMissingTableError } from '../_lib/keeper.js';
import { pieceIsKeyEnabled } from '../_lib/backupEmail.js';
import { invite, listPeople, stepBack, takeOff } from '../_lib/keepTogether.js';
import { isPublicRegistryCode } from '../../../utils/publicRegistry.ts';

const STATUS = {
  invalid_email: 400, invalid_role: 400, own_email: 400, not_keeper: 403, not_on_it: 404,
  already_on_it: 409, second_exists: 409, too_many: 429, not_sent: 502,
};

export async function onRequest({ request, env }) {
  if (!pieceIsKeyEnabled()) return notFound();
  if (request.method !== 'GET' && request.method !== 'POST') {
    return json({ ok: false, error: 'method_not_allowed' }, 405);
  }
  const auth = await requireUser(request, env);
  if (auth instanceof Response) return auth;
  if (auth.user?.emailVerified !== true) return json({ ok: false, error: 'verified_email_required' }, 403);
  if (!env.DB) return migrationNotApplied();
  const body = request.method === 'GET'
    ? { publicCode: new URL(request.url).searchParams.get('publicCode') }
    : await request.json().catch(() => null);
  const publicCode = typeof body?.publicCode === 'string' ? body.publicCode.trim() : '';
  if (!isPublicRegistryCode(publicCode)) return json({ ok: false, error: 'valid publicCode is required' }, 400);
  const who = { publicCode, userId: auth.userId, now: new Date().toISOString() };

  try {
    if (request.method === 'GET') return json({ ok: true, ...(await listPeople(env, who)) });
    if (body.action === 'invite') {
      return json({ ok: true, invitation: await invite(env, { ...who, email: body.email, role: body.role }) }, 201);
    }
    if (body.action === 'take-off') await takeOff(env, { ...who, id: String(body.id ?? '') });
    else if (body.action === 'step-back') await stepBack(env, who);
    else return json({ ok: false, error: 'invalid_action' }, 400);
    return json({ ok: true });
  } catch (error) {
    if (STATUS[error?.code]) return json({ ok: false, error: error.code }, STATUS[error.code]);
    if (isMissingTableError(error)) return migrationNotApplied();
    console.error('[keeper/people] error:', error?.message);
    return json({ ok: false, error: 'people_failed' }, 500);
  }
}
