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
 *
 * A piece's fire (migration 064, Adrian 20 December 2026: "you can feed a fire
 * of someone else's piece and it lives with the piece forever. The owner of
 * the piece, of course, is a moderator"):
 *   - The wall key may also be a physical piece's public code (AR-XXXXXXXX),
 *     the code its QR opens. Those words belong to that piece and pass with it.
 *   - Whoever holds it looks after it: its caretaker, or the studio while the
 *     piece is still Adrian's (keeper_pieces with no active keeper).
 *   - The holder opens the fire to new words from guests (closed until they
 *     do). A setting holds only for whoever set it, so a passing closes it to
 *     new words until the new caretaker opens it. Closing never hides what it
 *     holds: the record stays readable.
 *   - It holds the record (Adrian, 00:31 20 December: "You can remove abusive
 *     words... But I don't like the idea of someone deleting non-abusive things
 *     from my previous owner... only allow moderation of abuse"). The holder
 *     can take down only abuse, naming which kind (ABUSE), and only words left
 *     while they held the piece, never an earlier caretaker's era. The row is
 *     kept, and the studio can put back words that were not abuse. The studio
 *     keeps its own abuse removal everywhere, and never opens or closes a
 *     caretaker's fire.
 *   - Whoever wrote words may write on under them, never change them (G78,
 *     migration 072, yourWords.js). An addition can be taken down as abuse on
 *     its own, by the same rules, leaving the words before it.
 *   - A way to reach someone (Instagram, website, email) can be taken down on
 *     its own, by the same rules, leaving the words (G68, migration 067).
 */
import { workById } from '../../../data/mockData.ts';
import { isPublicRegistryCode } from '../../../utils/publicRegistry.ts';
import { LINK_KINDS, readSharedPeople, readTags } from './collectorLinks.js';
import {
  assertWaysReady,
  askGuestLetters,
  cleanEmail,
  cleanWebsite,
  forgetGuestEmail,
  keepGuestWays,
  passLetter,
  readGuestWays,
  readLinkRemovals,
  waysMissing,
} from './guestWays.js';
import { secondKeeperOf } from './keepTogether.js';
import { ADDED_STANDING, addedMissing, isAddedId, readAdded, readClaims, removeAdded, restoreAdded } from './wordsAdded.js';

export const WALL_NEEDS_APPROVAL = false;
export const WALL_MAX_BODY = 2000;
export const WALL_PAGE = 40;
export const WALL_PER_MINUTE = 3;
export const WALL_PER_DAY = 30;
/** The only grounds on which a holder may take words off a piece's fire. */
export const ABUSE = ['hateful', 'sexual', 'spam', 'private'];

const titleOf = (artworkId) => workById(artworkId)?.title ?? 'a piece';

function coded(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function missingTable(error) {
  return /no such table:\s*piece_(wall|fire)/i.test(String(error?.message)) || addedMissing(error);
}

function rows(result) {
  return Array.isArray(result) ? result : (result?.results ?? []);
}

export function isWallWork(artworkId) {
  return workById(artworkId) !== undefined;
}

/** A wall is named by a catalogue work, or by one physical piece's public code. */
export function isWallKey(key) {
  return isWallWork(key) || isPublicRegistryCode(key);
}

/**
 * What a wall is and who looks after it.
 *   { kind: 'work',  key, artworkId, holder: 'studio', open: true }
 *   { kind: 'piece', key, artworkId, holder: 'caretaker' | 'studio', keeperUserId, keeperSince, open }
 * second is the piece's second keeper, or null (keepTogether.js).
 * keeperUserId, keeperSince and second never leave the server.
 */
export async function wallFor(env, key) {
  if (isWallWork(key)) {
    return { kind: 'work', key, artworkId: key, holder: 'studio', keeperUserId: null, keeperSince: null, second: null, open: true };
  }
  if (!isPublicRegistryCode(key)) throw coded('wall_not_found');
  const piece = await env.DB.prepare(
    'SELECT id, piece_id, keeper_user_id, claimed_at, released_at FROM keeper_pieces WHERE public_code = ?1',
  ).bind(key).first();
  if (!piece || !isWallWork(piece.piece_id)) throw coded('wall_not_found');
  const keeperUserId = piece.keeper_user_id && !piece.released_at ? piece.keeper_user_id : null;
  const holder = keeperUserId ? 'caretaker' : 'studio';
  const setting = await env.DB.prepare(
    'SELECT open, set_by, set_by_user_id FROM piece_fires WHERE public_code = ?1',
  ).bind(key).first();
  // A setting holds only for whoever made it: a new caretaker starts closed.
  const holds = setting && setting.set_by === holder
    && (holder === 'studio' || setting.set_by_user_id === keeperUserId);
  return {
    kind: 'piece',
    key,
    artworkId: piece.piece_id,
    holder,
    keeperUserId,
    // Their era begins when they took it into their care.
    keeperSince: keeperUserId ? piece.claimed_at ?? null : null,
    second: keeperUserId ? await secondKeeperOf(env, piece.id) : null,
    open: holds ? Number(setting.open) === 1 : false,
  };
}

/**
 * Whether this holder may take this post down: a caretaker only within their
 * own era, never an earlier caretaker's; the studio, for a piece still its own.
 */
function withinTheirEra(wall, createdAt) {
  if (wall.holder !== 'caretaker') return true;
  if (!wall.keeperSince) return false;
  return Date.parse(createdAt) >= Date.parse(wall.keeperSince);
}

/** Whether this viewer looks after this wall: either of its keepers, or the studio for a piece still Adrian's. */
export function looksAfter(wall, { userId = null, studio = false } = {}) {
  if (wall.kind !== 'piece') return false;
  if (wall.holder === 'caretaker') return Boolean(userId) && (userId === wall.keeperUserId || userId === wall.second?.userId);
  return studio === true;
}

/*
 * Two layers of words on every piece (Adrian, 30 December 2026, G89): what is
 * left on its page from anywhere, and what is left by someone standing in front
 * of it, who scanned the code beside it. Which one a post is stands in its id,
 * which can never change. Words on a piece's own fire (AR-) were always left
 * standing with it, so there only words from anywhere are marked; on a work's
 * wall it is the other way round, so older words there are never claimed to
 * have been left in front of the piece.
 */
const HERE_ID = 'pwp-here-';
const AWAY_ID = 'pwp-away-';
export const LAYERS = ['here', 'anywhere'];

function newPostId(key, here) {
  const mark = isPublicRegistryCode(key) ? (here === false ? AWAY_ID : 'pwp-') : (here === true ? HERE_ID : 'pwp-');
  return `${mark}${crypto.randomUUID()}`;
}

/** Whether this post was left by someone standing with the piece. */
export function leftHere(row) {
  return isPublicRegistryCode(row.artwork_id) ? !row.id.startsWith(AWAY_ID) : row.id.startsWith(HERE_ID);
}

/** The same test, in a query that calls piece_wall_posts `post`. */
const LEFT_HERE = `(CASE WHEN substr(post.artwork_id, 1, 3) = 'AR-' THEN substr(post.id, 1, 9) <> '${AWAY_ID}' ELSE substr(post.id, 1, 9) = '${HERE_ID}' END)`;

/** A work's wall, and the fires of its pieces that are open to guests now. A closed fire stays off the work's page. */
async function booksOf(env, wall) {
  if (wall.kind === 'piece') return [wall.key];
  const codes = rows(await env.DB.prepare(
    `SELECT piece.public_code AS code FROM keeper_pieces piece JOIN piece_fires fire ON fire.public_code = piece.public_code
      WHERE piece.piece_id = ?1 AND fire.open = 1 LIMIT 200`,
  ).bind(wall.key).all());
  const open = await Promise.all(codes.map(({ code }) => wallFor(env, code).then((one) => (one.open ? code : null)).catch(() => null)));
  return [wall.key, ...open.filter(Boolean)];
}

/**
 * Answering someone comes before leaving your own words (Adrian, 29 December
 * 2026: "they have to in order to post their own"). When someone else's words
 * stand here and this writer has answered nobody since they last left their
 * own, throws answer_first. Whoever looks after the piece is never held to it.
 */
export async function assertAnswered(env, { writerId, artworkId, here = null, studio = false }) {
  if (!env?.DB) throw coded('db_not_configured');
  if (!isWallKey(artworkId)) throw coded('wall_not_found');
  try {
    const wall = await wallFor(env, artworkId);
    if (studio || looksAfter(wall, { userId: writerId, studio })) return;
    const books = JSON.stringify(await booksOf(env, wall));
    const others = await env.DB.prepare(
      `SELECT post.id FROM piece_wall_posts post
        WHERE post.artwork_id IN (SELECT value FROM json_each(?1)) AND post.parent_id IS NULL AND post.author_user_id <> ?2
          AND ${SHOWN} ${here === true && wall.kind === 'work' ? `AND ${LEFT_HERE}` : ''} LIMIT 1`,
    ).bind(books, writerId).first();
    if (!others) return;
    const answered = await env.DB.prepare(
      `SELECT answer.id FROM piece_wall_posts answer
        WHERE answer.author_user_id = ?2 AND answer.parent_id IS NOT NULL
          AND answer.artwork_id IN (SELECT value FROM json_each(?1))
          AND answer.created_at > COALESCE((SELECT MAX(own.created_at) FROM piece_wall_posts own
            WHERE own.author_user_id = ?2 AND own.parent_id IS NULL AND own.artwork_id IN (SELECT value FROM json_each(?1))), '')
        LIMIT 1`,
    ).bind(books, writerId).first();
    if (!answered) throw coded('answer_first');
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/** The words an answer goes under: standing, and one of this wall's own. */
async function answerable(env, { parentId, artworkId }) {
  if (typeof parentId !== 'string') throw coded('invalid_post');
  const parent = await env.DB.prepare(
    `SELECT id FROM piece_wall_posts post WHERE post.id = ?1 AND post.artwork_id = ?2
        AND post.parent_id IS NULL AND ${SHOWN}`,
  ).bind(parentId, artworkId).first();
  if (!parent) throw coded('post_not_found');
}

function cleanBody(value) {
  if (typeof value !== 'string') throw coded('invalid_post');
  const body = value.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!body || body.length > WALL_MAX_BODY) throw coded('invalid_post');
  return body;
}

const STANDING = `post.removed_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM piece_wall_keeper_removals kept WHERE kept.post_id = post.id AND kept.restored_at IS NULL)`;
/** What anyone may read on a wall or fire, for a query that calls piece_wall_posts `post`. */
export const SHOWN = `${STANDING} AND post.approved_at IS NOT NULL`;

async function writers(db, posts) {
  const ids = [...new Set(posts.map((p) => p.author_user_id).filter((id) => !isGuestId(id)))];
  const names = new Map();
  const guestPosts = posts.filter((p) => isGuestId(p.author_user_id)).map((p) => p.id);
  const guests = await readGuests(db, guestPosts);
  const ways = await readGuestWays(db, guestPosts);
  const gone = await readLinkRemovals(db, posts.map((p) => p.id));
  if (!ids.length) return { names, people: new Map(), tags: new Map(), guests, ways, gone };
  const found = rows(await db.prepare(
    `SELECT id, substr(trim(name), 1, 80) AS name FROM user WHERE emailVerified = 1 AND id IN (SELECT value FROM json_each(?1))`,
  ).bind(JSON.stringify(ids)).all());
  for (const row of found) if (typeof row.name === 'string' && row.name.trim()) names.set(row.id, row.name.trim());
  const tags = await readTags(db, ids);
  return { names, tags, people: await readSharedPeople(db, ids), guests, ways, gone };
}

/** What guests chose to show beside their words (migration 065). Without the table, nothing. */
async function readGuests(db, postIds) {
  const guests = new Map();
  if (!postIds.length) return guests;
  try {
    const found = rows(await db.prepare(
      `SELECT post_id, name, instagram FROM piece_wall_guests WHERE post_id IN (SELECT value FROM json_each(?1))`,
    ).bind(JSON.stringify(postIds)).all());
    for (const row of found) guests.set(row.post_id, row);
  } catch (error) {
    if (!/no such table:\s*piece_wall_guests/i.test(String(error?.message))) throw error;
  }
  return guests;
}

function writerOf(row, who) {
  const id = row.author_user_id;
  const gone = who.gone.get(row.id) ?? new Set();
  if (isGuestId(id)) {
    const guest = who.guests.get(row.id);
    const ways = who.ways.get(row.id);
    const handle = gone.has('instagram') ? null : guest?.instagram ?? null;
    const website = gone.has('website') ? null : ways?.website ?? null;
    return {
      name: guest?.name ?? 'Someone',
      tag: handle,
      links: [
        ...(handle ? [{ kind: 'instagram', url: `https://www.instagram.com/${handle}/` }] : []),
        ...(website ? [{ kind: 'website', url: website }] : []),
      ],
      // They said yes, from their own inbox, to being written to. The address itself never leaves the server.
      ...(ways?.letters && !gone.has('email') ? { letters: true } : {}),
      guest: true,
    };
  }
  const name = who.names.get(id) ?? 'Someone';
  const out = { name, tag: who.tags.get(id) ?? null, links: (who.people.get(id)?.links ?? []).filter((link) => !gone.has(link.kind)) };
  const person = who.people.get(id);
  if (person?.about) out.about = person.about;
  if (person?.openTo) out.openTo = person.openTo;
  return out;
}

/**
 * One piece's wall, newest first, each post with its answers oldest first.
 * `viewer` (an account id, or null) only marks which posts are the viewer's
 * own, so they can take them down. Whoever looks after a piece's fire
 * (`studio` says the viewer is Adrian's studio) also sees how many people
 * marked each and which they may take down as abuse; nobody else does. A
 * closed fire stays readable: it holds the record.
 */
export async function readWall(env, { artworkId, viewer = null, studio = false, before = null, limit = WALL_PAGE, layer = null }) {
  if (!env?.DB) throw coded('db_not_configured');
  if (!isWallKey(artworkId)) throw coded('wall_not_found');
  const take = Math.max(1, Math.min(WALL_PAGE, Math.floor(Number(limit)) || WALL_PAGE));
  const cursor = typeof before === 'string' && Number.isFinite(Date.parse(before)) ? before : null;
  try {
    const wall = await wallFor(env, artworkId);
    const keeper = looksAfter(wall, { userId: viewer, studio });
    // On a piece's page each layer is read on its own; the layer in front of it gathers its open fires too.
    const one = wall.kind === 'work' && LAYERS.includes(layer) ? layer : null;
    const books = JSON.stringify(one === 'here' ? await booksOf(env, wall) : [artworkId]);
    const seen = one ? `${SHOWN} AND ${one === 'here' ? '' : 'NOT '}${LEFT_HERE}` : SHOWN;
    const top = rows(await env.DB.prepare(
      `SELECT post.id, post.artwork_id, post.author_user_id, post.body, post.created_at, post.approved_at,
              (SELECT COUNT(*) FROM piece_wall_flags flag WHERE flag.post_id = post.id) AS flags
         FROM piece_wall_posts post
        WHERE post.artwork_id IN (SELECT value FROM json_each(?1)) AND post.parent_id IS NULL AND ${seen}
          ${cursor ? 'AND post.created_at < ?3' : ''}
        ORDER BY post.created_at DESC, post.id DESC LIMIT ?2`,
    ).bind(books, take + 1, ...(cursor ? [cursor] : [])).all());
    const page = top.slice(0, take);
    // The first words this piece ever held stay marked as the first, for good.
    const firstRow = await env.DB.prepare(
      `SELECT post.id FROM piece_wall_posts post
        WHERE post.artwork_id = ?1 AND post.parent_id IS NULL AND ${SHOWN}
        ORDER BY post.created_at ASC, post.id ASC LIMIT 1`,
    ).bind(artworkId).first();
    const firstId = firstRow?.id ?? null;
    let answers = [];
    if (page.length) {
      answers = rows(await env.DB.prepare(
        `SELECT post.id, post.artwork_id, post.parent_id, post.author_user_id, post.body, post.created_at, post.approved_at,
                (SELECT COUNT(*) FROM piece_wall_flags flag WHERE flag.post_id = post.id) AS flags
           FROM piece_wall_posts post
          WHERE post.parent_id IN (SELECT value FROM json_each(?1)) AND ${SHOWN}
          ORDER BY post.created_at ASC, post.id ASC`,
      ).bind(JSON.stringify(page.map((p) => p.id))).all());
    }
    const who = await writers(env.DB, [...page, ...answers]);
    const shownIds = [...page, ...answers].map((row) => row.id);
    const added = await readAdded(env.DB, shownIds);
    // Guest words their writer took into an account are that account's from then on.
    const claims = viewer ? await readClaims(env.DB, shownIds) : new Map();
    const isMine = (row) => Boolean(viewer) && (claims.get(row.id) ?? row.author_user_id) === viewer;
    const mayTakeDown = (row, createdAt) => keeper && !isMine(row) && withinTheirEra(wall, createdAt);
    const shape = (row) => ({
      id: row.id,
      body: row.body,
      createdAt: row.created_at,
      writer: { ...writerOf(row, who), ...(leftHere(row) ? {} : { afar: true }) },
      // Which book it is in, so an answer goes to the same one; only where a page gathers several.
      ...(one && row.artwork_id !== artworkId ? { book: row.artwork_id } : {}),
      ...(row.id === firstId ? { first: true } : {}),
      ...(added.has(row.id) ? {
        added: added.get(row.id).map((more) => ({ ...more, ...(mayTakeDown(row, more.createdAt) ? { canTakeDown: true } : {}) })),
      } : {}),
      ...(isMine(row) ? { mine: true } : {}),
      ...(keeper && Number(row.flags) > 0 ? { flags: Number(row.flags) } : {}),
      ...(mayTakeDown(row, row.created_at) ? { canTakeDown: true } : {}),
    });
    return {
      artworkId: wall.artworkId,
      ...(wall.kind === 'piece' ? { publicCode: wall.key } : {}),
      ...(wall.kind === 'piece' ? { fire: { open: wall.open, holder: wall.holder } } : {}),
      ...(keeper ? { keeper: true } : {}),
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

/** A guest's id: 'guest-' and a hash of the random token their device keeps. */
export function isGuestId(id) {
  return typeof id === 'string' && id.startsWith('guest-');
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The guest id for a device token, or null when the token is not one we hand out. */
export async function guestIdFor(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{24,64}$/.test(token)) return null;
  return `guest-${(await sha256Hex(`piece-wall-guest:${token}`)).slice(0, 40)}`;
}

/**
 * A sender's address, scrambled. The secret matters: without it, anyone holding
 * the hashes could try every address there is until one matched.
 */
export async function ipHashFor(ip, env) {
  const secret = env?.CARETAKER_PASSING_SECRET || env?.REGISTRY_STEP_UP_SECRET || '';
  return sha256Hex(`piece-wall-from:${secret}:${String(ip || 'unknown')}`);
}

/**
 * How many guests from one internet connection may leave words in an hour. A
 * whole gallery or a family dinner shares one connection, so this is high; each
 * device is still held to WALL_PER_MINUTE and WALL_PER_DAY.
 */
export const GUEST_PER_PLACE_HOUR = 60;
export const GUEST_NAME_MAX = 40;

const WEB_ADDRESS = /https?:\/\/|\bwww\.|\b[a-z0-9-]+\.(?:com|net|org|info|biz|xyz|ru|cn|io)\b/i;

/** A first name a guest shows, or null. */
export function cleanGuestName(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw coded('invalid_post');
  const name = value.replace(/\s+/g, ' ').trim();
  if (!name) return null;
  if (name.length > GUEST_NAME_MAX) throw coded('invalid_post');
  return name;
}

/** An Instagram handle as Instagram spells it (letters, digits, dot, underscore), without the @, or null. */
export function cleanInstagram(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw coded('invalid_post');
  let handle = value.trim().toLowerCase()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '');
  if (!handle) return null;
  if (!/^[a-z0-9._]{1,30}$/.test(handle)) throw coded('invalid_instagram');
  return handle;
}

/**
 * A guest leaves words with no account (Adrian, 23 December 2026, G62), or
 * answers someone: on a piece's fire, or on a work's own page from anywhere
 * (G89, 30 December 2026). From anywhere the words carry no web address, which
 * is what machines come to leave. `trap` is a field no person sees: anything in
 * it means a machine filled the form, and it is quietly thanked and dropped.
 * `token` is the random token the guest's device keeps; `ipHash` only slows a
 * flood from one place.
 */
export async function postAsGuest(env, { token, name = null, instagram = null, website = null, email = null, artworkId, body, parentId = null, here = null, trap = '', ipHash, origin = 'https://adrianrasmussen.com', now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  const guestId = await guestIdFor(token);
  if (!guestId) throw coded('invalid_post');
  if (!isWallKey(artworkId)) throw coded('wall_not_found');
  const words = cleanBody(body);
  if (here !== true && !(isPublicRegistryCode(artworkId) && here === null) && WEB_ADDRESS.test(`${words} ${typeof name === 'string' ? name : ''}`)) throw coded('no_addresses');
  const shown = cleanGuestName(name);
  const handle = cleanInstagram(instagram);
  const site = cleanWebsite(website);
  const address = cleanEmail(email);
  if (typeof trap === 'string' && trap.trim()) return { id: null, waiting: false };
  if (typeof ipHash !== 'string' || ipHash.length < 16) throw coded('invalid_post');
  try {
    const wall = await wallFor(env, artworkId);
    if (!wall.open) throw coded('fire_closed');
    if (parentId !== null) await answerable(env, { parentId, artworkId });
    const hourAgo = new Date(Date.parse(now) - 3_600_000).toISOString();
    const fromHere = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM piece_wall_guests WHERE ip_hash = ?1 AND created_at > ?2`,
    ).bind(ipHash, hourAgo).first();
    if (Number(fromHere?.n ?? 0) >= GUEST_PER_PLACE_HOUR) throw coded('wall_slow_down');
    const minuteAgo = new Date(Date.parse(now) - 60_000).toISOString();
    const dayAgo = new Date(Date.parse(now) - 86_400_000).toISOString();
    const recent = await env.DB.prepare(
      `SELECT SUM(created_at > ?2) AS minute, COUNT(*) AS day FROM piece_wall_posts
        WHERE author_user_id = ?1 AND created_at > ?3`,
    ).bind(guestId, minuteAgo, dayAgo).first();
    if (Number(recent?.minute ?? 0) >= WALL_PER_MINUTE || Number(recent?.day ?? 0) >= WALL_PER_DAY) {
      throw coded('wall_slow_down');
    }
    if (site || address) await assertWaysReady(env.DB);
    const id = newPostId(artworkId, here);
    // The guest table is checked above (the flood count reads it), so both rows land together.
    await env.DB.prepare(
      `INSERT INTO piece_wall_posts (id, artwork_id, author_user_id, parent_id, body, created_at, approved_at)
       VALUES (?1, ?2, ?3, ?6, ?4, ?5, ?5)`,
    ).bind(id, artworkId, guestId, words, now, parentId).run();
    await env.DB.prepare(
      `INSERT INTO piece_wall_guests (post_id, name, instagram, ip_hash, created_at) VALUES (?1, ?2, ?3, ?4, ?5)`,
    ).bind(id, shown, handle, ipHash, now).run();
    if (site || address) await keepGuestWays(env, { postId: id, website: site, email: address, now });
    // The words are placed whether or not this email goes out; without a yes nobody can write to them.
    const asked = address
      ? await askGuestLetters(env, { postId: id, key: artworkId, email: address, title: titleOf(wall.artworkId), origin }).catch(() => false)
      : false;
    return { id, waiting: false, ...(address ? { asked } : {}) };
  } catch (error) {
    if (/no such table:\s*piece_wall_guests/i.test(String(error?.message))) throw coded('guests_unavailable');
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/** Leave words on a piece's wall, or answer a post there. */
export async function postToWall(env, { userId, emailVerified, artworkId, body, parentId = null, here = null, studio = false, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  if (typeof userId !== 'string' || !userId) throw coded('unauthorized');
  if (!emailVerified) throw coded('email_not_verified');
  if (!isWallKey(artworkId)) throw coded('wall_not_found');
  const words = cleanBody(body);
  try {
    const wall = await wallFor(env, artworkId);
    const keeper = looksAfter(wall, { userId, studio });
    if (!wall.open && !keeper) throw coded('fire_closed');
    // A piece's fire never holds words back: it is only ever cleared of abuse.
    const waits = wall.kind === 'work' && WALL_NEEDS_APPROVAL;
    if (parentId !== null) await answerable(env, { parentId, artworkId });
    const minuteAgo = new Date(Date.parse(now) - 60_000).toISOString();
    const dayAgo = new Date(Date.parse(now) - 86_400_000).toISOString();
    const recent = await env.DB.prepare(
      `SELECT SUM(created_at > ?2) AS minute, COUNT(*) AS day FROM piece_wall_posts
        WHERE author_user_id = ?1 AND created_at > ?3`,
    ).bind(userId, minuteAgo, dayAgo).first();
    if (Number(recent?.minute ?? 0) >= WALL_PER_MINUTE || Number(recent?.day ?? 0) >= WALL_PER_DAY) {
      throw coded('wall_slow_down');
    }
    const id = newPostId(artworkId, here);
    await env.DB.prepare(
      `INSERT INTO piece_wall_posts (id, artwork_id, author_user_id, parent_id, body, created_at, approved_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
    ).bind(id, artworkId, userId, parentId, words, now, waits ? null : now).run();
    return { id, waiting: waits };
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/**
 * What was left at a piece's fire in a stretch of time, oldest first, with the
 * name each writer shows. For the keeper's letter (fireLetters.js): it never
 * carries words taken down, or the keeper's own (`notBy`).
 */
export async function wordsSince(env, { publicCode, since, until, notBy, limit }) {
  const found = rows(await env.DB.prepare(
    `SELECT post.id, post.author_user_id, post.body, post.created_at FROM piece_wall_posts post
      WHERE post.artwork_id = ?1 AND ${SHOWN} AND post.author_user_id <> ?4
        AND julianday(post.created_at) > julianday(?2) AND julianday(post.created_at) <= julianday(?3)
      ORDER BY post.created_at ASC, post.id ASC LIMIT ?5`,
  ).bind(publicCode, since, until, notBy, limit).all());
  // What someone wrote on under words they had left feeds it too (G78).
  try {
    found.push(...rows(await env.DB.prepare(
      `SELECT post.id, post.author_user_id, added.body, added.created_at FROM words_added added
         JOIN piece_wall_posts post ON added.target_kind = 'post' AND post.id = added.target_id
        WHERE post.artwork_id = ?1 AND ${SHOWN} AND ${ADDED_STANDING} AND added.author_user_id <> ?4
          AND julianday(added.created_at) > julianday(?2) AND julianday(added.created_at) <= julianday(?3)
        ORDER BY added.created_at ASC, added.id ASC LIMIT ?5`,
    ).bind(publicCode, since, until, notBy, limit).all()));
  } catch (error) {
    if (!addedMissing(error)) throw error;
  }
  found.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const who = await writers(env.DB, found);
  return found.slice(0, limit).map((row) => ({ body: row.body, name: writerOf(row, who).name }));
}

/** The writer takes their own words down. */
export async function removeOwnWallPost(env, { userId, postId, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  try {
    // Guest words someone took into their account (G78) are theirs, no longer the device's.
    const takenBy = (await readClaims(env.DB, [postId])).get(postId);
    if (takenBy && takenBy !== userId) throw coded('post_not_found');
    const result = await env.DB.prepare(
      `UPDATE piece_wall_posts SET removed_at = ?3, removed_by = 'writer'
        WHERE id = ?1 AND author_user_id = ?2 AND removed_at IS NULL`,
    ).bind(postId, userId, now).run();
    if (!result?.meta?.changes) throw coded('post_not_found');
    await forgetGuestEmail(env.DB, { postId, now });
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
              (SELECT COUNT(*) FROM piece_wall_flags flag WHERE flag.post_id = post.id) AS flags,
              kept.created_at AS kept_at, kept.abuse AS kept_abuse, kept.restored_at AS kept_restored_at
         FROM piece_wall_posts post
         LEFT JOIN piece_wall_keeper_removals kept ON kept.post_id = post.id AND kept.restored_at IS NULL
        ORDER BY (post.removed_at IS NULL AND kept.post_id IS NULL AND flags > 0) DESC, post.created_at DESC
        LIMIT ?1`,
    ).bind(Math.max(1, Math.min(500, Number(limit) || 200))).all());
    const who = await writers(env.DB, found);
    return found.map((row) => ({
      id: row.id,
      artworkId: row.artwork_id,
      answers: row.parent_id,
      body: row.body,
      createdAt: row.created_at,
      approvedAt: row.approved_at,
      removedAt: row.removed_at ?? row.kept_at ?? null,
      removedBy: row.removed_by ?? (row.kept_at ? 'caretaker' : null),
      removedReason: row.removed_reason ?? (row.kept_abuse ? `abuse: ${row.kept_abuse}` : null),
      flags: Number(row.flags) || 0,
      writer: writerOf(row, who),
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
    if (isAddedId(postId)) return await removeAdded(env, { addedId: postId, by: 'studio', userId: 'studio', reason: why, now });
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

async function keptWall(env, { key, userId, studio }) {
  const wall = await wallFor(env, key);
  if (!looksAfter(wall, { userId, studio })) throw coded('not_keeper');
  return wall;
}

/**
 * Whoever holds the piece takes abuse off its fire, naming which kind (ABUSE).
 * Only words left while they held it; an earlier caretaker's era is beyond
 * their reach (before_your_time). The post's row stays as written.
 */
export async function keeperRemoveWallPost(env, { userId, studio = false, key, postId, abuse, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  if (!isPublicRegistryCode(key)) throw coded('not_keeper');
  if (!ABUSE.includes(abuse)) throw coded('abuse_required');
  try {
    const wall = await keptWall(env, { key, userId, studio });
    if (isAddedId(postId)) {
      const more = await env.DB.prepare(
        `SELECT added.created_at FROM words_added added
           JOIN piece_wall_posts post ON added.target_kind = 'post' AND post.id = added.target_id
          WHERE added.id = ?1 AND post.artwork_id = ?2 AND ${STANDING}`,
      ).bind(postId, key).first();
      if (!more) throw coded('post_not_found');
      if (!withinTheirEra(wall, more.created_at)) throw coded('before_your_time');
      return await removeAdded(env, { addedId: postId, by: wall.holder, userId: studio && wall.holder === 'studio' ? 'studio' : userId, reason: `abuse: ${abuse}`, now });
    }
    const post = await env.DB.prepare(
      `SELECT id, author_user_id, created_at FROM piece_wall_posts post WHERE post.id = ?1 AND post.artwork_id = ?2 AND ${STANDING}`,
    ).bind(postId, key).first();
    if (!post) throw coded('post_not_found');
    if (!withinTheirEra(wall, post.created_at)) throw coded('before_your_time');
    await env.DB.prepare(
      `INSERT INTO piece_wall_keeper_removals (post_id, public_code, keeper_user_id, abuse, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(post_id) DO NOTHING`,
    ).bind(postId, key, studio && wall.holder === 'studio' ? 'studio' : userId, abuse, now).run();
    return { removed: true };
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/**
 * Whoever holds the piece takes down one way to reach someone, leaving their
 * words (G68). The same limits as the words: abuse only, only from their era.
 */
export async function keeperRemoveLink(env, { userId, studio = false, key, postId, link, abuse, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  if (!isPublicRegistryCode(key)) throw coded('not_keeper');
  if (!ABUSE.includes(abuse)) throw coded('abuse_required');
  if (link !== 'email' && !LINK_KINDS.includes(link)) throw coded('invalid_request');
  try {
    const wall = await keptWall(env, { key, userId, studio });
    const post = await env.DB.prepare(
      `SELECT id, author_user_id, created_at FROM piece_wall_posts post WHERE post.id = ?1 AND post.artwork_id = ?2 AND ${STANDING}`,
    ).bind(postId, key).first();
    if (!post) throw coded('post_not_found');
    if (!withinTheirEra(wall, post.created_at)) throw coded('before_your_time');
    await env.DB.prepare(
      `INSERT INTO piece_wall_link_removals (post_id, link, public_code, keeper_user_id, abuse, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(post_id, link) DO NOTHING`,
    ).bind(postId, link, key, studio && wall.holder === 'studio' ? 'studio' : userId, abuse, now).run();
    return { removed: true };
  } catch (error) {
    if (waysMissing(error)) throw coded('ways_unavailable');
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/** The studio puts back a way to reach someone that was not abuse. */
export async function restoreLink(env, { postId, link, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  try {
    const result = await env.DB.prepare(
      'UPDATE piece_wall_link_removals SET restored_at = ?3 WHERE post_id = ?1 AND link = ?2 AND restored_at IS NULL',
    ).bind(postId, link, now).run();
    if (!result?.meta?.changes) throw coded('post_not_found');
    return { restored: true };
  } catch (error) {
    if (waysMissing(error)) throw coded('ways_unavailable');
    throw error;
  }
}

/** Someone reading the book writes to a guest who said yes to it (G67). The letter is passed on, never kept. */
export async function writeToGuest(env, { key, postId, name = null, from, words, trap = '', ipHash, origin = 'https://adrianrasmussen.com', now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  if (typeof trap === 'string' && trap.trim()) return { sent: true };
  try {
    const wall = await wallFor(env, key);
    const post = await env.DB.prepare(
      `SELECT id FROM piece_wall_posts post WHERE post.id = ?1 AND post.artwork_id = ?2 AND ${SHOWN}`,
    ).bind(postId, key).first();
    if (!post) throw coded('post_not_found');
    return await passLetter(env, { postId, key, title: titleOf(wall.artworkId), name, from, words, ipHash, origin, now });
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/**
 * Which walls and fires hold words now, by key, so a light on the globe knows
 * whether it has a guest book to open. Keys only: no counts, no words.
 */
export async function listGuestBooks(env) {
  if (!env?.DB) throw coded('db_not_configured');
  try {
    const found = rows(await env.DB.prepare(
      `SELECT DISTINCT post.artwork_id AS key FROM piece_wall_posts post
        WHERE post.parent_id IS NULL AND ${SHOWN} ORDER BY post.artwork_id ASC LIMIT 5000`,
    ).all());
    return found.map((row) => row.key).filter(isWallKey);
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/** The studio puts back words a holder took down that were not abuse. */
export async function restoreKeeperRemoval(env, { postId, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  try {
    if (isAddedId(postId)) return await restoreAdded(env, { addedId: postId, now });
    const result = await env.DB.prepare(
      'UPDATE piece_wall_keeper_removals SET restored_at = ?2 WHERE post_id = ?1 AND restored_at IS NULL',
    ).bind(postId, now).run();
    if (!result?.meta?.changes) throw coded('post_not_found');
    return { restored: true };
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/** Whoever holds the piece opens or closes its fire to new words from guests. */
export async function setPieceFire(env, { userId, studio = false, key, open, now = new Date().toISOString() }) {
  if (!env?.DB) throw coded('db_not_configured');
  if (!isPublicRegistryCode(key)) throw coded('not_keeper');
  if (typeof open !== 'boolean') throw coded('invalid_request');
  try {
    const wall = await keptWall(env, { key, userId, studio });
    const by = wall.holder;
    await env.DB.prepare(
      `INSERT INTO piece_fires (public_code, open, set_by, set_by_user_id, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT(public_code) DO UPDATE SET open = excluded.open,
         set_by = excluded.set_by, set_by_user_id = excluded.set_by_user_id, updated_at = excluded.updated_at`,
    ).bind(key, open ? 1 : 0, by, by === 'caretaker' ? wall.keeperUserId : null, now).run();
    return { open };
  } catch (error) {
    if (missingTable(error)) throw coded('wall_unavailable');
    throw error;
  }
}

/**
 * For the glow (utils/resonantGrid.ts feedingActs, `guests`): how many people
 * other than its caretaker have words standing on each piece's fire, by
 * keeper piece id. People, never posts or words, so it cannot be farmed by
 * writing more; feedingActs caps it. Before 063/064 it is empty.
 */
export async function readGuestFeeding(env) {
  try {
    const found = rows(await env.DB.prepare(
      `SELECT piece.id AS keeper_piece_id, COUNT(DISTINCT post.author_user_id) AS n
         FROM piece_wall_posts post
         JOIN keeper_pieces piece ON piece.public_code = post.artwork_id
        WHERE ${SHOWN}
          AND post.author_user_id <> COALESCE(CASE WHEN piece.released_at IS NULL THEN piece.keeper_user_id END, '')
        GROUP BY piece.id ORDER BY piece.id ASC`,
    ).all());
    return new Map(found.map((row) => [row.keeper_piece_id, Number(row.n) || 0]));
  } catch {
    return new Map();
  }
}

/**
 * For the works nobody holds yet (canon/rulings.md G84): how many different
 * people have words standing with each, by catalogue id, whether they left them
 * on the work's public wall or by the mark on an original still at the studio.
 * People, never posts or words, so writing more adds nothing (G5).
 */
export async function readUnclaimedWarmth(env) {
  try {
    const found = rows(await env.DB.prepare(
      `SELECT COALESCE(piece.piece_id, post.artwork_id) AS work, COUNT(DISTINCT post.author_user_id) AS n
         FROM piece_wall_posts post
         LEFT JOIN keeper_pieces piece ON piece.public_code = post.artwork_id
        WHERE ${SHOWN}
          AND NOT EXISTS (SELECT 1 FROM collector_claim_ordinals held WHERE held.keeper_piece_id = piece.id)
        GROUP BY work ORDER BY work ASC`,
    ).all());
    return new Map(found.map((row) => [row.work, Number(row.n) || 0]));
  } catch {
    return new Map();
  }
}
