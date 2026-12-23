/**
 * The list behind the permanent public copy (docs/permanent-copy.md).
 *
 * One line per real piece: its public code, the hash of its newest Piece
 * Record, and the hash of its Ownership Code. With the record files, which
 * GET /api/records/:publicCode already serves, that is everything a stranger
 * needs to keep the registry, or to start it again, without any secret.
 *
 * The Ownership Code hash is deliberately public. A code is 16 random
 * characters from an alphabet of 32 (utils/recoveryCode.ts), so the hash
 * cannot be turned back into the code, and the claim endpoints only ever
 * accept the code itself, never the hash. It lets a later registry recognise
 * a keeper who types their code, long after the private database is gone.
 *
 * No keeper, email, place or private note is read here.
 */

export const PERMANENT_COPY_SCHEMA = 'adrian-permanent-copy';
export const PERMANENT_COPY_SCHEMA_VERSION = 1;

/** Practice pieces are registered under ZZ- artwork ids and are not real. */
const PRACTICE_ARTWORK_PATTERN = /^ZZ-/;

export async function gatherPermanentCopyList(env) {
  const result = await env.DB.prepare(
    `SELECT piece.public_code, piece.piece_id, piece.edition_number,
            piece.plate_status, piece.recovery_code_hash,
            (SELECT record.record_hash
               FROM piece_records record
              WHERE record.public_code = piece.public_code
              ORDER BY record.created_at DESC, record.id DESC
              LIMIT 1) AS record_hash
       FROM keeper_pieces piece
      WHERE piece.public_code IS NOT NULL
      ORDER BY piece.public_code ASC`,
  ).all();
  if (!Array.isArray(result?.results)) throw new Error('registry_unavailable');

  const pieces = [];
  const voided = [];
  const waiting = [];
  for (const row of result.results) {
    if (PRACTICE_ARTWORK_PATTERN.test(String(row.piece_id))) continue;
    if (row.plate_status === 'void') {
      voided.push(row.public_code);
    } else if (!row.record_hash) {
      waiting.push(row.public_code);
    } else {
      pieces.push({
        publicCode: row.public_code,
        artworkId: row.piece_id,
        editionNumber: Number(row.edition_number ?? 0),
        recordHash: row.record_hash,
        ownershipCodeSha256: row.recovery_code_hash,
      });
    }
  }
  return {
    schema: PERMANENT_COPY_SCHEMA,
    schemaVersion: PERMANENT_COPY_SCHEMA_VERSION,
    pieces,
    voided,
    waiting,
  };
}

