import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, it } from 'node:test';

import {
  WALL_PER_MINUTE,
  flagWallPost,
  listWallPostsForStudio,
  postToWall,
  readWall,
  removeOwnWallPost,
  removeWallPost,
} from '../functions/api/_lib/pieceWall.js';
import { normalizeTag, setCollectorLinks } from '../functions/api/_lib/collectorLinks.js';
import { wallErrorStatus } from '../functions/api/wall/[artworkId].js';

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
  return { prepare, batch: async (list: Array<{ run: () => Promise<unknown> }>) => { db.exec('BEGIN'); try { for (const s of list) await s.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}

function setup({ withWall = true } = {}) {
  const db = new DatabaseSync(':memory:');
  for (const sql of all) {
    if (!withWall && sql.includes('piece_wall_posts')) continue;
    db.exec(sql);
  }
  db.exec(`INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES
    ('auth-a', 'Ana', 'ana@example.com', 1, 1, 1),
    ('auth-b', 'Ben', 'ben@example.com', 1, 1, 1),
    ('auth-c', 'Unverified', 'c@example.com', 0, 1, 1);`);
  return { db, env: { DB: d1(db) } };
}

const T = (minute: number) => new Date(Date.UTC(2026, 11, 16, 12, minute)).toISOString();

describe('a piece\'s wall', () => {
  it('holds words and answers, newest first, with each writer\'s name and tag and nothing private', async () => {
    const { env } = setup();
    await setCollectorLinks(env, { userId: 'auth-a', links: [{ url: '@ana.draws', kind: 'instagram' }], shareLinks: true, about: 'Draws.', tag: '@Ana.Draws', now: T(0) });
    const first = await postToWall(env, { userId: 'auth-a', emailVerified: true, artworkId: 'UL-102', body: '  Standing here in the rain.  ', now: T(1) });
    await postToWall(env, { userId: 'auth-b', emailVerified: true, artworkId: 'UL-102', body: 'Me too, a minute ago.', parentId: first.id, now: T(2) });
    await postToWall(env, { userId: 'auth-b', emailVerified: true, artworkId: 'UL-102', body: 'The light moves on it.', now: T(3) });
    const wall = await readWall(env, { artworkId: 'UL-102', viewer: 'auth-b' });
    assert.deepEqual(wall.posts.map((p: { body: string }) => p.body), ['The light moves on it.', 'Standing here in the rain.']);
    const ana = wall.posts[1];
    assert.deepEqual(ana.writer, { name: 'Ana', tag: 'ana.draws', links: [{ kind: 'instagram', url: 'https://www.instagram.com/ana.draws' }], about: 'Draws.', afar: true });
    assert.equal(ana.answers[0].body, 'Me too, a minute ago.');
    assert.equal(ana.answers[0].mine, true);
    assert.equal(ana.mine, undefined);
    const text = JSON.stringify(wall);
    for (const secret of ['auth-a', 'auth-b', 'ana@example.com', 'ben@example.com']) assert.ok(!text.includes(secret), secret);
  });

  it('keeps links home until the writer ticks sharing, but always shows the tag they chose', async () => {
    const { env } = setup();
    await setCollectorLinks(env, { userId: 'auth-a', links: [{ url: 'example.com' }], shareLinks: false, tag: 'ana', now: T(0) });
    await postToWall(env, { userId: 'auth-a', emailVerified: true, artworkId: 'UL-102', body: 'Hello.', now: T(1) });
    const [post] = (await readWall(env, { artworkId: 'UL-102' })).posts;
    assert.deepEqual(post.writer, { name: 'Ana', tag: 'ana', links: [], afar: true });
  });

  it('answers only a post on the same wall, one level deep', async () => {
    const { env } = setup();
    const top = await postToWall(env, { userId: 'auth-a', emailVerified: true, artworkId: 'UL-102', body: 'Top.', now: T(1) });
    const answer = await postToWall(env, { userId: 'auth-b', emailVerified: true, artworkId: 'UL-102', body: 'Answer.', parentId: top.id, now: T(2) });
    await assert.rejects(postToWall(env, { userId: 'auth-b', emailVerified: true, artworkId: 'UL-102', body: 'Deeper.', parentId: answer.id, now: T(3) }), /post_not_found/);
    await assert.rejects(postToWall(env, { userId: 'auth-b', emailVerified: true, artworkId: 'UL-100', body: 'Elsewhere.', parentId: top.id, now: T(3) }), /post_not_found/);
  });

  it('needs a verified email, a real work and words of a sane length', async () => {
    const { env } = setup();
    await assert.rejects(postToWall(env, { userId: 'auth-c', emailVerified: false, artworkId: 'UL-102', body: 'x', now: T(1) }), /email_not_verified/);
    await assert.rejects(postToWall(env, { userId: 'auth-a', emailVerified: true, artworkId: 'NOT-A-WORK', body: 'x', now: T(1) }), /wall_not_found/);
    await assert.rejects(postToWall(env, { userId: 'auth-a', emailVerified: true, artworkId: 'UL-102', body: '   ', now: T(1) }), /invalid_post/);
    await assert.rejects(postToWall(env, { userId: 'auth-a', emailVerified: true, artworkId: 'UL-102', body: 'x'.repeat(2001), now: T(1) }), /invalid_post/);
    await assert.rejects(readWall(env, { artworkId: 'NOT-A-WORK' }), /wall_not_found/);
  });

  it('holds back a flood', async () => {
    const { env } = setup();
    for (let i = 0; i < WALL_PER_MINUTE; i += 1) {
      await postToWall(env, { userId: 'auth-a', emailVerified: true, artworkId: 'UL-102', body: `Post ${i}`, now: new Date(Date.parse(T(5)) + i * 1000).toISOString() });
    }
    await assert.rejects(postToWall(env, { userId: 'auth-a', emailVerified: true, artworkId: 'UL-102', body: 'One more', now: new Date(Date.parse(T(5)) + 10_000).toISOString() }), /wall_slow_down/);
    assert.equal(wallErrorStatus('wall_slow_down'), 429);
  });

  it('lets the writer and the studio take words down, keeps the row and the why, and shows the studio the marked first', async () => {
    const { db, env } = setup();
    const a = await postToWall(env, { userId: 'auth-a', emailVerified: true, artworkId: 'UL-102', body: 'Mine.', now: T(1) });
    const b = await postToWall(env, { userId: 'auth-b', emailVerified: true, artworkId: 'UL-102', body: 'Rude words.', now: T(2) });
    await assert.rejects(removeOwnWallPost(env, { userId: 'auth-b', postId: a.id, now: T(3) }), /post_not_found/);
    await removeOwnWallPost(env, { userId: 'auth-a', postId: a.id, now: T(3) });
    await flagWallPost(env, { userId: 'auth-a', postId: b.id, now: T(4) });
    await flagWallPost(env, { userId: 'auth-a', postId: b.id, now: T(5) });
    const studio = await listWallPostsForStudio(env);
    assert.equal(studio[0].id, b.id);
    assert.equal(studio[0].flags, 1);
    await removeWallPost(env, { postId: b.id, reason: 'Unkind to another visitor.', now: T(6) });
    assert.equal((await readWall(env, { artworkId: 'UL-102' })).posts.length, 0);
    const row = db.prepare('SELECT removed_by, removed_reason, body FROM piece_wall_posts WHERE id = ?').get(b.id) as Record<string, string>;
    assert.deepEqual({ ...row }, { removed_by: 'studio', removed_reason: 'Unkind to another visitor.', body: 'Rude words.' });
    assert.throws(() => db.prepare('UPDATE piece_wall_posts SET body = ? WHERE id = ?').run('changed', b.id), /wall_post_fixed/);
  });

  it('answers wall_unavailable before migration 063', async () => {
    const { env } = setup({ withWall: false });
    await assert.rejects(readWall(env, { artworkId: 'UL-102' }), /wall_unavailable/);
    assert.equal(wallErrorStatus('wall_unavailable'), 503);
  });

  it('tags are lower case letters, digits, dots and underscores, and one person each', async () => {
    const { env } = setup();
    assert.equal(normalizeTag('@Ana.Draws'), 'ana.draws');
    assert.throws(() => normalizeTag('a'), /invalid_tag/);
    assert.throws(() => normalizeTag('two words'), /invalid_tag/);
    await setCollectorLinks(env, { userId: 'auth-a', links: [], shareLinks: false, tag: 'ana', now: T(0) });
    await assert.rejects(setCollectorLinks(env, { userId: 'auth-b', links: [], shareLinks: false, tag: 'ANA', now: T(0) }), /tag_taken/);
  });
});
