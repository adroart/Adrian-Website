/**
 * The take-apart's packed 3D model, served only to this site's own pages
 * (backlog 2C.6, "lock it down so people don't just download it").
 *
 * A Pages Function on a path runs before the static file at the same path, so
 * the .bin under public/v2/model is never handed out bare. It is returned only
 * to a same-origin fetch that sends X-Layer-Model: 1. A custom header from
 * another site needs a CORS preflight, which this route never grants, and
 * typing the address into a browser sends no such header. Never cached by
 * shared caches, never indexed.
 *
 * The photo skins (scripts/v2/build-photo-skin.py, <hash>-skin-N.webp) go
 * through the same door.
 *
 * Honest limit: a visitor's own browser can always read what it draws. What
 * this stops is the plain download of a file, and the file itself is a
 * simplified display mesh, not a cut file.
 */
export function allowModelRequest(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  if (request.headers.get('X-Layer-Model') !== '1') return false;
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin') return false;
  const origin = request.headers.get('Origin');
  const referer = request.headers.get('Referer');
  const self = new URL(request.url).origin;
  if (origin && origin !== self) return false;
  if (referer) {
    try {
      if (new URL(referer).origin !== self) return false;
    } catch {
      return false;
    }
  }
  return true;
}

export async function onRequest({ request, env, params }) {
  const name = String(params.name || '');
  const skin = /^[0-9a-f]{16}-skin-[1-9]\.webp$/.test(name);
  if (!(skin || /^[0-9a-f]{16}\.bin$/.test(name)) || !allowModelRequest(request)) {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  }
  const asset = await env.ASSETS.fetch(new Request(new URL(`/v2/model/${name}`, request.url), { method: request.method }));
  if (!asset.ok) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const headers = new Headers(asset.headers);
  headers.set('Content-Type', skin ? 'image/webp' : 'application/octet-stream');
  headers.set('Content-Disposition', 'inline');
  headers.set('Cache-Control', 'private, max-age=86400');
  headers.set('X-Robots-Tag', 'noindex');
  headers.set('Vary', 'X-Layer-Model, Sec-Fetch-Site');
  headers.delete('Access-Control-Allow-Origin');
  return new Response(asset.body, { status: 200, headers });
}
