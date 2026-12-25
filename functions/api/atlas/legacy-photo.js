/**
 * GET /api/atlas/legacy-photo?code=AR-XXXXXXXX: the photograph a keeper of an
 * older piece chose to show with it (functions/api/_lib/legacyPieces.js).
 * The short cache is on purpose: one the studio takes down is gone in minutes.
 */
import { isPublicRegistryCode } from '../../../utils/publicRegistry.ts';
import { readLegacyPhoto } from '../_lib/legacyPieces.js';

const none = (status) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function onRequestGet({ request, env }) {
  const code = new URL(request.url).searchParams.get('code') ?? '';
  if (!isPublicRegistryCode(code)) return none(404);
  if (!env?.DB) return none(503);
  try {
    const photo = await readLegacyPhoto(env, code);
    if (!photo) return none(404);
    return new Response(photo.bytes, {
      headers: { 'Content-Type': photo.contentType, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return none(503);
  }
}
