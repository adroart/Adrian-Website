/**
 * Erasing what a person sent (migration 060; canon/system-audit.md finding 9).
 *
 * When someone asks Adrian to remove what they wrote through the door or an
 * inquiry form, the studio blanks the personal fields of that one row and
 * records that it happened. The row itself stays, so statuses, counts and any
 * link to a reconnection or a welcome remain true. The erasure record never
 * holds the erased words.
 *
 * Not touched: an invitation already made for that email (it is part of the
 * ownership record; revoke it on the invitations screen), and anything a
 * caretaker placed in a piece.
 */

export const ERASURE_KINDS = ['door_request', 'inquiry'];
export const ERASED_NAME = 'Erased';
export const ERASED_EMAIL = 'erased@erased.invalid';

function coded(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function missingTable(error) {
  return /no such table/i.test(String(error?.message));
}

async function existing(env, kind, id) {
  try {
    return await env.DB.prepare(
      'SELECT id, erased_at FROM personal_data_erasures WHERE target_kind = ?1 AND target_id = ?2',
    ).bind(kind, id).first();
  } catch (error) {
    if (missingTable(error)) throw coded('erase_not_ready');
    throw error;
  }
}

/** True when this row's personal fields were erased. Never throws. */
export async function erasedTargets(env, kind) {
  try {
    const { results } = await env.DB.prepare(
      'SELECT target_id FROM personal_data_erasures WHERE target_kind = ?1',
    ).bind(kind).all();
    return new Set((results ?? []).map((row) => row.target_id));
  } catch {
    return new Set();
  }
}

/**
 * Erase one door request or one inquiry. Idempotent: erasing twice is a quiet
 * replay. Photographs in the private bucket are removed after the database
 * change commits; a photograph another request also carries (the bucket is
 * content addressed) is left alone.
 */
export async function erasePersonalData(env, { kind, id, reason, erasedBy, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  if (!ERASURE_KINDS.includes(kind)) throw coded('invalid_request');
  const why = typeof reason === 'string' ? reason.trim() : '';
  if (!why || why.length > 500 || typeof id !== 'string' || !id || typeof erasedBy !== 'string' || !erasedBy) {
    throw coded('invalid_request');
  }
  const already = await existing(env, kind, id);
  if (already) return { erased: true, replayed: true, erasedAt: already.erased_at };
  if (typeof env.DB.batch !== 'function') throw coded('atomic_write_unavailable');

  const record = env.DB.prepare(
    `INSERT INTO personal_data_erasures (id, target_kind, target_id, reason, erased_by_user_id, erased_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
  ).bind(`pde-${crypto.randomUUID()}`, kind, id, why, erasedBy, now);

  if (kind === 'inquiry') {
    const row = await env.DB.prepare('SELECT id FROM inquiries WHERE id = ?1').bind(id).first();
    if (!row) throw coded('not_found');
    await env.DB.batch([
      record,
      env.DB.prepare(
        `UPDATE inquiries SET name = ?2, email = ?3, answers_json = '{}', held_json = '[]' WHERE id = ?1`,
      ).bind(id, ERASED_NAME, ERASED_EMAIL),
    ]);
    return { erased: true, replayed: false, erasedAt: now };
  }

  const request = await env.DB.prepare(
    'SELECT id, photo_reference FROM caretaker_door_requests WHERE id = ?1',
  ).bind(id).first();
  if (!request) throw coded('not_found');
  let details = null;
  try {
    details = await env.DB.prepare(
      'SELECT extra_photo_refs FROM caretaker_door_request_details WHERE request_id = ?1',
    ).bind(id).first();
  } catch (error) {
    if (!missingTable(error)) throw error;
  }
  let extra = [];
  try { extra = JSON.parse(details?.extra_photo_refs || '[]'); } catch { extra = []; }
  const references = [request.photo_reference, ...(Array.isArray(extra) ? extra : [])]
    .filter((reference) => typeof reference === 'string' && reference.startsWith('door/'));

  const statements = [
    record,
    env.DB.prepare(
      `UPDATE caretaker_door_requests
          SET requester_name = ?2, requester_email = ?3, came_when = NULL, came_where = NULL,
              story = NULL, photo_reference = NULL, photo_content_type = NULL, updated_at = ?4
        WHERE id = ?1`,
    ).bind(id, ERASED_NAME, ERASED_EMAIL, now),
  ];
  if (details) {
    statements.push(env.DB.prepare(
      `UPDATE caretaker_door_request_details
          SET piece_title = NULL, piece_size = NULL, lives_city = NULL, extra_photo_refs = '[]'
        WHERE request_id = ?1`,
    ).bind(id));
  }
  await env.DB.batch(statements);

  // Photographs last, and only those no other request still carries.
  let photosRemoved = 0;
  if (env.ARTWORK_REGISTRY_BACKUP && references.length) {
    for (const reference of new Set(references)) {
      try {
        const shared = await env.DB.prepare(
          `SELECT 1 AS used FROM caretaker_door_requests WHERE photo_reference = ?1
           UNION ALL
           SELECT 1 FROM caretaker_door_request_details WHERE instr(extra_photo_refs, ?1) > 0
           LIMIT 1`,
        ).bind(reference).first();
        if (shared) continue;
        await env.ARTWORK_REGISTRY_BACKUP.delete(reference);
        photosRemoved += 1;
      } catch {
        // A photograph that could not be removed is reported by the count.
      }
    }
  }
  return { erased: true, replayed: false, erasedAt: now, photos: references.length, photosRemoved };
}
