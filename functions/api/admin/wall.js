/**
 * /api/admin/wall: the studio's view of every piece's wall (migration 063).
 *   GET                                   recent posts, marked ones first, and what was added later (G78)
 *   `postId` below may also be the id of an addition (wad-...): remove and restore take it on its own
 *   POST { action: 'remove', postId, reason }   take a post down, with why
 *   POST { action: 'approve', postId }          let a waiting post show
 *   POST { action: 'restore', postId }          put back words a holder took down that were not abuse
 *   POST { action: 'restore-link', postId, link }  put back a way to reach someone that was not abuse
 * Admin only.
 */
import { jsonResponse, requireAdminIdentity, requireDb } from '../_lib/admin.js';
import { clientErrorCode } from '../_lib/clientError.js';
import { legacyEnabled } from '../_lib/keeper.js';
import { refreshPieceRecord } from '../_lib/pieceRecordRefresh.js';
import { isAddedId, listAddedForStudio } from '../_lib/wordsAdded.js';
import { approveWallPost, listWallPostsForStudio, removeWallPost, restoreKeeperRemoval, restoreLink } from '../_lib/pieceWall.js';

/** An addition to a dream is in the piece's permanent record: rebuild it without the words taken down. */
async function refreshRecordOf(env, id) {
  if (!isAddedId(id)) return;
  const row = await env.DB.prepare(
    `SELECT dream.keeper_piece_id FROM words_added added JOIN collector_dreams dream ON dream.id = added.target_id
      WHERE added.id = ?1 AND added.target_kind = 'dream'`,
  ).bind(id).first();
  if (!row) return;
  await refreshPieceRecord(env, {
    keeperPieceId: row.keeper_piece_id, trigger: 'on_demand', generatedAt: new Date().toISOString(), includeLegacySections: legacyEnabled(),
  });
}

export async function onRequest({ request, env }) {
  const identity = await requireAdminIdentity(request, env);
  if (identity instanceof Response) return identity;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;
  try {
    if (request.method === 'GET') {
      return jsonResponse({ ok: true, posts: await listWallPostsForStudio(env), added: await listAddedForStudio(env) });
    }
    if (request.method !== 'POST') return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
    }
    if (body?.action === 'remove') {
      const removed = await removeWallPost(env, { postId: body.postId, reason: body.reason });
      await refreshRecordOf(env, body.postId);
      return jsonResponse({ ok: true, ...removed });
    }
    if (body?.action === 'restore') {
      return jsonResponse({ ok: true, ...(await restoreKeeperRemoval(env, { postId: body.postId })) });
    }
    if (body?.action === 'restore-link') {
      return jsonResponse({ ok: true, ...(await restoreLink(env, { postId: body.postId, link: body.link })) });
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
