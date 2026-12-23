/**
 * GET /Q/:code
 *
 * What a code engraved in wood opens: four characters, looked up in the
 * directory (migration 066, kept on /qr) and sent on. Capital Q because
 * capitals pack tighter in a QR, which keeps the engraving small.
 *
 * PERMANENT INFRASTRUCTURE. Never change or remove this address
 * (canon/system/permanence.md). The older /qr/:code (functions/qr/[number].js)
 * is separate.
 *
 * If the database is down or has lost the row, the copy in the backup bucket
 * answers. If neither knows the code, the visitor still meets a page of ours,
 * written here in full so that it depends on nothing else in the site.
 */
import { SHORT_CODE, cleanDestination, readShortLinkCopy } from '../api/_lib/shortLinks.js';

const HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export async function onRequest({ params, request, env }) {
  const code = String(params.code || '').toUpperCase();
  if (!SHORT_CODE.test(code)) return resting(404);
  let unsure = !env?.DB;
  let found = null;
  if (env?.DB) {
    try {
      found = await env.DB.prepare('SELECT destination FROM short_links WHERE code = ?1').bind(code).first();
    } catch { unsure = true; }
  }
  let destination = cleanDestination(found?.destination);
  if (!destination) {
    try {
      destination = cleanDestination((await readShortLinkCopy(env?.ARTWORK_REGISTRY_BACKUP, code))?.destination);
    } catch { unsure = true; }
  }
  if (!destination) return resting(unsure ? 503 : 404);
  return new Response(null, { status: 302, headers: { ...HEADERS, Location: new URL(destination, new URL(request.url).origin).href } });
}

// PROPOSED wording, awaiting Adrian's yes.
function resting(status) {
  const line = status === 503
    ? 'This piece cannot be reached just now. Please try again in a little while.'
    : 'This code does not lead to a piece yet.';
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Adrian Rasmussen</title><style>
body{margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;padding:2rem;box-sizing:border-box;background:#14110e;color:#efe6d8;font:1.125rem/1.6 Georgia,serif}
a{color:inherit;display:inline-block;padding:.75rem;text-underline-offset:.3em}</style></head><body><main><p>${line}</p><p><a href="/">See Adrian Rasmussen's work</a></p></main></body></html>`, {
    status,
    headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8', ...(status === 503 ? { 'Retry-After': '60' } : {}) },
  });
}
