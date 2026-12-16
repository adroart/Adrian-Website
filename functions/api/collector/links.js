/**
 * The signed in person's own links ("Your links", components/collector/copy.ts).
 *
 * GET  /api/collector/links
 * POST /api/collector/links  { links: [{ url, kind? }], shareLinks, about?, openTo?, tag? }
 *
 * The rules live in functions/api/_lib/collectorLinks.js.
 */
import { requireUser, jsonResponse } from '../_lib/auth.js';
import { legacyEnabled, notFound } from '../_lib/keeper.js';
import { clientErrorCode } from '../_lib/clientError.js';
import { getCollectorLinks, setCollectorLinks } from '../_lib/collectorLinks.js';
import { isV2Request } from '../../gallery.js';

export function linksErrorStatus(code) {
  if (code === 'tag_taken') return 409;
  if (code === 'db_not_configured' || code === 'links_unavailable'
    || code === 'atomic_write_unavailable') return 503;
  return 400;
}

export async function onRequest({ request, env }) {
  // Who you are is also how you sign a piece's wall, which lives on version 2.
  if (!legacyEnabled() && !isV2Request(request, env)) return notFound();
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse(
      { error: 'method_not_allowed' },
      { status: 405, headers: { Allow: 'GET, POST' } },
      request,
      env,
    );
  }
  const auth = await requireUser(request, env);
  if (auth instanceof Response) return auth;
  if (!env.DB) return jsonResponse({ error: 'db_not_configured' }, { status: 503 }, request, env);
  try {
    if (request.method === 'GET') {
      return jsonResponse(await getCollectorLinks(env, { userId: auth.userId }), { status: 200 }, request, env);
    }
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'invalid_json' }, { status: 400 }, request, env);
    }
    const keys = body && typeof body === 'object' && !Array.isArray(body) ? Object.keys(body) : null;
    const allowed = new Set(['links', 'shareLinks', 'about', 'openTo', 'tag']);
    if (!keys || !keys.includes('links') || !keys.includes('shareLinks') || !keys.every((key) => allowed.has(key))) {
      return jsonResponse({ error: 'invalid_input' }, { status: 400 }, request, env);
    }
    const state = await setCollectorLinks(env, {
      userId: auth.userId,
      links: body.links,
      shareLinks: body.shareLinks,
      about: body.about ?? null,
      openTo: body.openTo ?? null,
      tag: body.tag ?? null,
      now: new Date().toISOString(),
    });
    return jsonResponse(state, { status: 200 }, request, env);
  } catch (error) {
    const code = clientErrorCode(error, 'links_update_failed');
    return jsonResponse({ error: code }, { status: linksErrorStatus(code) }, request, env);
  }
}
