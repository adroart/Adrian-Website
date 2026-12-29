/**
 * The people on a piece (migration 071, canon G71): family, who may
 * place their words in it, and one optional second keeper, who looks after it
 * as the main keeper does. Only the main keeper asks someone on, takes someone
 * off, or passes the piece on, so when two people part it stays with one.
 *
 * An invitation is a letter to an address, and needs no account to receive. Its
 * link carries the secret after the #, only the hash is kept, and opening it
 * changes nothing. Saying yes takes an account that has proved the same address.
 */
import { isMissingTableError } from './keeper.js';
import { normalizeBackupEmail, pieceIsKeyEnabled } from './backupEmail.js';
import { pieceLink, pieceTitle, registryLetter, sendRegistryEmail } from './registryMail.js';

export const ROLES = ['family', 'second'];
const INVITATION_DAYS = 30;
const LETTERS_PER_HOUR = 10;
const TOKEN = /^[0-9a-f]{64}$/;

function coded(code) {
  return Object.assign(new Error(code), { code });
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const rows = (result) => result?.results ?? [];

/** The second keeper of a piece now, or null. Quiet while 071 is not applied. */
export async function secondKeeperOf(env, keeperPieceId) {
  if (!pieceIsKeyEnabled() || !keeperPieceId) return null;
  try {
    const row = await env.DB.prepare(
      'SELECT user_id, since FROM piece_second_keepers WHERE keeper_piece_id = ?1',
    ).bind(keeperPieceId).first();
    return row ? { userId: row.user_id, since: row.since } : null;
  } catch (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
}

export async function isSecondKeeper(env, keeperPieceId, userId) {
  return Boolean(userId) && (await secondKeeperOf(env, keeperPieceId))?.userId === userId;
}

/** The pieces this person looks after as second keeper: of one work, or of every work when none is named. */
export async function secondKept(env, { artworkId = null, userId }) {
  if (!pieceIsKeyEnabled()) return [];
  try {
    return rows(await env.DB.prepare(
      `SELECT piece.piece_id, piece.public_code FROM piece_second_keepers AS second
         JOIN keeper_pieces AS piece ON piece.id = second.keeper_piece_id
        WHERE second.user_id = ?1 AND (?2 IS NULL OR piece.piece_id = ?2) AND piece.public_code IS NOT NULL
        ORDER BY second.since, piece.id`,
    ).bind(userId, artworkId).all());
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}

/** The piece, for its main keeper alone. */
async function mainKeepersPiece(env, { publicCode, userId }) {
  const piece = await env.DB.prepare(
    `SELECT id, piece_id, public_code, keeper_user_id, steward_version FROM keeper_pieces
      WHERE public_code = ?1 AND keeper_user_id = ?2 AND claimed_at IS NOT NULL AND released_at IS NULL`,
  ).bind(publicCode, userId).first();
  if (!piece) throw coded('not_keeper');
  return piece;
}

const PEOPLE = `
  SELECT access.invitation_id AS id, access.contributor_user_id AS user_id, access.granted_at,
         COALESCE(invitation.role, 'family') AS role, person.email, trim(person.name) AS name
    FROM artwork_contributor_current_access AS access
    JOIN user AS person ON person.id = access.contributor_user_id
    LEFT JOIN piece_invitations AS invitation ON invitation.id = access.invitation_id
   WHERE access.keeper_piece_id = ?1`;

const OPEN = `keeper_piece_id = ?1 AND keeper_user_id = ?2 AND steward_version = ?3
  AND accepted_at IS NULL AND taken_back_at IS NULL`;

/** Who is on the piece, and which letters still wait, for its main keeper. */
export async function listPeople(env, { publicCode, userId, now }) {
  const piece = await mainKeepersPiece(env, { publicCode, userId });
  const [people, letters] = await Promise.all([
    env.DB.prepare(`${PEOPLE} ORDER BY access.granted_at, access.invitation_id`).bind(piece.id).all(),
    env.DB.prepare(
      `SELECT id, role, email, created_at, expires_at FROM piece_invitations
        WHERE ${OPEN} AND expires_at > ?4 ORDER BY created_at, id`,
    ).bind(piece.id, userId, piece.steward_version, now).all(),
  ]);
  return {
    people: rows(people).map((row) => ({
      id: row.id, role: row.role, email: row.email, name: row.name || null, since: row.granted_at,
    })),
    invitations: rows(letters).map((row) => ({
      id: row.id, role: row.role, email: row.email, sentAt: row.created_at, expiresAt: row.expires_at,
    })),
  };
}

function invitationLetter({ role, title, from, link }) {
  const second = role === 'second';
  return {
    subject: second ? `${from} asks you to keep ${title} together` : 'A piece has asked for you',
    html: registryLetter({
      heading: second ? `Keep ${title} together` : 'A piece has asked for you',
      paragraphs: [
        second
          ? `${from} keeps ${title}, a piece by Adrian Rasmussen, and asks you to look after it with them, as its second keeper.`
          : `${from} keeps ${title}, a piece by Adrian Rasmussen, and asks you to place your love in it. The piece stays with them; what you put in it is yours.`,
        `The link works for ${INVITATION_DAYS} days. If this is not for you, leave it, and nothing happens.`,
      ],
      link,
      linkLabel: 'Open it',
    }),
  };
}

/**
 * Write to someone. The same address asked again gets a fresh letter and the
 * one before it stops working, so sending it again is this same call. A letter
 * that did not go out leaves nothing behind.
 */
export async function invite(env, { publicCode, userId, email: raw, role, now }) {
  const email = normalizeBackupEmail(raw);
  if (!email) throw coded('invalid_email');
  if (!ROLES.includes(role)) throw coded('invalid_role');
  const piece = await mainKeepersPiece(env, { publicCode, userId });
  const keeper = await env.DB.prepare('SELECT name, email FROM user WHERE id = ?1').bind(userId).first();
  if (email === keeper?.email?.trim().toLowerCase()) throw coded('own_email');

  const people = rows(await env.DB.prepare(PEOPLE).bind(piece.id).all());
  const already = people.find((person) => person.email.trim().toLowerCase() === email);
  if (already?.role === role) throw coded('already_on_it');
  if (role === 'second' && people.some((person) => person.role === 'second')) throw coded('second_exists');
  // Stepping from second keeper to family is the main keeper taking them off first.
  if (already?.role === 'second') throw coded('already_on_it');
  const sent = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM piece_invitations WHERE keeper_user_id = ?1 AND created_at > ?2',
  ).bind(userId, new Date(Date.parse(now) - 3_600_000).toISOString()).first();
  if (Number(sent?.n) >= LETTERS_PER_HOUR) throw coded('too_many');

  const id = `aci-${crypto.randomUUID()}`;
  const token = [...crypto.getRandomValues(new Uint8Array(32))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  const expiresAt = new Date(Date.parse(now) + INVITATION_DAYS * 86_400_000).toISOString();
  await env.DB.prepare(
    `INSERT INTO piece_invitations
       (id, keeper_piece_id, keeper_user_id, steward_version, role, email, token_hash, created_at, expires_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`,
  ).bind(id, piece.id, userId, piece.steward_version, role, email, await sha256Hex(token), now, expiresAt).run();

  const title = await pieceTitle(env, piece.piece_id);
  const went = await sendRegistryEmail(env, {
    to: email,
    ...invitationLetter({
      role, title, from: keeper?.name?.trim() || 'Someone',
      link: `${env.PUBLIC_SITE_URL || 'https://adrianrasmussen.com'}/keep#join=${token}`,
    }),
    idempotencyKey: `piece-invitation:${id}`,
  });
  if (!went) {
    await env.DB.prepare('UPDATE piece_invitations SET taken_back_at = ?2 WHERE id = ?1').bind(id, now).run();
    throw coded('not_sent');
  }
  // One open letter for each address, and one open place for a second keeper.
  await env.DB.prepare(
    `UPDATE piece_invitations SET taken_back_at = ?4
      WHERE ${OPEN} AND id <> ?5 AND (email = ?6 OR (?7 = 'second' AND role = 'second'))`,
  ).bind(piece.id, userId, piece.steward_version, now, id, email, role).run();
  return { id, role, email, sentAt: now, expiresAt };
}

function endAccess(env, { id, keeperUserId, stewardVersion, by, at }) {
  return env.DB.prepare(
    `INSERT INTO artwork_contributor_revocations
       (revocation_kind, invitation_id, revoked_by_keeper_user_id, steward_version,
        idempotency_key, request_fingerprint, revoked_at)
     VALUES ('access', ?1, ?2, ?3, ?4, ?5, ?6)`,
  ).bind(id, keeperUserId, stewardVersion, `${by}:${id}`, '0'.repeat(64), at);
}

/** The main keeper takes someone off the piece, or takes a letter back. */
export async function takeOff(env, { publicCode, userId, id, now }) {
  const piece = await mainKeepersPiece(env, { publicCode, userId });
  const person = rows(await env.DB.prepare(PEOPLE).bind(piece.id).all()).find((row) => row.id === id);
  const takeBack = env.DB.prepare(
    `UPDATE piece_invitations SET taken_back_at = ?4 WHERE ${OPEN} AND (id = ?5 OR email = ?6)`,
  ).bind(piece.id, userId, piece.steward_version, now, id, person?.email.trim().toLowerCase() ?? '');
  if (person) {
    await env.DB.batch([
      endAccess(env, { id, keeperUserId: userId, stewardVersion: piece.steward_version, by: 'keeper', at: now }),
      takeBack,
    ]);
    return;
  }
  if (!(await takeBack.run())?.meta?.changes) throw coded('not_on_it');
}

/** Someone on the piece steps back from it themselves. */
export async function stepBack(env, { publicCode, userId, now }) {
  const access = await env.DB.prepare(
    `SELECT access.invitation_id AS id, access.keeper_user_id, access.steward_version
       FROM artwork_contributor_current_access AS access
       JOIN keeper_pieces AS piece ON piece.id = access.keeper_piece_id
      WHERE piece.public_code = ?1 AND access.contributor_user_id = ?2`,
  ).bind(publicCode, userId).first();
  if (!access) throw coded('not_on_it');
  await endAccess(env, {
    id: access.id, keeperUserId: access.keeper_user_id, stewardVersion: access.steward_version, by: 'self', at: now,
  }).run();
}

/** The invitation behind a link while it can still be answered, or null. */
export async function openInvitation(env, token, now) {
  if (typeof token !== 'string' || !TOKEN.test(token)) return null;
  return env.DB.prepare(
    `SELECT invitation.*, piece.piece_id, piece.public_code, trim(keeper.name) AS keeper_name
       FROM piece_invitations AS invitation
       JOIN keeper_pieces AS piece ON piece.id = invitation.keeper_piece_id
        AND piece.keeper_user_id = invitation.keeper_user_id
        AND piece.steward_version = invitation.steward_version
        AND piece.claimed_at IS NOT NULL AND piece.released_at IS NULL
       JOIN user AS keeper ON keeper.id = invitation.keeper_user_id
      WHERE invitation.token_hash = ?1 AND invitation.accepted_at IS NULL
        AND invitation.taken_back_at IS NULL AND invitation.expires_at > ?2`,
  ).bind(await sha256Hex(token), now).first();
}

/** What the page a link opens may say. */
export async function describeInvitation(env, invitation) {
  return {
    role: invitation.role,
    email: invitation.email,
    from: invitation.keeper_name || null,
    title: await pieceTitle(env, invitation.piece_id),
    artworkId: invitation.piece_id,
    publicCode: invitation.public_code,
  };
}

/** Yes. `email` is the address the signed-in person has proved. */
export async function acceptInvitation(env, invitation, { userId, email, now }) {
  if (email !== invitation.email) throw coded('other_email');
  if (userId === invitation.keeper_user_id) throw coded('own_email');
  const asking = await env.DB.prepare(
    `SELECT 1 AS yes FROM artwork_claim_requests
      WHERE keeper_piece_id = ?1 AND requester_user_id = ?2 AND status = 'pending'`,
  ).bind(invitation.keeper_piece_id, userId).first();
  if (asking) throw coded('asking_for_it');

  const people = rows(await env.DB.prepare(PEOPLE).bind(invitation.keeper_piece_id).all());
  if (invitation.role === 'second' && people.some((person) => person.role === 'second' && person.user_id !== userId)) {
    throw coded('second_exists');
  }
  const before = people.find((person) => person.user_id === userId);
  const access = {
    keeperUserId: invitation.keeper_user_id, stewardVersion: invitation.steward_version,
  };
  // The rules of 033 want the end of one access strictly before the next begins.
  const at = new Date(Date.parse(now) + (before ? 1 : 0)).toISOString();
  const key = `piece-invitation:${invitation.id}`;
  await env.DB.batch([
    ...(before ? [endAccess(env, { ...access, id: before.id, by: 'changed', at: now })] : []),
    env.DB.prepare(
      `INSERT INTO artwork_contributor_invitations
         (id, keeper_piece_id, keeper_user_id, steward_version, intended_recipient_user_id,
          intended_recipient_email, token_hash, idempotency_key, request_fingerprint, invited_at, expires_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?7, ?9, ?10)`,
    ).bind(
      invitation.id, invitation.keeper_piece_id, invitation.keeper_user_id, invitation.steward_version,
      userId, email, invitation.token_hash, key, at, invitation.expires_at,
    ),
    env.DB.prepare(
      `INSERT INTO artwork_contributor_invitation_acceptances
         (invitation_id, accepted_by_user_id, presented_token_hash, idempotency_key, request_fingerprint, accepted_at)
       VALUES (?1, ?2, ?3, ?4, ?3, ?5)`,
    ).bind(invitation.id, userId, invitation.token_hash, key, at),
    env.DB.prepare('UPDATE piece_invitations SET accepted_at = ?2 WHERE id = ?1').bind(invitation.id, at),
  ]);
}

async function secondKeeperEmail(env, keeperPieceId, exceptUserId) {
  const second = await secondKeeperOf(env, keeperPieceId);
  if (!second || second.userId === exceptUserId) return null;
  const person = await env.DB.prepare('SELECT email FROM user WHERE id = ?1').bind(second.userId).first();
  return person?.email || null;
}

/** Someone asks for the piece: its second keeper hears too, and may say no. Soft. */
export async function tellSecondKeeperOfClaim(env, { windowId }) {
  try {
    const claim = pieceIsKeyEnabled() && await env.DB.prepare(
      `SELECT claim.requester_user_id, piece.id, piece.piece_id, piece.public_code
         FROM claim_silence_windows AS silence
         JOIN artwork_claim_requests AS claim ON claim.id = silence.claim_request_id
         JOIN keeper_pieces AS piece ON piece.id = silence.keeper_piece_id
        WHERE silence.id = ?1`,
    ).bind(windowId).first();
    const to = claim && await secondKeeperEmail(env, claim.id, claim.requester_user_id);
    if (!to) return false;
    const title = await pieceTitle(env, claim.piece_id);
    return await sendRegistryEmail(env, {
      to,
      subject: `Someone is asking for ${title}`,
      html: registryLetter({
        heading: `Someone is asking for ${title}`,
        paragraphs: [
          `Someone used the code on the underside of ${title} and asked to become its keeper. Nothing has moved, and its main keeper has been asked too.`,
          'If it is still with you both, open the piece and say so.',
        ],
        link: pieceLink(env, { pieceId: claim.piece_id, publicCode: claim.public_code, answer: true }),
        linkLabel: 'Answer for the piece',
      }),
    });
  } catch (error) {
    console.error('[keepTogether] claim notice not sent:', error?.message);
    return false;
  }
}

/**
 * The piece passed on, and the second keeper's place ended with it. Their
 * address is read before the change, because afterwards nothing holds it.
 */
export async function secondKeeperBeforePassing(env, { keeperPieceId, toUserId }) {
  try {
    return await secondKeeperEmail(env, keeperPieceId, toUserId);
  } catch (error) {
    console.error('[keepTogether] second keeper not read:', error?.message);
    return null;
  }
}

export async function tellSecondKeeperMoved(env, { to, pieceId }) {
  if (!to) return false;
  const title = await pieceTitle(env, pieceId);
  return sendRegistryEmail(env, {
    to,
    subject: `${title} has a new keeper`,
    html: registryLetter({
      heading: `${title} has a new keeper`,
      paragraphs: [`${title} has a new keeper, so your time as its second keeper has ended. What you placed in it stays with it.`],
    }),
  });
}
