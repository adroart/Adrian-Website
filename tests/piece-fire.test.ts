import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, it } from 'node:test';

import {
  flagWallPost,
  keeperRemoveWallPost,
  keeperShowWallPost,
  listWallPostsForStudio,
  postToWall,
  readGuestFeeding,
  readWall,
  removeOwnWallPost,
  setPieceFire,
} from '../functions/api/_lib/pieceWall.js';
import { wallErrorStatus } from '../functions/api/wall/[artworkId].js';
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
  it('stays closed to guests until its caretaker opens it, and names its work when closed', async () => {
    const { env } = setup();
    await assert.rejects(readWall(env, { artworkId: HOME, viewer: 'auth-b' }), (e: { message: string; artworkId: string }) => e.message === 'fire_closed' && e.artworkId === 'UL-102');
    await assert.rejects(guest(env, 'auth-b', HOME, 'Hello.', 1), /fire_closed/);
    assert.equal(wallErrorStatus('fire_closed'), 403);
    // The caretaker sees their own closed fire, and can write in it.
    const own = await readWall(env, { artworkId: HOME, viewer: 'auth-a' });
    assert.equal(own.keeper, true);
    assert.deepEqual(own.fire, { open: false, readFirst: false, holder: 'caretaker' });
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, readFirst: false, now: T(2) });
    await guest(env, 'auth-b', HOME, 'Your home felt warm tonight.', 3);
    const wall = await readWall(env, { artworkId: HOME });
    assert.equal(wall.artworkId, 'UL-102');
    assert.equal(wall.publicCode, HOME);
    assert.equal(wall.keeper, undefined);
    assert.deepEqual(wall.posts.map((p: { body: string }) => p.body), ['Your home felt warm tonight.']);
  });

  it('only its holder opens, closes or keeps it; nobody else, not even the studio, for a caretaker\'s piece', async () => {
    const { env } = setup();
    await assert.rejects(setPieceFire(env, { userId: 'auth-b', key: HOME, open: true, readFirst: false, now: T(1) }), /not_keeper/);
    await assert.rejects(setPieceFire(env, { userId: 'auth-b', studio: true, key: HOME, open: true, readFirst: false, now: T(1) }), /not_keeper/);
    assert.equal(wallErrorStatus('not_keeper'), 403);
    // A piece still Adrian's is the studio's to open and look after.
    await assert.rejects(setPieceFire(env, { userId: 'auth-a', key: SHOP, open: true, readFirst: false, now: T(1) }), /not_keeper/);
    await setPieceFire(env, { userId: 'auth-studio', studio: true, key: SHOP, open: true, readFirst: false, now: T(1) });
    const posted = await guest(env, 'auth-b', SHOP, 'Stopped on the way to the beach.', 2);
    assert.equal((await readWall(env, { artworkId: SHOP })).posts.length, 1);
    await keeperRemoveWallPost(env, { userId: 'auth-studio', studio: true, key: SHOP, postId: posted.id, now: T(3) });
    assert.equal((await readWall(env, { artworkId: SHOP })).posts.length, 0);
  });

  it('lets its caretaker read guests\' words first, and let them show', async () => {
    const { env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, readFirst: true, now: T(1) });
    const posted = await guest(env, 'auth-b', HOME, 'For your mother.', 2);
    assert.equal(posted.waiting, true);
    assert.equal((await readWall(env, { artworkId: HOME, viewer: 'auth-b' })).posts.length, 0);
    const kept = await readWall(env, { artworkId: HOME, viewer: 'auth-a' });
    assert.equal(kept.posts[0].waiting, true);
    // The caretaker's own words never wait.
    assert.equal((await guest(env, 'auth-a', HOME, 'Thank you all.', 3)).waiting, false);
    await assert.rejects(keeperShowWallPost(env, { userId: 'auth-b', key: HOME, postId: posted.id, now: T(4) }), /not_keeper/);
    await keeperShowWallPost(env, { userId: 'auth-a', key: HOME, postId: posted.id, now: T(4) });
    assert.deepEqual((await readWall(env, { artworkId: HOME })).posts.map((p: { body: string }) => p.body), ['Thank you all.', 'For your mother.']);
  });

  it('lets its caretaker take a friend\'s strange words down, keeping them on record, and shows them who marked what', async () => {
    const { db, env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, readFirst: false, now: T(1) });
    const odd = await guest(env, 'auth-b', HOME, 'something weird', 2);
    await guest(env, 'auth-c', HOME, 'answering the weird thing', 3, odd.id);
    await flagWallPost(env, { userId: 'auth-c', postId: odd.id, now: T(4) });
    const kept = await readWall(env, { artworkId: HOME, viewer: 'auth-a' });
    assert.equal(kept.posts[0].flags, 1);
    assert.equal((await readWall(env, { artworkId: HOME, viewer: 'auth-b' })).posts[0].flags, undefined);
    await assert.rejects(keeperRemoveWallPost(env, { userId: 'auth-c', key: HOME, postId: odd.id, now: T(5) }), /not_keeper/);
    await keeperRemoveWallPost(env, { userId: 'auth-a', key: HOME, postId: odd.id, reason: 'Not for this house.', now: T(5) });
    assert.equal((await readWall(env, { artworkId: HOME })).posts.length, 0);
    const row = db.prepare('SELECT body, removed_at FROM piece_wall_posts WHERE id = ?').get(odd.id) as Record<string, unknown>;
    assert.deepEqual({ ...row }, { body: 'something weird', removed_at: null });
    const studio = await listWallPostsForStudio(env);
    const seen = studio.find((p: { id: string }) => p.id === odd.id);
    assert.equal(seen.removedBy, 'caretaker');
    assert.equal(seen.removedReason, 'Not for this house.');
    // A word on another piece is not theirs to take down.
    await setPieceFire(env, { userId: 'auth-studio', studio: true, key: SHOP, open: true, readFirst: false, now: T(6) });
    const elsewhere = await guest(env, 'auth-b', SHOP, 'Elsewhere.', 7);
    await assert.rejects(keeperRemoveWallPost(env, { userId: 'auth-a', key: HOME, postId: elsewhere.id, now: T(8) }), /post_not_found/);
    // The writer can still take their own words down.
    await removeOwnWallPost(env, { userId: 'auth-b', postId: elsewhere.id, now: T(9) });
  });

  it('keeps the words with the piece when it passes, and closes the fire until the new caretaker opens it', async () => {
    const { db, env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, readFirst: false, now: T(1) });
    await guest(env, 'auth-b', HOME, 'Ten years of dinners.', 2);
    // The passing itself is the registry's (its triggers guard it); here only its outcome matters.
    for (const { name } of db.prepare(`SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'keeper_pieces'`).all() as { name: string }[]) {
      db.exec(`DROP TRIGGER "${name}"`);
    }
    db.exec(`UPDATE keeper_pieces SET keeper_user_id = 'auth-d' WHERE id = 'kp-home'`);
    await assert.rejects(readWall(env, { artworkId: HOME, viewer: 'auth-b' }), /fire_closed/);
    const theirs = await readWall(env, { artworkId: HOME, viewer: 'auth-d' });
    assert.equal(theirs.keeper, true);
    assert.deepEqual(theirs.posts.map((p: { body: string }) => p.body), ['Ten years of dinners.']);
    await assert.rejects(setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, readFirst: false, now: T(3) }), /not_keeper/);
    await setPieceFire(env, { userId: 'auth-d', key: HOME, open: true, readFirst: false, now: T(4) });
    assert.equal((await readWall(env, { artworkId: HOME })).posts.length, 1);
  });

  it('feeds the light by people, never by posts, and only up to a small cap', async () => {
    const { env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, readFirst: false, now: T(1) });
    await guest(env, 'auth-a', HOME, 'The caretaker\'s own words are not a guest.', 2);
    await guest(env, 'auth-b', HOME, 'One.', 3);
    await guest(env, 'auth-b', HOME, 'Two, same person.', 4);
    const removed = await guest(env, 'auth-c', HOME, 'Taken down.', 5);
    await keeperRemoveWallPost(env, { userId: 'auth-a', key: HOME, postId: removed.id, now: T(6) });
    assert.deepEqual([...(await readGuestFeeding(env))], [['kp-home', 1]]);
    assert.equal(feedingActs({ guests: 1 }), 1);
    assert.equal(feedingActs({ guests: 40 }), GUEST_FEEDING_CAP);
  });

  it('never shows an account id or email to anyone', async () => {
    const { env } = setup();
    await setPieceFire(env, { userId: 'auth-a', key: HOME, open: true, readFirst: true, now: T(1) });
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
    assert.throws(() => fireUrl('UL-102'));
    const svg = fireCardSvg('AR-HHHHHHHH', 'Doorways <& more>');
    assert.ok(svg.includes('Doorways &lt;&amp; more&gt;'));
    assert.ok(svg.includes('adrianrasmussen.com/wall/AR-HHHHHHHH'));
    assert.ok(!/[\u2013\u2014]/.test(svg));
  });
});
