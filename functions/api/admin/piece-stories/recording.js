/**
 * POST /api/admin/piece-stories/recording?id=<32 hex>&kind=voice|film
 *
 * One recording, sent in parts, because one request may not carry a whole film
 * and a function may not hold one in memory:
 *
 *   &step=begin                      -> { upload }
 *   &step=part&upload=&part=1..      the part as the body -> { etag }
 *   &step=finish&upload=             { parts: [{ partNumber, etag }] }
 *
 * Nothing here is ever written over: a different recording gets a different id.
 */
import { jsonResponse, requireAdmin } from '../../_lib/admin.js';
import { recordingKey } from '../../_lib/pieceStories.js';
import {
  RECORDING_FILES, RECORDING_MAX_BYTES, RECORDING_PART_BYTES, beginsAsRecording, isRecordingId, isRecordingKind,
} from '../../../../utils/pieceStories.ts';

const MOST_PARTS = Math.ceil(RECORDING_MAX_BYTES / RECORDING_PART_BYTES);
const refuse = (error, status = 400) => jsonResponse({ ok: false, error }, status);

export async function onRequestPost({ request, env }) {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  const bucket = env.ARTWORK_REGISTRY_BACKUP;
  if (!bucket) return refuse('index_storage_unavailable', 503);
  const query = new URL(request.url).searchParams;
  const id = query.get('id');
  const kind = query.get('kind');
  const step = query.get('step');
  const uploadId = query.get('upload');
  if (!isRecordingId(id) || !isRecordingKind(kind)) return refuse('invalid_recording');
  const key = recordingKey(kind, id);
  try {
    if (step === 'begin') {
      if (await bucket.head(key)) return refuse('invalid_recording', 409);
      const upload = await bucket.createMultipartUpload(key, { httpMetadata: { contentType: RECORDING_FILES[kind].type } });
      return jsonResponse({ ok: true, upload: upload.uploadId });
    }
    if (!uploadId) return refuse('invalid_recording');
    const upload = bucket.resumeMultipartUpload(key, uploadId);

    if (step === 'part') {
      const number = Number(query.get('part'));
      if (!Number.isInteger(number) || number < 1 || number > MOST_PARTS) return refuse('recording_too_large', 413);
      if (Number(request.headers.get('Content-Length')) > RECORDING_PART_BYTES) return refuse('invalid_recording', 413);
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (!bytes.length || bytes.length > RECORDING_PART_BYTES) return refuse('invalid_recording');
      if (number === 1 && !beginsAsRecording(bytes)) {
        await upload.abort();
        return refuse('not_a_recording');
      }
      const { etag } = await upload.uploadPart(number, bytes);
      return jsonResponse({ ok: true, etag });
    }

    if (step === 'finish') {
      const body = await request.json().catch(() => null);
      const parts = Array.isArray(body?.parts) ? body.parts.map((part) => ({ partNumber: Number(part?.partNumber), etag: String(part?.etag ?? '') })) : [];
      if (!parts.length || parts.length > MOST_PARTS || parts.some((part, i) => part.partNumber !== i + 1 || !part.etag)) return refuse('invalid_recording');
      if (await bucket.head(key)) return refuse('invalid_recording', 409);
      await upload.complete(parts);
      return jsonResponse({ ok: true });
    }
  } catch {
    return refuse('recording_not_sent', 503);
  }
  return refuse('invalid_recording');
}
