/**
 * /api/admin/inquiries: the studio's record of every request (migration 058).
 *   GET   ?status=new|replied|closed  the newest 200, private fields included
 *   PATCH { id, status }              marks one replied or closed
 * Admin only. Nothing here is ever public.
 */
import { jsonResponse, requireAdminIdentity, requireDb } from '../_lib/admin.js';

export const INQUIRY_STATUSES = ['new', 'replied', 'closed'];

function parseJson(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

export function adminInquiry(row) {
  return {
    id: row.id,
    door: row.door,
    workId: row.work_id,
    size: row.size,
    originalId: row.original_id,
    answers: parseJson(row.answers_json, {}),
    held: parseJson(row.held_json, []),
    name: row.name,
    email: row.email,
    status: row.status,
    availabilityAtSubmit: row.availability_at_submit,
    emailed: !!row.emailed,
    createdAt: row.created_at,
  };
}

export async function onRequest({ request, env }) {
  const identity = await requireAdminIdentity(request, env);
  if (identity instanceof Response) return identity;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;

  if (request.method === 'GET') {
    const status = new URL(request.url).searchParams.get('status');
    if (status !== null && !INQUIRY_STATUSES.includes(status)) return jsonResponse({ ok: false, error: 'invalid_status' }, 400);
    try {
      const sql = `SELECT * FROM inquiries ${status ? 'WHERE status = ?1' : ''} ORDER BY created_at DESC, id DESC LIMIT 200`;
      const statement = env.DB.prepare(sql);
      const { results } = await (status ? statement.bind(status) : statement).all();
      return jsonResponse({ ok: true, inquiries: (results || []).map(adminInquiry) });
    } catch {
      return jsonResponse({ ok: false, error: 'inquiries_unavailable' }, 503);
    }
  }

  if (request.method === 'PATCH') {
    let body = null;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    const id = typeof body?.id === 'string' ? body.id : '';
    if (!/^inq_[0-9a-f]{1,32}$/.test(id)) return jsonResponse({ ok: false, error: 'invalid_id' }, 400);
    if (!INQUIRY_STATUSES.includes(body?.status)) return jsonResponse({ ok: false, error: 'invalid_status' }, 400);
    const row = await env.DB
      .prepare('UPDATE inquiries SET status = ?2 WHERE id = ?1 RETURNING *')
      .bind(id, body.status)
      .first();
    if (!row) return jsonResponse({ ok: false, error: 'not_found' }, 404);
    return jsonResponse({ ok: true, inquiry: adminInquiry(row) });
  }

  return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);
}
