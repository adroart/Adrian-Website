/**
 * /api/admin/handover   the cards and the file they open (_lib/handover.js)
 *
 *   GET          which cards are in use, or null
 *   GET  ?file   the handover file as it is now, locked, to give to the card holders
 *   POST         start using new cards: { key, keyId, count, needed }
 *
 * Behind the registry unlock, like every other export of private records.
 */
import { jsonResponse, requireRegistryUnlock } from '../_lib/admin.js';
import { handoverStatus, lockedHandover, saveHandoverKey } from '../_lib/handover.js';

const NO_STORE = { 'Cache-Control': 'no-store' };
const STATUS = { handover_key_invalid: 400, handover_not_made: 404 };

export async function onRequest({ request, env }) {
  if (!['GET', 'POST'].includes(request.method)) {
    return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405, { ...NO_STORE, Allow: 'GET, POST' });
  }
  const allowed = await requireRegistryUnlock(request, env);
  if (allowed instanceof Response) return allowed;
  try {
    if (request.method === 'POST') {
      return jsonResponse({ ok: true, cards: await saveHandoverKey(env, await request.json().catch(() => null)) }, 200, NO_STORE);
    }
    if (!new URL(request.url).searchParams.has('file')) return jsonResponse({ ok: true, cards: await handoverStatus(env) }, 200, NO_STORE);
    return new Response(await lockedHandover(env), {
      headers: {
        ...NO_STORE, 'Content-Type': 'application/octet-stream', 'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': `attachment; filename="handover-${new Date().toISOString().slice(0, 10)}.locked"`,
      },
    });
  } catch (error) {
    const code = typeof error?.code === 'string' && /^[a-z_]+$/.test(error.code) ? error.code : 'handover_failed';
    return jsonResponse({ ok: false, error: code }, STATUS[code] ?? 503, NO_STORE);
  }
}
