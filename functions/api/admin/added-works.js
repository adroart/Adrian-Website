/**
 * /api/admin/added-works: the works Adrian adds in Studio (/admin/new-work).
 *
 *   GET              every added work, drafts too
 *   POST { work, shown }   keep a work, and say whether the site shows it
 *   DELETE ?id=      throw away a draft; a work on the site is taken off first
 *
 * Admin only. This changes what visitors see, never the registry: registering
 * a piece still goes through its own screens and its own unlock.
 */
import { jsonResponse, requireAdmin } from '../_lib/admin.js';
import { withIndexErrors } from '../_lib/r2JsonIndex.js';
import { photoComplete, readAddedWorks, updateAddedWorks } from '../_lib/addedWorks.js';
import { latestCatalogSnapshot } from '../_lib/catalogSnapshot.js';
import { FULL_ARCHIVE } from '../../../data/mockData.ts';
import { cleanAddedWork, isCompiled, missingToShow } from '../../../utils/addedWorks.ts';
import { slugifyTitle } from '../../../utils/pieceSlug.ts';

const refuse = (error, status = 400) => jsonResponse({ ok: false, error }, status);

/** The name a number already has in the registry, or null. */
async function namedInRegistry(env, id) {
  if (!env.DB) return null;
  try {
    const snapshot = await latestCatalogSnapshot(env, id);
    if (snapshot?.metadata?.title) return snapshot.metadata.title;
  } catch { /* no record taken yet: the draft may still name it */ }
  try {
    const row = await env.DB.prepare('SELECT title FROM registry_artworks WHERE id = ?1').bind(id).first();
    return row?.title ?? null;
  } catch (error) {
    if (/no such table/i.test(String(error?.message))) return null;
    throw error;
  }
}

/** Why this work cannot have this number or this name, or null. */
function taken(work, entries) {
  const slug = slugifyTitle(work.title);
  const others = [...FULL_ARCHIVE.filter((art) => isCompiled(FULL_ARCHIVE, art)), ...entries.filter((entry) => entry.id !== work.id)];
  if (others.some((other) => other.id === work.id)) return 'number_taken';
  if (others.some((other) => slugifyTitle(other.title) === slug)) return 'name_taken';
  return null;
}

async function handleGet({ request, env }) {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  return jsonResponse({ ok: true, works: await readAddedWorks(env) });
}

async function handlePost({ request, env }) {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  let body;
  try { body = await request.json(); } catch { return refuse('invalid_json'); }
  const checked = cleanAddedWork(body?.work);
  if (checked.error) return refuse(checked.error);
  const work = checked.value;
  const shown = body.shown === true;
  if (shown) {
    const [missing] = missingToShow(work);
    if (missing) return refuse(`${missing}_needed`);
    const whole = await Promise.all(work.photos.map((photo) => photoComplete(env, photo.id)));
    if (whole.includes(false)) return refuse('photo_incomplete');
  }
  const named = await namedInRegistry(env, work.id);
  // The name on a registered piece's certificate is the registry's, so the page may not say another.
  if (named !== null && named !== work.title) return refuse('registry_name_differs', 409);

  const at = new Date().toISOString();
  let problem = null;
  let kept = null;
  await updateAddedWorks(env, (entries) => {
    const before = entries.find((entry) => entry.id === work.id);
    // A new work never writes over one that is there: only an edit names the version it began from.
    problem = taken(work, entries)
      ?? (before && !body.edits ? 'number_taken' : null)
      ?? (before && body.edits !== before.updatedAt ? 'changed_elsewhere' : null)
      ?? (!before && body.edits ? 'changed_elsewhere' : null);
    if (problem) return entries;
    kept = { ...work, shown, createdAt: before?.createdAt ?? at, updatedAt: at };
    return before ? entries.map((entry) => (entry === before ? kept : entry)) : [...entries, kept];
  });
  return problem ? refuse(problem, 409) : jsonResponse({ ok: true, work: kept });
}

async function handleDelete({ request, env }) {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  const id = new URL(request.url).searchParams.get('id');
  let problem = 'not_found';
  await updateAddedWorks(env, (entries) => {
    const work = entries.find((entry) => entry.id === id);
    problem = !work ? 'not_found' : work.shown ? 'still_shown' : null;
    return problem ? entries : entries.filter((entry) => entry !== work);
  });
  return problem ? refuse(problem, problem === 'not_found' ? 404 : 409) : jsonResponse({ ok: true });
}

export const onRequestGet = withIndexErrors(handleGet);
export const onRequestPost = withIndexErrors(handlePost);
export const onRequestDelete = withIndexErrors(handleDelete);
