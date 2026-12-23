/**
 * The ways a guest leaves for people to reach them (migration 067).
 *
 * Adrian, 23 December 2026 (canon G67): a guest can leave "their Instagram as
 * well or their email or website... They can allow people to connect into them."
 *
 * Rules:
 *   - A website shows beside the words. An email never does: the page only says
 *     that they can be written to, and the site passes the letter on.
 *   - Nobody can be written to until they said yes from their own inbox, and
 *     every letter carries the way to stop. Stopping clears the address.
 *   - A letter is passed on, never kept: only that one was sent, and a one-way
 *     hash of where it came from, to slow a flood.
 */
import { normalizeLink } from './collectorLinks.js';

export const LETTER_MAX = 2000;
/** From one place in an hour, and to one person in a day. */
export const LETTERS_FROM_HOUR = 4;
export const LETTERS_TO_DAY = 10;

function coded(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

export function waysMissing(error) {
  return /no such table:\s*piece_wall_(guest_ways|link_removals|letters)/i.test(String(error?.message));
}

/** A website as typed ("noor.example" or a full address) as https, or null for none. */
export function cleanWebsite(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') throw coded('invalid_website');
  const raw = value.trim().replace(/^http:\/\//i, 'https://');
  if (!raw) return null;
  const link = normalizeLink(raw, 'website');
  if (!link) throw coded('invalid_website');
  return link.url;
}

export function cleanEmail(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') throw coded('invalid_email');
  const email = value.trim();
  if (!email) return null;
  // One plain address: no commas, spaces, brackets or line breaks that could reach a mail header.
  if (email.length > 254 || !/^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[A-Za-z]{2,}$/.test(email)) throw coded('invalid_email');
  return email;
}

/** The key a guest's own inbox holds for one post, worked out again each time and never stored. */
export async function lettersToken(env, postId) {
  const secret = env.CARETAKER_PASSING_SECRET || env.REGISTRY_STEP_UP_SECRET;
  if (typeof secret !== 'string' || secret.length < 32) throw coded('letters_unavailable');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`guest-letters:v1:${postId}`));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function sameText(a, b) {
  if (typeof a !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function send(env, { to, subject, text, replyTo }) {
  if (!env?.RESEND_API_KEY) return false;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `Adrian Rasmussen Art <${env.RESEND_FROM_EMAIL || 'noreply@adrianrasmussen.com'}>`,
      to: [to],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject,
      text,
    }),
  }).catch(() => null);
  return response?.ok === true;
}

const lettersPage = (origin, key, postId, token) => `${origin}/wall/${encodeURIComponent(key)}?letters=${encodeURIComponent(postId)}.${token}`;

/** Whether the ways can be kept yet; asked before the words are placed, so both land or neither does. */
export async function assertWaysReady(db) {
  try {
    await db.prepare('SELECT 1 FROM piece_wall_guest_ways LIMIT 1').first();
  } catch (error) {
    if (waysMissing(error)) throw coded('ways_unavailable');
    throw error;
  }
}

export async function keepGuestWays(env, { postId, website, email, now }) {
  await env.DB.prepare(
    'INSERT INTO piece_wall_guest_ways (post_id, website, email, created_at) VALUES (?1, ?2, ?3, ?4)',
  ).bind(postId, website, email, now).run();
}

/** Ask the owner of the address, in their own inbox, whether people may write to them. Drafted words. */
export async function askGuestLetters(env, { postId, key, email, title, origin }) {
  const token = await lettersToken(env, postId);
  return send(env, {
    to: email,
    subject: `Can people write to you about ${title}?`,
    text: [
      `Your words are with ${title} now.`,
      'You left this email so that people who read them can write to you. Your address is never shown to anyone.',
      `Say yes or no here: ${lettersPage(origin, key, postId, token)}`,
      'If this was not you, do nothing. Nobody can write to you unless you say yes.',
    ].join('\n\n'),
  });
}

/** Yes, or no, from their own inbox. No clears the address for good. */
export async function answerGuestLetters(env, { postId, token, allow, now }) {
  if (typeof postId !== 'string' || typeof allow !== 'boolean') throw coded('invalid_request');
  if (!sameText(token, await lettersToken(env, postId))) throw coded('letters_link_invalid');
  try {
    const result = await env.DB.prepare(allow
      ? 'UPDATE piece_wall_guest_ways SET confirmed_at = COALESCE(confirmed_at, ?2) WHERE post_id = ?1 AND email IS NOT NULL'
      : 'UPDATE piece_wall_guest_ways SET email = NULL, stopped_at = COALESCE(stopped_at, ?2) WHERE post_id = ?1').bind(postId, now).run();
    if (!result?.meta?.changes) throw coded('letters_link_invalid');
    return { letters: allow };
  } catch (error) {
    if (waysMissing(error)) throw coded('ways_unavailable');
    throw error;
  }
}

/** Taking the words down takes the address with them. */
export async function forgetGuestEmail(db, { postId, now }) {
  try {
    await db.prepare('UPDATE piece_wall_guest_ways SET email = NULL, stopped_at = COALESCE(stopped_at, ?2) WHERE post_id = ?1').bind(postId, now).run();
  } catch (error) {
    if (!waysMissing(error)) throw error;
  }
}

/** What stands beside each post: a website, and whether its writer can be written to. */
export async function readGuestWays(db, postIds) {
  const ways = new Map();
  if (!postIds.length) return ways;
  const marks = postIds.map((_, i) => `?${i + 1}`).join(', ');
  try {
    const found = await db.prepare(
      `SELECT post_id, website, (email IS NOT NULL AND confirmed_at IS NOT NULL) AS letters
         FROM piece_wall_guest_ways WHERE post_id IN (${marks})`,
    ).bind(...postIds).all();
    for (const row of found?.results ?? []) ways.set(row.post_id, { website: row.website ?? null, letters: Number(row.letters) === 1 });
  } catch (error) {
    if (!waysMissing(error)) throw error;
  }
  return ways;
}

/** Which ways a holder took down, by post. */
export async function readLinkRemovals(db, postIds) {
  const gone = new Map();
  if (!postIds.length) return gone;
  const marks = postIds.map((_, i) => `?${i + 1}`).join(', ');
  try {
    const found = await db.prepare(
      `SELECT post_id, link FROM piece_wall_link_removals WHERE restored_at IS NULL AND post_id IN (${marks})`,
    ).bind(...postIds).all();
    for (const row of found?.results ?? []) gone.set(row.post_id, (gone.get(row.post_id) ?? new Set()).add(row.link));
  } catch (error) {
    if (!waysMissing(error)) throw error;
  }
  return gone;
}

/** Pass a letter on to a guest who said yes. Its words are sent and not kept. */
export async function passLetter(env, { postId, key, title, name, from, words, ipHash, origin, now }) {
  const replyTo = cleanEmail(from);
  if (!replyTo) throw coded('invalid_email');
  const body = typeof words === 'string' ? words.replace(/\r\n/g, '\n').trim() : '';
  if (!body || body.length > LETTER_MAX) throw coded('invalid_post');
  const who = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  if (typeof ipHash !== 'string' || ipHash.length < 16) throw coded('invalid_post');
  try {
    const guest = await env.DB.prepare(
      `SELECT email FROM piece_wall_guest_ways way WHERE post_id = ?1 AND email IS NOT NULL AND confirmed_at IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM piece_wall_link_removals gone WHERE gone.post_id = way.post_id AND gone.link = 'email' AND gone.restored_at IS NULL)`,
    ).bind(postId).first();
    if (!guest) throw coded('letters_closed');
    const hourAgo = new Date(Date.parse(now) - 3_600_000).toISOString();
    const dayAgo = new Date(Date.parse(now) - 86_400_000).toISOString();
    const recent = await env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM piece_wall_letters WHERE ip_hash = ?1 AND created_at > ?2) AS sent,
              (SELECT COUNT(*) FROM piece_wall_letters WHERE post_id = ?3 AND created_at > ?4) AS got`,
    ).bind(ipHash, hourAgo, postId, dayAgo).first();
    if (Number(recent?.sent ?? 0) >= LETTERS_FROM_HOUR || Number(recent?.got ?? 0) >= LETTERS_TO_DAY) throw coded('wall_slow_down');
    // Counted before it is sent, so a flood of failures is slowed too.
    await env.DB.prepare('INSERT INTO piece_wall_letters (id, post_id, ip_hash, created_at) VALUES (?1, ?2, ?3, ?4)')
      .bind(`pwl-${crypto.randomUUID()}`, postId, ipHash, now).run();
    const token = await lettersToken(env, postId);
    const sent = await send(env, {
      to: guest.email,
      replyTo,
      subject: `Someone wrote to you about ${title}`,
      text: [
        `${who || 'Someone'} read what you left with ${title}, and wrote to you:`,
        body,
        `To answer, reply to this email. It goes to them at ${replyTo}, and they will see your address.`,
        `To stop letters like this: ${lettersPage(origin, key, postId, token)}`,
      ].join('\n\n'),
    });
    if (!sent) throw coded('letter_failed');
    return { sent: true };
  } catch (error) {
    if (waysMissing(error)) throw coded('letters_closed');
    throw error;
  }
}
