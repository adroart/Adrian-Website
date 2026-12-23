/**
 * GET /Q/:code
 *
 * What a code engraved in wood opens: four characters, looked up in the
 * directory (migration 066, kept on /qr) and sent on. Capital Q because
 * capitals pack tighter in a QR, which keeps the engraving small.
 *
 * PERMANENT INFRASTRUCTURE once anything is engraved. Never change or remove
 * this address. The older /qr/:code (functions/qr/[number].js) is separate.
 */
import { SHORT_CODE, cleanDestination } from '../api/_lib/shortLinks.js';

const HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export async function onRequest({ params, request, env }) {
  const code = String(params.code || '').toUpperCase();
  if (!SHORT_CODE.test(code)) return new Response('Not found', { status: 404, headers: HEADERS });
  if (!env?.DB) return new Response('Directory unavailable', { status: 503, headers: HEADERS });
  let row;
  try {
    row = await env.DB.prepare('SELECT destination FROM short_links WHERE code = ?1').bind(code).first();
  } catch {
    return new Response('Directory unavailable', { status: 503, headers: HEADERS });
  }
  const destination = cleanDestination(row?.destination);
  if (!destination) return new Response('Not found', { status: 404, headers: HEADERS });
  return new Response(null, { status: 302, headers: { ...HEADERS, Location: new URL(destination, new URL(request.url).origin).href } });
}
