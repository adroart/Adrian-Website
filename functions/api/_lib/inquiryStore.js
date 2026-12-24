/**
 * Inquiry storage (backlog BP4, migration 058). Pure building plus two small
 * database calls, so /api/inquire keeps every request even when the email
 * fails, and states availability from the studio's own count at the moment of
 * sending. Every database step is best effort: a missing table never stops
 * the email.
 */

export const DOORS = ['original', 'spaces', 'personal', 'viewing', 'inquire'];
export const CONFIRM = 'confirm availability';

function clean(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** Which door a request came through. */
export function doorFor(body) {
  if (body?.inquiryType === 'purchase') return 'original';
  if (DOORS.includes(body?.door)) return body.door;
  return 'inquire';
}

export function newInquiryId(random = () => crypto.randomUUID()) {
  return `inq_${random().replace(/-/g, '').slice(0, 20)}`;
}

/**
 * The row for one inquiry. Only known fields are kept; text is trimmed and capped.
 * @param {any} body
 * @param {{ id?: string, workId?: string | null, availability?: string | null, originalId?: string | null }} [opts]
 */
export function buildInquiryRow(body, { id, workId, availability = null, originalId = null } = {}) {
  const answers = {};
  for (const key of ['vision', 'commissionType', 'budget', 'timeline', 'location', 'referral', 'purchaseAddOns']) {
    const v = body?.[key];
    if (typeof v === 'string' && v.trim()) answers[key] = v.trim().slice(0, 4000);
    else if (Array.isArray(v) && v.length) answers[key] = v.filter((x) => typeof x === 'string').slice(0, 20).map((x) => x.slice(0, 120));
  }
  const held = Array.isArray(body?.held) ? body.held.filter((x) => typeof x === 'string').slice(0, 24).map((x) => x.slice(0, 64)) : [];
  return {
    id: id ?? newInquiryId(),
    door: doorFor(body),
    work_id: workId ?? null,
    size: clean(body?.purchaseSize ?? body?.size, 32) || null,
    original_id: originalId,
    answers_json: JSON.stringify(answers),
    held_json: JSON.stringify(held),
    name: clean(body?.name, 200),
    email: clean(body?.email, 254),
    availability_at_submit: availability,
  };
}

/**
 * What the studio's count says right now for a work and size: an available
 * original's id, or confirm availability. null when the count cannot be read.
 */
export async function recheckAvailability(env, workId, size) {
  if (!env?.DB || !workId || !size) return null;
  try {
    const row = await env.DB
      .prepare("SELECT id FROM physical_originals WHERE artwork_id = ?1 AND size = ?2 AND status = 'available' ORDER BY id LIMIT 1")
      .bind(workId, size)
      .first();
    return row ? { availability: 'available', originalId: row.id } : { availability: CONFIRM, originalId: null };
  } catch {
    return null;
  }
}

export async function storeInquiry(env, row) {
  if (!env?.DB) return false;
  try {
    await env.DB
      .prepare(
        `INSERT INTO inquiries (id, door, work_id, size, original_id, answers_json, held_json, name, email, availability_at_submit)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`,
      )
      .bind(row.id, row.door, row.work_id, row.size, row.original_id, row.answers_json, row.held_json, row.name, row.email, row.availability_at_submit)
      .run();
    return true;
  } catch (error) {
    // The email still goes, but a request that is not kept must leave a trace.
    console.error('Inquiry not stored:', error instanceof Error ? error.message : String(error));
    return false;
  }
}

export async function markEmailed(env, id) {
  if (!env?.DB) return;
  try {
    await env.DB.prepare('UPDATE inquiries SET emailed = 1 WHERE id = ?1').bind(id).run();
  } catch {
    // best effort
  }
}
