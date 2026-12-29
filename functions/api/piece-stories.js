/**
 * GET /api/piece-stories?work=<id>: the story one work carries, or null.
 *
 * Public, and holds nothing that is not on the work's own page: a story not
 * shown yet answers as if there were none (utils/pieceStories.ts).
 */
import { cleanPieceStory, isWorkId } from '../../utils/pieceStories.ts';
import { readPieceStories } from './_lib/pieceStories.js';

const answer = (body, status, cache) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' },
});

export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('work');
  if (!isWorkId(id)) return answer({ ok: false, error: 'unknown_work' }, 400, 'no-store');
  try {
    const kept = (await readPieceStories(env)).find((one) => one?.id === id && one.shown === true);
    const checked = kept ? cleanPieceStory(kept) : null;
    return answer({ ok: true, story: checked?.value ?? null }, 200, 'public, max-age=60, stale-while-revalidate=600');
  } catch {
    return answer({ ok: false, error: 'index_storage_unavailable' }, 503, 'no-store');
  }
}
