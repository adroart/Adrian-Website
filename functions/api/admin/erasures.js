/**
 * /api/admin/erasures: erase what one person sent (migration 060).
 *   POST { kind: 'door_request' | 'inquiry', id, reason }
 * Admin with the registry unlocked only. Blanks the personal fields of that
 * one row and records who did it and why; see _lib/personalDataErasure.js.
 */
import { jsonResponse, requireDb, requireRegistryUnlock } from '../_lib/admin.js';
import { ERASURE_KINDS, erasePersonalData } from '../_lib/personalDataErasure.js';

const IDS = { door_request: /^dr-[0-9a-f-]{36}$/, inquiry: /^inq_[0-9a-f]{1,32}$/ };

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'POST' });
  }
  const authorization = await requireRegistryUnlock(request, env);
  if (authorization instanceof Response) return authorization;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;
  let body;
  try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: 'invalid_json' }, 400); }
  const keys = body && typeof body === 'object' && !Array.isArray(body) ? Object.keys(body).sort().join(',') : '';
  if (keys !== 'id,kind,reason' || !ERASURE_KINDS.includes(body.kind)
    || typeof body.id !== 'string' || !IDS[body.kind].test(body.id)
    || typeof body.reason !== 'string' || !body.reason.trim() || body.reason.trim().length > 500) {
    return jsonResponse({ ok: false, error: 'invalid_request' }, 400);
  }
  try {
    const result = await erasePersonalData(env, {
      kind: body.kind, id: body.id, reason: body.reason, erasedBy: authorization.userId,
    });
    return jsonResponse({ ok: true, ...result }, result.replayed ? 200 : 201);
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : '';
    if (code === 'not_found') return jsonResponse({ ok: false, error: code }, 404);
    if (code === 'erase_not_ready' || code === 'atomic_write_unavailable') return jsonResponse({ ok: false, error: code }, 503);
    if (code === 'invalid_request') return jsonResponse({ ok: false, error: code }, 400);
    return jsonResponse({ ok: false, error: 'erase_failed' }, 500);
  }
}
