/**
 * Pieces from before the grid, the numbers either side of zero, and pieces made
 * for one person (migration 074, canon/rulings.md G81 to G85).
 *
 * Adrian, 25 December 2026: "So before this is zero. First pushing the claim,
 * minus one, minus two, minus three... After this is 1, 2, 3."
 *
 * The permanent claim order (collector_claim_ordinals) is never touched. The
 * number people read is worked out from it: legacy pieces count down from zero
 * in the order they were claimed, all others count up. Every claim is counted,
 * also one whose plate was later retired, so a number never moves.
 */
import { claimNumbers } from '../../../utils/arrivals.ts';

const missingTable = (error) => /no such table/i.test(String(error?.message));
const rows = (result) => (Array.isArray(result) ? result : result?.results) ?? [];

/** Every claimed piece's number, by keeper piece id: { number, legacy }. Before 074, the plain claim order. */
export async function readClaimNumbers(env) {
  const ask = (legacy) => env.DB.prepare(
    `SELECT ordinal.keeper_piece_id, ordinal.claim_ordinal, ${legacy} AS legacy
       FROM collector_claim_ordinals AS ordinal ORDER BY ordinal.claim_ordinal ASC`,
  ).all();
  let found;
  try {
    found = await ask('EXISTS (SELECT 1 FROM legacy_pieces mark WHERE mark.keeper_piece_id = ordinal.keeper_piece_id)');
  } catch (error) {
    if (!missingTable(error)) throw error;
    try {
      found = await ask('0');
    } catch (older) {
      if (!missingTable(older)) throw older;
      return new Map();
    }
  }
  return claimNumbers(rows(found).map((row) => ({
    id: row.keeper_piece_id, ordinal: Number(row.claim_ordinal), legacy: Number(row.legacy) === 1,
  })));
}

/** One piece's number, or null while nobody has claimed it. */
export async function readClaimNumber(env, keeperPieceId) {
  return (await readClaimNumbers(env)).get(keeperPieceId)?.number ?? null;
}

/**
 * Marks an original as one from before the grid. Asked for before its keeper
 * can claim it; the database quietly refuses one that comes later. Before 074
 * nothing is kept, and the migration itself marks every piece already welcomed.
 */
export async function markLegacy(env, keeperPieceId, source, now = new Date().toISOString()) {
  try {
    await env.DB.prepare('INSERT OR IGNORE INTO legacy_pieces (keeper_piece_id, source, created_at) VALUES (?1, ?2, ?3)')
      .bind(keeperPieceId, source, now).run();
  } catch (error) {
    if (!missingTable(error)) throw error;
  }
}

/** Whether the mark is really there. False before 074, and for a mark that came after the claim. */
export async function isLegacy(env, keeperPieceId) {
  try {
    return Boolean(await env.DB.prepare('SELECT 1 AS found FROM legacy_pieces WHERE keeper_piece_id = ?1').bind(keeperPieceId).first());
  } catch (error) {
    if (!missingTable(error)) throw error;
    return false;
  }
}

/** The pieces made for one person, by keeper piece id. */
export async function readCommissioned(env) {
  try {
    return new Set(rows(await env.DB.prepare('SELECT keeper_piece_id FROM commissioned_pieces').all()).map((row) => row.keeper_piece_id));
  } catch (error) {
    if (!missingTable(error)) throw error;
    return new Set();
  }
}

/** The studio says a piece was made for one person, or takes that back. */
export async function setCommissioned(env, { keeperPieceId, commissioned, userId, now = new Date().toISOString() }) {
  if (commissioned) {
    await env.DB.prepare('INSERT OR IGNORE INTO commissioned_pieces (keeper_piece_id, marked_by_user_id, marked_at) VALUES (?1, ?2, ?3)')
      .bind(keeperPieceId, userId, now).run();
  } else {
    await env.DB.prepare('DELETE FROM commissioned_pieces WHERE keeper_piece_id = ?1').bind(keeperPieceId).run();
  }
}

/* A piece may be welcomed from one request only, and only once it is claimed does anything of it show. */
const SHOWN_SQL = `
  SELECT welcome.keeper_piece_id, piece.public_code, request.came_when, request.came_where, request.story,
         request.photo_reference, details.piece_size, shown.shown_at
    FROM caretaker_door_shown shown
    JOIN caretaker_door_requests request ON request.id = shown.request_id
    JOIN caretaker_door_welcomes welcome ON welcome.request_id = request.id
    JOIN collector_claim_ordinals ordinal ON ordinal.keeper_piece_id = welcome.keeper_piece_id
    JOIN keeper_pieces piece ON piece.id = welcome.keeper_piece_id
    LEFT JOIN caretaker_door_request_details details ON details.request_id = request.id
   WHERE NOT EXISTS (SELECT 1 FROM caretaker_door_shown_removals gone WHERE gone.request_id = shown.request_id)`;

const words = (value, max) => {
  const text = typeof value === 'string' ? value.trim().slice(0, max).trim() : '';
  return text || null;
};

/**
 * What keepers of older pieces chose to show, by keeper piece id: when and
 * where the piece came to them, its size, their story, and whether there is a
 * photograph. Never their name or email, which come only from their own account.
 */
export async function readCame(env) {
  let found;
  try {
    found = rows(await env.DB.prepare(`${SHOWN_SQL} ORDER BY welcome.keeper_piece_id ASC`).all());
  } catch (error) {
    if (!missingTable(error)) throw error;
    return new Map();
  }
  const out = new Map();
  for (const row of found) {
    const came = {
      when: words(row.came_when, 200),
      where: words(row.came_where, 200),
      size: words(row.piece_size, 200),
      story: words(row.story, 4000),
      photo: typeof row.photo_reference === 'string' && row.photo_reference.startsWith('door/'),
      at: new Date(row.shown_at).toISOString(),
    };
    // Erased at their own wish: nothing is left to show.
    if (came.when || came.where || came.story || came.photo) out.set(row.keeper_piece_id, came);
  }
  return out;
}

const tag = (bytes, at) => String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);

/**
 * Whether a photograph still carries details nobody sees, such as where it was
 * taken. The door draws every photograph afresh, which leaves them behind; this
 * is the second lock. Anything it cannot read through counts as carrying them.
 */
export function carriesHiddenDetails(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let at = 2;
    while (at + 4 <= bytes.length) {
      if (bytes[at] !== 0xff) return true;
      const marker = bytes[at + 1];
      if (marker === 0xda) return false; // the picture itself starts here
      // APP1 holds Exif and XMP, APP13 the captions; a comment is free text.
      if (marker === 0xe1 || marker === 0xed || marker === 0xfe) return true;
      at += 2 + view.getUint16(at + 2);
    }
    return true;
  }
  if (bytes[0] === 0x89 && bytes[1] === 0x50) {
    let at = 8;
    while (at + 12 <= bytes.length) {
      const name = tag(bytes, at + 4);
      if (['eXIf', 'tEXt', 'iTXt', 'zTXt'].includes(name)) return true;
      if (name === 'IEND') return false;
      at += 12 + view.getUint32(at);
    }
    return true;
  }
  if (bytes.length > 12 && tag(bytes, 0) === 'RIFF' && tag(bytes, 8) === 'WEBP') {
    let at = 12;
    while (at + 8 <= bytes.length) {
      const name = tag(bytes, at);
      if (name === 'EXIF' || name === 'XMP ') return true;
      const size = view.getUint32(at + 4, true);
      at += 8 + size + (size % 2);
    }
    return false;
  }
  return true;
}

const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** The photograph of an older piece, for anyone, only while its keeper's yes stands. null otherwise. */
export async function readLegacyPhoto(env, publicCode) {
  let row = null;
  try {
    row = await env.DB.prepare(`${SHOWN_SQL} AND piece.public_code = ?1 ORDER BY shown.shown_at ASC LIMIT 1`).bind(publicCode).first();
  } catch (error) {
    if (!missingTable(error)) throw error;
  }
  const reference = row?.photo_reference;
  if (typeof reference !== 'string' || !reference.startsWith('door/') || !env.ARTWORK_REGISTRY_BACKUP) return null;
  const object = await env.ARTWORK_REGISTRY_BACKUP.get(reference);
  if (!object) return null;
  const bytes = new Uint8Array(await object.arrayBuffer());
  const contentType = TYPES[reference.split('.').pop()];
  if (!contentType || carriesHiddenDetails(bytes)) return null;
  return { bytes, contentType };
}
