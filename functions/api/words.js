/**
 * Everything you wrote, and writing on (canon/rulings.md G78).
 *
 * GET  /api/words                              your words, newest first, each with what you added
 * POST /api/words
 *   { action: 'add', to, body, idempotencyKey }   write on under your own words
 *   { action: 'claim', postId }                   signed in: take words you left as a guest into your account
 *
 * Signed in, or a guest on the device they wrote from (the X-Fire-Guest
 * header, utils/fireGuest.ts). The rules are in _lib/yourWords.js.
 *
 * Version 2 only: on the live site it answers 404.
 */
import { jsonResponse, verifyRequest } from './_lib/auth.js';
import { clientErrorCode } from './_lib/clientError.js';
import { tellKeeperOfFire } from './_lib/fireLetters.js';
import { guestIdFor } from './_lib/pieceWall.js';
import { isAdminEmail } from './_lib/staff.js';
import { addToYourWords, claimGuestWords, readYourWords } from './_lib/yourWords.js';
import { isV2Request } from '../gallery.js';

const FIELDS = { add: ['action', 'to', 'body', 'idempotencyKey'], claim: ['action', 'postId'] };

export function wordsErrorStatus(code) {
  if (code === 'unauthorized') return 401;
  if (code === 'words_not_found') return 404;
  if (code === 'idempotency_conflict') return 409;
  if (code === 'wall_slow_down') return 429;
  if (['email_not_verified', 'fire_closed', 'adult_status_required', 'minor_publicity_forbidden', 'user_not_synced'].includes(code)) return 403;
  if (['db_not_configured', 'words_unavailable', 'your_words_failed'].includes(code)) return 503;
  return 400;
}

export async function onRequest({ request, env, waitUntil }) {
  if (!isV2Request(request, env)) return new Response('Not found', { status: 404 });
  const answer = (body, status = 200) => jsonResponse(body, { status, headers: { 'Cache-Control': 'no-store' } }, request, env);
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, { status: 405, headers: { Allow: 'GET, POST' } }, request, env);
  }
  try {
    const auth = await verifyRequest(request, env).catch(() => null);
    const guestId = await guestIdFor(request.headers.get('X-Fire-Guest'));
    const userId = auth?.userId ?? null;
    const emailVerified = auth?.user?.emailVerified === true || auth?.user?.emailVerified === 1;
    const email = emailVerified && typeof auth?.user?.email === 'string' ? auth.user.email.trim() : null;
    if (request.method === 'GET') return answer(await readYourWords(env, { userId, email, guestId }));

    const body = await request.json().catch(() => null);
    const fields = body && typeof body === 'object' && Object.hasOwn(FIELDS, body.action) ? FIELDS[body.action] : null;
    if (!fields || Object.keys(body).length !== fields.length || !fields.every((key) => Object.hasOwn(body, key))) {
      return answer({ error: 'invalid_input' }, 400);
    }
    const now = new Date().toISOString();
    if (body.action === 'claim') return answer(await claimGuestWords(env, { userId, email, guestId, postId: body.postId, now }));
    const studio = email ? await isAdminEmail(env, email.toLowerCase(), true).catch(() => false) : false;
    const { publicCode, ...result } = await addToYourWords(env, {
      userId, emailVerified, studio, guestId, to: body.to, body: body.body, idempotencyKey: body.idempotencyKey, now,
    });
    if (publicCode) {
      const letter = tellKeeperOfFire(env, { publicCode, by: userId, now });
      if (typeof waitUntil === 'function') waitUntil(letter);
    }
    return answer(result);
  } catch (error) {
    const code = clientErrorCode(error, 'your_words_failed');
    return answer({ error: code }, wordsErrorStatus(code));
  }
}
