import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, it } from 'node:test';

import {
  GUEST_PER_PLACE_HOUR,
  cleanInstagram,
  flagWallPost,
  guestIdFor,
  postAsGuest,
  keeperRemoveWallPost,
  listWallPostsForStudio,
  postToWall,
  readGuestFeeding,
  readWall,
  removeOwnWallPost,
  restoreKeeperRemoval,
  setPieceFire,
  keeperRemoveLink,
  listGuestBooks,
  restoreLink,
  writeToGuest,
} from '../functions/api/_lib/pieceWall.js';
import { answerGuestLetters, cleanEmail, cleanWebsite, lettersToken } from '../functions/api/_lib/guestWays.js';
import { onRequest as wallRequest, wallErrorStatus } from '../functions/api/wall/[artworkId].js';
import { toAnswer } from '../utils/pieceWall.ts';
import { GUEST_FEEDING_CAP, feedingActs } from '../utils/resonantGrid.ts';

/*
 * A piece's fire (migration 064, Adrian 20 December 2026): guests who scan the
 * QR beside a piece feed it, the words live with that piece forever, and
 * whoever holds the piece looks after them.
 */

const migrationsDir = new URL('../migrations/', import.meta.url);
const all = readdirSync(migrationsDir).filter((n) => n.endsWith('.sql')).sort()
  .map((n) => readFileSync(new URL(n, migrationsDir), 'utf8'));

function d1(db: DatabaseSync) {
  const prepare = (sql: string) => {
    let args: SQLInputValue[] = [];
    const statement = {
      bind: (...values: SQLInputValue[]) => { args = values; return statement; },
      first: async () => db.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...args) }),
      run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
    };
    return statement;
  };
  return { prepare };
}

const HOME = 'AR-HHHHHHHH'; // held by Ana, in her home
const SHOP = 'AR-SSSSSSSS'; // still Adrian's, in a shop
const T = (minute: number) => new Date(Date.UTC(2026, 11, 20, 1, minute)).toISOString();

function setup() {
  const db = new DatabaseSync(':memory:');
  for (const sql of all) db.exec(sql);
  db.exec(`INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES
    ('auth-a', 'Ana', 'ana@example.com', 1, 1, 1),
    ('auth-b', 'Ben', 'ben@example.com', 1, 1, 1),
    ('auth-c', 'Cai', 'cai@example.com', 1, 1, 1),
    ('auth-d', 'Dee', 'dee@example.com', 1, 1, 1);`);
  db.exec(`INSERT INTO keeper_pieces (id, piece_id, edition_number, keeper_user_id, recovery_code_hash, claimed_at, public_code, plate_status)
    VALUES ('kp-home', 'UL-102', 1, 'auth-a', '${'a'.repeat(64)}', '${T(0)}', '${HOME}', 'active'),
           ('kp-shop', 'UL-102', 2, NULL, '${'b'.repeat(64)}', NULL, '${SHOP}', 'active');`);
  return { db, env: { DB: d1(db) } };
}

const guest = (env: object, userId: string, key: string, body: string, minute: number, parentId: string | null = null) =>
  postToWall(env, { userId, emailVerified: true, artworkId: key, body, parentId, now: T(minute) });

describe('a piece\'s fire', () => {
  it('takes no guest words until its holder opens it, and names its work', async () => {
    const { env } = setup();
    await assert.rejects(guest(env, 'auth-b', HOME, 'Hello.', 1), /fire_closed/);
    assert.equal(wallErrorStatus('fire_closed'), 403);
    const own = await readWall(env, { artworkId: HOME, viewer: 'auth-a' });
    assert.equal(own.keeper, true);
    assert.deepEqual(own.fire, { open: false, holder: 'caretaker' });
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(2) });
    const posted = await guest(env, 'auth-b', HOME, 'Your home felt warm tonight.', 3);
    assert.equal(posted.waiting, false);
    const wall = await readWall(env, { artworkId: HOME });
    assert.equal(wall.artworkId, 'UL-102');
    assert.equal(wall.publicCode, HOME);
    assert.equal(wall.keeper, undefined);
    assert.deepEqual(wall.posts.map((p: { body: string }) => p.body), ['Your home felt warm tonight.']);
  });

  it('holds the record: closing it stops new words but never hides what it holds', async () => {
    const { env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(1) });
    await guest(env, 'auth-b', HOME, 'Still here.', 2);
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: false, now: T(3) });
    await assert.rejects(guest(env, 'auth-c', HOME, 'Too late.', 4), /fire_closed/);
    assert.deepEqual((await readWall(env, { artworkId: HOME })).posts.map((p: { body: string }) => p.body), ['Still here.']);
  });

  it('only its holder opens or closes it; never the studio for a caretaker\'s piece', async () => {
    const { env } = setup();
    await assert.rejects(setPieceFire(env, { userId: 'auth-b', key: HOME, open: true, now: T(1) }), /not_keeper/);
    await assert.rejects(setPieceFire(env, { userId: 'auth-b', studio: true, key: HOME, open: true, now: T(1) }), /not_keeper/);
    assert.equal(wallErrorStatus('not_keeper'), 403);
    await assert.rejects(setPieceFire(env, { userId: 'auth-a', key: SHOP, open: true, now: T(1) }), /not_keeper/);
    await setPieceFire(env, { userId: 'auth-studio', studio: true, key: SHOP, open: true, now: T(1) });
    const posted = await guest(env, 'auth-b', SHOP, 'Stopped on the way to the beach.', 2);
    await keeperRemoveWallPost(env, { userId: 'auth-studio', studio: true, key: SHOP, postId: posted.id, abuse: 'spam', now: T(3) });
    assert.equal((await readWall(env, { artworkId: SHOP })).posts.length, 0);
  });

  it('lets its holder take down abuse only, naming which kind, kept on record, and the studio can put it back', async () => {
    const { db, env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(1) });
    const odd = await guest(env, 'auth-b', HOME, 'something abusive', 2);
    await flagWallPost(env, { userId: 'auth-c', postId: odd.id, now: T(4) });
    const kept = await readWall(env, { artworkId: HOME, viewer: 'auth-a' });
    assert.equal(kept.posts[0].flags, 1);
    assert.equal(kept.posts[0].canTakeDown, true);
    assert.equal((await readWall(env, { artworkId: HOME, viewer: 'auth-b' })).posts[0].flags, undefined);
    await assert.rejects(keeperRemoveWallPost(env, { userId: 'auth-a', key: HOME, postId: odd.id, abuse: undefined, now: T(5) }), /abuse_required/);
    await assert.rejects(keeperRemoveWallPost(env, { userId: 'auth-a', key: HOME, postId: odd.id, abuse: 'I do not like it', now: T(5) }), /abuse_required/);
    await assert.rejects(keeperRemoveWallPost(env, { userId: 'auth-c', key: HOME, postId: odd.id, abuse: 'hateful', now: T(5) }), /not_keeper/);
    await keeperRemoveWallPost(env, { userId: 'auth-a', key: HOME, postId: odd.id, abuse: 'hateful', now: T(5) });
    assert.equal((await readWall(env, { artworkId: HOME })).posts.length, 0);
    const row = db.prepare('SELECT body, removed_at FROM piece_wall_posts WHERE id = ?').get(odd.id) as Record<string, unknown>;
    assert.deepEqual({ ...row }, { body: 'something abusive', removed_at: null });
    assert.throws(() => db.prepare('DELETE FROM piece_wall_keeper_removals WHERE post_id = ?').run(odd.id), /keeper_removal_fixed/);
    const seen = (await listWallPostsForStudio(env)).find((p: { id: string }) => p.id === odd.id);
    assert.equal(seen.removedBy, 'caretaker');
    assert.equal(seen.removedReason, 'abuse: hateful');
    await restoreKeeperRemoval(env, { postId: odd.id, now: T(6) });
    assert.equal((await readWall(env, { artworkId: HOME })).posts.length, 1);
    // The writer can still take their own words down.
    await removeOwnWallPost(env, { userId: 'auth-b', postId: odd.id, now: T(7) });
  });

  it('never lets a caretaker touch words from before their time, and keeps them through the passing', async () => {
    const { db, env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(1) });
    const old = await guest(env, 'auth-b', HOME, 'Ten years of dinners.', 2);
    for (const { name } of db.prepare(`SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'keeper_pieces'`).all() as { name: string }[]) {
      db.exec(`DROP TRIGGER "${name}"`);
    }
    // The passing itself is the registry's (its triggers guard it); here only its outcome matters.
    db.exec(`UPDATE keeper_pieces SET keeper_user_id = 'auth-d', claimed_at = '${T(10)}' WHERE id = 'kp-home'`);
    await assert.rejects(guest(env, 'auth-c', HOME, 'New home?', 11), /fire_closed/);
    const theirs = await readWall(env, { artworkId: HOME, viewer: 'auth-d' });
    assert.equal(theirs.keeper, true);
    assert.deepEqual(theirs.posts.map((p: { body: string; canTakeDown?: boolean }) => [p.body, p.canTakeDown ?? false]), [['Ten years of dinners.', false]]);
    await assert.rejects(keeperRemoveWallPost(env, { userId: 'auth-d', key: HOME, postId: old.id, abuse: 'hateful', now: T(12) }), /before_your_time/);
    assert.equal(wallErrorStatus('before_your_time'), 403);
    await assert.rejects(setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(13) }), /not_keeper/);
    await setPieceFire(env, { userId: 'auth-d', key: HOME, open: true, now: T(14) });
    const fresh = await guest(env, 'auth-c', HOME, 'Welcome to the new home.', 15);
    const later = await readWall(env, { artworkId: HOME, viewer: 'auth-d' });
    assert.equal(later.posts.find((p: { id: string }) => p.id === fresh.id).canTakeDown, true);
  });

  it('feeds the light by people, never by posts, and only up to a small cap', async () => {
    const { env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(1) });
    await guest(env, 'auth-a', HOME, 'The caretaker\'s own words are not a guest.', 2);
    await guest(env, 'auth-b', HOME, 'One.', 3);
    await guest(env, 'auth-b', HOME, 'Two, same person.', 4);
    const removed = await guest(env, 'auth-c', HOME, 'Spam.', 5);
    await keeperRemoveWallPost(env, { userId: 'auth-a', key: HOME, postId: removed.id, abuse: 'spam', now: T(6) });
    assert.deepEqual([...(await readGuestFeeding(env))], [['kp-home', 1]]);
    assert.equal(feedingActs({ guests: 1 }), 1);
    assert.equal(feedingActs({ guests: 40 }), GUEST_FEEDING_CAP);
  });

  it('never shows an account id or email to anyone', async () => {
    const { env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(1) });
    await guest(env, 'auth-b', HOME, 'Hello.', 2);
    for (const viewer of ['auth-a', 'auth-b', null]) {
      const text = JSON.stringify(await readWall(env, { artworkId: HOME, viewer }));
      for (const secret of ['auth-a', 'auth-b', 'ana@example.com', 'ben@example.com', 'kp-home']) assert.ok(!text.includes(secret), secret);
    }
  });
});

describe('the card that stands beside the piece', async () => {
  const { fireCardSvg, fireUrl } = await import('../utils/fireCard.ts');
  it('opens the piece\'s fire on the site\'s own address and escapes the title', () => {
    assert.equal(fireUrl('AR-HHHHHHHH'), 'https://adrianrasmussen.com/wall/AR-HHHHHHHH');
    // Only the printed card's QR says its reader is standing with the piece (G63).
    assert.equal(fireUrl('AR-HHHHHHHH', { scanned: true }), 'https://adrianrasmussen.com/wall/AR-HHHHHHHH?here');
    assert.throws(() => fireUrl('UL-102'));
    const svg = fireCardSvg('AR-HHHHHHHH', 'Doorways <& more>');
    assert.ok(svg.includes('Doorways &lt;&amp; more&gt;'));
    assert.ok(svg.includes('adrianrasmussen.com/wall/AR-HHHHHHHH'));
    assert.ok(!/[\u2013\u2014]/.test(svg));
  });
});

describe('two layers of words on every piece (Adrian, 30 December 2026, G89)', () => {
  const token = (who: string) => `layer-token-${who}-aaaaaaaaaaaaaaaa`;
  const ask = async (env: object, method: string, path: string, who?: string, body?: unknown) => {
    const url = `https://v2.adrian-website-421.pages.dev/api/wall/${path}`;
    const response = await wallRequest({
      request: new Request(url, { method, headers: { 'Content-Type': 'application/json', ...(who ? { 'X-Fire-Guest': token(who) } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }),
      env, params: { artworkId: path.split('?')[0] },
    } as never);
    return { status: response.status, body: await response.json() as any };
  };
  const leave = (env: object, who: string, body: string, more: Record<string, unknown> = {}, key = 'UL-103') => ask(env, 'POST', key, who, { action: 'guest-post', body, here: false, ...more });
  const layer = async (env: object, which: string, key = 'UL-103') => (await ask(env, 'GET', `${key}?layer=${which}`, 'me')).body.posts;

  it('anyone leaves words on a piece with no account; the next person answers someone first, once for each of their own', async () => {
    const { env } = setup();
    assert.equal((await leave(env, 'ana', 'I keep coming back.', { name: 'Ana' })).status, 200);
    const refused = await leave(env, 'ben', 'Mine.');
    assert.deepEqual([refused.status, refused.body.error], [403, 'answer_first']);
    const [first] = await layer(env, 'anywhere');
    await new Promise((r) => setTimeout(r, 5));
    assert.equal((await leave(env, 'ben', 'Me too.', { parentId: first.id })).status, 200);
    await new Promise((r) => setTimeout(r, 5));
    assert.equal((await leave(env, 'ben', 'Mine.')).status, 200);
    assert.equal((await leave(env, 'ben', 'Another.')).body.error, 'answer_first');
    const posts = await layer(env, 'anywhere');
    assert.deepEqual(posts.map((p: any) => p.body).sort(), ['I keep coming back.', 'Mine.']);
    assert.equal(posts.find((p: any) => p.id === first.id).answers[0].body, 'Me too.');
    assert.equal(posts[0].writer.afar, true);
  });

  it('keeps the two apart: only words left standing there are in front of it, and nobody answers before the first of those', async () => {
    const { env } = setup();
    await leave(env, 'ana', 'From far away.');
    assert.equal((await leave(env, 'ben', 'I am here.', { here: true })).status, 200);
    assert.deepEqual((await layer(env, 'here')).map((p: any) => [p.body, p.writer.afar]), [['I am here.', undefined]]);
    assert.deepEqual((await layer(env, 'anywhere')).map((p: any) => p.body), ['From far away.']);
    assert.equal((await ask(env, 'GET', 'UL-103')).body.posts.length, 2);
  });

  it('a piece\'s open fire is read in front of it, and answered from the page into that same fire; a closed one is not shown', async () => {
    const { env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(1) });
    await leave(env, 'ana', 'By the window.', { here: true }, HOME);
    const [post] = await layer(env, 'here', 'UL-102');
    assert.deepEqual([post.body, post.book], ['By the window.', HOME]);
    await leave(env, 'ben', 'I can see it.', { parentId: post.id }, HOME);
    const [again] = await layer(env, 'here', 'UL-102');
    assert.equal(again.answers[0].writer.afar, true);
    // Whoever holds the piece can still take that answer down.
    assert.deepEqual(await keeperRemoveWallPost(env, { userId: 'auth-a', key: HOME, postId: again.answers[0].id, abuse: 'spam', now: new Date().toISOString() }), { removed: true });
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: false, now: T(9) });
    assert.deepEqual(await layer(env, 'here', 'UL-102'), []);
  });

  it('takes no web address from anywhere, and no answer to words on another piece', async () => {
    const { env } = setup();
    assert.equal((await leave(env, 'ana', 'Visit cheap-pills.com now')).body.error, 'no_addresses');
    assert.equal((await leave(env, 'ana', 'It slowed me down.It is quiet.')).status, 200);
    const [post] = await layer(env, 'anywhere');
    assert.equal((await leave(env, 'ben', 'Hello.', { parentId: post.id }, 'UL-104')).status, 404);
  });

  it('asks for an answer to whoever has waited longest, and stops asking once they have answered', () => {
    const at = (m: number) => T(m);
    const post = (id: string, m: number, more: object = {}) => ({ id, body: id, createdAt: at(m), writer: { name: 'Someone', tag: null, links: [] }, answers: [], ...more });
    const answer = post('a', 5, { mine: true });
    assert.equal(toAnswer([]), null);
    assert.equal(toAnswer([post('new', 3), post('old', 1), post('older', 0, { answers: [post('b', 2)] })] as never)?.id, 'old');
    assert.equal(toAnswer([post('new', 3, { answers: [answer] }), post('old', 1)] as never), null);
    assert.equal(toAnswer([post('mine', 6, { mine: true }), post('new', 3, { answers: [answer] }), post('old', 1)] as never)?.id, 'old');
    assert.equal(toAnswer([post('codes', 3, { from: 'mandalacodes' })] as never), null);
  });
});

describe('a guest with no account (Adrian, 23 December 2026, G62)', () => {
  const TOKEN = 'guest-token-aaaaaaaaaaaaaaaaaaaa';
  const IP = 'f'.repeat(64);
  const leave = (env: object, body: string, minute: number, extra: Record<string, unknown> = {}) =>
    postAsGuest(env, { token: TOKEN, artworkId: HOME, body, ipHash: IP, now: T(minute), ...extra });

  it('leaves words on an open fire, shown at once with their first name and Instagram, and the first words stay marked', async () => {
    const { env } = setup();
    await assert.rejects(leave(env, 'Hello.', 1), /fire_closed/);
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(2) });
    await leave(env, 'For every dinner under it.', 3, { name: '  Mara ', instagram: '@Mara.K' });
    await postAsGuest(env, { token: 'other-token-bbbbbbbbbbbbbbbbbbbb', artworkId: HOME, body: 'Light from here too.', ipHash: IP, now: T(4) });
    const wall = await readWall(env, { artworkId: HOME });
    assert.deepEqual(wall.posts.map((p: { body: string }) => p.body), ['Light from here too.', 'For every dinner under it.']);
    const first = wall.posts[1];
    assert.equal(first.first, true);
    assert.equal(wall.posts[0].first, undefined);
    assert.deepEqual(first.writer, { name: 'Mara', tag: 'mara.k', links: [{ kind: 'instagram', url: 'https://www.instagram.com/mara.k/' }], guest: true });
    assert.equal(wall.posts[0].writer.name, 'Someone');
  });

  it('keeps the words left on the opening, never as left in front of the piece (G88)', async () => {
    const { db, env } = setup();
    const guest = await guestIdFor(TOKEN);
    db.prepare('INSERT INTO piece_wall_posts (id, artwork_id, author_user_id, parent_id, body, created_at, approved_at) VALUES (?, ?, ?, NULL, ?, ?, ?)').run('pwp-left-before', 'SIG-112', guest, 'My grandmother.', T(1), T(1));
    db.prepare('INSERT INTO piece_wall_guests (post_id, name, instagram, ip_hash, created_at) VALUES (?, ?, NULL, ?, ?)').run('pwp-left-before', 'Noor', IP, T(1));
    const wall = await readWall(env, { artworkId: 'SIG-112', viewer: guest });
    assert.equal(wall.posts.length, 1);
    assert.equal(wall.posts[0].mine, true);
    assert.deepEqual(wall.posts[0].writer, { name: 'Noor', tag: null, links: [], guest: true, afar: true });
  });

  it('drops what a machine fills in the field no person sees, and refuses a handle Instagram would not take', async () => {
    const { db, env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(1) });
    assert.deepEqual(await leave(env, 'Buy now', 2, { trap: 'http://spam.example' }), { id: null, waiting: false });
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM piece_wall_posts').get() as { n: number }).n, 0);
    await assert.rejects(leave(env, 'Hi.', 3, { instagram: 'not a handle!' }), /invalid_instagram/);
    assert.equal(cleanInstagram('https://www.instagram.com/Lena.Walks/?hl=en'), 'lena.walks');
  });

  it('slows a flood from one place, and can take their own words down from the same device', async () => {
    const { env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(1) });
    for (let i = 0; i < GUEST_PER_PLACE_HOUR; i += 1) {
      await postAsGuest(env, { token: `token-${i}-cccccccccccccccccccccccc`, artworkId: HOME, body: `Words ${i}.`, ipHash: IP, now: T(2 + (i % 6)) });
    }
    await assert.rejects(postAsGuest(env, { token: 'token-last-cccccccccccccccccccccccc', artworkId: HOME, body: 'One more.', ipHash: IP, now: T(9) }), /wall_slow_down/);
    const mine = await leave(env, 'Mine.', 10, { ipHash: 'e'.repeat(64) });
    const me = await guestIdFor(TOKEN);
    assert.equal((await readWall(env, { artworkId: HOME, viewer: me })).posts[0].mine, true);
    await removeOwnWallPost(env, { userId: me!, postId: mine.id!, now: T(11) });
    assert.equal((await readWall(env, { artworkId: HOME })).posts.some((p: { body: string }) => p.body === 'Mine.'), false);
  });

  it('is taken down by the holder only as abuse, like any words', async () => {
    const { env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(1) });
    const spam = await leave(env, 'Follow me for deals', 2, { instagram: 'deals.now' });
    await keeperRemoveWallPost(env, { userId: 'auth-a', key: HOME, postId: spam.id!, abuse: 'spam', now: T(3) });
    assert.equal((await readWall(env, { artworkId: HOME })).posts.length, 0);
  });
});

describe('the ways a guest leaves to be reached (Adrian, 23 December 2026, G67 and G68)', () => {
  const TOKEN = 'guest-token-aaaaaaaaaaaaaaaaaaaa';
  const IP = 'f'.repeat(64);
  const NOOR = { name: 'Noor', instagram: 'noor.k', website: 'noor.example', email: 'noor@example.com' };

  /** a fire open to guests, letters switched on, and every email caught instead of sent */
  async function open(t: { mock: { method: typeof import('node:test').mock.method } }) {
    const { db, env } = setup();
    const mail: { to: string[]; subject: string; text: string; reply_to?: string }[] = [];
    t.mock.method(globalThis, 'fetch', (async (url: string, init: { body: string }) => {
      assert.equal(url, 'https://api.resend.com/emails');
      mail.push(JSON.parse(init.body));
      return new Response('{}', { status: 200 });
    }) as typeof fetch);
    const live = { ...env, RESEND_API_KEY: 're_test', CARETAKER_PASSING_SECRET: 's'.repeat(40) };
    await setPieceFire(live, { userId: 'auth-a', key: HOME, open: true, now: T(1) });
    const left = await postAsGuest(live, { token: TOKEN, artworkId: HOME, body: 'It opens from the middle.', ipHash: IP, now: T(2), ...NOOR });
    const writer = async () => (await readWall(live, { artworkId: HOME })).posts[0].writer;
    return { db, env: live, mail, id: left.id as string, asked: left.asked, writer };
  }

  it('shows a website and an Instagram, never the email, and nobody can write until they say yes from their inbox', async (t) => {
    const { env, mail, id, asked, writer } = await open(t);
    assert.equal(asked, true);
    assert.deepEqual(mail[0].to, ['noor@example.com']);
    assert.deepEqual((await writer()).links.map((l: { kind: string }) => l.kind), ['instagram', 'website']);
    assert.equal((await writer()).letters, undefined);
    const letter = { key: HOME, postId: id, from: 'ben@example.com', name: 'Ben', words: 'It did that for me too.', ipHash: IP };
    await assert.rejects(writeToGuest(env, { ...letter, now: T(3) }), /letters_closed/);
    await assert.rejects(answerGuestLetters(env, { postId: id, token: 'f'.repeat(64), allow: true, now: T(3) }), /letters_link_invalid/);
    const token = await lettersToken(env, id);
    assert.ok(mail[0].text.includes(`/wall/${HOME}?letters=${id}.${token}`));
    await answerGuestLetters(env, { postId: id, token, allow: true, now: T(4) });
    assert.equal((await writer()).letters, true);
    assert.ok(!JSON.stringify(await readWall(env, { artworkId: HOME, viewer: 'auth-a' })).includes('noor@example.com'));
    await writeToGuest(env, { ...letter, now: T(5) });
    assert.deepEqual([mail[1].to, mail[1].reply_to], [['noor@example.com'], 'ben@example.com']);
    assert.ok(mail[1].text.includes('It did that for me too.') && mail[1].text.includes(token));
  });

  it('forgets the address when they say no, and when they take their words down', async (t) => {
    const { db, env, id, writer } = await open(t);
    const token = await lettersToken(env, id);
    await answerGuestLetters(env, { postId: id, token, allow: true, now: T(3) });
    await answerGuestLetters(env, { postId: id, token, allow: false, now: T(4) });
    assert.equal((await writer()).letters, undefined);
    assert.equal((db.prepare('SELECT email FROM piece_wall_guest_ways').get() as { email: string | null }).email, null);
    await assert.rejects(answerGuestLetters(env, { postId: id, token, allow: true, now: T(5) }), /letters_link_invalid/);
    const again = await postAsGuest(env, { token: TOKEN, artworkId: HOME, body: 'Again.', ipHash: IP, email: 'noor@example.com', now: T(6) });
    await removeOwnWallPost(env, { userId: (await guestIdFor(TOKEN))!, postId: again.id!, now: T(7) });
    assert.equal((db.prepare('SELECT COUNT(email) AS n FROM piece_wall_guest_ways').get() as { n: number }).n, 0);
  });

  it('lets whoever holds the piece take down one link as abuse and leave the words, and the studio put it back', async (t) => {
    const { env, id, writer } = await open(t);
    const down = { userId: 'auth-a', key: HOME, postId: id, link: 'website', abuse: 'spam', now: T(4) };
    await assert.rejects(keeperRemoveLink(env, { ...down, abuse: 'dislike' }), /abuse_required/);
    await assert.rejects(keeperRemoveLink(env, { ...down, link: 'words' }), /invalid_request/);
    await assert.rejects(keeperRemoveLink(env, { ...down, userId: 'auth-b' }), /not_keeper/);
    await keeperRemoveLink(env, down);
    assert.deepEqual((await writer()).links.map((l: { kind: string }) => l.kind), ['instagram']);
    assert.equal((await readWall(env, { artworkId: HOME })).posts[0].body, 'It opens from the middle.');
    await restoreLink(env, { postId: id, link: 'website', now: T(5) });
    assert.equal((await writer()).links.length, 2);
    // Without the email link nobody can write to them either, even after their yes.
    await answerGuestLetters(env, { postId: id, token: await lettersToken(env, id), allow: true, now: T(6) });
    await keeperRemoveLink(env, { ...down, link: 'email', now: T(7) });
    assert.equal((await writer()).letters, undefined);
    await assert.rejects(writeToGuest(env, { key: HOME, postId: id, from: 'ben@example.com', words: 'Hi', ipHash: IP, now: T(8) }), /letters_closed/);
  });

  it('slows a flood of letters, drops a machine, and refuses an address that could reach a mail header', async (t) => {
    const { env, mail, id } = await open(t);
    await answerGuestLetters(env, { postId: id, token: await lettersToken(env, id), allow: true, now: T(3) });
    const letter = { key: HOME, postId: id, from: 'ben@example.com', words: 'Hello.', ipHash: IP };
    await writeToGuest(env, { ...letter, trap: 'x', now: T(4) });
    assert.equal(mail.length, 1);
    for (let i = 0; i < 4; i += 1) await writeToGuest(env, { ...letter, now: T(5 + i) });
    await assert.rejects(writeToGuest(env, { ...letter, now: T(10) }), /wall_slow_down/);
    assert.throws(() => cleanEmail('a@b.com, c@d.com'), /invalid_email/);
    assert.throws(() => cleanEmail('a@b.com\nBcc: c@d.com'), /invalid_email/);
    assert.throws(() => cleanWebsite('javascript:alert(1)'), /invalid_website/);
    assert.equal(cleanWebsite('noor.example'), 'https://noor.example/');
  });

  it('says which pieces have a guest book with words in it, by key only', async (t) => {
    const { env } = await open(t);
    assert.deepEqual(await listGuestBooks(env), [HOME]);
  });

  it('before 067 is applied, words with only a name and Instagram still land', async () => {
    const { db, env } = setup();
    db.exec('DROP TABLE piece_wall_letters; DROP TABLE piece_wall_guest_ways; DROP TRIGGER piece_wall_link_removals_kept; DROP TABLE piece_wall_link_removals;');
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, now: T(1) });
    await postAsGuest(env, { token: TOKEN, artworkId: HOME, body: 'Hello.', ipHash: IP, instagram: 'noor.k', now: T(2) });
    assert.equal((await readWall(env, { artworkId: HOME })).posts.length, 1);
    await assert.rejects(postAsGuest(env, { token: TOKEN, artworkId: HOME, body: 'Hello.', ipHash: IP, website: 'noor.example', now: T(3) }), /ways_unavailable/);
  });
});
