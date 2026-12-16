/**
 * The public door for pieces Adrian has lost track of (canon/why/totality.md
 * 8.3, ticket G3). "Do you live with one of these?"
 *
 * Someone who has one of his pieces, bought years ago in Santa Cruz, Bali or
 * Sacramento without a name kept, chooses the piece by its photograph and tells
 * Adrian how it came to them. The request is private to him and registers
 * nothing. In the studio he opens a reconnection from it (the existing path:
 * he writes to them, names the piece, registers that original, invites them)
 * or sets it aside.
 *
 * Rules, all from 8.3:
 * - A photograph is not proof. Adrian's yes is.
 * - The door says the same thing to everyone, so it never reveals whether a
 *   piece is held or by whom. Every well-formed request gets the same answer,
 *   whether it was kept, throttled or quietly dropped as a robot.
 * - What is sent is private to Adrian. The photograph goes to the private
 *   registry bucket, never to the public media bucket.
 */

import { findStaticArtwork } from './artworkCatalog.js';

export const DOOR_LIMITS = Object.freeze({
  name: 200,
  email: 254,
  cameWhen: 200,
  cameWhere: 200,
  story: 4000,
  photoBytes: 8 * 1024 * 1024,
  /** requests kept per sender per day; more are answered the same and not kept */
  perSenderPerDay: 5,
});

const PHOTO_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function coded(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function text(value, limit, { required = false } = {}) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed) {
    if (required) throw coded('invalid_request');
    return null;
  }
  if (trimmed.length > limit) throw coded('invalid_request');
  return trimmed;
}

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Image bytes are checked by their first bytes, not by what the browser claims. */
export function sniffImageType(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
    && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  return null;
}

/**
 * Validates what the visitor sent. Pure apart from the catalogue lookup.
 * `honeypot` is the hidden field a person never fills.
 */
export function normalizeDoorRequest(input) {
  if (!input || typeof input !== 'object') throw coded('invalid_request');
  const artworkId = text(input.artworkId, 64, { required: true });
  if (!findStaticArtwork(artworkId)) throw coded('invalid_request');
  const email = text(input.email, DOOR_LIMITS.email, { required: true })?.toLowerCase();
  if (!EMAIL.test(email)) throw coded('invalid_request');
  return {
    artworkId,
    name: text(input.name, DOOR_LIMITS.name, { required: true }),
    email,
    cameWhen: text(input.cameWhen, DOOR_LIMITS.cameWhen),
    cameWhere: text(input.cameWhere, DOOR_LIMITS.cameWhere),
    story: text(input.story, DOOR_LIMITS.story),
    robot: typeof input.honeypot === 'string' && input.honeypot.trim().length > 0,
  };
}

/** A salted hash of the sender's address: enough to slow repeats, never reversible. */
export async function senderFingerprint(env, address) {
  const salt = env?.REGISTRY_STEP_UP_SECRET || env?.CARETAKER_DOOR_SALT || 'caretaker-door';
  return sha256Hex(new TextEncoder().encode(`caretaker-door:v1:${salt}:${address || 'unknown'}`));
}

/**
 * Keeps one request. Returns { kept } but the endpoint never tells the visitor
 * which: the answer is the same either way.
 */
export async function keepDoorRequest(env, request, {
  address,
  photo = null,
  now = new Date().toISOString(),
}) {
  if (!env?.DB) throw coded('db_not_configured');
  if (request.robot) return { kept: false, reason: 'robot' };
  const fingerprint = await senderFingerprint(env, address);
  const since = new Date(Date.parse(now) - 86400000).toISOString();
  const recent = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM caretaker_door_requests
      WHERE sender_fingerprint = ?1 AND created_at > ?2`,
  ).bind(fingerprint, since).first();
  if (Number(recent?.n ?? 0) >= DOOR_LIMITS.perSenderPerDay) return { kept: false, reason: 'throttled' };

  let photoReference = null;
  let photoType = null;
  if (photo) {
    const bytes = photo instanceof Uint8Array ? photo : new Uint8Array(photo);
    if (bytes.byteLength < 1 || bytes.byteLength > DOOR_LIMITS.photoBytes) throw coded('invalid_photo');
    photoType = sniffImageType(bytes);
    if (!photoType) throw coded('invalid_photo');
    const bucket = env.ARTWORK_REGISTRY_BACKUP;
    if (bucket) {
      photoReference = `door/${await sha256Hex(bytes)}.${PHOTO_TYPES.get(photoType)}`;
      await bucket.put(photoReference, bytes, { httpMetadata: { contentType: photoType } });
    } else {
      photoType = null;
    }
  }

  const id = `dr-${crypto.randomUUID()}`;
  await env.DB.prepare(
    `INSERT INTO caretaker_door_requests
       (id, artwork_id, requester_name, requester_email, came_when, came_where, story,
        photo_reference, photo_content_type, status, sender_fingerprint, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'new', ?10, ?11, ?11)`,
  ).bind(id, request.artworkId, request.name, request.email, request.cameWhen, request.cameWhere,
    request.story, photoReference, photoType, fingerprint, now).run();
  return { kept: true, id };
}

/**
 * Where the studio's "someone wrote through the door" note goes. PLACEHOLDER:
 * Adrian has not chosen the address yet. Until he does, no note is sent and
 * requests wait quietly at /admin/door. The environment value
 * ARTIST_NOTIFY_EMAIL, when set, wins over this.
 */
export const STUDIO_NOTIFY_EMAIL_PLACEHOLDER = null;

/** A short private note to Adrian that a request came in. Names nothing about the sender. */
export async function notifyStudio(env, fetcher = fetch) {
  const to = env?.ARTIST_NOTIFY_EMAIL || STUDIO_NOTIFY_EMAIL_PLACEHOLDER;
  if (!env?.RESEND_API_KEY || !to) return false;
  try {
    const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `Adrian Rasmussen Art <${env.RESEND_FROM_EMAIL || 'noreply@adrianrasmussen.com'}>`,
        to: [to],
        subject: 'Someone wrote through the door',
        text: 'Someone who may live with one of your pieces wrote to you. Open the studio, Collector sales, The door.',
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function view(row) {
  const artwork = findStaticArtwork(row.artwork_id);
  return {
    requestId: row.id,
    artworkId: row.artwork_id,
    artworkTitle: artwork?.title ?? row.artwork_id,
    name: row.requester_name,
    email: row.requester_email,
    cameWhen: row.came_when,
    cameWhere: row.came_where,
    story: row.story,
    hasPhoto: Boolean(row.photo_reference),
    status: row.status,
    reconnectionCaseId: row.reconnection_case_id,
    createdAt: row.created_at,
  };
}

/** The studio's list, newest first. Private: admin with the registry unlocked only. */
export async function listDoorRequests(env, { status = null } = {}) {
  const { results = [] } = status
    ? await env.DB.prepare(
      'SELECT * FROM caretaker_door_requests WHERE status = ?1 ORDER BY created_at DESC, id DESC LIMIT 500',
    ).bind(status).all()
    : await env.DB.prepare(
      'SELECT * FROM caretaker_door_requests ORDER BY created_at DESC, id DESC LIMIT 500',
    ).all();
  return results.map(view);
}

export async function readDoorPhoto(env, requestId) {
  const row = await env.DB.prepare(
    'SELECT photo_reference, photo_content_type FROM caretaker_door_requests WHERE id = ?1',
  ).bind(requestId).first();
  if (!row?.photo_reference || !env.ARTWORK_REGISTRY_BACKUP) return null;
  const object = await env.ARTWORK_REGISTRY_BACKUP.get(row.photo_reference);
  if (!object) return null;
  return { body: object.body, contentType: row.photo_content_type };
}

/** What a request carries into the reconnection case's private context. */
export function reconnectionContext(request) {
  return [
    `Through the door: ${request.artworkTitle} (${request.artworkId}).`,
    request.cameWhen ? `When: ${request.cameWhen}.` : null,
    request.cameWhere ? `Where: ${request.cameWhere}.` : null,
    request.story ? `In their words: ${request.story}` : null,
    request.hasPhoto ? `Their photograph is kept with door request ${request.requestId}.` : null,
  ].filter(Boolean).join('\n').slice(0, 4000);
}

/**
 * Adrian opens a reconnection from a request: the existing studio case, with
 * the request's words as its private context. `createCase` is
 * artistSales.createReconnectionCase, passed in so this stays testable alone.
 */
export async function openReconnectionFromDoor(env, { requestId, administrator, createCase, now = new Date().toISOString() }) {
  const row = await env.DB.prepare('SELECT * FROM caretaker_door_requests WHERE id = ?1').bind(requestId).first();
  if (!row) throw coded('door_request_not_found');
  if (row.status === 'opened') return { reconnectionCaseId: row.reconnection_case_id, replayed: true };
  const request = view(row);
  const made = await createCase(env, {
    recipientEmail: request.email,
    recipientName: request.name,
    privateContext: reconnectionContext(request),
    idempotencyKey: `door:${requestId}`,
    administrator,
    createdAt: now,
  });
  await env.DB.prepare(
    `UPDATE caretaker_door_requests
        SET status = 'opened', reconnection_case_id = ?2, updated_at = ?3
      WHERE id = ?1`,
  ).bind(requestId, made.reconnectionCaseId, now).run();
  return { reconnectionCaseId: made.reconnectionCaseId, replayed: false };
}

export async function setDoorRequestAside(env, { requestId, aside, now = new Date().toISOString() }) {
  const row = await env.DB.prepare('SELECT status FROM caretaker_door_requests WHERE id = ?1').bind(requestId).first();
  if (!row) throw coded('door_request_not_found');
  if (row.status === 'opened') throw coded('door_request_opened');
  await env.DB.prepare(
    'UPDATE caretaker_door_requests SET status = ?2, updated_at = ?3 WHERE id = ?1',
  ).bind(requestId, aside ? 'set_aside' : 'new', now).run();
  return { status: aside ? 'set_aside' : 'new' };
}
