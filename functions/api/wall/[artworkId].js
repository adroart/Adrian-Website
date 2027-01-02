/**
 * A piece's wall (migration 063, functions/api/_lib/pieceWall.js).
 *
 * GET  /api/wall/<artworkId>[?before=<iso>][&layer=here|anywhere]   public: the posts and their answers
 *   `layer` reads one of a work's two layers (G89): left in front of the piece, or from anywhere.
 * POST /api/wall/<artworkId>                  signed in:
 *   { action: 'post', body, parentId?, here? } leave words, or answer a post; `here` when standing with the piece
 *                                              leaving your own asks for an answer first (answer_first)
 *   { action: 'remove', postId }               take your own words down
 *   { action: 'flag', postId }                 mark a post for whoever looks after it
 * POST with no account (migration 065, Adrian 23 December 2026; on a work's page too since G89):
 *   { action: 'guest-post', body, parentId?, here?, name?, instagram?, website?, email?, fax? }   a guest leaves words, or answers
 *   { action: 'remove', postId }               a guest takes their own words down
 *   Both carry the X-Fire-Guest header: the random token the guest's device keeps.
 *   `fax` is a field no person sees; a machine that fills it is thanked and dropped.
 *   `email` is never shown: it only lets people write to them, after they say yes from their inbox (067).
 * POST with no account at all:
 *   { action: 'write', postId, from, words, name?, fax? }   pass a letter to a guest who said yes to it
 *   { action: 'letters', postId, token, allow }             that guest's own yes or no, from their inbox
 *
 * <artworkId> may be a catalogue work id (a wall Adrian placed in public) or a
 * physical piece's public code AR-XXXXXXXX (that piece's fire, migration 064).
 * Whoever looks after a piece's fire (its caretaker, or the studio while the
 * piece is still Adrian's) also has:
 *   { action: 'keep-remove', postId, abuse }   take abuse off this piece's fire (ABUSE), only from their own era
 *   { action: 'keep-remove-link', postId, link, abuse }   take down one way to reach someone, leaving the words
 *   { action: 'keep-fire', open }              open or close it to new words from guests
 *
 * Version 2 only: on the live site it answers 404.
 */
import { jsonResponse, verifyRequest, requireUser } from '../_lib/auth.js';
import { clientErrorCode } from '../_lib/clientError.js';
import { clientIp } from '../_lib/ratelimit.js';
import {
  LAYERS,
  assertAnswered,
  flagWallPost,
  guestIdFor,
  ipHashFor,
  isWallWork,
  postAsGuest,
  keeperRemoveWallPost,
  postToWall,
  readWall,
  removeOwnWallPost,
  setPieceFire,
  keeperRemoveLink,
  writeToGuest,
} from '../_lib/pieceWall.js';
import { tellStudioOfWords } from '../_lib/caretakerDoor.js';
import { tellKeeperOfFire } from '../_lib/fireLetters.js';
import { answerGuestLetters } from '../_lib/guestWays.js';
import { gatherWords, readMandalaWords } from '../_lib/mandalaWords.js';
import { isAdminEmail } from '../_lib/staff.js';
import { isV2Request } from '../../gallery.js';

const FIELDS = {
  post: { required: ['action', 'body'], optional: ['parentId', 'here'] },
  remove: { required: ['action', 'postId'], optional: [] },
  flag: { required: ['action', 'postId'], optional: [] },
  'keep-remove': { required: ['action', 'postId', 'abuse'], optional: [] },
  'keep-fire': { required: ['action', 'open'], optional: [] },
  'guest-post': { required: ['action', 'body'], optional: ['parentId', 'here', 'name', 'instagram', 'website', 'email', 'fax'] },
  'keep-remove-link': { required: ['action', 'postId', 'link', 'abuse'], optional: [] },
  write: { required: ['action', 'postId', 'from', 'words'], optional: ['name', 'fax'] },
  letters: { required: ['action', 'postId', 'token', 'allow'], optional: [] },
};

const GUEST_ACTIONS = new Set(['guest-post', 'remove']);

/** Whether the signed-in person is Adrian's studio, who looks after the pieces still his. */
async function isStudio(env, auth) {
  if (!auth?.user?.email) return false;
  return isAdminEmail(env, String(auth.user.email).trim().toLowerCase(), auth.user.emailVerified === true || auth.user.emailVerified === 1)
    .catch(() => false);
}

export function wallErrorStatus(code) {
  if (code === 'wall_not_found' || code === 'post_not_found') return 404;
  if (['email_not_verified', 'fire_closed', 'not_keeper', 'before_your_time', 'answer_first', 'letters_link_invalid', 'letters_closed'].includes(code)) return 403;
  if (code === 'wall_slow_down') return 429;
  if (code === 'db_not_configured' || code === 'wall_unavailable' || ['guests_unavailable', 'ways_unavailable', 'letters_unavailable', 'letter_failed'].includes(code)) return 503;
  return 400;
}

function exact(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const fields = Object.hasOwn(FIELDS, body.action) ? FIELDS[body.action] : null;
  if (!fields) return false;
  const keys = Object.keys(body);
  return fields.required.every((k) => keys.includes(k))
    && keys.every((k) => fields.required.includes(k) || fields.optional.includes(k));
}

/** Lets the keeper know their fire was fed, and the studio that there are new words, after the answer has gone back. */
function letterAfter(waitUntil, env, { origin, studio = false, ...input }) {
  const letter = Promise.all([tellKeeperOfFire(env, input), studio ? null : tellStudioOfWords(env, { artworkId: input.publicCode, origin })]);
  if (typeof waitUntil === 'function') waitUntil(letter);
  return letter;
}

export async function onRequest({ request, env, params, waitUntil }) {
  if (!isV2Request(request, env)) return new Response('Not found', { status: 404 });
  const artworkId = typeof params?.artworkId === 'string' ? params.artworkId : '';
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, { status: 405, headers: { Allow: 'GET, POST' } }, request, env);
  }
  try {
    if (request.method === 'GET') {
      // Reading needs no account; a signed in reader is told which posts are theirs.
      const query = new URL(request.url).searchParams;
      const before = query.get('before');
      const layer = LAYERS.includes(query.get('layer')) ? query.get('layer') : null;
      // The words left for this piece on Mandala Codes stand in the same fire (J16), on its first page.
      const elsewhere = !before && layer !== 'here' && isWallWork(artworkId) ? readMandalaWords(artworkId) : [];
      const viewer = await verifyRequest(request, env).catch(() => null);
      const guest = viewer?.userId ? null : await guestIdFor(request.headers.get('X-Fire-Guest'));
      const wall = await readWall(env, {
        artworkId,
        viewer: viewer?.userId ?? guest,
        studio: await isStudio(env, viewer),
        before,
        layer,
      });
      return jsonResponse(gatherWords(wall, await elsewhere), { status: 200, headers: { 'Cache-Control': 'no-store' } }, request, env);
    }
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'invalid_json' }, { status: 400 }, request, env);
    }
    if (!exact(body)) return jsonResponse({ error: 'invalid_input' }, { status: 400 }, request, env);
    const now = new Date().toISOString();
    const origin = new URL(request.url).origin;
    if (body.action === 'write') {
      const result = await writeToGuest(env, {
        key: artworkId, postId: body.postId, name: body.name ?? null, from: body.from, words: body.words,
        trap: body.fax ?? '', ipHash: await ipHashFor(clientIp(request), env), origin, now,
      });
      return jsonResponse(result, { status: 200 }, request, env);
    }
    if (body.action === 'letters') {
      return jsonResponse(await answerGuestLetters(env, { postId: body.postId, token: body.token, allow: body.allow, now }), { status: 200 }, request, env);
    }
    // A guest with no account (G62): they leave words on a piece's fire, and take their own down.
    const token = request.headers.get('X-Fire-Guest');
    const here = typeof body.here === 'boolean' ? body.here : null;
    const parentId = body.parentId ?? null;
    const signedIn = await verifyRequest(request, env).catch(() => null);
    if (!signedIn?.userId && token && GUEST_ACTIONS.has(body.action)) {
      let result;
      if (body.action === 'guest-post') {
        const writerId = await guestIdFor(token);
        if (parentId === null && writerId) await assertAnswered(env, { writerId, artworkId, here });
        result = await postAsGuest(env, {
          token,
          parentId,
          here,
          name: body.name ?? null,
          instagram: body.instagram ?? null,
          website: body.website ?? null,
          email: body.email ?? null,
          trap: body.fax ?? '',
          origin,
          artworkId,
          body: body.body,
          ipHash: await ipHashFor(clientIp(request), env),
          now,
        });
        if (result.id) letterAfter(waitUntil, env, { publicCode: artworkId, now, origin });
      } else {
        const guestId = await guestIdFor(token);
        if (!guestId) return jsonResponse({ error: 'invalid_input' }, { status: 400 }, request, env);
        result = await removeOwnWallPost(env, { userId: guestId, postId: body.postId, now });
      }
      return jsonResponse(result, { status: 200 }, request, env);
    }
    if (body.action === 'guest-post') return jsonResponse({ error: 'invalid_input' }, { status: 400 }, request, env);
    const auth = await requireUser(request, env);
    if (auth instanceof Response) return auth;
    const studio = await isStudio(env, auth);
    const keeping = { userId: auth.userId, studio, key: artworkId, now };
    let result;
    if (body.action === 'post') {
      if (parentId === null) await assertAnswered(env, { writerId: auth.userId, artworkId, here, studio });
      result = await postToWall(env, {
        userId: auth.userId,
        emailVerified: auth.user?.emailVerified === true || auth.user?.emailVerified === 1,
        artworkId,
        body: body.body,
        parentId,
        here,
        studio,
        now,
      });
      letterAfter(waitUntil, env, { publicCode: artworkId, by: auth.userId, now, origin, studio });
    } else if (body.action === 'remove') {
      result = await removeOwnWallPost(env, { userId: auth.userId, postId: body.postId, now });
    } else if (body.action === 'flag') {
      result = await flagWallPost(env, { userId: auth.userId, postId: body.postId, now });
    } else if (body.action === 'keep-remove') {
      result = await keeperRemoveWallPost(env, { ...keeping, postId: body.postId, abuse: body.abuse });
    } else if (body.action === 'keep-remove-link') {
      result = await keeperRemoveLink(env, { ...keeping, postId: body.postId, link: body.link, abuse: body.abuse });
    } else {
      result = await setPieceFire(env, { ...keeping, open: body.open });
    }
    return jsonResponse(result, { status: 200 }, request, env);
  } catch (error) {
    const code = clientErrorCode(error, 'wall_failed');
    // A closed fire still names its work, so the page can show the piece (the
    // code's work is already public on its record page).
    const extra = code === 'fire_closed' && typeof error?.artworkId === 'string' ? { artworkId: error.artworkId } : {};
    return jsonResponse({ error: code, ...extra }, { status: wallErrorStatus(code) }, request, env);
  }
}
