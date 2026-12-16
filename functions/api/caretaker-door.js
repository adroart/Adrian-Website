/**
 * POST /api/caretaker-door: the public door for pieces Adrian has lost track
 * of (functions/api/_lib/caretakerDoor.js). Multipart form: artworkId, name,
 * email, cameWhen, cameWhere, story, photo (optional), website (the honeypot).
 *
 * Every well-formed request gets the same answer, kept or not, so the door
 * never reveals whether a piece is held or by whom.
 */
import { clientIp, rateLimit } from './_lib/ratelimit.js';
import { DOOR_LIMITS, keepDoorRequest, normalizeDoorRequest, notifyStudio } from './_lib/caretakerDoor.js';

const SAME_ANSWER = { ok: true, received: true };
const MAX_BODY = DOOR_LIMITS.photoBytes + 64 * 1024;

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', ...headers },
  });
}

export async function onRequest({ request, env, waitUntil }) {
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'POST' });
  if (!env?.DB) return json({ ok: false, error: 'door_unavailable' }, 503);
  const address = clientIp(request);
  const burst = rateLimit(`caretaker-door:${address}`, { max: 6, windowMs: 10 * 60 * 1000 });
  if (!burst.allowed) return json(SAME_ANSWER, 202);

  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > MAX_BODY) return json({ ok: false, error: 'photo_too_large' }, 413);
  const type = request.headers.get('Content-Type') || '';
  if (!type.startsWith('multipart/form-data')) return json({ ok: false, error: 'invalid_request' }, 400);

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: 'invalid_request' }, 400);
  }
  const field = (name) => (typeof form.get(name) === 'string' ? form.get(name) : '');
  let normalized;
  try {
    normalized = normalizeDoorRequest({
      artworkId: field('artworkId'),
      name: field('name'),
      email: field('email'),
      cameWhen: field('cameWhen'),
      cameWhere: field('cameWhere'),
      story: field('story'),
      honeypot: field('website'),
    });
  } catch {
    return json({ ok: false, error: 'invalid_request' }, 400);
  }
  const file = form.get('photo');
  let photo = null;
  if (file && typeof file === 'object' && typeof file.arrayBuffer === 'function' && file.size > 0) {
    if (file.size > DOOR_LIMITS.photoBytes) return json({ ok: false, error: 'photo_too_large' }, 413);
    photo = new Uint8Array(await file.arrayBuffer());
  }
  try {
    const kept = await keepDoorRequest(env, normalized, { address, photo });
    if (kept.kept) {
      const note = notifyStudio(env);
      if (typeof waitUntil === 'function') waitUntil(note); else await note;
    }
  } catch (error) {
    if (error?.code === 'invalid_photo') return json({ ok: false, error: 'invalid_photo' }, 400);
    return json({ ok: false, error: 'door_unavailable' }, 503);
  }
  return json(SAME_ANSWER, 202);
}
