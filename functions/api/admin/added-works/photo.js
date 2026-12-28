/**
 * POST /api/admin/added-works/photo?id=<32 hex>&size=400|900|1600|2400|original
 *
 * One file of one photograph, as the request's body. Studio makes the sizes in
 * the browser, which also leaves out where a phone took it. Nothing here is
 * ever written over: a different picture gets a different id.
 */
import { jsonResponse, requireAdmin } from '../../_lib/admin.js';
import { photoKey } from '../../_lib/addedWorks.js';
import { ADDED_PHOTO_WIDTHS, isAddedPhotoId } from '../../../../utils/addedWorks.ts';

const MAX_SIZE = 6 * 1024 * 1024;
const MAX_ORIGINAL = 40 * 1024 * 1024;

const refuse = (error, status = 400) => jsonResponse({ ok: false, error }, status);

export async function onRequestPost({ request, env }) {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  const bucket = env.ARTWORK_REGISTRY_BACKUP;
  if (!bucket) return refuse('index_storage_unavailable', 503);
  const query = new URL(request.url).searchParams;
  const id = query.get('id');
  const size = query.get('size');
  const original = size === 'original';
  if (!isAddedPhotoId(id) || !(original || ADDED_PHOTO_WIDTHS.some((w) => size === String(w)))) return refuse('invalid_photo');
  const limit = original ? MAX_ORIGINAL : MAX_SIZE;
  if (Number(request.headers.get('Content-Length')) > limit) return refuse('photo_too_large', 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > limit) return refuse('photo_too_large', 413);
  // The served sizes must be what they are served as. The original is only kept, whatever a camera calls it.
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (bytes.length < 100 || (!original && !jpeg)) return refuse('invalid_photo');
  try {
    // A second send of the same file, after a dropped connection, finds it there: that is done, not a fault.
    await bucket.put(photoKey(id, original ? 'original' : `${size}.jpg`), bytes, {
      onlyIf: { etagDoesNotMatch: '*' },
      httpMetadata: { contentType: original ? 'application/octet-stream' : 'image/jpeg' },
    });
  } catch {
    return refuse('index_storage_unavailable', 503);
  }
  return jsonResponse({ ok: true });
}
