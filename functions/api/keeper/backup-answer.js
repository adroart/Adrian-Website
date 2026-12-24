/**
 * POST /api/keeper/backup-answer, the links sent to a backup email.
 *
 * { token }                what the link is for: { purpose, title? }
 * { token, answer: true }  does it, once
 * { email }                a lost main email: writes to the backup, and answers
 *                          the same whether or not the address is known
 *
 * No sign in: the inbox is the proof. Looking never changes anything.
 */
import { isSameOrigin } from '../_lib/auth.js';
import { json, notFound, migrationNotApplied, isMissingTableError } from '../_lib/keeper.js';
import { clientIp, rateLimit } from '../_lib/ratelimit.js';
import { pieceTitle } from '../_lib/registryMail.js';
import { refuseSilencePass } from '../_lib/claimSilence.js';
import {
  confirmBackupEmail, openBackupLink, pieceIsKeyEnabled, recoverWithBackup, sendRecovery,
  useLinkStatement,
} from '../_lib/backupEmail.js';

export async function onRequest({ request, env }) {
  if (!pieceIsKeyEnabled()) return notFound();
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
  if (!isSameOrigin(request)) return json({ ok: false, error: 'origin_forbidden' }, 403);
  if (!env.DB) return migrationNotApplied();
  if (!rateLimit(`backup-answer:${clientIp(request)}`, { max: 30, windowMs: 3_600_000 }).allowed) {
    return json({ ok: false, error: 'too_many' }, 429);
  }
  const body = await request.json().catch(() => null);
  const now = new Date().toISOString();

  try {
    if (typeof body?.email === 'string') {
      await sendRecovery(env, { email: body.email, now });
      return json({ ok: true });
    }
    const link = await openBackupLink(env, body?.token, now);
    if (!link) return json({ ok: false, error: 'link_over' }, 404);
    const about = {
      purpose: link.purpose,
      ...(link.piece_id ? { title: await pieceTitle(env, link.piece_id) } : {}),
    };
    if (body.answer !== true) return json({ ok: true, ...about });

    if (link.purpose === 'confirm') await confirmBackupEmail(env, link, now);
    if (link.purpose === 'recover') await recoverWithBackup(env, link, now);
    if (link.purpose === 'refuse') {
      const refused = await refuseSilencePass(env.DB, env, {
        publicCode: link.public_code, stewardUserId: link.user_id,
      }, now);
      if (refused.status !== 'refused') return json({ ok: false, error: 'link_over' }, 404);
      await useLinkStatement(env, link, now).run();
    }
    return json({ ok: true, done: true, ...about });
  } catch (error) {
    if (error?.code === 'invalid_email') return json({ ok: false, error: error.code }, 400);
    if (error?.code === 'email_in_use') return json({ ok: false, error: error.code }, 409);
    if (isMissingTableError(error)) return migrationNotApplied();
    console.error('[keeper/backup-answer] error:', error?.message);
    return json({ ok: false, error: 'backup_answer_failed' }, 500);
  }
}
