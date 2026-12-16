/**
 * A piece's wall (migration 063, functions/api/_lib/pieceWall.js).
 *
 * GET  /api/wall/<artworkId>[?before=<iso>]   public: the posts and their answers
 * POST /api/wall/<artworkId>                  signed in:
 *   { action: 'post', body, parentId? }        leave words, or answer a post
 *   { action: 'remove', postId }               take your own words down
 *   { action: 'flag', postId }                 mark a post for Adrian to look at
 *
 * Version 2 only: on the live site it answers 404.
 */
import { jsonResponse, verifyRequest, requireUser } from '../_lib/auth.js';
import { clientErrorCode } from '../_lib/clientError.js';
import { flagWallPost, postToWall, readWall, removeOwnWallPost } from '../_lib/pieceWall.js';
import { isV2Request } from '../../gallery.js';

const FIELDS = {
  post: { required: ['action', 'body'], optional: ['parentId'] },
  remove: { required: ['action', 'postId'], optional: [] },
  flag: { required: ['action', 'postId'], optional: [] },
};

export function wallErrorStatus(code) {
  if (code === 'wall_not_found' || code === 'post_not_found') return 404;
  if (code === 'email_not_verified') return 403;
  if (code === 'wall_slow_down') return 429;
  if (code === 'db_not_configured' || code === 'wall_unavailable') return 503;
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

export async function onRequest({ request, env, params }) {
  if (!isV2Request(request, env)) return new Response('Not found', { status: 404 });
  const artworkId = typeof params?.artworkId === 'string' ? params.artworkId : '';
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, { status: 405, headers: { Allow: 'GET, POST' } }, request, env);
  }
  try {
    if (request.method === 'GET') {
      // Reading needs no account; a signed in reader is told which posts are theirs.
      const viewer = await verifyRequest(request, env).catch(() => null);
      const wall = await readWall(env, {
        artworkId,
        viewer: viewer?.userId ?? null,
        before: new URL(request.url).searchParams.get('before'),
      });
      return jsonResponse(wall, { status: 200, headers: { 'Cache-Control': 'no-store' } }, request, env);
    }
    const auth = await requireUser(request, env);
    if (auth instanceof Response) return auth;
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'invalid_json' }, { status: 400 }, request, env);
    }
    if (!exact(body)) return jsonResponse({ error: 'invalid_input' }, { status: 400 }, request, env);
    const now = new Date().toISOString();
    let result;
    if (body.action === 'post') {
      result = await postToWall(env, {
        userId: auth.userId,
        emailVerified: auth.user?.emailVerified === true || auth.user?.emailVerified === 1,
        artworkId,
        body: body.body,
        parentId: body.parentId ?? null,
        now,
      });
    } else if (body.action === 'remove') {
      result = await removeOwnWallPost(env, { userId: auth.userId, postId: body.postId, now });
    } else {
      result = await flagWallPost(env, { userId: auth.userId, postId: body.postId, now });
    }
    return jsonResponse(result, { status: 200 }, request, env);
  } catch (error) {
    const code = clientErrorCode(error, 'wall_failed');
    return jsonResponse({ error: code }, { status: wallErrorStatus(code) }, request, env);
  }
}
