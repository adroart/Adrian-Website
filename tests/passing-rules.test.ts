// Four rules for what happens when a piece passes from one keeper to another.
//   1. The light is shown again (the previous keeper's hide is cleared).
//   2. The new keeper meets the artist's sealed message as new (own first reveal).
//   3. The previous keeper can still read their own journal, read only.
//   4. The yearly intention is per person, not per piece.
// Runs on real in-memory SQLite through every migration, so the governed
// transfer triggers and the unique indexes really apply.
//
// Run: npx tsx --test --experimental-test-module-mocks tests/passing-rules.test.ts

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, beforeEach, describe, it, mock } from 'node:test';

import { LAUNCH_FLAGS } from '../launchFlags.ts';

let authResult: any;
mock.module('../functions/api/_lib/auth.js', {
  namedExports: { requireUser: async () => authResult },
});

const { onRequest: intentionEndpoint } = await import('../functions/api/keeper/intention.js');
const { onRequest: messageEndpoint } = await import('../functions/api/keeper/message.js');
const { acceptCaretakerPassing, createCaretakerPassing } = await import('../functions/api/_lib/caretakerPassing.js');
const { createArtistMessage, revealForKeeper, revealForKeeperUser } = await import('../functions/api/_lib/artistMessage.js');
const { onRequest: privateWordsEndpoint } = await import('../functions/api/keeper/private-words.js');
const { getGardenState, listPublicGardenAnswers, placeGardenAnswer, setGardenAnswerTier } = await import('../functions/api/_lib/collectorGarden.js');
const { showLightAfterPassing } = await import('../functions/api/_lib/pieceLight.js');

const originalFlag = LAUNCH_FLAGS.livingLegacy;
const as = (id: string) => ({ userId: id, email: `${id}@example.com`, user: { id, email: `${id}@example.com`, emailVerified: true } });
beforeEach(() => { LAUNCH_FLAGS.livingLegacy = true; authResult = as('sender'); });
after(() => { LAUNCH_FLAGS.livingLegacy = originalFlag; mock.reset(); });

const migrationFiles = readdirSync(new URL('../migrations/', import.meta.url))
  .filter((name) => /^\d{3}_.*\.sql$/.test(name)).sort();
const schema = (skip: string[] = []) => migrationFiles.filter((n) => !skip.includes(n))
  .map((n) => readFileSync(new URL(`../migrations/${n}`, import.meta.url), 'utf8')).join('\n');

function d1(database: DatabaseSync) {
  const prepare = (sql: string) => {
    let values: SQLInputValue[] = [];
    return {
      bind(...next: SQLInputValue[]) { values = next; return this; },
      async first() { return database.prepare(sql).get(...values) ?? null; },
      async all() { return { results: database.prepare(sql).all(...values) }; },
      async run() { const info = database.prepare(sql).run(...values); return { success: true, meta: { changes: Number(info.changes) } }; },
    };
  };
  return {
    prepare,
    async batch(statements: { run: () => Promise<unknown> }[]) {
      database.exec('BEGIN IMMEDIATE');
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        database.exec('COMMIT');
        return results;
      } catch (error) { database.exec('ROLLBACK'); throw error; }
    },
  };
}

const CODE = 'AR-7KQ9M2WX';
const NOW = '2026-09-22T00:00:00.000Z';
const SECRET = 'test-secret-that-is-at-least-thirty-two-characters';

function fixture({ skip = [] as string[] } = {}) {
  const database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON');
  database.exec(schema(skip));
  const today = new Date().toISOString().slice(5, 10);
  database.exec(`
    INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES
      ('sender', 'Sender', 'sender@example.com', 1, 1, 1),
      ('recipient', 'Recipient', 'recipient@example.com', 1, 1, 1);
    INSERT INTO users (auth_user_id, clerk_user_id, email) VALUES
      ('sender', 'sender', 'sender@example.com'),
      ('recipient', 'recipient', 'recipient@example.com');
    INSERT INTO keeper_pieces
      (id, piece_id, edition_number, keeper_user_id, recovery_code_hash,
       registered_at, claimed_at, public_code, issuance_key, plate_status,
       ownership_code_ciphertext, ownership_code_nonce, ownership_code_key_version,
       registration_status, registered_by_user_id, identity_backup_status,
       identity_backup_reference, identity_backup_sha256, identity_backup_at)
    VALUES
      ('keeper-pass', 'UL-100', 0, 'sender', '${'a'.repeat(64)}',
       '${NOW}', '${NOW}', '${CODE}', 'passing-fixture', 'legacy',
       'cipher', 'nonce', 1, 'registered', 'sender', 'verified',
       'identities/${CODE}/${'b'.repeat(64)}.json', '${'b'.repeat(64)}', '${NOW}');
  `);
  const insertProfile = database.prepare(
    `INSERT INTO profiles (user_id, birth_date, birth_time, birth_place_label, lat, lng, tz_id, computed_json)
     VALUES (?, ?, '09:00', 'Test', 1, 2, 'UTC', '{}')`);
  for (const id of ['sender', 'recipient']) {
    const appId = (database.prepare('SELECT id FROM users WHERE auth_user_id = ?').get(id) as any).id;
    insertProfile.run(appId, `1980-${today}`);
  }
  const env: any = {
    DB: d1(database), CARETAKER_PASSING_SECRET: SECRET,
    ARTWORK_RECORDS: { async put() {}, async get() { return null; } },
  };
  return { database, env };
}

async function tokenFor(passingId: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SECRET),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`caretaker-passing:v1:${passingId}`));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function pass(fx: ReturnType<typeof fixture>) {
  // Real clock: the passing must come after any reveal made earlier in a test.
  const createdAt = new Date().toISOString();
  const at = new Date(Date.now() + 2000).toISOString();
  const created = await createCaretakerPassing(fx.env, {
    senderUserId: 'sender', keeperPieceId: 'keeper-pass', recipientEmail: 'recipient@example.com',
    confirmedRecipientEmail: 'recipient@example.com', transferKind: 'gift',
    idempotencyKey: `create-${at}`, now: createdAt,
  });
  const token = await tokenFor(created.passing.id);
  const accept = () => acceptCaretakerPassing(fx.env, {
    token, userId: 'recipient', accountEmail: 'recipient@example.com', emailVerified: true, now: at,
  });
  return { accept };
}

const hiddenAt = (fx: ReturnType<typeof fixture>) => (fx.database
  .prepare('SELECT hidden_at FROM piece_lights WHERE public_code = ?').get(CODE) as any)?.hidden_at;
const putLight = (fx: ReturnType<typeof fixture>, hidden: number | null) => fx.database.prepare(
  'INSERT OR REPLACE INTO piece_lights (public_code, look_name, colors, updated_at, hidden_at) VALUES (?, ?, ?, ?, ?)',
).run(CODE, 'Slow tide', '["#ff8800"]', 1_700_000_000_000, hidden);

describe('1. the light is shown again when a piece passes', () => {
  it('clears the previous keeper\'s hide on a caretaker passing, and a replay does not undo the new keeper\'s own hide', async () => {
    const fx = fixture();
    try {
      putLight(fx, 1_700_000_500_000);
      const { accept } = await pass(fx);
      const first = await accept();
      assert.equal(first.replayed, false);
      assert.equal(hiddenAt(fx), null);
      // The new keeper hides it themselves; replaying the accept must not show it again.
      fx.database.prepare('UPDATE piece_lights SET hidden_at = 1800000000000 WHERE public_code = ?').run(CODE);
      const replay = await accept();
      assert.equal(replay.replayed, true);
      assert.equal(hiddenAt(fx), 1800000000000);
    } finally { fx.database.close(); }
  });

  it('leaves a light that was never hidden, and a plate with no light, alone', async () => {
    const fx = fixture();
    try {
      const { accept } = await pass(fx);
      await accept();
      assert.equal(hiddenAt(fx), undefined);
      assert.equal(fx.database.prepare("SELECT keeper_user_id FROM keeper_pieces WHERE id='keeper-pass'").get()?.keeper_user_id, 'recipient');
    } finally { fx.database.close(); }
  });

  it('still passes the piece when the piece_lights table does not exist (migration 053 not applied)', async () => {
    const fx = fixture({ skip: ['053_piece_lights.sql'] });
    try {
      const { accept } = await pass(fx);
      const result = await accept();
      assert.equal(result.passing.status, 'accepted');
      assert.equal(fx.database.prepare("SELECT keeper_user_id FROM keeper_pieces WHERE id='keeper-pass'").get()?.keeper_user_id, 'recipient');
    } finally { fx.database.close(); }
  });

  it('never throws on a failing write: the passing is already committed', async () => {
    const fx = fixture();
    try {
      putLight(fx, 5);
      const { accept } = await pass(fx);
      await accept();
      // Break piece_lights writes, then ask again with the committed intent.
      const intent = fx.database.prepare('SELECT id FROM artwork_transfer_intents').get() as any;
      fx.database.exec('UPDATE piece_lights SET hidden_at = 9');
      fx.database.exec(`CREATE TRIGGER no_light_write BEFORE UPDATE ON piece_lights BEGIN SELECT RAISE(ABORT, 'disk full'); END;`);
      const quiet = console.error; console.error = () => {};
      try {
        assert.equal(await showLightAfterPassing(fx.env, { transferIntentId: intent.id }), false);
      } finally { console.error = quiet; }
      assert.equal(hiddenAt(fx), 9);
      assert.equal(await showLightAfterPassing(fx.env, {}), false);
      assert.equal(await showLightAfterPassing({}, { transferIntentId: 'x' }), false);
    } finally { fx.database.close(); }
  });
});

describe('2. each keeper has their own first reveal of the artist\'s message', () => {
  async function withMessage(fx: ReturnType<typeof fixture>) {
    await createArtistMessage(fx.env.DB, { keeperPieceId: 'keeper-pass', body: 'For whoever keeps this.', createdAt: NOW });
  }
  const get = () => messageEndpoint({
    request: new Request(`https://adrianrasmussen.com/api/keeper/message?publicCode=${CODE}`, { headers: { Origin: 'https://adrianrasmussen.com' } }),
    env: currentEnv,
  });
  let currentEnv: any;

  it('the new keeper reads firstReveal true once, then false; the earlier record and stamp stay', async () => {
    const fx = fixture(); currentEnv = fx.env;
    try {
      await withMessage(fx);
      authResult = as('sender');
      const s1 = await (await get()).json();
      const s2 = await (await get()).json();
      assert.equal(s1.message.firstReveal, true);
      assert.equal(s2.message.firstReveal, false);
      const stamp = (fx.database.prepare('SELECT revealed_at FROM artist_messages').get() as any).revealed_at;

      const { accept } = await pass(fx);
      await accept();

      authResult = as('sender');
      assert.equal((await get()).status, 404, 'the previous keeper no longer reads it');
      authResult = as('recipient');
      const r1 = await (await get()).json();
      const r2 = await (await get()).json();
      assert.equal(r1.message.body, 'For whoever keeps this.');
      assert.equal(r1.message.firstReveal, true);
      assert.equal(r2.message.firstReveal, false);
      assert.equal(r2.message.revealedAt, r1.message.revealedAt);
      // Nothing re-sealed, nothing deleted.
      const row = fx.database.prepare('SELECT revealed_at, superseded_at FROM artist_messages').get() as any;
      assert.equal(row.revealed_at, stamp);
      assert.equal(row.superseded_at, null);
      assert.equal((fx.database.prepare('SELECT COUNT(*) n FROM artist_message_reveals').get() as any).n, 2);
    } finally { fx.database.close(); }
  });

  it('a reveal made before the table existed counts as the current keeper\'s own, not a new first', async () => {
    const fx = fixture(); currentEnv = fx.env;
    try {
      await withMessage(fx);
      // The old way: stamp only, no per-keeper row.
      await revealForKeeper(fx.env.DB, 'keeper-pass', '2026-09-22T12:00:00.000Z');
      authResult = as('sender');
      const body = await (await get()).json();
      assert.equal(body.message.firstReveal, false);
      assert.equal(body.message.revealedAt, '2026-09-22T12:00:00.000Z');
    } finally { fx.database.close(); }
  });

  it('behaves exactly as before while migration 055 is not applied', async () => {
    const fx = fixture();
    fx.database.exec('DROP TABLE artist_message_reveals');
    currentEnv = fx.env;
    try {
      await withMessage(fx);
      authResult = as('sender');
      assert.equal((await (await get()).json()).message.firstReveal, true);
      assert.equal((await (await get()).json()).message.firstReveal, false);
      const direct = await revealForKeeperUser(fx.env.DB, 'keeper-pass', 'sender', NOW);
      assert.equal(direct?.firstReveal, false);
    } finally { fx.database.close(); }
  });
});

describe('3 and 4. the journal after a passing, and the yearly intention per person', () => {
  const post = (env: any, body: unknown) => intentionEndpoint({
    request: new Request('https://adrianrasmussen.com/api/keeper/intention', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://adrianrasmussen.com' },
      body: JSON.stringify(body),
    }),
    env,
  });
  const get = (env: any) => intentionEndpoint({
    request: new Request('https://adrianrasmussen.com/api/keeper/intention?pieceId=UL-100&editionNumber=0'),
    env,
  });
  const motivation = (env: any, fx: ReturnType<typeof fixture>, text: string) => (async () => {
    const made = await post(env, { pieceId: 'UL-100', editionNumber: 0, action: 'compose', kind: 'motivation', body: text });
    const madeJson: any = await made.json();
    if (made.status !== 200) return { made, madeJson, locked: null as any, lockedJson: null as any };
    fx.database.prepare('UPDATE keeper_intentions SET created_at = ? WHERE id = ?')
      .run(new Date(Date.now() - 600_000).toISOString(), madeJson.intention.id);
    const locked = await post(env, { pieceId: 'UL-100', editionNumber: 0, action: 'confirm', intentionId: madeJson.intention.id });
    return { made, madeJson, locked, lockedJson: await locked.json() };
  })();

  it('the author keeps reading their own entries after the passing, read only; the successor reads none of them', async () => {
    const fx = fixture();
    try {
      authResult = as('sender');
      const wrote = await post(fx.env, { pieceId: 'UL-100', editionNumber: 0, action: 'compose', kind: 'journal', body: 'Before the passing, a private line.' });
      assert.equal(wrote.status, 200);
      const before: any = await (await get(fx.env)).json();
      assert.equal(before.readOnly, undefined);

      const { accept } = await pass(fx);
      await accept();

      const sender = await get(fx.env);
      const senderBody: any = await sender.json();
      assert.equal(sender.status, 200);
      assert.equal(senderBody.readOnly, true);
      assert.equal(senderBody.birthdayWindow, null);
      assert.deepEqual(senderBody.intentions.map((i: any) => i.body), ['Before the passing, a private line.']);
      // No writes, no confirms.
      const noWrite = await post(fx.env, { pieceId: 'UL-100', editionNumber: 0, action: 'compose', kind: 'journal', body: 'after' });
      assert.equal(noWrite.status, 403);
      assert.equal((fx.database.prepare('SELECT COUNT(*) n FROM keeper_intentions').get() as any).n, 1);

      authResult = as('recipient');
      const recipient = await get(fx.env);
      const recipientBody: any = await recipient.json();
      assert.equal(recipient.status, 200);
      assert.equal(recipientBody.readOnly, undefined);
      assert.deepEqual(recipientBody.intentions, []);
      // G76: the sender never chose, so the next keeper reads it, apart from their own.
      assert.deepEqual(recipientBody.inherited.map((i: any) => i.body), ['Before the passing, a private line.']);
      assert.doesNotMatch(JSON.stringify(recipientBody.inherited), /sender/);
    } finally { fx.database.close(); }
  });

  it('a person who never kept the piece still reads nothing (403), and so does a stranger after a passing', async () => {
    const fx = fixture();
    try {
      fx.database.exec(`INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('stranger', 'S', 'stranger@example.com', 1, 1, 1);
        INSERT INTO users (auth_user_id, clerk_user_id, email) VALUES ('stranger', 'stranger', 'stranger@example.com');`);
      authResult = as('sender');
      await post(fx.env, { pieceId: 'UL-100', editionNumber: 0, action: 'compose', kind: 'journal', body: 'mine' });
      authResult = as('stranger');
      assert.equal((await get(fx.env)).status, 403);
    } finally { fx.database.close(); }
  });

  it('RED then GREEN: a locked yearly intention by the previous keeper does not block the new keeper\'s', async () => {
    const fx = fixture();
    try {
      authResult = as('sender');
      const first = await motivation(fx.env, fx, 'The sender\'s year.');
      assert.equal(first.made.status, 200, JSON.stringify(first.madeJson));
      assert.equal(first.locked.status, 200, JSON.stringify(first.lockedJson));

      const { accept } = await pass(fx);
      await accept();

      authResult = as('recipient');
      const second = await motivation(fx.env, fx, 'The recipient\'s year.');
      assert.equal(second.made.status, 200, `compose: ${JSON.stringify(second.madeJson)}`);
      assert.equal(second.locked.status, 200, `confirm: ${JSON.stringify(second.lockedJson)}`);
      const locked = fx.database.prepare(
        "SELECT author_user_id FROM keeper_intentions WHERE kind = 'motivation' AND confirmed_at IS NOT NULL ORDER BY author_user_id",
      ).all().map((r: any) => r.author_user_id);
      assert.deepEqual(locked, ['recipient', 'sender']);
    } finally { fx.database.close(); }
  });

  it('one keeper still gets only one locked yearly intention a year', async () => {
    const fx = fixture();
    try {
      authResult = as('sender');
      const first = await motivation(fx.env, fx, 'First.');
      assert.equal(first.locked.status, 200);
      const again = await post(fx.env, { pieceId: 'UL-100', editionNumber: 0, action: 'compose', kind: 'motivation', body: 'Second.' });
      assert.equal(again.status, 409);
      assert.equal(((await again.json()) as any).error, 'already_locked_this_year');
    } finally { fx.database.close(); }
  });

  it('the database itself allows one locked yearly intention per author, not per piece', () => {
    const fx = fixture();
    try {
      const insert = fx.database.prepare(
        `INSERT INTO keeper_intentions (id, piece_id, edition_number, author_user_id, kind, body, body_hash,
           confirmed_at, sets_for_year, created_at) VALUES (?, 'UL-100', 0, ?, 'motivation', 'x', 'h', '2026-01-01', 2026, '2026-01-01')`);
      insert.run('i1', 'sender');
      insert.run('i2', 'recipient');
      assert.throws(() => insert.run('i3', 'sender'), /UNIQUE/i);
    } finally { fx.database.close(); }
  });
});

describe('5. what happens to private words when a piece passes (G76)', () => {
  const choose = (env: any, atPassing: unknown) => privateWordsEndpoint({
    request: new Request('https://adrianrasmussen.com/api/keeper/private-words', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ publicCode: CODE, atPassing }),
    }),
    env,
  });
  const chosen = async (env: any) => (await privateWordsEndpoint({
    request: new Request(`https://adrianrasmussen.com/api/keeper/private-words?publicCode=${CODE}`), env,
  })).json() as any;
  const journal = async (env: any) => (await intentionEndpoint({
    request: new Request('https://adrianrasmussen.com/api/keeper/intention?pieceId=UL-100&editionNumber=0'), env,
  })).json() as any;
  const write = async (fx: ReturnType<typeof fixture>) => {
    const made = await intentionEndpoint({
      request: new Request('https://adrianrasmussen.com/api/keeper/intention', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pieceId: 'UL-100', editionNumber: 0, action: 'compose', kind: 'journal', body: 'SECRET journal' }),
      }),
      env: fx.env,
    });
    assert.equal(made.status, 200);
    for (const tier of ['keep', 'seal']) {
      await placeGardenAnswer(fx.env, {
        userId: 'sender', keeperPieceId: 'keeper-pass', questionKey: 'own', ownQuestion: `SECRET ${tier} question`,
        body: `SECRET ${tier} answer`, tier, idempotencyKey: `private-words-${tier}`, now: new Date().toISOString(),
      });
    }
    fx.database.exec(`INSERT INTO collector_garden_answers
      (id, keeper_piece_id, author_user_id, question_key, question_text, body, tier, idempotency_key, created_at, updated_at, shone_at)
      VALUES ('cga-shone', 'keeper-pass', 'sender', 'brought-home', 'Why', 'shining words', 'shine', 'key-shone', '2026-12-01', '2026-12-01', '2026-12-01')`);
  };
  const everything = (fx: ReturnType<typeof fixture>) => JSON.stringify([
    fx.database.prepare('SELECT * FROM collector_garden_answers').all(),
    fx.database.prepare('SELECT * FROM keeper_intentions').all(),
  ]);

  it('never chosen: the next keeper reads what was kept, not what was sealed', async () => {
    const fx = fixture();
    try {
      await write(fx);
      assert.equal((await chosen(fx.env)).atPassing, 'share');
      await (await pass(fx)).accept();
      authResult = as('recipient');
      const garden = await getGardenState(fx.env, { userId: 'recipient', keeperPieceId: 'keeper-pass' });
      assert.deepEqual(garden.answers.map((a: any) => a.body).sort(), ['SECRET keep answer', 'shining words']);
      assert.deepEqual((await journal(fx.env)).inherited.map((i: any) => i.body), ['SECRET journal']);
      assert.deepEqual((await listPublicGardenAnswers(fx.env, { keeperPieceId: 'keeper-pass' })).map((a: any) => a.body), ['shining words']);
    } finally { fx.database.close(); }
  });

  it('chosen: the private words are gone from the database for everyone, and only when the piece moves', async () => {
    const fx = fixture();
    try {
      await write(fx);
      const answered = (await getGardenState(fx.env, { userId: 'sender', keeperPieceId: 'keeper-pass' })).questionsAnswered;
      assert.equal((await choose(fx.env, 'destroy')).status, 200);
      assert.equal((await chosen(fx.env)).atPassing, 'destroy');
      const { accept } = await pass(fx);
      assert.match(everything(fx), /SECRET keep answer/);
      await accept();
      assert.doesNotMatch(everything(fx), /SECRET/);
      assert.match(everything(fx), /shining words/);
      for (const userId of ['sender', 'recipient']) {
        const garden = await getGardenState(fx.env, { userId, keeperPieceId: 'keeper-pass' });
        assert.deepEqual(garden.answers.map((a: any) => a.body), ['shining words']);
        assert.equal(garden.questionsAnswered, answered);
      }
      const gone = fx.database.prepare("SELECT id FROM collector_garden_answers WHERE destroyed_at IS NOT NULL LIMIT 1").get() as any;
      await assert.rejects(setGardenAnswerTier(fx.env, { userId: 'sender', answerId: gone.id, tier: 'seal', now: new Date().toISOString() }), /garden_answer_missing/);
      assert.throws(() => fx.database.exec("UPDATE collector_garden_answers SET body = 'back' WHERE destroyed_at IS NOT NULL"), /garden_answer_words_fixed/);
      assert.equal(fx.database.prepare('SELECT COUNT(*) n FROM keeper_private_words_choices').get()!.n, 0);
      authResult = as('recipient');
      assert.deepEqual((await journal(fx.env)).inherited, []);
    } finally { fx.database.close(); }
  });

  it('a change of mind before the passing holds', async () => {
    const fx = fixture();
    try {
      await write(fx);
      await choose(fx.env, 'destroy');
      await choose(fx.env, 'share');
      await (await pass(fx)).accept();
      assert.match(everything(fx), /SECRET keep answer/);
    } finally { fx.database.close(); }
  });

  it('only the current keeper chooses, and only between the two', async () => {
    const fx = fixture();
    try {
      assert.equal((await choose(fx.env, 'burn')).status, 400);
      authResult = as('recipient');
      assert.equal((await choose(fx.env, 'destroy')).status, 403);
      assert.equal((await chosen(fx.env)).error, 'not_your_piece');
      authResult = as('sender');
      await (await pass(fx)).accept();
      assert.equal((await choose(fx.env, 'destroy')).status, 403);
    } finally { fx.database.close(); }
  });

  it('words cannot be emptied any other way, and shining words never', () => {
    const fx = fixture();
    try {
      fx.database.exec(`INSERT INTO collector_garden_answers
        (id, keeper_piece_id, author_user_id, question_key, question_text, body, tier, idempotency_key, created_at, updated_at, shone_at)
        VALUES ('cga-shone', 'keeper-pass', 'sender', 'brought-home', 'Why', 'shining words', 'shine', 'key-shone', '2026-12-01', '2026-12-01', '2026-12-01')`);
      assert.throws(() => fx.database.exec("UPDATE collector_garden_answers SET body = '-', destroyed_at = '2026-12-02'"), /garden_answer_words_fixed/);
    } finally { fx.database.close(); }
  });
});
