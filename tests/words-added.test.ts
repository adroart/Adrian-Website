import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, it } from 'node:test';

import { getGardenState, placeGardenAnswer } from '../functions/api/_lib/collectorGarden.js';
import { createCollectorDream, getCollectorDreamState, getPublicCollectorDream } from '../functions/api/_lib/collectorDreams.js';
import { onRequest as dreamsRoute } from '../functions/api/collector/dreams.js';
import { buildDreamsWall } from '../functions/api/_lib/dreamsWall.js';
import { gatherShines } from '../functions/api/_lib/pieceRecord.js';
import { guestIdFor, keeperRemoveWallPost, postAsGuest, postToWall, readWall, removeOwnWallPost, removeWallPost, restoreKeeperRemoval, setPieceFire } from '../functions/api/_lib/pieceWall.js';
import { listAddedForStudio } from '../functions/api/_lib/wordsAdded.js';
import { addToYourWords, claimGuestWords, readYourWords } from '../functions/api/_lib/yourWords.js';
import { onRequest as wordsRoute, wordsErrorStatus } from '../functions/api/words.js';
import { readDreamsWall } from '../utils/dreamsWall.ts';
import { readPieceWall } from '../utils/pieceWall.ts';
import { V2_LAUNCHED } from '../utils/v2/launch.ts';
import { dayOf, readYourWords as readClient } from '../utils/yourWords.ts';

/*
 * Adrian, 24 December 2026 (canon/rulings.md G78): "When they write, they
 * cannot remove it, but they can add to it... This is a living ledger."
 */

const dir = new URL('../migrations/', import.meta.url);
const all = readdirSync(dir).filter((n) => n.endsWith('.sql')).sort().map((n) => ({ n, sql: readFileSync(new URL(n, dir), 'utf8') }));

function d1(db: DatabaseSync) {
  const prepare = (sql: string) => {
    let args: SQLInputValue[] = [];
    const statement = {
      bind: (...values: SQLInputValue[]) => { args = values; return statement; },
      first: async () => db.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...args) }),
      run: async () => { const r = db.prepare(sql).run(...args); return { success: true, meta: { changes: Number(r.changes) } }; },
    };
    return statement;
  };
  return {
    prepare,
    async batch(statements: Array<ReturnType<typeof prepare>>) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const out = [];
        for (const s of statements) out.push(await s.run());
        db.exec('COMMIT');
        return out;
      } catch (error) { db.exec('ROLLBACK'); throw error; }
    },
  };
}

const HOME = 'AR-HHHHHHHH';
const T = (minute: number) => new Date(Date.UTC(2026, 11, 20, 1, minute)).toISOString();
const ana = { userId: 'auth-a', emailVerified: true };
const ben = { userId: 'auth-b', emailVerified: true };
let n = 0;
const key = () => `words-key-${(n += 1)}`;

function setup({ without072 = false } = {}) {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const m of all) if (!(without072 && m.n.startsWith('072'))) db.exec(m.sql);
  db.exec(`
    INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES
      ('auth-a', 'Ana', 'ana@example.com', 1, 1, 1), ('auth-b', 'Ben', 'ben@example.com', 1, 1, 1), ('auth-m', 'Mio', 'mio@example.com', 1, 1, 1);
    INSERT INTO users (auth_user_id, clerk_user_id, email) VALUES
      ('auth-a', 'auth-a', 'ana@example.com'), ('auth-b', 'auth-b', 'ben@example.com'), ('auth-m', 'auth-m', 'mio@example.com');
    INSERT INTO profiles (user_id, birth_date, birth_time, birth_place_label, lat, lng, tz_id, computed_json) VALUES
      (1, '1982-01-15', '23:39', 'X', 1, 1, 'Asia/Makassar', '{}'), (2, '1990-01-15', '12:00', 'X', 1, 1, 'Asia/Makassar', '{}'), (3, '2014-01-15', '12:00', 'X', 1, 1, 'Asia/Makassar', '{}');
    INSERT INTO keeper_pieces (id, piece_id, edition_number, keeper_user_id, recovery_code_hash, claimed_at, public_code, plate_status)
      VALUES ('kp-home', 'UL-102', 1, 'auth-a', '${'a'.repeat(64)}', '${T(0)}', '${HOME}', 'active');
  `);
  return { db, env: { DB: d1(db) } as any };
}

const TOKEN = 'device-token-aaaaaaaaaaaaaaaa';
async function openFire(env: any) {
  await setPieceFire(env, { key: HOME, userId: 'auth-a', open: true, now: T(1) });
}
async function guestWords(env: any, body = 'A little light.', minute = 2) {
  const guestId = await guestIdFor(TOKEN) as string;
  const { id } = await postAsGuest(env, { artworkId: HOME, token: TOKEN, body, name: 'Lia', ipHash: 'c'.repeat(64), now: T(minute) });
  return { guestId, id: id as string };
}
const add = (env: any, who: Record<string, unknown>, to: string, body: string, minute: number, idempotencyKey = key()) =>
  addToYourWords(env, { ...who, to, body, idempotencyKey, now: T(minute) } as any);

describe('writing on, under your own words', () => {
  it('keeps the first words exactly, with each addition under them in order and dated', async () => {
    const { db, env } = setup();
    await openFire(env);
    const { id } = await postToWall(env, { artworkId: HOME, userId: 'auth-b', emailVerified: true, body: 'First.', now: T(2) });
    await add(env, ben, id, 'Second.', 10);
    await add(env, ben, id, 'Third.', 20);
    const wall = readPieceWall(await readWall(env, { artworkId: HOME, viewer: null }))!;
    assert.equal(wall.posts[0].body, 'First.');
    assert.equal(wall.posts[0].createdAt, T(2));
    assert.deepEqual(wall.posts[0].added?.map((a) => [a.body, a.createdAt]), [['Second.', T(10)], ['Third.', T(20)]]);
    assert.throws(() => db.exec("UPDATE words_added SET body = 'changed'"), /words_added_fixed/);
    assert.throws(() => db.exec('DELETE FROM words_added'), /words_added_fixed/);
  });

  it('lands once and answers the same when one press arrives twice at the same moment', async () => {
    const { db, env } = setup();
    await openFire(env);
    const { id } = await postToWall(env, { artworkId: HOME, userId: 'auth-b', emailVerified: true, body: 'First.', now: T(2) });
    const press = key();
    const [one, two] = await Promise.all([add(env, ben, id, 'Second.', 3, press), add(env, ben, id, 'Second.', 3, press)]);
    assert.equal(one.id, two.id);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM words_added').get()!.n, 1);
  });

  it('leaves words someone took into their account out of the reach of the device they came from', async () => {
    const { db, env } = setup();
    await openFire(env);
    const { guestId, id } = await guestWords(env);
    await claimGuestWords(env, { userId: 'auth-b', guestId, postId: id, now: T(5) });
    await assert.rejects(removeOwnWallPost(env, { userId: guestId, postId: id, now: T(6) }), /post_not_found/);
    assert.equal(db.prepare('SELECT removed_at FROM piece_wall_posts WHERE id = ?').get(id)!.removed_at, null);
  });

  it('is only for whoever wrote them, in the code and in the database', async () => {
    const { db, env } = setup();
    await openFire(env);
    const { id } = await postToWall(env, { artworkId: HOME, userId: 'auth-b', emailVerified: true, body: 'Mine.', now: T(2) });
    await assert.rejects(add(env, ana, id, 'Not mine.', 3), /words_not_found/);
    await assert.rejects(add(env, {}, id, 'Nobody.', 3), /unauthorized/);
    assert.throws(() => db.prepare(`INSERT INTO words_added (id, target_kind, target_id, author_user_id, body, idempotency_key, created_at)
      VALUES ('wad-x', 'post', ?, 'auth-a', 'x', 'key-key-key', ?)`).run(id, T(3)), /words_not_yours/);
  });

  it('lands once when it is sent twice, and never lands empty, too long or too fast', async () => {
    const { env } = setup();
    await openFire(env);
    const { id } = await postToWall(env, { artworkId: HOME, userId: 'auth-b', emailVerified: true, body: 'Mine.', now: T(2) });
    const once = await add(env, ben, id, 'Once.', 3, 'same-key-1');
    assert.equal((await add(env, ben, id, 'Once.', 3, 'same-key-1')).id, once.id);
    await assert.rejects(add(env, ben, id, 'Other words.', 3, 'same-key-1'), /idempotency_conflict/);
    await assert.rejects(add(env, ben, id, '   ', 4), /invalid_post/);
    await assert.rejects(add(env, ben, id, 'x'.repeat(2001), 4), /invalid_post/);
    await assert.rejects((async () => { for (let i = 0; i < 12; i += 1) await add(env, ben, id, `Fast ${i}`, 5); })(), /wall_slow_down/);
    const [mine] = (await readYourWords(env, { userId: 'auth-b' })).words;
    assert.equal(mine.added!.filter((a: any) => a.body === 'Once.').length, 1);
  });

  it('waits while a fire is closed, except for its keeper', async () => {
    const { env } = setup();
    await openFire(env);
    const theirs = await postToWall(env, { artworkId: HOME, userId: 'auth-b', emailVerified: true, body: 'Guest.', now: T(2) });
    const own = await postToWall(env, { artworkId: HOME, userId: 'auth-a', emailVerified: true, body: 'Keeper.', now: T(3) });
    await setPieceFire(env, { key: HOME, userId: 'auth-a', open: false, now: T(4) });
    await assert.rejects(add(env, ben, theirs.id, 'More.', 5), /fire_closed/);
    await add(env, ana, own.id, 'More.', 5);
  });
});

describe('private stays private', () => {
  const answer = (env: any, over: Record<string, unknown> = {}) => placeGardenAnswer(env, {
    userId: 'auth-a', keeperPieceId: 'kp-home', questionKey: 'brought-home', body: 'Private words.', tier: 'keep', idempotencyKey: key(), now: T(5), ...over,
  }) as Promise<any>;
  const idOf = (db: DatabaseSync, body: string) => (db.prepare('SELECT id FROM collector_garden_answers WHERE body = ?').get(body) as any).id as string;

  it('an addition to a private answer is read by its writer and by nobody else', async () => {
    const { db, env } = setup();
    await answer(env);
    const id = idOf(db, 'Private words.');
    await add(env, ana, id, 'Still private.', 6);
    const mine = readClient(await readYourWords(env, { userId: 'auth-a' }));
    assert.equal(mine.words[0].home, 'keep');
    assert.equal(mine.words[0].added?.[0].body, 'Still private.');
    const garden: any = await getGardenState(env, { userId: 'auth-a', keeperPieceId: 'kp-home' });
    assert.equal(garden.answers[0].added[0].body, 'Still private.');
    assert.doesNotMatch(JSON.stringify(await buildDreamsWall(env, {})), /Still private/);
    assert.deepEqual(await listAddedForStudio(env), []);
    assert.deepEqual((await readYourWords(env, { userId: 'auth-b' })).words, []);
  });

  it('an addition to a shining answer shows with it', async () => {
    const { db, env } = setup();
    db.exec(`UPDATE keeper_pieces SET registration_status = registration_status`);
    await answer(env, { body: 'Shining words.', tier: 'shine' });
    await add(env, ana, idOf(db, 'Shining words.'), 'And more light.', 6);
    const wall = readDreamsWall(await buildDreamsWall(env, {}));
    assert.equal(wall.entries[0]?.added?.[0].body, 'And more light.');
    assert.equal((await listAddedForStudio(env))[0].firstWords, 'Shining words.');
  });

  it('is destroyed in the same moment as the private answer it follows (G76)', async () => {
    const { db, env } = setup();
    await answer(env);
    const id = idOf(db, 'Private words.');
    await add(env, ana, id, 'Gone with it.', 6);
    db.prepare("UPDATE collector_garden_answers SET body = '-', destroyed_at = ? WHERE id = ?").run(T(9), id);
    const row = db.prepare('SELECT body, destroyed_at FROM words_added').get() as any;
    assert.deepEqual([row.body, row.destroyed_at], ['-', T(9)]);
    assert.deepEqual((await readYourWords(env, { userId: 'auth-a' })).words, []);
    await assert.rejects(add(env, ana, id, 'Again.', 10), /words_not_found/);
  });
});

describe('a dream', () => {
  const dream = (env: any, over: Record<string, unknown> = {}) => createCollectorDream(env, {
    userId: 'auth-a', keeperPieceId: 'kp-home', body: 'A slower year.', scope: 'family', idempotencyKey: key(), now: T(5), ...over,
  }) as Promise<any>;

  it('keeps its words, grows under them everywhere it is read, and stays in the permanent record', async () => {
    const { db, env } = setup();
    await dream(env, { tier: 'shine' });
    const id = (db.prepare('SELECT id FROM collector_dreams').get() as any).id;
    await add(env, ana, id, 'It is slower now.', 6);
    const state: any = await getCollectorDreamState(env, { userId: 'auth-a', keeperPieceId: 'kp-home' });
    assert.equal(state.current.body, 'A slower year.');
    assert.equal(state.current.added[0].body, 'It is slower now.');
    const pub: any = await getPublicCollectorDream(env, { keeperPieceId: 'kp-home', now: T(30) });
    assert.equal(pub.added[0].body, 'It is slower now.');
    const shines: any = await gatherShines(env, 'kp-home');
    assert.deepEqual(shines[0].added, [{ words: 'It is slower now.', addedAt: T(6) }]);
    // taken down as abuse by the studio, alone
    await removeWallPost(env, { postId: pub.added[0].id, reason: 'lewd' });
    const after: any = await getPublicCollectorDream(env, { keeperPieceId: 'kp-home', now: T(30) });
    assert.equal(after.body, 'A slower year.');
    assert.equal(after.added, undefined);
  });

  it('kept private, what is added is not public either', async () => {
    const { db, env } = setup();
    await dream(env, { tier: 'keep' });
    const id = (db.prepare('SELECT id FROM collector_dreams').get() as any).id;
    await add(env, ana, id, 'Quietly.', 6);
    assert.doesNotMatch(JSON.stringify([await getPublicCollectorDream(env, { keeperPieceId: 'kp-home', now: T(30) }), await gatherShines(env, 'kp-home'), await buildDreamsWall(env, {}), await listAddedForStudio(env)]), /Quietly/);
  });

  it('can no longer be rewritten through the site', () => {
    const route = readFileSync(new URL('../functions/api/collector/dreams.js', import.meta.url), 'utf8');
    assert.match(route, /dream_words_stay/);
    assert.doesNotMatch(route, /updateCollectorDream\(/);
    assert.equal(typeof dreamsRoute, 'function');
  });
});

describe('a guest comes back', () => {
  it('adds from the same device with no account', async () => {
    const { env } = setup();
    await openFire(env);
    const { guestId, id } = await guestWords(env);
    assert.equal((await readYourWords(env, { guestId })).words[0].id, id);
    await add(env, { guestId }, id, 'I came back.', 10);
    const other = await guestIdFor('another-device-bbbbbbbbbbbbbb');
    await assert.rejects(add(env, { guestId: other }, id, 'Not me.', 11), /words_not_found/);
  });

  it('takes them into an account from that device, once, and the page looks the same to everyone', async () => {
    const { db, env } = setup();
    await openFire(env);
    const { guestId, id } = await guestWords(env);
    await add(env, { guestId }, id, 'Before the account.', 10);
    const before = await readWall(env, { artworkId: HOME, viewer: null });
    const signedIn: any = await readYourWords(env, { userId: 'auth-b', email: 'ben@example.com', guestId });
    assert.equal(signedIn.words.length, 0);
    assert.equal(signedIn.waiting[0].id, id);
    await claimGuestWords(env, { userId: 'auth-b', guestId, postId: id, now: T(12) });
    await claimGuestWords(env, { userId: 'auth-b', guestId, postId: id, now: T(13) });
    assert.deepEqual(await readWall(env, { artworkId: HOME, viewer: null }), before);
    // now from anywhere, and no longer from the device alone
    const mine: any = await readYourWords(env, { userId: 'auth-b' });
    assert.equal(mine.words[0].added[0].body, 'Before the account.');
    await add(env, ben, id, 'From anywhere.', 14);
    assert.deepEqual((await readYourWords(env, { guestId })).words, []);
    await assert.rejects(add(env, { guestId }, id, 'x', 15), /words_not_found/);
    await assert.rejects(claimGuestWords(env, { userId: 'auth-a', guestId, postId: id, now: T(16) }), /words_not_found/);
    assert.throws(() => db.exec("UPDATE guest_words_claims SET user_id = 'auth-a'"), /words_claim_fixed/);
  });

  it('or by the email they left, only once it was answered from its own inbox', async () => {
    const { db, env } = setup();
    await openFire(env);
    const { id } = await guestWords(env);
    db.prepare("INSERT INTO piece_wall_guest_ways (post_id, email, created_at) VALUES (?, 'ben@example.com', ?)").run(id, T(2));
    assert.deepEqual((await readYourWords(env, { userId: 'auth-b', email: 'ben@example.com' })).waiting, []);
    await assert.rejects(claimGuestWords(env, { userId: 'auth-b', email: 'ben@example.com', postId: id }), /words_not_found/);
    db.prepare('UPDATE piece_wall_guest_ways SET confirmed_at = ? WHERE post_id = ?').run(T(3), id);
    await claimGuestWords(env, { userId: 'auth-b', email: 'ben@example.com', postId: id, now: T(4) });
    assert.equal((await readYourWords(env, { userId: 'auth-b' })).words.length, 1);
  });
});

describe('taking down is for abuse only', () => {
  it('a keeper takes one addition down with its reason, and the studio can put it back', async () => {
    const { db, env } = setup();
    await openFire(env);
    const { guestId, id } = await guestWords(env);
    const bad = await add(env, { guestId }, id, 'Something vile.', 10);
    await add(env, { guestId }, id, 'Something kind.', 12);
    const seen = async () => readPieceWall(await readWall(env, { artworkId: HOME, viewer: 'auth-a' }))!.posts[0];
    assert.equal((await seen()).added?.[0].canTakeDown, true);
    await assert.rejects(keeperRemoveWallPost(env, { key: HOME, userId: 'auth-b', postId: bad.id, abuse: 'hateful', now: T(13) }), /not_keeper/);
    await keeperRemoveWallPost(env, { key: HOME, userId: 'auth-a', postId: bad.id, abuse: 'hateful', now: T(13) });
    assert.equal((await seen()).body, 'A little light.');
    assert.deepEqual((await seen()).added?.map((a) => a.body), ['Something kind.']);
    assert.equal((await listAddedForStudio(env)).find((row: any) => row.id === bad.id)!.removedReason, 'abuse: hateful');
    await restoreKeeperRemoval(env, { postId: bad.id, now: T(14) });
    assert.equal((await seen()).added?.length, 2);
    assert.throws(() => db.exec('DELETE FROM words_added_removals'), /words_added_removal_fixed/);
  });
});

describe('before the migration, and the address itself', () => {
  it('everything else still works, and adding says it is not open yet', async () => {
    const { env } = setup({ without072: true });
    await openFire(env);
    const { id } = await postToWall(env, { artworkId: HOME, userId: 'auth-b', emailVerified: true, body: 'Mine.', now: T(2) });
    assert.equal(((await readWall(env, { artworkId: HOME, viewer: 'auth-b' })) as any).posts[0].mine, true);
    assert.equal((await readYourWords(env, { userId: 'auth-b' })).ready, false);
    await assert.rejects(add(env, ben, id, 'More.', 4), /words_unavailable/);
    await assert.rejects(claimGuestWords(env, { userId: 'auth-b', guestId: 'guest-x', postId: id }), /words_unavailable/);
  });

  it('runs twice without harm', () => {
    const { db } = setup();
    db.exec(all.find((m) => m.n.startsWith('072'))!.sql);
  });

  it('answers a guest device on version 2, and on the live site only once it is launched', async () => {
    const { env } = setup();
    await openFire(env);
    const { id } = await guestWords(env);
    const call = (host: string, init: RequestInit = {}) => wordsRoute({
      request: new Request(`https://${host}/api/words`, { ...init, headers: { 'X-Fire-Guest': TOKEN, 'Content-Type': 'application/json' } }), env,
    } as any);
    assert.equal((await call('adrianrasmussen.com')).status, V2_LAUNCHED ? 200 : 404);
    const host = 'v2.adrian-website-421.pages.dev';
    const body: any = await (await call(host)).json();
    assert.equal(body.words[0].id, id);
    const sent = await call(host, { method: 'POST', body: JSON.stringify({ action: 'add', to: id, body: 'Back again.', idempotencyKey: key() }) });
    assert.equal(sent.status, 200);
    assert.doesNotMatch(JSON.stringify(await sent.json()), /guest-|AR-/);
    assert.equal((await call(host, { method: 'POST', body: JSON.stringify({ action: 'add', to: id, body: 'x', idempotencyKey: key(), extra: 1 }) })).status, 400);
    assert.equal((await call(host, { method: 'POST', body: JSON.stringify({ action: 'claim', postId: id }) })).status, 401);
    assert.equal(wordsErrorStatus('wall_slow_down'), 429);
  });

  it('says the day, not how long ago', () => {
    assert.equal(dayOf('2026-12-24T09:00:00.000Z'), '24 December 2026');
  });
});
