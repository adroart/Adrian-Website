/**
 * The studio's side of the door (functions/api/_lib/caretakerDoor.js).
 * Admin with the registry unlocked only.
 *
 * GET                       the requests, newest first (?status=new|opened|set_aside)
 * GET ?photo={requestId}    the request's photograph, private, never cached
 * POST { action: 'open', requestId }           open a reconnection from it
 * POST { action: 'setAside', requestId, aside } set it aside, or bring it back
 */
import { jsonResponse, requireDb, requireRegistryUnlock } from '../_lib/admin.js';
import { createReconnectionCase } from '../_lib/artistSales.js';
import {
  listDoorRequests, openReconnectionFromDoor, readDoorPhoto, setDoorRequestAside,
} from '../_lib/caretakerDoor.js';

const ID = /^dr-[0-9a-f-]{36}$/;
const STATUSES = new Set(['new', 'opened', 'set_aside']);

function exactKeys(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).sort().join('\0') === [...keys].sort().join('\0');
}

export async function onRequest({ request, env }) {
  if (!['GET', 'POST'].includes(request.method)) {
    return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'GET, POST' });
  }
  const authorization = await requireRegistryUnlock(request, env);
  if (authorization instanceof Response) return authorization;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;
  const url = new URL(request.url);
  try {
    if (request.method === 'GET') {
      const photoId = url.searchParams.get('photo');
      if (photoId) {
        if (!ID.test(photoId)) return jsonResponse({ ok: false, error: 'invalid_request' }, 400);
        const photo = await readDoorPhoto(env, photoId);
        if (!photo) return jsonResponse({ ok: false, error: 'photo_not_found' }, 404);
        return new Response(photo.body, {
          headers: { 'Content-Type': photo.contentType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
        });
      }
      const status = url.searchParams.get('status');
      if (status && !STATUSES.has(status)) return jsonResponse({ ok: false, error: 'invalid_request' }, 400);
      return jsonResponse({ ok: true, requests: await listDoorRequests(env, { status }) });
    }
    let body;
    try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: 'invalid_json' }, 400); }
    if (body?.action === 'open' && exactKeys(body, ['action', 'requestId']) && ID.test(body.requestId)) {
      const result = await openReconnectionFromDoor(env, {
        requestId: body.requestId,
        administrator: { userId: authorization.userId, email: authorization.email },
        createCase: createReconnectionCase,
      });
      return jsonResponse({ ok: true, ...result }, result.replayed ? 200 : 201);
    }
    if (body?.action === 'setAside' && exactKeys(body, ['action', 'requestId', 'aside'])
      && ID.test(body.requestId) && typeof body.aside === 'boolean') {
      return jsonResponse({ ok: true, ...await setDoorRequestAside(env, { requestId: body.requestId, aside: body.aside }) });
    }
    return jsonResponse({ ok: false, error: 'invalid_request' }, 400);
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : '';
    if (code === 'door_request_not_found') return jsonResponse({ ok: false, error: code }, 404);
    if (code === 'door_request_opened') return jsonResponse({ ok: false, error: code }, 409);
    return jsonResponse({ ok: false, error: 'door_request_failed' }, 500);
  }
}
