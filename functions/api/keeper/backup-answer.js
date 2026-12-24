/**
 * POST /api/keeper/backup-answer, the one-tap links in our letters.
 *
 * { token }                what the link is for: { purpose, title? }
 * { token, answer: true }  does it, once
 * { token, answer: 'yes' | 'no' }  a letter about a claim: let the piece go to
 *                          the one who asked, or not. Purpose 'claim' is the
 *                          keeper's, 'settle' is Adrian's (canon G75)
 * { email }                a lost main email: writes to the backup, and answers
 *                          the same whether or not the address is known
 *
 * No sign in: the inbox is the proof. Looking never changes anything.
 */
import { isSameOrigin } from '../_lib/auth.js';
import { json, notFound, migrationNotApplied, isMissingTableError } from '../_lib/keeper.js';
import { clientIp, rateLimit } from '../_lib/ratelimit.js';
import { pieceTitle } from '../_lib/registryMail.js';
import { letGoToClaimant, refuseSilencePass } from '../_lib/claimSilence.js';
import { openClaimAnswerLink } from '../_lib/claimAnswer.js';
import {
  confirmBackupEmail, openBackupLink, pieceIsKeyEnabled, recoverWithBackup, sendRecovery,
  useLinkStatement,
} from '../_lib/backupEmail.js';

/** The question in a letter about a claim. It is over once anyone has answered it. */
async function answerClaim(env, claim, answer, now) {
  const about = {
    purpose: claim.answers_for === 'adrian' ? 'settle' : 'claim',
    title: await pieceTitle(env, claim.piece_id),
  };
  if (answer !== 'yes' && answer !== 'no') return json({ ok: true, ...about });
  const from = {
    publicCode: claim.public_code,
    ...(claim.answers_for === 'adrian' ? { byAdrian: true } : { stewardUserId: claim.user_id }),
    claimRequestId: claim.claim_request_id,
  };
  const result = answer === 'yes'
    ? await letGoToClaimant(env.DB, env, from, now)
    : await refuseSilencePass(env.DB, env, from, now);
  if (result.status === 'pending') return json({ ok: false, error: 'letting_go_retryable' }, 503);
  if (result.status !== 'passed' && result.status !== 'refused') return json({ ok: false, error: 'link_over' }, 404);
  return json({ ok: true, done: true, ...about });
}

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
    const claim = await openClaimAnswerLink(env, body?.token);
    if (claim) return await answerClaim(env, claim, body.answer, now);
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
