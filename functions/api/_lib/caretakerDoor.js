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
import { mayWriteTo } from './signInLimits.js';
import { markLegacy } from './legacyPieces.js';
import { ERASED_EMAIL } from './personalDataErasure.js';

/** A piece outside the catalogue: most past caretakers' pieces (Adrian, 16 December). */
export const UNKNOWN_ARTWORK = 'unknown';

export const DOOR_LIMITS = Object.freeze({
  name: 200,
  pieceTitle: 200,
  pieceSize: 200,
  livesCity: 200,
  photos: 4,
  email: 254,
  cameWhen: 200,
  cameWhere: 200,
  story: 4000,
  photoBytes: 8 * 1024 * 1024,
  /** requests kept per sender per day; more are answered the same and not kept */
  perSenderPerDay: 5,
  /** requests kept per day from everyone together: a flood from many addresses
      cannot fill the private bucket (up to four 8 MB photographs each) */
  perDayAll: 150,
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
  // Most pieces that come through the door are not in the catalogue at all.
  const named = text(input.artworkId, 64);
  const artworkId = named && named !== UNKNOWN_ARTWORK ? named : UNKNOWN_ARTWORK;
  if (artworkId !== UNKNOWN_ARTWORK && !findStaticArtwork(artworkId)) throw coded('invalid_request');
  const email = text(input.email, DOOR_LIMITS.email, { required: true })?.toLowerCase();
  if (!EMAIL.test(email)) throw coded('invalid_request');
  return {
    artworkId,
    pieceTitle: text(input.pieceTitle, DOOR_LIMITS.pieceTitle),
    pieceSize: text(input.pieceSize, DOOR_LIMITS.pieceSize),
    livesCity: text(input.livesCity, DOOR_LIMITS.livesCity),
    name: text(input.name, DOOR_LIMITS.name, { required: true }),
    email,
    cameWhen: text(input.cameWhen, DOOR_LIMITS.cameWhen),
    cameWhere: text(input.cameWhere, DOOR_LIMITS.cameWhere),
    story: text(input.story, DOOR_LIMITS.story),
    // Their choice to show the photograph, when and where, and the story on the grid (G83). Off unless they said yes.
    show: input.show === true,
    robot: typeof input.honeypot === 'string' && input.honeypot.trim().length > 0,
  };
}

/** A salted hash of the sender's address: enough to slow repeats, never reversible. */
export async function senderFingerprint(env, address) {
  const salt = env?.REGISTRY_STEP_UP_SECRET || env?.CARETAKER_DOOR_SALT;
  // Without a secret the hash could be turned back into an address, so nothing is kept.
  if (!salt) throw coded('door_not_ready');
  return sha256Hex(new TextEncoder().encode(`caretaker-door:v1:${salt}:${address || 'unknown'}`));
}

/**
 * Keeps one request. Returns { kept } but the endpoint never tells the visitor
 * which: the answer is the same either way.
 */
export async function keepDoorRequest(env, request, {
  address,
  photo = null,
  photos = null,
  now = new Date().toISOString(),
}) {
  const all = (photos ?? (photo ? [photo] : [])).slice(0, DOOR_LIMITS.photos);
  if (!env?.DB) throw coded('db_not_configured');
  if (request.robot) return { kept: false, reason: 'robot' };
  const fingerprint = await senderFingerprint(env, address);
  const since = new Date(Date.parse(now) - 86400000).toISOString();
  const recent = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM caretaker_door_requests
      WHERE sender_fingerprint = ?1 AND created_at > ?2`,
  ).bind(fingerprint, since).first();
  if (Number(recent?.n ?? 0) >= DOOR_LIMITS.perSenderPerDay) return { kept: false, reason: 'throttled' };
  const everyone = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM caretaker_door_requests WHERE created_at > ?1',
  ).bind(since).first();
  if (Number(everyone?.n ?? 0) >= DOOR_LIMITS.perDayAll) return { kept: false, reason: 'throttled' };

  // Every photograph is checked by its bytes first, then kept in the private bucket.
  const checked = all.map((photoBytes) => {
    const bytes = photoBytes instanceof Uint8Array ? photoBytes : new Uint8Array(photoBytes);
    if (bytes.byteLength < 1 || bytes.byteLength > DOOR_LIMITS.photoBytes) throw coded('invalid_photo');
    const type = sniffImageType(bytes);
    if (!type) throw coded('invalid_photo');
    return { bytes, type };
  });
  const kept = [];
  const bucket = env.ARTWORK_REGISTRY_BACKUP;
  // Never say it was received while losing their photographs.
  if (checked.length && !bucket) throw coded('door_not_ready');
  for (const { bytes, type } of checked) {
    const reference = `door/${await sha256Hex(bytes)}.${PHOTO_TYPES.get(type)}`;
    await bucket.put(reference, bytes, { httpMetadata: { contentType: type } });
    kept.push({ reference, type });
  }
  const photoReference = kept[0]?.reference ?? null;
  const photoType = kept[0]?.type ?? null;

  const id = `dr-${crypto.randomUUID()}`;
  await env.DB.prepare(
    `INSERT INTO caretaker_door_requests
       (id, artwork_id, requester_name, requester_email, came_when, came_where, story,
        photo_reference, photo_content_type, status, sender_fingerprint, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'new', ?10, ?11, ?11)`,
  ).bind(id, request.artworkId, request.name, request.email, request.cameWhen, request.cameWhere,
    request.story, photoReference, photoType, fingerprint, now).run();
  if (request.pieceTitle || request.pieceSize || request.livesCity || kept.length > 1) {
    try {
      await env.DB.prepare(
        `INSERT INTO caretaker_door_request_details
           (request_id, piece_title, piece_size, lives_city, extra_photo_refs, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
      ).bind(id, request.pieceTitle ?? null, request.pieceSize ?? null, request.livesCity ?? null,
        JSON.stringify(kept.slice(1).map((k) => k.reference)), now).run();
    } catch (error) {
      // Before migration 059 the details table is absent: keep the request, fold the details into its story.
      if (!/no such table/i.test(String(error?.message))) throw error;
    }
  }
  if (request.show) {
    try {
      await env.DB.prepare('INSERT OR IGNORE INTO caretaker_door_shown (request_id, shown_at) VALUES (?1, ?2)').bind(id, now).run();
    } catch (error) {
      // Before migration 074 it stays with Adrian alone, which is the safe way round.
      if (!/no such table/i.test(String(error?.message))) throw error;
    }
  }
  return { kept: true, id };
}

/** Where short notes to the studio go: the address on every page. ARTIST_NOTIFY_EMAIL, when set, wins over it. */
const STUDIO_NOTE_TO = 'hello@adrianrasmussen.com';

async function sendStudioNote(env, { subject, text }, fetcher = fetch) {
  if (!env?.RESEND_API_KEY) return false;
  try {
    const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `Adrian Rasmussen Art <${env.RESEND_FROM_EMAIL || 'noreply@adrianrasmussen.com'}>`,
        to: [env.ARTIST_NOTIFY_EMAIL || STUDIO_NOTE_TO],
        subject,
        text,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** A short private note to Adrian that a request came in. Names nothing about the sender. */
export function notifyStudio(env, fetcher = fetch) {
  return sendStudioNote(env, {
    subject: 'Someone wrote through the door',
    text: 'Someone who may live with one of your pieces wrote to you. Open the studio, Collector sales, The door.',
  }, fetcher);
}

/** At most this many notes a day, so a flood of words is never a flood of mail. */
const WORDS_NOTES_A_DAY = 5;

/**
 * Anyone may leave words on a piece and they show at once (G89), so Adrian is
 * told, and can take abuse down. The note never carries the words or the name.
 */
export async function tellStudioOfWords(env, { artworkId, origin }, fetcher = fetch) {
  const title = findStaticArtwork(artworkId)?.title;
  if (!title) return false; // A held piece's own fire: its keeper looks after it, and is told.
  try {
    if (!env?.RESEND_API_KEY || !await mayWriteTo(env, 'words-note', 'studio', WORDS_NOTES_A_DAY)) return false;
  } catch {
    return false;
  }
  return sendStudioNote(env, {
    subject: 'Someone left words on a piece',
    text: `New words on ${title}. Read them, or take them down if they are abuse: ${origin}/admin/words\n\nYou get at most ${WORDS_NOTES_A_DAY} of these a day, so there may be more there.`,
  }, fetcher);
}

function view(row) {
  const artwork = row.artwork_id === UNKNOWN_ARTWORK ? null : findStaticArtwork(row.artwork_id);
  let extra = [];
  try { extra = JSON.parse(row.extra_photo_refs || '[]'); } catch { extra = []; }
  return {
    requestId: row.id,
    artworkId: row.artwork_id,
    inCatalogue: Boolean(artwork),
    artworkTitle: artwork?.title ?? row.piece_title ?? 'A piece not in the catalogue',
    pieceTitle: row.piece_title ?? null,
    pieceSize: row.piece_size ?? null,
    livesCity: row.lives_city ?? null,
    photoCount: (row.photo_reference ? 1 : 0) + (Array.isArray(extra) ? extra.length : 0),
    welcomed: row.welcome_keeper_piece_id
      ? {
        keeperPieceId: row.welcome_keeper_piece_id, artworkId: row.welcome_artwork_id, invitationId: row.welcome_invitation_id ?? null,
        // 'not_sent' also when no letter was ever tried: they cannot have received one.
        letter: row.welcome_letter === 'sent' ? 'sent' : 'not_sent',
      }
      : null,
    name: row.requester_name,
    email: row.requester_email,
    cameWhen: row.came_when,
    cameWhere: row.came_where,
    story: row.story,
    hasPhoto: Boolean(row.photo_reference),
    status: row.welcome_keeper_piece_id ? 'welcomed' : row.status,
    reconnectionCaseId: row.reconnection_case_id,
    createdAt: row.created_at,
  };
}

/** The studio's list, newest first. Private: admin with the registry unlocked only. */
const WITH_DETAILS = `
  SELECT request.*, details.piece_title, details.piece_size, details.lives_city, details.extra_photo_refs,
         welcome.keeper_piece_id AS welcome_keeper_piece_id, welcome.artwork_id AS welcome_artwork_id,
         welcome.invitation_id AS welcome_invitation_id, letter.delivery_status AS welcome_letter
    FROM caretaker_door_requests request
    LEFT JOIN caretaker_door_request_details details ON details.request_id = request.id
    LEFT JOIN caretaker_door_welcomes welcome ON welcome.request_id = request.id
    LEFT JOIN artwork_invitation_letters letter ON letter.invitation_id = welcome.invitation_id`;

async function readRows(env, where, binds) {
  try {
    return (await env.DB.prepare(`${WITH_DETAILS} ${where}`).bind(...binds).all()).results ?? [];
  } catch (error) {
    // Before migration 059: the requests alone.
    if (!/no such table/i.test(String(error?.message))) throw error;
    return (await env.DB.prepare(`SELECT request.* FROM caretaker_door_requests request ${where}`).bind(...binds).all()).results ?? [];
  }
}

export async function listDoorRequests(env, { status = null } = {}) {
  const rows = status
    ? await readRows(env, 'WHERE request.status = ?1 ORDER BY request.created_at DESC, request.id DESC LIMIT 500', [status])
    : await readRows(env, 'ORDER BY request.created_at DESC, request.id DESC LIMIT 500', []);
  // A welcomed request is no longer waiting, though its own row still says 'new'.
  return rows.map(view).filter((request) => !status || request.status === status);
}

/** Which requests are shown on the grid, by request id: 'shown', or 'removed' where the studio took it down. */
export async function readDoorShown(env) {
  try {
    const found = (await env.DB.prepare(
      `SELECT shown.request_id, gone.request_id AS gone FROM caretaker_door_shown shown
         LEFT JOIN caretaker_door_shown_removals gone ON gone.request_id = shown.request_id`,
    ).all()).results ?? [];
    return new Map(found.map((row) => [row.request_id, row.gone ? 'removed' : 'shown']));
  } catch (error) {
    if (!/no such table/i.test(String(error?.message))) throw error;
    return new Map();
  }
}

/** The studio takes what someone chose to show off the grid, or puts it back. Nothing is erased. */
export async function setDoorShownRemoved(env, { requestId, removed, userId, now = new Date().toISOString() }) {
  if ((await readDoorShown(env)).get(requestId) === undefined) throw coded('door_request_not_shown');
  if (removed) {
    await env.DB.prepare('INSERT OR IGNORE INTO caretaker_door_shown_removals (request_id, removed_by_user_id, removed_at) VALUES (?1, ?2, ?3)')
      .bind(requestId, userId, now).run();
  } else {
    await env.DB.prepare('DELETE FROM caretaker_door_shown_removals WHERE request_id = ?1').bind(requestId).run();
  }
  return { shown: removed ? 'removed' : 'shown' };
}

export async function readDoorRequest(env, requestId) {
  const [row] = await readRows(env, 'WHERE request.id = ?1', [requestId]);
  return row ? view(row) : null;
}

const TYPE_BY_EXTENSION = new Map([...PHOTO_TYPES].map(([type, ext]) => [ext, type]));

/** One of a request's photographs, by its place in the list (0 is the first). */
export async function readDoorPhoto(env, requestId, index = 0) {
  const [row] = await readRows(env, 'WHERE request.id = ?1', [requestId]);
  if (!row?.photo_reference || !env.ARTWORK_REGISTRY_BACKUP) return null;
  let extra = [];
  try { extra = JSON.parse(row.extra_photo_refs || '[]'); } catch { extra = []; }
  const references = [row.photo_reference, ...(Array.isArray(extra) ? extra : [])];
  const reference = references[index];
  if (typeof reference !== 'string' || !reference.startsWith('door/')) return null;
  const object = await env.ARTWORK_REGISTRY_BACKUP.get(reference);
  if (!object) return null;
  return { body: object.body, contentType: TYPE_BY_EXTENSION.get(reference.split('.').pop()) ?? 'application/octet-stream' };
}

/** What a request carries into the reconnection case's private context. */
export function reconnectionContext(request) {
  return [
    request.inCatalogue === false || request.artworkId === UNKNOWN_ARTWORK
      ? `Through the door: a piece not in the catalogue${request.pieceTitle ? `, which they call ${request.pieceTitle}` : ''}.`
      : `Through the door: ${request.artworkTitle} (${request.artworkId}).`,
    request.pieceSize ? `Size: ${request.pieceSize}.` : null,
    request.livesCity ? `It lives in: ${request.livesCity}.` : null,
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
  const request = await readDoorRequest(env, requestId);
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
  const row = await readDoorRequest(env, requestId);
  if (!row) throw coded('door_request_not_found');
  if (row.status === 'welcomed') throw coded('door_request_welcomed');
  if (row.status === 'opened') throw coded('door_request_opened');
  await env.DB.prepare(
    'UPDATE caretaker_door_requests SET status = ?2, updated_at = ?3 WHERE id = ?1',
  ).bind(requestId, aside ? 'set_aside' : 'new', now).run();
  return { status: aside ? 'set_aside' : 'new' };
}

/**
 * The next free id for a piece that comes through the door and is not in the
 * catalogue: PC-001, PC-002 ("past caretaker"). Adrian can type another.
 */
export async function suggestDoorArtworkId(env) {
  let rows = [];
  try {
    rows = (await env.DB.prepare("SELECT id FROM registry_artworks WHERE id GLOB 'PC-[0-9][0-9][0-9]'").all()).results ?? [];
  } catch { rows = []; }
  const used = new Set(rows.map((r) => r.id));
  for (let n = 1; n <= 999; n += 1) {
    const id = `PC-${String(n).padStart(3, '0')}`;
    if (!used.has(id) && !findStaticArtwork(id)) return id;
  }
  return null;
}

/**
 * Adrian's yes, in one press (Adrian, 16 December: "It will make it
 * registered"). Registers the original (a new registry artwork when it is not
 * in the catalogue, through the same registration the studio ceremony uses),
 * makes the single use invitation for their email, and sends the letter with
 * its personal link. Their acceptance of that letter, signed in with that
 * email, is what makes them its caretaker and lights it: the one ownership
 * path stays the only one.
 *
 * The three steps are passed in so this is tested alone. Each is idempotent
 * on the request's own key, so a retry after a partial failure finishes the
 * job rather than doubling it. Returns the Ownership Code once, as the studio
 * ceremony does, for Adrian to keep.
 */
export async function welcomeDoorRequest(env, {
  requestId,
  artwork,
  authorization,
  register,
  invite,
  sendLetter,
  now = new Date().toISOString(),
  invitationDays = 30,
}) {
  // Refuse before anything is registered or sent until migration 059 exists,
  // so a welcome is never half done.
  try {
    await env.DB.prepare('SELECT request_id FROM caretaker_door_welcomes LIMIT 1').first();
  } catch {
    throw coded('door_not_ready');
  }
  const request = await readDoorRequest(env, requestId);
  if (!request) throw coded('door_request_not_found');
  if (request.welcomed) return { replayed: true, ...request.welcomed };
  if (!artwork || typeof artwork !== 'object') throw coded('invalid_request');
  const selector = artwork.artworkId
    ? { artworkId: String(artwork.artworkId) }
    : { newArtwork: { id: String(artwork.newArtwork?.id ?? ''), title: String(artwork.newArtwork?.title ?? ''), ...(artwork.newArtwork?.series ? { series: String(artwork.newArtwork.series) } : {}) } };
  const registered = await register(env, {
    ...selector,
    edition: artwork.edition ?? { kind: 'unique' },
    idempotencyKey: `door-welcome:${requestId}`,
    authorization,
    registeredAt: now,
  });
  // It was theirs before the grid opened, so it counts down from zero (G82). Before they can claim it.
  await markLegacy(env, registered.keeperPieceId, 'door', now);
  let invitation;
  try {
    invitation = await invite(env, {
      keeperPieceId: registered.keeperPieceId,
      intendedRecipientEmail: request.email,
      createdBy: authorization.userId,
      expiresAt: new Date(Date.parse(now) + invitationDays * 86400000).toISOString(),
      idempotencyKey: `door-invitation:${requestId}`,
      exclusive: true,
      createdAt: now,
    });
  } catch (error) {
    // A retry after the invitation was made but before this welcome was written:
    // the secret is gone, so the letter cannot be sent again from here.
    if (error?.code !== 'invitation_already_created') throw error;
    const existing = await env.DB.prepare('SELECT id FROM artwork_invitations WHERE idempotency_key = ?1')
      .bind(`door-invitation:${requestId}`).first();
    invitation = { invitationId: existing?.id ?? null, token: null };
  }
  let letter = { deliveryStatus: 'failed' };
  if (invitation.token) {
    try {
      letter = await sendLetter(env, { invitationId: invitation.invitationId, token: invitation.token, createdBy: authorization.userId, now });
    } catch (error) {
      letter = { deliveryStatus: 'failed', error: typeof error?.code === 'string' ? error.code : 'letter_failed' };
    }
  } else {
    letter = { deliveryStatus: 'failed', error: 'invitation_secret_gone' };
  }
  await env.DB.prepare(
    `INSERT INTO caretaker_door_welcomes
       (request_id, artwork_id, keeper_piece_id, invitation_id, created_by_user_id, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
  ).bind(requestId, registered.artwork?.id ?? selector.artworkId ?? selector.newArtwork.id,
    registered.keeperPieceId, invitation.invitationId, authorization.userId, now).run();
  return {
    replayed: false,
    keeperPieceId: registered.keeperPieceId,
    publicCode: registered.publicCode,
    ownershipCode: typeof registered.ownershipCode === 'string' ? registered.ownershipCode : null,
    invitationId: invitation.invitationId,
    letter,
    token: invitation.token,
  };
}

/**
 * When the letter of a welcome did not go, its personal link is gone with it.
 * This closes that invitation, makes a new one for the same email and sends
 * the letter again. The piece stays registered as it was; nothing is doubled.
 * Refused once a letter went out, or once they accepted.
 */
export async function inviteFromDoorAgain(env, {
  requestId, authorization, invite, revoke, sendLetter, now = new Date().toISOString(), invitationDays = 30,
}) {
  const request = await readDoorRequest(env, requestId);
  if (!request) throw coded('door_request_not_found');
  if (!request.welcomed) throw coded('door_request_not_welcomed');
  if (request.email === ERASED_EMAIL) throw coded('door_request_erased');
  if (request.welcomed.letter === 'sent') throw coded('letter_already_sent');
  const { keeperPieceId, invitationId } = request.welcomed;
  if (invitationId) {
    try {
      await revoke(env, { invitationId, revokedBy: authorization.userId, revokedAt: now });
    } catch (error) {
      // Lapsed or closed by hand is what we wanted. Accepted is not ours to undo.
      if (error?.code !== 'invitation_expired' && error?.code !== 'invitation_revoked') throw error;
    }
  }
  const idempotencyKey = `door-invitation:${requestId}:${invitationId ?? 'none'}`;
  // An earlier try that made an invitation but stopped before writing it here:
  // take that one as the one to replace, so a second press always finishes.
  const lost = await env.DB.prepare('SELECT id FROM artwork_invitations WHERE idempotency_key = ?1').bind(idempotencyKey).first();
  const put = (id) => env.DB.prepare('UPDATE caretaker_door_welcomes SET invitation_id = ?2 WHERE request_id = ?1').bind(requestId, id).run();
  if (lost) {
    await put(lost.id);
    return inviteFromDoorAgain(env, { requestId, authorization, invite, revoke, sendLetter, now, invitationDays });
  }
  const invitation = await invite(env, {
    keeperPieceId,
    intendedRecipientEmail: request.email,
    createdBy: authorization.userId,
    expiresAt: new Date(Date.parse(now) + invitationDays * 86400000).toISOString(),
    idempotencyKey,
    exclusive: true,
    createdAt: now,
  });
  await put(invitation.invitationId);
  let letter;
  try {
    letter = await sendLetter(env, { invitationId: invitation.invitationId, token: invitation.token, createdBy: authorization.userId, now });
  } catch (error) {
    letter = { deliveryStatus: 'failed', error: typeof error?.code === 'string' ? error.code : 'letter_failed' };
  }
  return { keeperPieceId, invitationId: invitation.invitationId, letter, token: invitation.token };
}
