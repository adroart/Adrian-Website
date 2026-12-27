import { prepareFirstKeeperBind } from './keeperClaim.js';
import { resolveArtwork } from './artworkCatalog.js';

function invitationError(code) {
  const error = new Error(code);
  error.code = code;
  error.isInvitationError = true;
  return error;
}

function normalizedEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (
    email.length < 3
    || email.length > 254
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) throw invitationError('invalid_recipient_email');
  return email;
}

function requiredText(value, code, maximum = 128) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > maximum) throw invitationError(code);
  return text;
}

function isoInstant(value, code) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw invitationError(code);
  }
  return value;
}

function bytesToBase64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function createToken() {
  return bytesToBase64url(crypto.getRandomValues(new Uint8Array(32)));
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function invitationStatus(row, at) {
  if (row.redeemed_at) return 'used';
  if (row.revoked_at) return 'revoked';
  if (Date.parse(row.expires_at) <= Date.parse(at)) return 'expired';
  return 'available';
}

function publicArtwork(row) {
  return {
    artworkId: row.piece_id,
    title: row.artwork_title,
    publicCode: row.public_code,
    edition: row.edition_number === 0
      ? { kind: 'unique' }
      : {
          kind: 'numbered',
          number: row.edition_number,
          size: Number.isSafeInteger(row.artwork_edition_size)
            ? row.artwork_edition_size
            : null,
        },
  };
}

/** Actionable first-bind invitation and bounded public-state activity for one identity. */
export async function readArtworkInvitationProjection(env, keeperPieceId, now, { preferAvailable = false } = {}) {
  if (!keeperPieceId) return { invitation: null, activity: [] };
  const result = await env.DB.prepare(`
    SELECT invitation.id, invitation.created_at, invitation.expires_at,
           invitation.revoked_at, redemption.redeemed_at
      FROM artwork_invitations invitation
      LEFT JOIN artwork_invitation_redemptions redemption
        ON redemption.invitation_id = invitation.id
     WHERE invitation.keeper_piece_id = ?1
     ORDER BY invitation.created_at DESC, invitation.id DESC
     LIMIT 20
  `).bind(keeperPieceId).all();
  const rows = result?.results ?? [];
  let available = preferAvailable ? rows.find((row) => invitationStatus(row, now) === 'available') : null;
  if (preferAvailable && !available && rows.length === 20) {
    available = await env.DB.prepare(`
      SELECT invitation.id, invitation.expires_at
        FROM artwork_invitations invitation
       WHERE invitation.keeper_piece_id = ?1
         AND invitation.revoked_at IS NULL AND julianday(invitation.expires_at) > julianday(?2)
         AND NOT EXISTS (
           SELECT 1 FROM artwork_invitation_redemptions redemption WHERE redemption.invitation_id = invitation.id
         )
       ORDER BY invitation.created_at DESC, invitation.id DESC LIMIT 1
    `).bind(keeperPieceId, now).first();
  }
  const selected = available ?? rows[0] ?? null;
  const invitation = selected ? {
    state: selected.redeemed_at ? 'redeemed' : invitationStatus(selected, now),
    invitationId: selected.id,
  } : null;
  return {
    invitation,
    activity: rows.flatMap((row) => [
      ['invitation_created', row.created_at, 'Keeper invitation created'],
      ['invitation_revoked', row.revoked_at, 'Keeper invitation revoked'],
      ['invitation_redeemed', row.redeemed_at, 'Keeper invitation redeemed'],
    ]),
  };
}

async function invitationByToken(env, token) {
  const presented = requiredText(token, 'invitation_not_found', 512);
  const tokenHash = await sha256Hex(presented);
  const row = await env.DB.prepare(
    `SELECT invitation.id, invitation.keeper_piece_id, invitation.token_hash,
            invitation.intended_recipient_email, invitation.expires_at,
            invitation.revoked_at, invitation.idempotency_key, redemption.redeemed_at,
            piece.piece_id, piece.edition_number, piece.public_code,
            piece.keeper_user_id, piece.claimed_at, piece.released_at,
            piece.recovery_code_hash, piece.plate_status, piece.backup_status,
            piece.backup_reference, piece.backup_sha256,
            piece.ownership_code_key_version, piece.registration_status,
            piece.identity_backup_status, piece.identity_backup_reference,
            piece.identity_backup_sha256
       FROM artwork_invitations invitation
       JOIN keeper_pieces piece ON piece.id = invitation.keeper_piece_id
       LEFT JOIN artwork_invitation_redemptions redemption
         ON redemption.invitation_id = invitation.id
      WHERE invitation.token_hash = ?1`,
  ).bind(tokenHash).first();
  if (!row) throw invitationError('invitation_not_found');
  const artwork = await resolveArtwork(env, row.piece_id);
  if (!artwork) throw invitationError('invitation_not_found');
  return {
    row: {
      ...row,
      artwork_title: artwork.title,
      artwork_edition_size: artwork.editionSize,
    },
    tokenHash,
  };
}

/**
 * An invitation made by a verified sale carries this idempotency key prefix,
 * followed by the sale id. That is the whole link between the two records: no
 * column is needed, the key is unique, and an administrator cannot type it by
 * hand (createArtworkInvitation refuses the prefix unless a saleId is given).
 */
export const SALE_INVITATION_KEY_PREFIX = 'sale-invitation:';

/** How long an invitation made by a sale stays open (the admin hands it over by hand). */
export const SALE_INVITATION_DAYS = 30;

export function saleInvitationKey(saleId) {
  return `${SALE_INVITATION_KEY_PREFIX}${saleId}`;
}

/**
 * The public code the QR route (/qr/:code) can resolve for a piece, or null when
 * the piece has no plate yet. The same conditions as functions/qr/[number].js, so
 * a link built from this code always lands. SELECT only; never throws.
 */
export async function readInvitationPlateCode(env, keeperPieceId) {
  try {
    const row = await env.DB.prepare(
      `SELECT public_code FROM keeper_pieces
        WHERE id = ?1
          AND (
            plate_status IN ('generated', 'active', 'superseded')
            OR (registration_status = 'registered' AND plate_status = 'legacy')
          )`,
    ).bind(keeperPieceId).first();
    return typeof row?.public_code === 'string' && row.public_code ? row.public_code : null;
  } catch {
    return null;
  }
}

export async function createArtworkInvitation(env, {
  keeperPieceId,
  intendedRecipientEmail,
  createdBy,
  expiresAt,
  idempotencyKey,
  saleId = null,
  exclusive = false,
  createdAt = new Date().toISOString(),
}) {
  if (!env?.DB) throw invitationError('db_not_configured');
  const pieceId = requiredText(keeperPieceId, 'invalid_invitation');
  const recipientEmail = normalizedEmail(intendedRecipientEmail);
  const administratorId = requiredText(createdBy, 'invalid_creator');
  const key = saleId
    ? saleInvitationKey(requiredText(saleId, 'invalid_invitation'))
    : requiredText(idempotencyKey, 'idempotency_key_required');
  if (!saleId && key.startsWith(SALE_INVITATION_KEY_PREFIX)) throw invitationError('invalid_invitation');
  const created = isoInstant(createdAt, 'invalid_created_at');
  const expires = isoInstant(expiresAt, 'invalid_expiry');
  if (Date.parse(expires) <= Date.parse(created)) throw invitationError('invalid_expiry');

  const replay = await env.DB.prepare(
    'SELECT id FROM artwork_invitations WHERE idempotency_key = ?1',
  ).bind(key).first();
  if (replay) throw invitationError('invitation_already_created');

  const piece = await env.DB.prepare(
    `SELECT id, keeper_user_id, claimed_at, released_at, registration_status
       FROM keeper_pieces WHERE id = ?1`,
  ).bind(pieceId).first();
  if (!piece) throw invitationError('piece_not_found');
  if (piece.registration_status !== 'registered') throw invitationError('piece_not_registered');
  if (piece.keeper_user_id || piece.claimed_at || piece.released_at) {
    throw invitationError('piece_already_held');
  }

  const token = createToken();
  const tokenHash = await sha256Hex(token);
  const invitationId = `iv-${crypto.randomUUID()}`;
  let inserted;
  try {
    // With `exclusive` (the admin endpoint and the sale both set it) the insert
    // itself refuses when another invitation for the piece is still open (not
    // revoked, not expired, not redeemed). Not the default of this function only
    // because an existing unit test builds several open invitations on one piece.
    inserted = await env.DB.prepare(
      `INSERT INTO artwork_invitations
         (id, keeper_piece_id, token_hash, intended_recipient_email,
          created_by_user_id, idempotency_key, created_at, expires_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8
        WHERE (?9 = 0 OR NOT EXISTS (
          SELECT 1 FROM artwork_invitations open_invitation
           WHERE open_invitation.keeper_piece_id = ?2
             AND open_invitation.revoked_at IS NULL
             AND julianday(open_invitation.expires_at) > julianday(?7)
             AND NOT EXISTS (
               SELECT 1 FROM artwork_invitation_redemptions redemption
                WHERE redemption.invitation_id = open_invitation.id
             )
        ))`,
    ).bind(
      invitationId,
      pieceId,
      tokenHash,
      recipientEmail,
      administratorId,
      key,
      created,
      expires,
      exclusive ? 1 : 0,
    ).run();
  } catch (error) {
    const raced = await env.DB.prepare(
      'SELECT id FROM artwork_invitations WHERE idempotency_key = ?1',
    ).bind(key).first();
    if (raced) throw invitationError('invitation_already_created');
    throw error;
  }
  // Only "changed nothing" means refused; the count may include trigger writes.
  if ((inserted?.meta?.changes ?? 0) < 1) throw invitationError('open_invitation_exists');
  return { invitationId, token };
}

/**
 * The invitation a verified sale makes for its buyer. Never throws: a sale must
 * not fail because its invitation could not be made. Retried calls return the
 * same single invitation (found by the sale-derived key); the token is only
 * known at creation and is never returned on a replay.
 */
export async function createSaleInvitation(env, {
  saleId,
  keeperPieceId,
  buyerEmail,
  createdBy,
  now = new Date().toISOString(),
}) {
  try {
    if (!saleId || !keeperPieceId) return { created: false, reason: 'no_registered_piece' };
    if (!buyerEmail) return { created: false, reason: 'no_buyer_email' };
    const existing = await env.DB.prepare(
      'SELECT id, expires_at FROM artwork_invitations WHERE idempotency_key = ?1',
    ).bind(saleInvitationKey(saleId)).first();
    if (existing) {
      return { created: false, reason: 'invitation_exists', invitationId: existing.id };
    }
    const expiresAt = new Date(Date.parse(now) + SALE_INVITATION_DAYS * 86400000).toISOString();
    const made = await createArtworkInvitation(env, {
      keeperPieceId,
      intendedRecipientEmail: buyerEmail,
      createdBy,
      expiresAt,
      saleId,
      exclusive: true,
      createdAt: now,
    });
    return { created: true, invitationId: made.invitationId, token: made.token, expiresAt };
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : '';
    if (code === 'invitation_already_created' || code === 'open_invitation_exists') {
      // A concurrent retry may have made the invitation just now.
      const existing = await env.DB.prepare(
        'SELECT id FROM artwork_invitations WHERE idempotency_key = ?1',
      ).bind(saleInvitationKey(saleId)).first().catch(() => null);
      if (existing || code === 'invitation_already_created') {
        return { created: false, reason: 'invitation_exists', invitationId: existing?.id ?? null };
      }
      return { created: false, reason: 'open_invitation_exists' };
    }
    if (['piece_already_held', 'piece_not_registered', 'piece_not_found',
      'invalid_recipient_email'].includes(code)) {
      return { created: false, reason: code === 'invalid_recipient_email' ? 'no_buyer_email' : code };
    }
    return { created: false, reason: 'invitation_not_created' };
  }
}

/** The buyer email of the sale that made this invitation, or null for a hand-made one. */
async function saleBuyerEmailForInvitation(env, idempotencyKey) {
  if (typeof idempotencyKey !== 'string' || !idempotencyKey.startsWith(SALE_INVITATION_KEY_PREFIX)) {
    return { tied: false, buyerEmail: null };
  }
  const saleId = idempotencyKey.slice(SALE_INVITATION_KEY_PREFIX.length);
  const sale = await env.DB.prepare(
    'SELECT buyer_email FROM artist_verified_sales WHERE id = ?1',
  ).bind(saleId).first();
  return {
    tied: true,
    buyerEmail: typeof sale?.buyer_email === 'string' ? sale.buyer_email.trim().toLowerCase() : null,
  };
}

export async function inspectArtworkInvitation(
  env,
  token,
  inspectedAt = new Date().toISOString(),
) {
  if (!env?.DB) throw invitationError('db_not_configured');
  const at = isoInstant(inspectedAt, 'invalid_inspection_time');
  const { row } = await invitationByToken(env, token);
  return {
    invitationId: row.id,
    artwork: publicArtwork(row),
    status: invitationStatus(row, at),
    // Made by a sale just now, so the letter greets a new buyer, not someone who has long held it.
    ...(String(row.idempotency_key ?? '').startsWith(SALE_INVITATION_KEY_PREFIX) ? { newBuyer: true } : {}),
  };
}

export async function listArtworkInvitations(env, now = new Date().toISOString()) {
  if (!env?.DB) throw invitationError('db_not_configured');
  const at = isoInstant(now, 'invalid_inspection_time');
  const { results = [] } = await env.DB.prepare(
    `SELECT invitation.id, invitation.keeper_piece_id,
            invitation.intended_recipient_email, invitation.created_at,
            invitation.expires_at, invitation.revoked_at, redemption.redeemed_at,
            piece.piece_id, piece.edition_number, piece.public_code
       FROM artwork_invitations invitation
       JOIN keeper_pieces piece ON piece.id = invitation.keeper_piece_id
       LEFT JOIN artwork_invitation_redemptions redemption
         ON redemption.invitation_id = invitation.id
      ORDER BY invitation.created_at DESC, invitation.id DESC`,
  ).all();
  return Promise.all(results.map(async (row) => {
    const artwork = await resolveArtwork(env, row.piece_id);
    if (!artwork) throw invitationError('invitation_artwork_missing');
    return {
      invitationId: row.id,
      keeperPieceId: row.keeper_piece_id,
      intendedRecipientEmail: row.intended_recipient_email,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      status: invitationStatus(row, at),
      artwork: publicArtwork({
        ...row,
        artwork_title: artwork.title,
        artwork_edition_size: artwork.editionSize,
      }),
    };
  }));
}

export async function revokeArtworkInvitation(env, {
  invitationId,
  revokedBy,
  revokedAt = new Date().toISOString(),
}) {
  if (!env?.DB) throw invitationError('db_not_configured');
  const id = requiredText(invitationId, 'invitation_not_found');
  const administratorId = requiredText(revokedBy, 'invalid_creator');
  const at = isoInstant(revokedAt, 'invalid_revoked_at');
  const current = await env.DB.prepare(
    `SELECT invitation.id, invitation.revoked_at, invitation.expires_at,
            redemption.redeemed_at
       FROM artwork_invitations invitation
       LEFT JOIN artwork_invitation_redemptions redemption
         ON redemption.invitation_id = invitation.id
      WHERE invitation.id = ?1`,
  ).bind(id).first();
  if (!current) throw invitationError('invitation_not_found');
  const status = invitationStatus(current, at);
  if (status !== 'available') throw invitationError(`invitation_${status}`);
  const outcome = await env.DB.prepare(
    `UPDATE artwork_invitations
        SET revoked_at = ?1, revoked_by_user_id = ?2
      WHERE id = ?3 AND revoked_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM artwork_invitation_redemptions redemption
           WHERE redemption.invitation_id = artwork_invitations.id
        )`,
  ).bind(at, administratorId, id).run();
  if ((outcome?.meta?.changes ?? 0) !== 1) throw invitationError('invitation_unavailable');
  return { invitationId: id, status: 'revoked' };
}

export async function redeemArtworkInvitation(env, {
  token,
  claimant,
  evidence = {},
  redeemedAt,
}) {
  if (!env?.DB) throw invitationError('db_not_configured');
  if (typeof env.DB.batch !== 'function') throw invitationError('atomic_write_unavailable');
  const at = isoInstant(redeemedAt, 'invalid_redeemed_at');
  const userId = requiredText(claimant?.userId, 'verified_claimant_required');
  const verifiedEmail = normalizedEmail(claimant?.verifiedEmail);
  const { row, tokenHash } = await invitationByToken(env, token);
  const status = invitationStatus(row, at);
  if (status !== 'available') throw invitationError(`invitation_${status}`);
  if (row.intended_recipient_email !== verifiedEmail) {
    throw invitationError('invitation_recipient_mismatch');
  }
  // An invitation made by a sale also answers to the sale's own buyer email.
  const sale = await saleBuyerEmailForInvitation(env, row.idempotency_key);
  if (sale.tied && sale.buyerEmail !== verifiedEmail) {
    throw invitationError('invitation_recipient_mismatch');
  }
  if (row.keeper_user_id || row.claimed_at || row.released_at) {
    throw invitationError('piece_already_held');
  }

  let prepared;
  try {
    prepared = await prepareFirstKeeperBind(env, {
      piece: { ...row, id: row.keeper_piece_id, invitation_proof_verified: true },
      claimant: { userId, verifiedEmail },
      proof: { kind: 'invitation', reference: row.id },
      evidence: {
        ipAddress: evidence?.ipAddress ?? null,
        userAgent: evidence?.userAgent ?? null,
      },
      boundAt: at,
    });
  } catch (error) {
    if (error?.code === 'first_bind_unavailable') throw invitationError('piece_already_held');
    throw error;
  }

  const receipt = env.DB.prepare(
    `INSERT INTO artwork_invitation_redemptions
       (invitation_id, keeper_piece_id, redeemed_by_user_id,
        verified_recipient_email, proof_reference, presented_token_hash, redeemed_at)
     VALUES (?1, ?2, ?3, ?4, ?1, ?5, ?6)`,
  ).bind(row.id, row.keeper_piece_id, userId, verifiedEmail, tokenHash, at);
  const completion = env.DB.prepare(
    `INSERT INTO artwork_invitation_redemption_completions
       (invitation_id, completed_at)
     VALUES (?1, ?2)`,
  ).bind(row.id, at);

  try {
    const results = await env.DB.batch([receipt, ...prepared.statements, completion]);
    if (!results?.[0]?.success || !results?.[1]?.success) {
      throw invitationError('invitation_redemption_failed');
    }
    // The guarded UPDATE changes the one keeper row. A database that counts the
    // rows its triggers write (the local D1 does) reports more than 1, so only
    // "changed nothing" means the guard refused it.
    if ((results[1].meta?.changes ?? 0) < 1) {
      throw invitationError('piece_already_held');
    }
    const completionResult = results[results.length - 1];
    if (!completionResult?.success || (completionResult.meta?.changes ?? 0) !== 1) {
      throw invitationError('invitation_redemption_failed');
    }
  } catch (error) {
    if (error?.isInvitationError === true) throw error;
    const latest = await env.DB.prepare(
      `SELECT invitation.revoked_at, invitation.expires_at, redemption.redeemed_at,
              piece.keeper_user_id, piece.claimed_at
         FROM artwork_invitations invitation
         JOIN keeper_pieces piece ON piece.id = invitation.keeper_piece_id
         LEFT JOIN artwork_invitation_redemptions redemption
           ON redemption.invitation_id = invitation.id
        WHERE invitation.id = ?1`,
    ).bind(row.id).first();
    const latestStatus = latest ? invitationStatus(latest, at) : null;
    if (latestStatus && latestStatus !== 'available') {
      throw invitationError(`invitation_${latestStatus}`);
    }
    if (latest?.keeper_user_id || latest?.claimed_at) {
      throw invitationError('piece_already_held');
    }
    throw error;
  }
  await prepared.afterCommit();
  return prepared.result;
}
