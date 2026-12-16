/**
 * GET /api/atlas/dreams                    the dreams wall, newest first
 * GET /api/atlas/dreams?before=<iso>       the next page
 * GET /api/atlas/dreams?code=AR-XXXXXXXX   one opened piece: its dream and
 *                                          every answer that shines from it
 *
 * Public and read only, like /api/atlas beside it: words with no name, the
 * piece they live in, and a city only where its caretaker placed it. See
 * functions/api/_lib/dreamsWall.js for exactly what is and is not carried.
 */
import { buildDreamsWall, readPieceShine } from '../_lib/dreamsWall.js';
import { isPublicRegistryCode } from '../../../utils/publicRegistry.ts';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      // Short and shared: a newly shining dream reaches the wall within a minute.
      'Cache-Control': status === 200 ? 'public, max-age=60' : 'no-store',
    },
  });
}

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return json({ ok: false, error: 'method_not_allowed' }, 405);
  if (!env?.DB) return json({ ok: false, error: 'dreams_unavailable' }, 503);
  const url = new URL(request.url);
  try {
    if (url.searchParams.has('code')) {
      const code = url.searchParams.get('code');
      if (!isPublicRegistryCode(code)) return json({ ok: true, piece: null });
      return json({ ok: true, piece: await readPieceShine(env, { publicCode: code }) });
    }
    const wall = await buildDreamsWall(env, {
      before: url.searchParams.get('before'),
      limit: url.searchParams.get('limit') ?? undefined,
    });
    return json({ ok: true, ...wall });
  } catch {
    return json({ ok: false, error: 'dreams_unavailable' }, 503);
  }
}
