/**
 * The studio's side of the door (functions/api/_lib/caretakerDoor.js).
 * Admin with the registry unlocked only.
 *
 * GET                       the requests, newest first (?status=new|opened|set_aside)
 * GET ?photo={requestId}    the request's photograph, private, never cached
 * POST { action: 'open', requestId }           open a reconnection from it
 * POST { action: 'setAside', requestId, aside } set it aside, or bring it back
 * POST { action: 'welcome', requestId, artwork } Adrian's yes: registers the
 *      original, invites their email and sends the letter. `artwork` is
 *      { artworkId } for a catalogue work, or { newArtwork: { id, title, series? } }
 *      for a piece outside it; optional edition, unique by default.
 * POST { action: 'inviteAgain', requestId }     the letter did not go: a new
 *      invitation in place of the old one, and the letter again
 * POST { action: 'takeDown', requestId, removed } what they chose to show on the
 *      grid, taken off or put back (canon/rulings.md G83)
 * GET ?suggestId=1          the next free PC-### id for a new piece
 */
import { jsonResponse, requireDb, requireRegistryUnlock } from '../_lib/admin.js';
import { createReconnectionCase } from '../_lib/artistSales.js';
import { registerArtworkWithRecord } from '../_lib/artworkRegistration.js';
import { createArtworkInvitation, revokeArtworkInvitation } from '../_lib/artworkInvitations.js';
import { invitationLinkFor, sendInvitationLetter } from '../_lib/invitationLetter.js';
import {
  inviteFromDoorAgain, listDoorRequests, openReconnectionFromDoor, readDoorPhoto, readDoorShown, setDoorRequestAside, setDoorShownRemoved,
  suggestDoorArtworkId, welcomeDoorRequest,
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
      if (url.searchParams.get('suggestId')) {
        return jsonResponse({ ok: true, artworkId: await suggestDoorArtworkId(env) });
      }
      const photoId = url.searchParams.get('photo');
      if (photoId) {
        if (!ID.test(photoId)) return jsonResponse({ ok: false, error: 'invalid_request' }, 400);
        const index = Number(url.searchParams.get('index') ?? 0);
        if (!Number.isInteger(index) || index < 0 || index > 3) return jsonResponse({ ok: false, error: 'invalid_request' }, 400);
        const photo = await readDoorPhoto(env, photoId, index);
        if (!photo) return jsonResponse({ ok: false, error: 'photo_not_found' }, 404);
        return new Response(photo.body, {
          headers: { 'Content-Type': photo.contentType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
        });
      }
      const status = url.searchParams.get('status');
      if (status && !STATUSES.has(status)) return jsonResponse({ ok: false, error: 'invalid_request' }, 400);
      const [requests, shown] = await Promise.all([listDoorRequests(env, { status }), readDoorShown(env)]);
      return jsonResponse({ ok: true, requests: requests.map((r) => ({ ...r, shown: shown.get(r.requestId) ?? null })) });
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
    if (body?.action === 'takeDown' && exactKeys(body, ['action', 'requestId', 'removed'])
      && ID.test(body.requestId) && typeof body.removed === 'boolean') {
      return jsonResponse({ ok: true, ...await setDoorShownRemoved(env, { requestId: body.requestId, removed: body.removed, userId: authorization.userId }) });
    }
    if (body?.action === 'welcome' && exactKeys(body, ['action', 'requestId', 'artwork']) && ID.test(body.requestId)) {
      const result = await welcomeDoorRequest(env, {
        requestId: body.requestId,
        artwork: body.artwork,
        authorization: {
          userId: authorization.userId,
          email: authorization.email,
          registryUnlockExpiresAt: authorization.registryUnlockExpiresAt,
        },
        register: registerArtworkWithRecord,
        invite: createArtworkInvitation,
        sendLetter: (letterEnv, args) => sendInvitationLetter(letterEnv, { ...args, requestOrigin: url.origin }),
      });
      const link = result.token && result.invitationId
        ? await invitationLinkFor(env, result.invitationId, result.token, url.origin).catch(() => null)
        : null;
      const { token: _secret, ...rest } = result;
      return jsonResponse({ ok: true, ...rest, link }, result.replayed ? 200 : 201);
    }
    if (body?.action === 'inviteAgain' && exactKeys(body, ['action', 'requestId']) && ID.test(body.requestId)) {
      const { token, ...rest } = await inviteFromDoorAgain(env, {
        requestId: body.requestId,
        authorization: { userId: authorization.userId },
        invite: createArtworkInvitation,
        revoke: revokeArtworkInvitation,
        sendLetter: (letterEnv, args) => sendInvitationLetter(letterEnv, { ...args, requestOrigin: url.origin }),
      });
      const link = await invitationLinkFor(env, rest.invitationId, token, url.origin).catch(() => null);
      return jsonResponse({ ok: true, ...rest, link }, 201);
    }
    return jsonResponse({ ok: false, error: 'invalid_request' }, 400);
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : '';
    if (code === 'door_request_not_found') return jsonResponse({ ok: false, error: code }, 404);
    if (code === 'door_request_opened') return jsonResponse({ ok: false, error: code }, 409);
    // The registration and invitation errors are the studio's own words already.
    if (code) return jsonResponse({ ok: false, error: code }, 409);
    return jsonResponse({ ok: false, error: 'door_request_failed' }, 500);
  }
}
