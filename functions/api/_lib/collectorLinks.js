/**
 * Who a caretaker is, in their own links (migration 062).
 *
 * Adrian, 16 December 2026: the dreams wall is "not only a wall for their
 * dreams" but a place people connect and share who they are, "if they choose
 * to, they can have their Instagram. They could have links to the things that
 * they are sharing through it." The words of the screen are locked in
 * components/collector/copy.ts ("Your links").
 *
 * Rules:
 *   - A person keeps up to eight links. Only https. A bare handle for a known
 *     place (Instagram, X, Facebook, TikTok, YouTube) becomes its address.
 *   - Links show nowhere until the person ticks "share my links"
 *     (showNameNote: "Your links and your work are separate ticks").
 *   - On the wall they show ONLY under a dream that is already signed
 *     (functions/api/_lib/dreamsWall.js), never on an unsigned dream and never
 *     on a garden answer, so a link can never unmask an anonymous writer.
 *   - Clearing the list removes every row.
 */

export const LINK_KINDS = Object.freeze(['website', 'instagram', 'x', 'facebook', 'tiktok', 'youtube', 'other']);
export const MAX_LINKS = 8;
/** "Draws books for children." and "Trading drawings by post.": short, their own words. */
export const MAX_LINE = 160;

/** One short line of their own, or null for none. Throws invalid_links when too long. */
export function normalizeLine(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw coded('invalid_links');
  const line = value.replace(/\s+/g, ' ').trim();
  if (!line) return null;
  if (line.length > MAX_LINE) throw coded('invalid_links');
  return line;
}

/** A tag as typed ("@Name.Here") to its stored form ("name.here"), or null for none. */
export function normalizeTag(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw coded('invalid_tag');
  const tag = value.trim().replace(/^@/, '').toLowerCase();
  if (!tag) return null;
  if (!/^[a-z0-9._]{2,30}$/.test(tag)) throw coded('invalid_tag');
  return tag;
}

function safeLine(value) {
  return typeof value === 'string' && value.trim() && value.length <= MAX_LINE ? value.trim() : null;
}

const HANDLE_HOMES = Object.freeze({
  instagram: { base: 'https://www.instagram.com/', hosts: ['instagram.com', 'www.instagram.com'] },
  x: { base: 'https://x.com/', hosts: ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'] },
  facebook: { base: 'https://www.facebook.com/', hosts: ['facebook.com', 'www.facebook.com', 'm.facebook.com'] },
  tiktok: { base: 'https://www.tiktok.com/@', hosts: ['tiktok.com', 'www.tiktok.com'] },
  youtube: { base: 'https://www.youtube.com/@', hosts: ['youtube.com', 'www.youtube.com', 'm.youtube.com'] },
});

function coded(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function missingTable(error) {
  return /no such table:\s*collector_person_link/i.test(String(error?.message));
}

function kindOfHost(host) {
  for (const [kind, home] of Object.entries(HANDLE_HOMES)) {
    if (home.hosts.includes(host)) return kind;
  }
  return null;
}

/**
 * One link as typed, to { kind, url }, or null when it is not a link we keep.
 * `kind` is a hint: a handle needs it, a full address finds its own.
 */
export function normalizeLink(input, kindHint = null) {
  if (typeof input !== 'string') return null;
  const raw = input.trim();
  if (!raw || raw.length > 300 || /\s/.test(raw)) return null;
  const hint = LINK_KINDS.includes(kindHint) ? kindHint : null;

  const handle = /^@?([A-Za-z0-9._-]{1,60})$/.exec(raw);
  const home = hint ? HANDLE_HOMES[hint] : null;
  if (handle && home && !home.hosts.some((host) => raw.toLowerCase().startsWith(host))) {
    return { kind: hint, url: `${home.base}${handle[1]}` };
  }

  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  if (!url.hostname.includes('.')) return null;
  const href = url.toString();
  if (href.length < 12 || href.length > 300) return null;
  const host = url.hostname.toLowerCase();
  const found = kindOfHost(host);
  return { kind: found ?? (hint === 'other' ? 'other' : 'website'), url: href };
}

/** The short words a link shows as: "@name" for a known place, else its host. */
export function linkLabel(link) {
  try {
    const url = new URL(link.url);
    if (HANDLE_HOMES[link.kind]) {
      const first = url.pathname.split('/').filter(Boolean)[0] ?? '';
      const name = first.replace(/^@/, '');
      if (name) return `@${name}`;
    }
    return url.hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Validate a whole list sent by the person. Throws invalid_links. */
export function normalizeLinkList(list) {
  if (!Array.isArray(list) || list.length > MAX_LINKS) throw coded('invalid_links');
  const out = [];
  const seen = new Set();
  for (const item of list) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw coded('invalid_links');
    const keys = Object.keys(item);
    if (!keys.every((key) => key === 'url' || key === 'kind')) throw coded('invalid_links');
    const link = normalizeLink(item.url, item.kind ?? null);
    if (!link) throw coded('invalid_links');
    if (seen.has(link.url)) continue;
    seen.add(link.url);
    out.push(link);
  }
  return out;
}

/** The person's own links and their tick. */
export async function getCollectorLinks(env, { userId }) {
  if (!env?.DB) throw coded('db_not_configured');
  try {
    const [list, sharing] = await Promise.all([
      env.DB.prepare(
        'SELECT kind, url FROM collector_person_links WHERE auth_user_id = ?1 ORDER BY position',
      ).bind(userId).all(),
      env.DB.prepare(
        'SELECT share_links, about, open_to, tag FROM collector_person_link_sharing WHERE auth_user_id = ?1',
      ).bind(userId).first(),
    ]);
    return {
      links: (list?.results ?? []).map((row) => ({ kind: row.kind, url: row.url })),
      shareLinks: sharing?.share_links === 1,
      about: safeLine(sharing?.about),
      openTo: safeLine(sharing?.open_to),
      tag: typeof sharing?.tag === 'string' ? sharing.tag : null,
    };
  } catch (error) {
    if (missingTable(error)) throw coded('links_unavailable');
    throw error;
  }
}

/** Replace the person's links and tick in one batch. */
export async function setCollectorLinks(env, {
  userId, links, shareLinks, about = null, openTo = null, tag = null, now = new Date().toISOString(),
}) {
  if (!env?.DB) throw coded('db_not_configured');
  if (typeof userId !== 'string' || !userId) throw coded('invalid_request');
  if (typeof shareLinks !== 'boolean') throw coded('invalid_links');
  if (typeof env.DB.batch !== 'function') throw coded('atomic_write_unavailable');
  const clean = normalizeLinkList(links);
  const aboutLine = normalizeLine(about);
  const openLine = normalizeLine(openTo);
  const tagName = normalizeTag(tag);
  const statements = [
    env.DB.prepare('DELETE FROM collector_person_links WHERE auth_user_id = ?1').bind(userId),
    ...clean.map((link, position) => env.DB.prepare(
      `INSERT INTO collector_person_links (id, auth_user_id, position, kind, url, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
    ).bind(`cpl-${crypto.randomUUID()}`, userId, position, link.kind, link.url, now)),
    env.DB.prepare(
      `INSERT INTO collector_person_link_sharing (auth_user_id, share_links, about, open_to, tag, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT(auth_user_id) DO UPDATE SET share_links = excluded.share_links,
         about = excluded.about, open_to = excluded.open_to, tag = excluded.tag, updated_at = excluded.updated_at`,
    ).bind(userId, shareLinks ? 1 : 0, aboutLine, openLine, tagName, now),
  ];
  try {
    await env.DB.batch(statements);
  } catch (error) {
    if (missingTable(error)) throw coded('links_unavailable');
    if (/UNIQUE constraint failed: collector_person_link_sharing\.tag/i.test(String(error?.message))) throw coded('tag_taken');
    throw error;
  }
  return { links: clean, shareLinks, about: aboutLine, openTo: openLine, tag: tagName };
}

/**
 * What each writer shares of who they are, keyed by their account id: their
 * links and their two short lines. Only people whose tick is on. Never throws
 * for a database without migration 062. The ids never leave the server.
 */
export async function readSharedPeople(db, authorIds) {
  const ids = [...new Set(authorIds.filter((id) => typeof id === 'string' && id))];
  const found = new Map();
  if (!ids.length) return found;
  try {
    const marks = ids.map((_, index) => `?${index + 1}`).join(', ');
    const [shared, list] = await Promise.all([
      db.prepare(
        `SELECT auth_user_id, about, open_to FROM collector_person_link_sharing
          WHERE share_links = 1 AND auth_user_id IN (${marks})`,
      ).bind(...ids).all(),
      db.prepare(
        `SELECT link.auth_user_id, link.kind, link.url
           FROM collector_person_links link
           JOIN collector_person_link_sharing sharing ON sharing.auth_user_id = link.auth_user_id
          WHERE sharing.share_links = 1 AND link.auth_user_id IN (${marks})
          ORDER BY link.auth_user_id, link.position`,
      ).bind(...ids).all(),
    ]);
    for (const row of shared?.results ?? []) {
      found.set(row.auth_user_id, { links: [], about: safeLine(row.about), openTo: safeLine(row.open_to) });
    }
    for (const row of list?.results ?? []) {
      const person = found.get(row.auth_user_id);
      const link = normalizeLink(row.url);
      if (!person || !link || person.links.length >= MAX_LINKS) continue;
      person.links.push({ kind: LINK_KINDS.includes(row.kind) ? row.kind : link.kind, url: link.url });
    }
  } catch {
    return new Map();
  }
  return found;
}

/** Each writer's chosen tag, keyed by account id. A tag is public by choice, so no tick. */
export async function readTags(db, authorIds) {
  const ids = [...new Set(authorIds.filter((id) => typeof id === 'string' && id))];
  const found = new Map();
  if (!ids.length) return found;
  try {
    const marks = ids.map((_, index) => `?${index + 1}`).join(', ');
    const result = await db.prepare(
      `SELECT auth_user_id, tag FROM collector_person_link_sharing WHERE tag IS NOT NULL AND auth_user_id IN (${marks})`,
    ).bind(...ids).all();
    for (const row of result?.results ?? []) {
      if (typeof row.tag === 'string' && /^[a-z0-9._]{2,30}$/.test(row.tag)) found.set(row.auth_user_id, row.tag);
    }
  } catch {
    return new Map();
  }
  return found;
}
