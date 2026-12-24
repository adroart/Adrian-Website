/**
 * GET /api/wall: which pieces hold a guest book with words in it, by key (a
 * public wall's work id, or a piece's public code), so the globe knows which
 * lights have one to open. Keys only: no counts, no words, nobody's name.
 *
 * Version 2 only: on the live site it answers 404.
 */
import { jsonResponse } from '../_lib/auth.js';
import { clientErrorCode } from '../_lib/clientError.js';
import { readMandalaWords } from '../_lib/mandalaWords.js';
import { isWallWork, listGuestBooks } from '../_lib/pieceWall.js';
import { isV2Request } from '../../gallery.js';
import { wallErrorStatus } from './[artworkId].js';

export async function onRequest({ request, env }) {
  if (!isV2Request(request, env)) return new Response('Not found', { status: 404 });
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'method_not_allowed' }, { status: 405, headers: { Allow: 'GET' } }, request, env);
  }
  try {
    const [own, elsewhere] = await Promise.all([listGuestBooks(env), readMandalaWords()]);
    // A piece whose words were left on Mandala Codes has a book to open too (J16).
    const books = [...new Set([...own, ...elsewhere.map((word) => word.pieceId).filter(isWallWork)])];
    return jsonResponse({ books }, { status: 200, headers: { 'Cache-Control': 'no-store' } }, request, env);
  } catch (error) {
    const code = clientErrorCode(error, 'wall_failed');
    return jsonResponse({ error: code }, { status: wallErrorStatus(code) }, request, env);
  }
}
