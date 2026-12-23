/**
 * The directory of short links (migration 066), for the private /qr page.
 *
 *   POST  { destination, label, code? } → a new link; a code is chosen when none is given
 *   PATCH { code, destination, label }  → the same code, led somewhere else
 *
 * There is no delete: the code may already be in the wood. Listing is part of
 * GET /api/admin/qr-index.
 */
import { jsonResponse, requireAdmin, requireDb } from '../_lib/admin.js';
import { SHORT_CODE, cleanDestination, randomShortCode } from '../_lib/shortLinks.js';

export async function onRequest({ request, env }) {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;
  if (request.method !== 'POST' && request.method !== 'PATCH') return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);

  let body;
  try { body = await request.json(); } catch { body = null; }
  const destination = cleanDestination(body?.destination);
  const label = typeof body?.label === 'string' ? body.label.trim() : '';
  const asked = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (!destination) return jsonResponse({ ok: false, error: 'invalid_destination' }, 400);
  if (!label || label.length > 120) return jsonResponse({ ok: false, error: 'invalid_label' }, 400);
  if ((asked || request.method === 'PATCH') && !SHORT_CODE.test(asked)) return jsonResponse({ ok: false, error: 'invalid_code' }, 400);
  const now = new Date().toISOString();

  try {
    if (request.method === 'PATCH') {
      const result = await env.DB.prepare('UPDATE short_links SET destination = ?1, label = ?2, updated_at = ?3 WHERE code = ?4')
        .bind(destination, label, now, asked).run();
      if (!result.meta?.changes) return jsonResponse({ ok: false, error: 'not_found' }, 404);
      return jsonResponse({ ok: true, link: { code: asked, destination, label } });
    }
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const code = asked || randomShortCode();
      const taken = await env.DB.prepare('SELECT 1 AS taken FROM short_links WHERE code = ?1').bind(code).first();
      if (taken && asked) return jsonResponse({ ok: false, error: 'code_taken' }, 409);
      if (taken) continue;
      await env.DB.prepare('INSERT INTO short_links (code, destination, label, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?4)')
        .bind(code, destination, label, now).run();
      return jsonResponse({ ok: true, link: { code, destination, label } }, 201);
    }
    return jsonResponse({ ok: false, error: 'try_again' }, 503);
  } catch {
    return jsonResponse({ ok: false, error: 'short_links_unavailable' }, 503);
  }
}
