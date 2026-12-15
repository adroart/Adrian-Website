/**
 * GET /api/originals[?artwork=UL-102]
 *
 * Public. The counted physical originals that a visitor may see: artwork, size,
 * status (available, reserved, collected) and an approved dispatch region.
 * Notes, who confirmed a count and withdrawn rows never leave the server.
 * If the table is missing or the read fails, the answer is ok:false and pages
 * fall back to "Confirm availability", never to "available".
 */
import { PUBLIC_STATUSES, publicOriginal } from './_lib/physicalOriginals.js';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function onRequestGet({ request, env }) {
  if (!env?.DB) return json({ ok: false, error: 'db_not_configured' }, 503);
  const artwork = new URL(request.url).searchParams.get('artwork');
  if (artwork !== null && !/^[A-Za-z0-9-]{1,64}$/.test(artwork)) {
    return json({ ok: false, error: 'invalid_artwork' }, 400);
  }
  const placeholders = PUBLIC_STATUSES.map((_, i) => `?${i + 1}`).join(', ');
  const sql = `SELECT id, artwork_id, size, status, dispatch_region
                 FROM physical_originals
                WHERE status IN (${placeholders})
                ${artwork ? `AND artwork_id = ?${PUBLIC_STATUSES.length + 1}` : ''}
                ORDER BY artwork_id, size, id`;
  try {
    const statement = env.DB.prepare(sql);
    const bound = artwork ? statement.bind(...PUBLIC_STATUSES, artwork) : statement.bind(...PUBLIC_STATUSES);
    const { results } = await bound.all();
    return json({ ok: true, originals: (results || []).map(publicOriginal) });
  } catch {
    return json({ ok: false, error: 'originals_unavailable' }, 503);
  }
}
