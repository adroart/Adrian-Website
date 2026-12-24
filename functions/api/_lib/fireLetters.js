/**
 * The letter a keeper gets when someone feeds their piece's fire (migration
 * 068, canon/rulings.md G70). It carries the words themselves, gathers what
 * comes within a day into one letter, never says how many, and has one link
 * that stops these letters for this piece.
 *
 * The first words go out at once. What comes in the next day waits, and goes
 * with the next words after it, or with the registry's timed run
 * (collector/letters-runner.js) if nothing else comes.
 *
 * Soft throughout: words are never lost or refused because a letter failed.
 */
import { isPublicRegistryCode } from '../../../utils/publicRegistry.ts';
import { wallFor, wordsSince } from './pieceWall.js';
import { pieceIsKeyEnabled } from './backupEmail.js';
import { isMissingTableError } from './keeper.js';
import { escapeHtml, pieceTitle, sendRegistryEmail } from './registryMail.js';

export const GATHER_HOURS = 24;
export const LETTER_WORDS = 8;
const TOKEN = /^[a-f0-9]{48}$/;

function newToken() {
  return [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function origin(env) {
  return env?.PUBLIC_SITE_URL || 'https://adrianrasmussen.com';
}

export function fireLetter({ title, words, more, fireLink, stopLink }) {
  const each = words.map(({ body, name }) => `
  <blockquote style="margin:0 0 24px;padding:0 0 0 16px;border-left:2px solid #c9a66b">
    <p style="line-height:1.7;margin:0;white-space:pre-line">${escapeHtml(body)}</p>
    <p style="line-height:1.7;margin:4px 0 0;color:#7a6a58">${escapeHtml(name)}</p>
  </blockquote>`).join('');
  return `
<div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;color:#3d3024">
  <h2 style="font-size:22px;font-weight:400;margin-bottom:24px">Someone fed the fire of ${escapeHtml(title)}</h2>${each}
  ${more ? '<p style="line-height:1.7">There are more words waiting at its fire.</p>' : ''}
  <p style="line-height:1.7"><a href="${escapeHtml(fireLink)}">Visit its fire</a></p>
  <p style="line-height:1.7;margin-top:40px;font-size:14px;color:#7a6a58"><a style="color:#7a6a58" href="${escapeHtml(stopLink)}">Stop these emails</a></p>
</div>`.trim();
}

async function rowFor(env, { publicCode, userId, now }) {
  await env.DB.prepare(
    `INSERT INTO fire_letters (public_code, user_id, stop_token, created_at) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT(public_code, user_id) DO NOTHING`,
  ).bind(publicCode, userId, newToken(), now).run();
  return env.DB.prepare(
    'SELECT stop_token, last_sent_at, stopped_at FROM fire_letters WHERE public_code = ?1 AND user_id = ?2',
  ).bind(publicCode, userId).first();
}

/** Sends one keeper what their fire was fed since their last letter, if it is time. True when a letter went. */
async function writeToKeeper(env, { wall, userId, keeperSince, now }) {
  const publicCode = wall.key;
  const row = await rowFor(env, { publicCode, userId, now });
  if (!row || row.stopped_at) return false;
  if (row.last_sent_at && Date.parse(now) - Date.parse(row.last_sent_at) < GATHER_HOURS * 3_600_000) return false;
  // Never words from before their time: those were the last keeper's letters.
  const since = [row.last_sent_at, keeperSince].filter(Boolean).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  if (!since) return false;
  const found = await wordsSince(env, { publicCode, since, until: now, notBy: userId, limit: LETTER_WORDS + 1 });
  if (!found.length) return false;
  const person = await env.DB.prepare('SELECT email FROM user WHERE id = ?1 AND emailVerified = 1').bind(userId).first();
  if (!person?.email) return false;

  // Claim this letter first, so two people feeding the fire at once send one.
  const claimed = await env.DB.prepare(
    `UPDATE fire_letters SET last_sent_at = ?3
      WHERE public_code = ?1 AND user_id = ?2 AND stopped_at IS NULL AND last_sent_at IS ?4`,
  ).bind(publicCode, userId, now, row.last_sent_at ?? null).run();
  if (!claimed?.meta?.changes) return false;

  const title = await pieceTitle(env, wall.artworkId);
  const stopLink = `${origin(env)}/api/fire-letters?stop=${row.stop_token}`;
  const sent = await sendRegistryEmail(env, {
    to: person.email,
    subject: `Someone fed the fire of ${title}`,
    html: fireLetter({
      title,
      words: found.slice(0, LETTER_WORDS),
      more: found.length > LETTER_WORDS,
      fireLink: `${origin(env)}/wall/${publicCode}`,
      stopLink,
    }),
    // Mail apps show their own Unsubscribe button from these (RFC 8058).
    headers: { 'List-Unsubscribe': `<${stopLink}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  });
  if (!sent) {
    // The words wait for the next letter instead of being lost.
    await env.DB.prepare(
      'UPDATE fire_letters SET last_sent_at = ?3 WHERE public_code = ?1 AND user_id = ?2 AND last_sent_at = ?4',
    ).bind(publicCode, userId, row.last_sent_at ?? null, now).run();
  }
  return sent;
}

/** After someone feeds a piece's fire. Never throws. `by` is who left the words. */
export async function tellKeeperOfFire(env, { publicCode, by = null, now = new Date().toISOString() }) {
  if (!env?.DB || !isPublicRegistryCode(publicCode)) return false;
  try {
    const wall = await wallFor(env, publicCode);
    // The studio is not written to: it sees every wall in its own room.
    if (!wall.keeperUserId) return false;
    // Two keepers are each told what the other leaves, never what they left themselves.
    let sent = false;
    for (const { userId, since } of [{ userId: wall.keeperUserId, since: wall.keeperSince }, wall.second].filter(Boolean)) {
      if (userId !== by && await writeToKeeper(env, { wall, userId, keeperSince: since, now })) sent = true;
    }
    return sent;
  } catch (error) {
    console.error('[fireLetters] letter failed:', error?.message);
    return false;
  }
}

/** The timed run: letters for words that came inside the gathering day and still wait. */
export async function runFireLetterSweep(env, { now = new Date().toISOString(), limit = 25 } = {}) {
  try {
    const before = new Date(Date.parse(now) - GATHER_HOURS * 3_600_000).toISOString();
    const waiting = (keeper, fed = 'post') => env.DB.prepare(
      `SELECT DISTINCT letter.public_code FROM fire_letters letter
         JOIN keeper_pieces piece ON piece.public_code = letter.public_code
          AND ${keeper} AND piece.released_at IS NULL
        WHERE letter.stopped_at IS NULL AND (letter.last_sent_at IS NULL OR julianday(letter.last_sent_at) <= julianday(?1))
          AND EXISTS (SELECT 1 FROM piece_wall_posts post ${fed === 'added' ? "JOIN words_added added ON added.target_kind = 'post' AND added.target_id = post.id" : ''}
            WHERE post.artwork_id = letter.public_code AND post.removed_at IS NULL
              AND post.approved_at IS NOT NULL AND ${fed}.author_user_id <> letter.user_id
              AND julianday(${fed}.created_at) > MAX(COALESCE(julianday(letter.last_sent_at), 0), julianday(piece.claimed_at))
              AND NOT EXISTS (SELECT 1 FROM piece_wall_keeper_removals kept
                WHERE kept.post_id = post.id AND kept.restored_at IS NULL))
        ORDER BY letter.last_sent_at ASC LIMIT ?2`,
    ).bind(before, limit).all();
    const main = 'piece.keeper_user_id = letter.user_id';
    const either = `(${main} OR letter.user_id = (SELECT user_id FROM piece_second_keepers WHERE keeper_piece_id = piece.id))`;
    const gather = (fed) => waiting(pieceIsKeyEnabled() ? either : main, fed).catch((error) => {
      if (!isMissingTableError(error)) throw error;
      return waiting(main, fed);
    });
    const { results } = await gather('post');
    // Words written on under earlier ones (G78); nothing before migration 072.
    const more = await gather('added').catch((error) => {
      if (!isMissingTableError(error)) throw error;
      return { results: [] };
    });
    let sent = 0;
    const codes = new Set([...(results ?? []), ...(more.results ?? [])].map((row) => row.public_code));
    for (const publicCode of codes) if (await tellKeeperOfFire(env, { publicCode, now })) sent += 1;
    return { sent };
  } catch (error) {
    console.error('[fireLetters] sweep failed:', error?.message);
    return { sent: 0 };
  }
}

/** Stop these letters, or start them again. Returns the piece's code, or null for a link we never sent. */
export async function setFireLetters(env, { token, stop, now = new Date().toISOString() }) {
  if (typeof token !== 'string' || !TOKEN.test(token)) return null;
  // Starting again begins from now: what came while they were stopped is at the fire, not in the post.
  const row = await env.DB.prepare(
    stop
      ? 'UPDATE fire_letters SET stopped_at = COALESCE(stopped_at, ?2) WHERE stop_token = ?1 RETURNING public_code'
      : `UPDATE fire_letters SET last_sent_at = CASE WHEN stopped_at IS NULL THEN last_sent_at ELSE ?2 END,
           stopped_at = NULL WHERE stop_token = ?1 RETURNING public_code`,
  ).bind(token, now).first();
  return row?.public_code ?? null;
}
