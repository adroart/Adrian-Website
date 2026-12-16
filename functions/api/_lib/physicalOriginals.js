/** Shared rules for the physical_originals table (migration 053). */
import { FULL_ARCHIVE } from '../../../data/mockData.ts';

export const ORIGINAL_STATUSES = ['available', 'reserved', 'collected', 'withdrawn'];
export const PUBLIC_STATUSES = ['available', 'reserved', 'collected'];
const ONE_SIZE = 'one size';

const catalogue = new Map(FULL_ARCHIVE.map((art) => [art.id, art]));

export function catalogueSizes(artworkId) {
  const art = catalogue.get(artworkId);
  if (!art) return null;
  const variants = art.sizeVariants ?? art.madeToOrderSizes;
  return variants?.length ? variants.map((v) => v.size) : [ONE_SIZE];
}

function cleanText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** Validates an admin write. Returns { value } or { error }. */
export function normalizeOriginalInput(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object') return { error: 'invalid_body' };
  const value = {};
  if (!partial || body.artworkId !== undefined || body.size !== undefined) {
    const artworkId = cleanText(body.artworkId, 64);
    const sizes = catalogueSizes(artworkId);
    if (!sizes) return { error: 'unknown_artwork' };
    const size = cleanText(body.size, 32);
    if (!sizes.includes(size)) return { error: 'unknown_size' };
    value.artworkId = artworkId;
    value.size = size;
  }
  if (!partial || body.status !== undefined) {
    if (!ORIGINAL_STATUSES.includes(body.status)) return { error: 'invalid_status' };
    value.status = body.status;
  }
  if (!partial || body.dispatchRegion !== undefined) {
    value.dispatchRegion = cleanText(body.dispatchRegion, 40) || null;
  }
  if (!partial || body.note !== undefined) value.note = cleanText(body.note, 500);
  return { value };
}

export function publicOriginal(row) {
  return {
    id: row.id,
    artworkId: row.artwork_id,
    size: row.size,
    status: row.status,
    dispatchRegion: row.dispatch_region || null,
  };
}

export function adminOriginal(row) {
  return {
    ...publicOriginal(row),
    note: row.note || '',
    keeperPieceId: row.keeper_piece_id ?? null,
    confirmedAt: row.confirmed_at,
    confirmedBy: row.confirmed_by || '',
    updatedAt: row.updated_at,
  };
}

export function newOriginalId() {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  return `po_${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** True when the error says migration 061 has not been applied here. */
export function isMissingLinkColumn(error) {
  return /no such column:? ?(\w+\.)?keeper_piece_id|has no column named keeper_piece_id/i.test(String(error?.message || error));
}

/**
 * Registered pieces for the stock screen: binding id, artwork, number, and
 * whether a caretaker holds it now. Never who. Empty when the registry tables
 * are not there.
 */
export async function listRegisteredPieces(db) {
  try {
    const { results } = await db
      .prepare(
        `SELECT id, piece_id, edition_number, registered_at,
                CASE WHEN keeper_user_id IS NOT NULL AND released_at IS NULL THEN 1 ELSE 0 END AS held
           FROM keeper_pieces
          ORDER BY piece_id, edition_number`,
      )
      .all();
    return (results || []).map((row) => ({
      keeperPieceId: row.id,
      artworkId: row.piece_id,
      number: row.edition_number,
      registeredAt: row.registered_at || null,
      held: row.held === 1,
    }));
  } catch {
    return [];
  }
}

/**
 * Says which counted original became a registered piece, or (null) takes the
 * link away. Linking also marks the original collected unless a status is
 * given. Throws Error(code): not_found, piece_not_found,
 * piece_is_another_artwork, piece_already_linked, stock_link_not_ready.
 */
export async function linkOriginalToPiece(db, { id, keeperPieceId, status }) {
  const original = await db.prepare('SELECT id, artwork_id FROM physical_originals WHERE id = ?1').bind(id).first();
  if (!original) throw new Error('not_found');
  if (keeperPieceId !== null) {
    const piece = await db.prepare('SELECT id, piece_id FROM keeper_pieces WHERE id = ?1').bind(keeperPieceId).first();
    if (!piece) throw new Error('piece_not_found');
    if (piece.piece_id !== original.artwork_id) throw new Error('piece_is_another_artwork');
  }
  try {
    if (keeperPieceId !== null) {
      const other = await db
        .prepare('SELECT id FROM physical_originals WHERE keeper_piece_id = ?1 AND id <> ?2')
        .bind(keeperPieceId, id)
        .first();
      if (other) throw new Error('piece_already_linked');
    }
    await db
      .prepare(
        `UPDATE physical_originals
            SET keeper_piece_id = ?2,
                status = CASE WHEN ?2 IS NULL THEN status ELSE ?3 END
          WHERE id = ?1`,
      )
      .bind(id, keeperPieceId, status ?? 'collected')
      .run();
  } catch (error) {
    if (isMissingLinkColumn(error)) throw new Error('stock_link_not_ready');
    if (/UNIQUE constraint failed/i.test(String(error?.message))) throw new Error('piece_already_linked');
    throw error;
  }
}
