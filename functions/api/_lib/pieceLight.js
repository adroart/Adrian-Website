/**
 * The light inside a piece (migration 053, table piece_lights).
 *
 * Another product writes one row per lit piece; this site only reads it, and
 * writes exactly one column, hidden_at, when the keeper hides or shows the
 * light on the public record. Everything in the row is untrusted text, so it
 * is validated on every read: the name is plain text capped at 80
 * characters, colours must be #rrggbb, at most six.
 *
 * Every reader here treats a missing table as "no light", never an error:
 * the migration is applied by hand, after this code is live.
 */

export const LIGHT_NAME_MAX = 80;
export const LIGHT_COLORS_MAX = 6;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = new RegExp(`[\\u0000-\\u001f\\u007f-\\u009f${String.fromCharCode(0x2028, 0x2029)}]`, 'g');

function isMissingTable(error) {
  return error instanceof Error && /no such table/i.test(error.message);
}

/** The validated look name, or null when nothing printable is left. */
export function sanitizeLightName(value) {
  if (typeof value !== 'string') return null;
  const clean = value.replace(CONTROL_CHARACTERS, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  // Capped in UTF-16 units, which is how the readers of this site measure it,
  // without leaving half of a surrogate pair at the cut.
  const cut = clean.slice(0, LIGHT_NAME_MAX).replace(/[\ud800-\udbff]$/, '').trim();
  return cut || null;
}

/** Valid colours only, lower case, at most six. Anything else is dropped. */
export function sanitizeLightColors(value) {
  let list = value;
  if (typeof value === 'string') {
    try {
      list = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const colors = [];
  for (const entry of list) {
    if (typeof entry === 'string' && HEX_COLOR.test(entry)) colors.push(entry.toLowerCase());
    if (colors.length === LIGHT_COLORS_MAX) break;
  }
  return colors;
}

/**
 * One stored row as { name, colors, updatedAt }, or null when the row cannot
 * be shown (no usable name or no usable time).
 */
export function projectPieceLight(row) {
  if (!row || typeof row !== 'object') return null;
  const name = sanitizeLightName(row.look_name);
  const updatedAt = Number(row.updated_at);
  if (!name || !Number.isSafeInteger(updatedAt) || updatedAt <= 0) return null;
  return { name, colors: sanitizeLightColors(row.colors), updatedAt };
}

/**
 * The light of one piece. { light, hidden } where light is null when there is
 * none (or the table does not exist), and hidden says the keeper hid it.
 */
export async function readPieceLight(env, publicCode) {
  try {
    const row = await env.DB
      .prepare(
        `SELECT public_code, look_name, colors, updated_at, hidden_at
           FROM piece_lights WHERE public_code = ?1`,
      )
      .bind(publicCode)
      .first();
    const light = projectPieceLight(row);
    if (!light) return { light: null, hidden: false };
    return { light, hidden: row.hidden_at != null };
  } catch (error) {
    if (isMissingTable(error)) return { light: null, hidden: false };
    // A light is decoration: never take a record down with it.
    return { light: null, hidden: false };
  }
}

/** The light for the public record: null when absent or hidden. */
export async function readPublicPieceLight(env, publicCode) {
  const { light, hidden } = await readPieceLight(env, publicCode);
  return light && !hidden ? light : null;
}

/** Every public (not hidden) light, as a Map of public code to light. */
export async function readPublicPieceLights(env) {
  const lights = new Map();
  try {
    const result = await env.DB
      .prepare(
        `SELECT public_code, look_name, colors, updated_at
           FROM piece_lights WHERE hidden_at IS NULL
          ORDER BY public_code ASC`,
      )
      .all();
    const rows = Array.isArray(result) ? result : result?.results;
    for (const row of rows || []) {
      const light = projectPieceLight(row);
      if (light && typeof row.public_code === 'string') lights.set(row.public_code, light);
    }
  } catch {
    return new Map();
  }
  return lights;
}

/**
 * Hide or show a light on the public record. Returns 'ok', or 'no_light' when
 * there is no row (or no table) to change. Ownership is the caller's job.
 */
export async function setPieceLightHidden(env, publicCode, hidden, nowMs = Date.now()) {
  try {
    const result = await env.DB
      .prepare('UPDATE piece_lights SET hidden_at = ?1 WHERE public_code = ?2')
      .bind(hidden ? nowMs : null, publicCode)
      .run();
    return (result?.meta?.changes ?? 0) > 0 ? 'ok' : 'no_light';
  } catch (error) {
    if (isMissingTable(error)) return 'no_light';
    throw error;
  }
}

/**
 * A piece has just passed from one keeper to another: the light is shown
 * again, so the previous keeper's choice to hide it does not carry over.
 * The new keeper can hide it themselves from the same control.
 *
 * Soft by design. Migration 053 is applied by hand, and a passing is already
 * committed when this runs, so a missing table or a failed write is logged
 * and never thrown. Call it once, right after a passing commits and never
 * on a replay, or it would undo a hide the new keeper chose since.
 * It finds the plate from the committed transfer intent. Returns true when a
 * hide was cleared, false otherwise.
 */
export async function showLightAfterPassing(env, { transferIntentId } = {}) {
  try {
    if (!env?.DB || typeof transferIntentId !== 'string' || !transferIntentId) return false;
    const intent = await env.DB
      .prepare(
        `SELECT piece.public_code AS public_code
           FROM artwork_transfer_intents intent
           JOIN artwork_transfer_receipts receipt ON receipt.transfer_intent_id = intent.id
           JOIN keeper_pieces piece ON piece.id = intent.keeper_piece_id
          WHERE intent.id = ?1`,
      )
      .bind(transferIntentId)
      .first();
    if (!intent || typeof intent.public_code !== 'string' || !intent.public_code) return false;
    const before = await env.DB
      .prepare('SELECT hidden_at FROM piece_lights WHERE public_code = ?1')
      .bind(intent.public_code)
      .first();
    if (!before || before.hidden_at == null) return false;
    await env.DB
      .prepare('UPDATE piece_lights SET hidden_at = NULL WHERE public_code = ?1 AND hidden_at IS NOT NULL')
      .bind(intent.public_code)
      .run();
    return true;
  } catch (error) {
    if (!isMissingTable(error)) {
      console.error('[pieceLight] could not show the light after a passing:', error?.message);
    }
    return false;
  }
}
