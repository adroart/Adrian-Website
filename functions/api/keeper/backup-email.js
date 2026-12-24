/**
 * /api/keeper/backup-email, the signed-in keeper's own backup address.
 *
 * GET     { ok, backup: { email, confirmed } | null }
 * PUT     { email }  keeps it unconfirmed and writes to it
 * DELETE  forgets it
 */
import { requireUser } from '../_lib/auth.js';
import { json, notFound, migrationNotApplied, isMissingTableError } from '../_lib/keeper.js';
import {
  pieceIsKeyEnabled, readBackupEmail, removeBackupEmail, setBackupEmail,
} from '../_lib/backupEmail.js';

const REFUSALS = { invalid_email: 400, same_as_main: 400, too_many: 429 };

export async function onRequest({ request, env }) {
  if (!pieceIsKeyEnabled()) return notFound();
  const auth = await requireUser(request, env);
  if (auth instanceof Response) return auth;
  if (auth.user?.emailVerified !== true) return json({ ok: false, error: 'verified_email_required' }, 403);
  if (!env.DB) return migrationNotApplied();

  try {
    if (request.method === 'GET') {
      return json({ ok: true, backup: await readBackupEmail(env, auth.userId) });
    }
    if (request.method === 'PUT') {
      const body = await request.json().catch(() => null);
      const backup = await setBackupEmail(env, {
        userId: auth.userId, email: body?.email, now: new Date().toISOString(),
      });
      return json({ ok: true, backup });
    }
    if (request.method === 'DELETE') {
      await removeBackupEmail(env, { userId: auth.userId });
      return json({ ok: true, backup: null });
    }
    return json({ ok: false, error: 'method_not_allowed' }, 405);
  } catch (error) {
    if (REFUSALS[error?.code]) return json({ ok: false, error: error.code }, REFUSALS[error.code]);
    if (isMissingTableError(error)) return migrationNotApplied();
    console.error('[keeper/backup-email] error:', error?.message);
    return json({ ok: false, error: 'backup_email_failed' }, 500);
  }
}
