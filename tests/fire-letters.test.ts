import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { runFireLetterSweep, tellKeeperOfFire } from '../functions/api/_lib/fireLetters.js';
import { GUEST_PER_PLACE_HOUR, postAsGuest, postToWall, setPieceFire } from '../functions/api/_lib/pieceWall.js';
import { onRequest } from '../functions/api/fire-letters.js';

/* The letter a keeper gets when their fire is fed (canon/rulings.md, G70). */

const migrationsDir = new URL('../migrations/', import.meta.url);
const all = readdirSync(migrationsDir).filter((n) => n.endsWith('.sql')).sort()
  .map((n) => readFileSync(new URL(n, migrationsDir), 'utf8'));

function d1(db: DatabaseSync) {
  return {
    prepare(sql: string) {
      let args: SQLInputValue[] = [];
      const statement = {
        bind: (...values: SQLInputValue[]) => { args = values; return statement; },
        first: async () => db.prepare(sql).get(...args) ?? null,
        all: async () => ({ results: db.prepare(sql).all(...args) }),
        run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
      };
      return statement;
    },
  };
}

const HOME = 'AR-HHHHHHHH';
const SHOP = 'AR-SSSSSSSS';
const T = (hour: number, minute = 0) => new Date(Date.UTC(2026, 11, 20, hour, minute)).toISOString();
const TOKEN = (n: number) => `device-token-for-guest-number-${String(n).padStart(4, '0')}`;

type Letter = { to: string[]; subject: string; html: string; headers?: Record<string, string> };
let letters: Letter[];
let mailWorks: boolean;
const realFetch = globalThis.fetch;

beforeEach(() => {
  letters = [];
  mailWorks = true;
  globalThis.fetch = (async (_url: string, init: { body: string }) => {
    if (!mailWorks) return new Response('no', { status: 500 });
    letters.push(JSON.parse(init.body));
    return new Response('{}', { status: 200 });
  }) as unknown as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; });

async function setup() {
  const db = new DatabaseSync(':memory:');
  for (const sql of all) db.exec(sql);
  db.exec(`INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES
    ('auth-a', 'Ana', 'ana@example.com', 1, 1, 1), ('auth-b', 'Ben', 'ben@example.com', 1, 1, 1);`);
  db.exec(`INSERT INTO keeper_pieces (id, piece_id, edition_number, keeper_user_id, recovery_code_hash, claimed_at, public_code, plate_status)
    VALUES ('kp-home', 'UL-102', 1, 'auth-a', '${'a'.repeat(64)}', '${T(0)}', '${HOME}', 'active'),
           ('kp-shop', 'UL-102', 2, NULL, '${'b'.repeat(64)}', NULL, '${SHOP}', 'active');`);
  const env = { DB: d1(db), RESEND_API_KEY: 'test' };
  await setPieceFire(env, { userId: 'auth-a', studio: false, key: HOME, open: true, now: T(0, 1) });
  let n = 0;
  const feed = async (body: string, now: string, name: string | null = null) => {
    n += 1;
    await postAsGuest(env, { token: TOKEN(n), name, artworkId: HOME, body, ipHash: 'f'.repeat(64), now });
    return tellKeeperOfFire(env, { publicCode: HOME, now });
  };
  return { db, env, feed };
}

const stopLinkIn = (letter: Letter) => letter.html.match(/https:\/\/[^"]+\/api\/fire-letters\?stop=[a-f0-9]+/)![0];
const tap = (env: object, url: string, form?: Record<string, string>) => onRequest({
  env, request: new Request(url, { method: 'POST', body: new URLSearchParams(form ?? { 'List-Unsubscribe': 'One-Click' }) }),
});

describe('the letter when a fire is fed', () => {
  it('carries the words, who left them, the artwork by name, and no number', async () => {
    const { feed } = await setup();
    assert.equal(await feed('May this house be <warm>', T(1), 'Dee'), true);
    const [letter] = letters;
    assert.deepEqual(letter.to, ['ana@example.com']);
    assert.match(letter.html, /May this house be &lt;warm&gt;/);
    assert.match(letter.html, /Dee/);
    assert.doesNotMatch(letter.subject, /UL-102|\d/);
    assert.match(letter.html, new RegExp(`/wall/${HOME}`));
    assert.match(letter.headers!['List-Unsubscribe'], /fire-letters\?stop=/);
  });

  it('gathers a busy evening into one more letter, each word sent once', async () => {
    const { env, feed } = await setup();
    await feed('first', T(1));
    assert.equal(await feed('second', T(2)), false);
    assert.equal(await feed('third', T(3)), false);
    assert.deepEqual(await runFireLetterSweep(env, { now: T(4) }), { sent: 0 });
    assert.deepEqual(await runFireLetterSweep(env, { now: T(26) }), { sent: 1 });
    assert.deepEqual(await runFireLetterSweep(env, { now: T(60) }), { sent: 0 });
    assert.equal(letters.length, 2);
    assert.match(letters[1].html, /second[\s\S]*third/);
    assert.doesNotMatch(letters[1].html, /first/);
  });

  it('says only that more is waiting when there is too much for one letter', async () => {
    const { feed } = await setup();
    await feed('opening', T(1));
    for (let i = 0; i < 12; i += 1) await feed(`words ${String.fromCharCode(97 + i)}`, T(2, i));
    await feed('last', T(30));
    assert.match(letters[1].html, /There are more words waiting at its fire/);
    // No count (G3). The stop link carries a random token, so only the words are read.
    assert.doesNotMatch(letters[1].html.replace(/href="[^"]*"/g, ''), /13/);
  });

  it('never writes about the keeper\'s own words, or a piece still the studio\'s', async () => {
    const { env } = await setup();
    await postToWall(env, { userId: 'auth-a', emailVerified: true, artworkId: HOME, body: 'mine', now: T(1) });
    assert.equal(await tellKeeperOfFire(env, { publicCode: HOME, by: 'auth-a', now: T(1) }), false);
    assert.equal(await tellKeeperOfFire(env, { publicCode: SHOP, now: T(1) }), false);
    assert.equal(letters.length, 0);
  });

  it('keeps the words for the next letter when the mail fails', async () => {
    const { feed } = await setup();
    mailWorks = false;
    assert.equal(await feed('kept', T(1)), false);
    mailWorks = true;
    assert.equal(await feed('next', T(2)), true);
    assert.match(letters[0].html, /kept[\s\S]*next/);
  });

  it('stops in one tap, only for this keeper, and can start again from now', async () => {
    const { db, env, feed } = await setup();
    await feed('one', T(1));
    const link = stopLinkIn(letters[0]);

    // A mail scanner only opens the link: nothing changes.
    const opened = await onRequest({ env, request: new Request(link) });
    assert.match(await opened.text(), /submit\(\)/);
    assert.equal((db.prepare('SELECT stopped_at FROM fire_letters').get() as { stopped_at: string | null }).stopped_at, null);

    assert.equal((await tap(env, link)).status, 200);
    assert.equal(await feed('while stopped', T(40)), false);
    assert.deepEqual(await runFireLetterSweep(env, { now: T(80) }), { sent: 0 });

    assert.equal((await tap(env, link, { again: '1' })).status, 200);
    assert.equal((db.prepare('SELECT stopped_at FROM fire_letters').get() as { stopped_at: string | null }).stopped_at, null);

    // The next keeper gets their own letters, and not the last keeper's words.
    // (The passing itself is proven in caretaker-passing.test.ts; its guards are set aside here.)
    for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'keeper_pieces'").all()) {
      db.exec(`DROP TRIGGER "${name}"`);
    }
    db.exec(`UPDATE keeper_pieces SET keeper_user_id = 'auth-b', claimed_at = '${T(100)}' WHERE id = 'kp-home'`);
    await setPieceFire(env, { userId: 'auth-b', studio: false, key: HOME, open: true, now: T(100, 1) });
    assert.equal(await feed('for Ben', T(101)), true);
    assert.deepEqual(letters[1].to, ['ben@example.com']);
    assert.doesNotMatch(letters[1].html, /while stopped/);
  });

  it('answers a link we never sent without changing anything', async () => {
    const { env } = await setup();
    assert.equal((await tap(env, `https://x.test/api/fire-letters?stop=${'0'.repeat(48)}`)).status, 404);
    assert.equal((await tap(env, 'https://x.test/api/fire-letters')).status, 404);
  });

  it('lets a full gallery on one connection leave their words', async () => {
    const { feed } = await setup();
    assert.ok(GUEST_PER_PLACE_HOUR >= 40);
    for (let i = 0; i < 40; i += 1) await feed(`guest ${i}`, T(1, i % 60));
  });
});
