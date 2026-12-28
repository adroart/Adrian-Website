/**
 * GET /api/added-works/photo/<id>/<width>.jpg: one stored size of a photograph
 * added in Studio. The id is made once and never reused, so the answer never
 * changes. The file he uploaded is not served: a phone writes where it was
 * taken inside it.
 */
import { ADDED_PHOTO_WIDTHS, isAddedPhotoId } from '../../../../utils/addedWorks.ts';
import { photoKey } from '../../_lib/addedWorks.js';

const missing = () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });

export async function onRequestGet({ params, env }) {
  const [id, name, ...rest] = Array.isArray(params.path) ? params.path : [];
  if (rest.length || !isAddedPhotoId(id) || !ADDED_PHOTO_WIDTHS.some((w) => name === `${w}.jpg`)) return missing();
  const object = await env.ARTWORK_REGISTRY_BACKUP?.get(photoKey(id, name));
  if (!object) return missing();
  return new Response(object.body, {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
}
