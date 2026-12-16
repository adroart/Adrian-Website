/**
 * A wall of words for each piece (migration 063).
 *
 * Adrian, 16 December 2026: "if there's a QR by a public art project, people
 * could put their dreams in it as well maybe people could even respond to each
 * other's and people can have their own name and tag and contact or account.
 * It's like a way to fuse the energy into the art piece that they're publicly
 * viewing... A digital wall for the piece itself."
 *
 * Rules:
 *   - Anyone may read a wall. Writing needs an account with a verified email.
 *   - A post stands on the wall or answers one that does (one level).
 *   - Each post shows its writer's name and tag; their links and two short
 *     lines only where they ticked "share my links" (collectorLinks.js).
 *   - Never shown: an account id, an email, a birth detail, anything taken down.
 *   - Floods are held back: a few posts a minute, a few dozen a day, per person.
 *   - Adrian can take any post down (kept, with why); a writer can take down
 *     their own; anyone signed in can mark one for Adrian to look at.
 *   - WALL_NEEDS_APPROVAL: false today (words show as posted). Set true and
 *     posts wait for approveWallPost before they show.
 */
import { FULL_ARCHIVE } from '../../../data/mockData.ts';
import { readSharedPeople, readTags } from './collectorLinks.js';

export const WALL_NEEDS_APPROVAL = false;
export const WALL_MAX_BODY = 2000;
export const WALL_PAGE = 40;
export const WALL_PER_MINUTE = 3;
export const WALL_PER_DAY = 30;

const works = new Set(FULL_ARCHIVE.map((art) => art.id));

function coded(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function missingTable(error) {
  return /no such table:\s*piece_wall/i.test(String(error?.message));
}

function rows(result) {
  return Array.isArray(result) ? result : (result?.results ?? []);
}

export function isWallWork(artworkId) {
  return typeof artworkId === 'string' && works.has(artworkId);
}

function cleanBody(value) {
  if (typeof value !== 'string') throw coded('invalid_post');
  const body = value.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!body || body.length > WALL_MAX_BODY) throw coded('invalid_post');
  return body;
}

const SHOWN = `post.removed_at IS NULL AND post.approved_at IS NOT NULL`;

async function writers(db, authorIds) {
  const ids = [...new Set(authorIds)];
  const names = new Map();
  if (!ids.length) return { names, people: new Map(), tags: new Map() };
  const marks = ids.map((_, i) => `?${i + 1}`).join(', ');
  const found = rows(await db.prepare(
    `SELECT id, substr(trim(name), 1, 80) AS name FROM user WHERE emailVerified = 1 AND id IN (${marks})`,
  ).bind(...ids).all());
  for (const row of found) if (typeof row.name === 'string' && row.name.trim()) names.set(row.id, row.name.trim());
  const tags = await readTags(db, ids);
  return { names, tags, people: await readSharedPeople(db, ids) };
}

function writerOf(id, who) {
  const name = who.names.get(id) ?? 'Someone';
  const out = { name, tag: who.tags.get(id) ?? null, links: who.people.get(id)?.links ?? [] };
  const person = who.people.get(id);
  if (person?.about) out.about = person.about;
  if (person?.openTo) out.openTo = person.openTo;
  return out;
}

/**
 * One piece's wall, newest first, each post with its answers oldest first.
 * `viewer` (an account id, or null) only marks which posts are the viewer's
 * own, so they can take them down; it never changes what is shown.
 */
export async function readWall(env, { artworkId, viewer = null, before = null, limit = WALL_PAGE }) {
  if (!env?.DB) throw coded('db_not_configured');
  if (!isWallWork(artworkId)) throw coded('wall_not_found');
  const take = Math.max(1, Math.min(WALL_PAGE, Math.floor(Number(limit)) || WALL_PAGE));
  const cursor = typeof before === 'string' && Number.isFinite(Date.parse(before)) ? before : null;
  try {
    const top = rows(await env.DB.prepare(
      `SELECT post.id, post.author_user_id, post.body, post.created_at FROM piece_wall_posts post
        WHERE post.artwork_id = ?1 AND post.parent_id IS NULL AND ${SHOWN}
          ${cursor ? 'AND post.created_at < ?3' : ''}
        ORDER BY post.created_at DESC, post.id DESC LIMIT ?2`,
    ).bind(artworkId, take + 1, ...(cursor ? [cursor] : [])).all());
    const page = top.slice(0, take);
    let answers = [];
    if (page.length) {
      const marks = page.map((_, i) => `?${i + 1}`).join(', ');
      answers = rows(await env.DB.prepare(
        `SELECT post.id, post.parent_id, post.author_user_id, post.body, post.created_at FROM piece_wall_posts post
          WHERE post.parent_id IN (${marks}) AND ${SHOWN}
          ORDER BY post.created_at ASC, post.id ASC`,
      ).bind(...page.map((p) => p.id)).all());
    }
    const who = await writers(env.DB, [...page, ...answers].map((p) => p.author_user_id));
    const shape = (row) => ({
      id: row.id,
      body: row.body,
      createdAt: row.created_at,
      writer: writerOf(row.author_user_id, who),
      ...(viewer && row.author_user_id === viewer ? { mine: true } : {}),
    });
    return {
      artworkId,
      posts: page.map((row) => ({
        ...shape(row),
        answers: answers.filter((a) => a.parent_id === row.id).map(shape),
      })),
      next: top.length > take ? page[page.length - 1].created_at : null,
    };
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/** Leave words on a piece's wall, or answer a post there. */
export async function postToWall(env, { userId, emailVerified, artworkId, body, parentId = null, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  if (typeof userId !== 'string' || !userId) throw coded('unauthorized');
  if (!emailVerified) throw coded('email_not_verified');
  if (!isWallWork(artworkId)) throw coded('wall_not_found');
  const words = cleanBody(body);
  try {
    if (parentId !== null) {
      if (typeof parentId !== 'string') throw coded('invalid_post');
      const parent = await env.DB.prepare(
        `SELECT id FROM piece_wall_posts post WHERE post.id = ?1 AND post.artwork_id = ?2
            AND post.parent_id IS NULL AND ${SHOWN}`,
      ).bind(parentId, artworkId).first();
      if (!parent) throw coded('post_not_found');
    }
    const minuteAgo = new Date(Date.parse(now) - 60_000).toISOString();
    const dayAgo = new Date(Date.parse(now) - 86_400_000).toISOString();
    const recent = await env.DB.prepare(
      `SELECT SUM(created_at > ?2) AS minute, COUNT(*) AS day FROM piece_wall_posts
        WHERE author_user_id = ?1 AND created_at > ?3`,
    ).bind(userId, minuteAgo, dayAgo).first();
    if (Number(recent?.minute ?? 0) >= WALL_PER_MINUTE || Number(recent?.day ?? 0) >= WALL_PER_DAY) {
      throw coded('wall_slow_down');
    }
    const id = `pwp-${crypto.randomUUID()}`;
    await env.DB.prepare(
      `INSERT INTO piece_wall_posts (id, artwork_id, author_user_id, parent_id, body, created_at, approved_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
    ).bind(id, artworkId, userId, parentId, words, now, WALL_NEEDS_APPROVAL ? null : now).run();
    return { id, waiting: WALL_NEEDS_APPROVAL };
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/** The writer takes their own words down. */
export async function removeOwnWallPost(env, { userId, postId, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  try {
    const result = await env.DB.prepare(
      `UPDATE piece_wall_posts SET removed_at = ?3, removed_by = 'writer'
        WHERE id = ?1 AND author_user_id = ?2 AND removed_at IS NULL`,
    ).bind(postId, userId, now).run();
    if (!result?.meta?.changes) throw coded('post_not_found');
    return { removed: true };
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/** Mark a post for Adrian to look at. Once per person per post; a repeat is quiet. */
export async function flagWallPost(env, { userId, postId, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  try {
    const post = await env.DB.prepare(
      `SELECT id FROM piece_wall_posts post WHERE post.id = ?1 AND ${SHOWN}`,
    ).bind(postId).first();
    if (!post) throw coded('post_not_found');
    await env.DB.prepare(
      `INSERT INTO piece_wall_flags (post_id, flagger_user_id, created_at) VALUES (?1, ?2, ?3)
       ON CONFLICT(post_id, flagger_user_id) DO NOTHING`,
    ).bind(postId, userId, now).run();
    return { flagged: true };
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/** The studio: recent posts across every wall, marked ones first, for Adrian's eye. */
export async function listWallPostsForStudio(env, { limit = 200 } = {}) {
  if (!env?.DB) throw coded('db_not_configured');
  try {
    const found = rows(await env.DB.prepare(
      `SELECT post.id, post.artwork_id, post.parent_id, post.author_user_id, post.body, post.created_at,
              post.approved_at, post.removed_at, post.removed_by, post.removed_reason,
              (SELECT COUNT(*) FROM piece_wall_flags flag WHERE flag.post_id = post.id) AS flags
         FROM piece_wall_posts post
        ORDER BY (post.removed_at IS NULL AND flags > 0) DESC, post.created_at DESC
        LIMIT ?1`,
    ).bind(Math.max(1, Math.min(500, Number(limit) || 200))).all());
    const who = await writers(env.DB, found.map((p) => p.author_user_id));
    return found.map((row) => ({
      id: row.id,
      artworkId: row.artwork_id,
      answers: row.parent_id,
      body: row.body,
      createdAt: row.created_at,
      approvedAt: row.approved_at,
      removedAt: row.removed_at,
      removedBy: row.removed_by,
      removedReason: row.removed_reason,
      flags: Number(row.flags) || 0,
      writer: writerOf(row.author_user_id, who),
    }));
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/** The studio takes a post down, with why. The row stays. */
export async function removeWallPost(env, { postId, reason, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  const why = typeof reason === 'string' ? reason.trim() : '';
  if (!why || why.length > 500) throw coded('invalid_request');
  try {
    const result = await env.DB.prepare(
      `UPDATE piece_wall_posts SET removed_at = ?2, removed_by = 'studio', removed_reason = ?3
        WHERE id = ?1 AND removed_at IS NULL`,
    ).bind(postId, now, why).run();
    if (!result?.meta?.changes) throw coded('post_not_found');
    return { removed: true };
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/** The studio lets a waiting post show (only used when WALL_NEEDS_APPROVAL is on). */
export async function approveWallPost(env, { postId, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  try {
    const result = await env.DB.prepare(
      'UPDATE piece_wall_posts SET approved_at = ?2 WHERE id = ?1 AND approved_at IS NULL AND removed_at IS NULL',
    ).bind(postId, now).run();
    if (!result?.meta?.changes) throw coded('post_not_found');
    return { approved: true };
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}
