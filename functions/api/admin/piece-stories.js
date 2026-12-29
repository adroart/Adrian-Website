/**
 * /api/admin/piece-stories: the stories Adrian gives his pieces (/admin/piece-story).
 *
 *   GET                    every story, those not shown yet too
 *   POST { story, shown, edits }   keep one, and say whether the piece's page tells it
 *
 * Admin only. This is what visitors read and hear on the piece's page. It never
 * touches the registry: the story in a piece's permanent record is kept there,
 * by its own screen and its own unlock.
 */
import { jsonResponse, requireAdmin } from '../_lib/admin.js';
import { withIndexErrors } from '../_lib/r2JsonIndex.js';
import { readAddedWorks } from '../_lib/addedWorks.js';
import { readPieceStories, recordingKey, updatePieceStories } from '../_lib/pieceStories.js';
import { workById } from '../../../data/mockData.ts';
import { cleanPieceStory, isEmptyStory } from '../../../utils/pieceStories.ts';

const refuse = (error, status = 400) => jsonResponse({ ok: false, error }, status);

async function handleGet({ request, env }) {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  return jsonResponse({ ok: true, stories: await readPieceStories(env) });
}

async function handlePost({ request, env }) {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  let body;
  try { body = await request.json(); } catch { return refuse('invalid_json'); }
  const checked = cleanPieceStory(body?.story);
  if (checked.error) return refuse(checked.error);
  const story = checked.value;
  // A work saved for later in Studio is not in the catalogue yet, and may still be given its story.
  if (!workById(story.id) && !(await readAddedWorks(env)).some((work) => work.id === story.id)) return refuse('unknown_work', 404);
  for (const kind of ['voice', 'film']) {
    if (story[kind] && !(await env.ARTWORK_REGISTRY_BACKUP.head(recordingKey(kind, story[kind].id)))) return refuse('recording_missing');
  }
  const shown = body.shown === true && !isEmptyStory(story);

  const at = new Date().toISOString();
  let kept = null;
  await updatePieceStories(env, (entries) => {
    const before = entries.find((entry) => entry.id === story.id);
    // An edit names the version it began from, so two open windows never undo each other.
    if ((before?.updatedAt ?? null) !== (body.edits ?? null)) { kept = null; return entries; }
    kept = { ...story, shown, updatedAt: at };
    return before ? entries.map((entry) => (entry === before ? kept : entry)) : [...entries, kept];
  });
  return kept ? jsonResponse({ ok: true, story: kept }) : refuse('changed_elsewhere', 409);
}

export const onRequestGet = withIndexErrors(handleGet);
export const onRequestPost = withIndexErrors(handlePost);
