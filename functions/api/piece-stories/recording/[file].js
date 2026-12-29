/**
 * GET /api/piece-stories/recording/<id>.m4a or .mp4: a voice or a film a piece
 * carries. In parts when asked, because Safari on Mac and iPhone will not play
 * a recording that only comes whole. The id is made once and never reused, so
 * the answer never changes.
 */
import { parseRange } from '../../../_shared/byteRange.mjs';
import { RECORDING_FILES, isRecordingId } from '../../../../utils/pieceStories.ts';
import { recordingKey } from '../../_lib/pieceStories.js';

const missing = () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });

export async function onRequest({ request, params, env }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  const [id, ext, ...rest] = String(params.file ?? '').split('.');
  const kind = Object.keys(RECORDING_FILES).find((one) => RECORDING_FILES[one].ext === ext);
  const bucket = env.ARTWORK_REGISTRY_BACKUP;
  if (rest.length || !kind || !isRecordingId(id) || !bucket) return missing();
  const key = recordingKey(kind, id);
  const file = await bucket.head(key);
  if (!file) return missing();

  const etag = `"${id}"`;
  const headers = new Headers({
    'Content-Type': RECORDING_FILES[kind].type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    ETag: etag,
  });
  const condition = request.headers.get('If-Range');
  const range = condition && condition !== etag ? null : parseRange(request.headers.get('Range'), file.size);
  if (range === 'unsatisfiable') {
    headers.set('Content-Range', `bytes */${file.size}`);
    headers.set('Cache-Control', 'no-store');
    return new Response(null, { status: 416, headers });
  }
  const length = range ? range.end - range.start + 1 : file.size;
  headers.set('Content-Length', String(length));
  if (range) headers.set('Content-Range', `bytes ${range.start}-${range.end}/${file.size}`);
  const status = range ? 206 : 200;
  if (request.method === 'HEAD') return new Response(null, { status, headers });
  const object = await bucket.get(key, range ? { range: { offset: range.start, length } } : {});
  return object ? new Response(object.body, { status, headers }) : missing();
}
