/**
 * /api/admin/wall: the studio's view of every piece's wall (migration 063).
 *   GET                                   recent posts, marked ones first
 *   POST { action: 'remove', postId, reason }   take a post down, with why
 *   POST { action: 'approve', postId }          let a waiting post show
 * Admin only.
 */
import { jsonResponse, requireAdminIdentity, requireDb } from '../_lib/admin.js';
import { clientErrorCode } from '../_lib/clientError.js';
import { approveWallPost, listWallPostsForStudio, removeWallPost } from '../_lib/pieceWall.js';

export async function onRequest({ request, env }) {
  const identity = await requireAdminIdentity(request, env);
  if (identity instanceof Response) return identity;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;
  try {
    if (request.method === 'GET') {
      return jsonResponse({ ok: true, posts: await listWallPostsForStudio(env) });
    }
    if (request.method !== 'POST') return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
    }
    if (body?.action === 'remove') {
      return jsonResponse({ ok: true, ...(await removeWallPost(env, { postId: body.postId, reason: body.reason })) });
    }
    if (body?.action === 'approve') {
      return jsonResponse({ ok: true, ...(await approveWallPost(env, { postId: body.postId })) });
    }
    return jsonResponse({ ok: false, error: 'invalid_input' }, 400);
  } catch (error) {
    const code = clientErrorCode(error, 'wall_failed');
    const status = code === 'post_not_found' ? 404 : code === 'wall_unavailable' ? 503 : 400;
    return jsonResponse({ ok: false, error: code }, status);
  }
}
