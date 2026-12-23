/**
 * GET /api/records
 *
 * The public list behind the permanent copy (docs/permanent-copy.md): every
 * real piece with its newest record hash. Anyone may read it, and with
 * GET /api/records/:publicCode anyone can keep the whole public registry.
 *
 * Closed (404) while the livingLegacy flag is off, like every keeper surface,
 * so nothing can be copied out before registration opens.
 */
import { json, legacyEnabled, notFound } from '../_lib/keeper.js';
import { gatherPermanentCopyList } from '../_lib/permanentCopy.js';
import { rateLimit } from '../_lib/ratelimit.js';

export async function onRequest({ request, env }) {
  if (!legacyEnabled()) return notFound();
  if (request.method !== 'GET') return json({ ok: false, error: 'method_not_allowed' }, 405);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (!rateLimit(`records-list:${ip}`, { max: 20, windowMs: 60_000 }).allowed) {
    return json({ ok: false, error: 'rate_limited' }, 429);
  }
  if (!env?.DB) return json({ ok: false, error: 'registry_unavailable' }, 503);
  try {
    return json({ ok: true, ...(await gatherPermanentCopyList(env)) });
  } catch {
    return json({ ok: false, error: 'registry_unavailable' }, 503);
  }
}
