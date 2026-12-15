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
    confirmedAt: row.confirmed_at,
    confirmedBy: row.confirmed_by || '',
    updatedAt: row.updated_at,
  };
}

export function newOriginalId() {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  return `po_${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}
