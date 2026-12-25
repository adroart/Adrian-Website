/**
 * A keeper's backup email (migration 069).
 *
 * The code under a piece lets a stranger ask for it. What stops them is the
 * keeper hearing about it, so every letter about a claim or a change of keeper
 * also goes to a second address the keeper chose, and one tap there says no.
 * The same address lets a keeper back in when they lose their main email.
 *
 * An address counts only after its owner said yes from that inbox. Links carry
 * their secret after the #, which a browser never sends to a server, and only
 * its hash is stored. Opening a link changes nothing; the button on the page
 * does, so a mail scanner that follows links can never answer for anyone.
 */
import { legacyEnabled, isMissingTableError } from './keeper.js';
import { LAUNCH_FLAGS } from '../../../launchFlags.ts';
import {
  REGISTRY_CONTACT, pieceTitle, registryLetter, sendRegistryEmail,
} from './registryMail.js';

const DAY_MS = 86_400_000;
const LINK_DAYS = { confirm: 7, refuse: 40, recover: 1 };
/** How many links of one kind an account can be sent in an hour. */
const LINKS_PER_HOUR = 5;
const EMAIL = /^[^\s@<>"',;:\\]+@[^\s@<>"',;:\\]+\.[^\s@<>"',;:\\]{2,}$/;
const TOKEN = /^[0-9a-f]{64}$/;

export function pieceIsKeyEnabled() {
  return legacyEnabled() && Boolean(LAUNCH_FLAGS.pieceIsKey);
}

function coded(code) {
  return Object.assign(new Error(code), { code });
}

export function normalizeBackupEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length >= 5 && email.length <= 254 && EMAIL.test(email) ? email : null;
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function mainEmail(db, userId) {
  const row = await db.prepare('SELECT email FROM user WHERE id = ?1').bind(userId).first();
  return typeof row?.email === 'string' ? row.email.trim().toLowerCase() : null;
}

/** What the keeper's own page shows. */
export async function readBackupEmail(env, userId) {
  const row = await env.DB.prepare(
    'SELECT email, confirmed_at FROM keeper_backup_emails WHERE user_id = ?1',
  ).bind(userId).first();
  return row ? { email: row.email, confirmed: Boolean(row.confirmed_at) } : null;
}

/** The address letters may go to, or null. Quiet when 069 is not applied. */
async function confirmedBackup(env, userId) {
  if (!pieceIsKeyEnabled() || !userId) return null;
  try {
    const backup = await readBackupEmail(env, userId);
    return backup?.confirmed ? backup.email : null;
  } catch (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
}

export function mintAnswerToken() {
  return [...crypto.getRandomValues(new Uint8Array(32))]
    .map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** What is stored in place of a token, or null for something that is not one. */
export async function answerTokenHash(token) {
  return typeof token === 'string' && TOKEN.test(token) ? sha256Hex(token) : null;
}

export function answerLinkUrl(env, token) {
  return `${env?.PUBLIC_SITE_URL || 'https://adrianrasmussen.com'}/keep#answer=${token}`;
}

async function createLink(env, { userId, email, purpose, windowId = null, now }) {
  const token = mintAnswerToken();
  await env.DB.prepare(
    `INSERT INTO keeper_backup_links
       (token_hash, user_id, email, purpose, window_id, created_at, expires_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
  ).bind(
    await answerTokenHash(token), userId, email, purpose, windowId, now,
    new Date(Date.parse(now) + LINK_DAYS[purpose] * DAY_MS).toISOString(),
  ).run();
  return answerLinkUrl(env, token);
}

async function tooManyLinks(env, { userId, purpose, now }) {
  const row = await env.DB.prepare(
    'SELECT COUNT(*) AS sent FROM keeper_backup_links WHERE user_id = ?1 AND purpose = ?2 AND created_at > ?3',
  ).bind(userId, purpose, new Date(Date.parse(now) - 3_600_000).toISOString()).first();
  return Number(row?.sent ?? 0) >= LINKS_PER_HOUR;
}

/** Keep a new address, unconfirmed, and write to it. The one before it is told. */
export async function setBackupEmail(env, { userId, email: raw, now }) {
  const email = normalizeBackupEmail(raw);
  if (!email) throw coded('invalid_email');
  if (email === await mainEmail(env.DB, userId)) throw coded('same_as_main');
  const before = await readBackupEmail(env, userId);
  if (before?.confirmed && before.email === email) return before;
  if (await tooManyLinks(env, { userId, purpose: 'confirm', now })) throw coded('too_many');

  await env.DB.prepare(
    `INSERT INTO keeper_backup_emails (user_id, email, confirmed_at, created_at)
     VALUES (?1, ?2, NULL, ?3)
     ON CONFLICT(user_id) DO UPDATE SET
       email = excluded.email, confirmed_at = NULL, created_at = excluded.created_at`,
  ).bind(userId, email, now).run();
  const link = await createLink(env, { userId, email, purpose: 'confirm', now });
  const sent = await sendRegistryEmail(env, {
    to: email,
    subject: 'Say yes to being a backup email',
    html: registryLetter({
      heading: 'One tap, and this inbox protects a piece',
      paragraphs: [
        'Someone who keeps a piece by Adrian Rasmussen chose this address as their backup. If anyone ever tries to take the piece, we will write here too.',
        'If this was not you, leave it. Nothing happens without your yes.',
      ],
      link,
      linkLabel: 'Yes, this is my backup email',
    }),
  });
  if (before?.confirmed) await tellReplaced(env, before.email);
  return { email, confirmed: false, sent };
}

export async function removeBackupEmail(env, { userId }) {
  const before = await readBackupEmail(env, userId);
  await env.DB.prepare('DELETE FROM keeper_backup_emails WHERE user_id = ?1').bind(userId).run();
  if (before?.confirmed) await tellReplaced(env, before.email);
}

function tellReplaced(env, to) {
  return sendRegistryEmail(env, {
    to,
    subject: 'This is no longer a backup email',
    html: registryLetter({
      heading: 'This is no longer a backup email',
      paragraphs: [
        'The keeper of a piece by Adrian Rasmussen changed their backup email, so we will not write here about it again.',
        `If that was not you, write to ${REGISTRY_CONTACT} and Adrian will look at it himself.`,
      ],
    }),
  });
}

/**
 * The letter about a claim, at the backup address, with its own one-tap no.
 * Soft: the main letter is the one the thirty days are counted from.
 */
export async function sendBackupClaimNotice(env, { userId, windowId, pieceId, now }) {
  try {
    const to = await confirmedBackup(env, userId);
    if (!to) return false;
    const title = await pieceTitle(env, pieceId);
    return await sendRegistryEmail(env, {
      to,
      subject: `Someone is asking for ${title}`,
      html: registryLetter({
        heading: `Someone is asking for ${title}`,
        paragraphs: [
          `Someone scanned the code on the underside of ${title} and asked to become its keeper. Nothing has moved.`,
          'If you did not hand it to them, say so here. One tap is enough, and you do not need to sign in.',
        ],
        link: await createLink(env, { userId, email: to, purpose: 'refuse', windowId, now }),
        linkLabel: 'It is still mine',
      }),
    });
  } catch (error) {
    console.error('[backupEmail] claim notice not sent:', error?.message);
    return false;
  }
}

/** Tells the backup address of a past keeper that the piece has moved. */
export async function sendBackupMovedNotice(env, { userId, pieceId }) {
  try {
    const to = await confirmedBackup(env, userId);
    if (!to) return false;
    const title = await pieceTitle(env, pieceId);
    return await sendRegistryEmail(env, {
      to,
      subject: `${title} has a new keeper`,
      html: registryLetter({
        heading: `${title} has a new keeper`,
        paragraphs: [
          `${title} has a new keeper. Everything placed in it stays with it.`,
          `If this is not right, write to ${REGISTRY_CONTACT} and Adrian will look at it himself.`,
        ],
      }),
    });
  } catch (error) {
    console.error('[backupEmail] moved notice not sent:', error?.message);
    return false;
  }
}

/**
 * A keeper who lost their main email. Says nothing about whether the address
 * is known, so it can never be used to find out who keeps a piece.
 */
export async function sendRecovery(env, { email: raw, now }) {
  const email = normalizeBackupEmail(raw);
  if (!email) throw coded('invalid_email');
  const rows = await env.DB.prepare(
    'SELECT user_id FROM keeper_backup_emails WHERE email = ?1 AND confirmed_at IS NOT NULL LIMIT 3',
  ).bind(email).all();
  for (const { user_id: userId } of rows?.results ?? []) {
    if (await tooManyLinks(env, { userId, purpose: 'recover', now })) continue;
    await sendRegistryEmail(env, {
      to: email,
      subject: 'Come back in with this email',
      html: registryLetter({
        heading: 'Come back in with this email',
        paragraphs: [
          'You asked to come back in with your backup email. One tap makes this your main email, and you sign in with it from then on. The link works for one day.',
          'If this was not you, leave it. Nothing changes.',
        ],
        link: await createLink(env, { userId, email, purpose: 'recover', now }),
        linkLabel: 'Make this my email',
      }),
    });
  }
}

/** The link's row while it can still be used, or null. */
export async function openBackupLink(env, token, now) {
  const hash = await answerTokenHash(token);
  if (!hash) return null;
  const link = await env.DB.prepare(
    `SELECT link.token_hash, link.user_id, link.email, link.purpose, link.window_id,
            piece.piece_id, piece.public_code, silence.status AS window_status
       FROM keeper_backup_links AS link
       JOIN keeper_backup_emails AS backup
         ON backup.user_id = link.user_id AND backup.email = link.email
       LEFT JOIN claim_silence_windows AS silence ON silence.id = link.window_id
       LEFT JOIN keeper_pieces AS piece ON piece.id = silence.keeper_piece_id
      WHERE link.token_hash = ?1 AND link.used_at IS NULL AND link.expires_at > ?2
        AND (link.purpose = 'confirm' OR backup.confirmed_at IS NOT NULL)`,
  ).bind(hash, now).first();
  if (!link) return null;
  if (link.purpose === 'refuse' && !['open', 'reminded'].includes(link.window_status)) return null;
  return link;
}

export function useLinkStatement(env, link, now) {
  return env.DB.prepare(
    'UPDATE keeper_backup_links SET used_at = ?2 WHERE token_hash = ?1 AND used_at IS NULL',
  ).bind(link.token_hash, now);
}

export async function confirmBackupEmail(env, link, now) {
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE keeper_backup_emails SET confirmed_at = COALESCE(confirmed_at, ?3)
        WHERE user_id = ?1 AND email = ?2`,
    ).bind(link.user_id, link.email, now),
    useLinkStatement(env, link, now),
  ]);
}

/**
 * The backup becomes the main email. Everyone signed in is signed out, the
 * password and any linked sign-in go with the old address, and it is told.
 */
export async function recoverWithBackup(env, link, now) {
  const taken = await env.DB.prepare('SELECT id FROM user WHERE lower(email) = ?1 AND id <> ?2')
    .bind(link.email, link.user_id).first();
  if (taken) throw coded('email_in_use');
  const old = await mainEmail(env.DB, link.user_id);
  await env.DB.batch([
    env.DB.prepare('UPDATE user SET email = ?2, emailVerified = 1, updatedAt = ?3 WHERE id = ?1')
      .bind(link.user_id, link.email, Date.parse(now)),
    env.DB.prepare('UPDATE users SET email = ?2 WHERE auth_user_id = ?1').bind(link.user_id, link.email),
    env.DB.prepare('DELETE FROM session WHERE userId = ?1').bind(link.user_id),
    env.DB.prepare('DELETE FROM account WHERE userId = ?1').bind(link.user_id),
    useLinkStatement(env, link, now),
    env.DB.prepare('DELETE FROM keeper_backup_emails WHERE user_id = ?1').bind(link.user_id),
  ]);
  if (old) {
    await sendRegistryEmail(env, {
      to: old,
      subject: 'You sign in with another email now',
      html: registryLetter({
        heading: 'You sign in with another email now',
        paragraphs: [
          'The backup email on your account became its main email, so this address no longer opens it.',
          `If that was not you, write to ${REGISTRY_CONTACT} and Adrian will look at it himself.`,
        ],
      }),
    });
  }
}
