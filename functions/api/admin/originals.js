/**
 * /api/admin/originals: Adrian's stock record (migration 053).
 *   GET    list every row, private fields included
 *   POST   { artworkId, size, status, dispatchRegion?, note? } adds one counted object
 *   PATCH  { id, status?, dispatchRegion?, note? } updates one and re-confirms it
 */
import { jsonResponse, requireAdminIdentity, requireDb } from '../_lib/admin.js';
import { adminOriginal, newOriginalId, normalizeOriginalInput } from '../_lib/physicalOriginals.js';

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function onRequest({ request, env }) {
  const identity = await requireAdminIdentity(request, env);
  if (identity instanceof Response) return identity;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;
  const who = identity?.email || '';

  if (request.method === 'GET') {
    const { results } = await env.DB
      .prepare('SELECT * FROM physical_originals ORDER BY artwork_id, size, created_at')
      .all();
    return jsonResponse({ ok: true, originals: (results || []).map(adminOriginal) });
  }

  if (request.method === 'POST') {
    const { value, error } = normalizeOriginalInput(await readJson(request));
    if (error) return jsonResponse({ ok: false, error }, 400);
    const row = await env.DB
      .prepare(
        `INSERT INTO physical_originals (id, artwork_id, size, status, dispatch_region, note, confirmed_by)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         RETURNING *`,
      )
      .bind(newOriginalId(), value.artworkId, value.size, value.status, value.dispatchRegion, value.note, who)
      .first();
    return jsonResponse({ ok: true, original: adminOriginal(row) }, 201);
  }

  if (request.method === 'PATCH') {
    const body = await readJson(request);
    const id = typeof body?.id === 'string' ? body.id : '';
    if (!/^po_[0-9a-f]{18}$/.test(id)) return jsonResponse({ ok: false, error: 'invalid_id' }, 400);
    const { value, error } = normalizeOriginalInput(body, { partial: true });
    if (error) return jsonResponse({ ok: false, error }, 400);
    if (value.artworkId !== undefined) return jsonResponse({ ok: false, error: 'artwork_is_fixed' }, 400);
    const row = await env.DB
      .prepare(
        `UPDATE physical_originals
            SET status = COALESCE(?2, status),
                dispatch_region = CASE WHEN ?3 = 1 THEN ?4 ELSE dispatch_region END,
                note = COALESCE(?5, note),
                confirmed_at = unixepoch(), confirmed_by = ?6, updated_at = unixepoch()
          WHERE id = ?1
          RETURNING *`,
      )
      .bind(
        id,
        value.status ?? null,
        value.dispatchRegion !== undefined ? 1 : 0,
        value.dispatchRegion ?? null,
        value.note ?? null,
        who,
      )
      .first();
    if (!row) return jsonResponse({ ok: false, error: 'not_found' }, 404);
    return jsonResponse({ ok: true, original: adminOriginal(row) });
  }

  return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);
}
