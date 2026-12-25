import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, it } from 'node:test';

import {
  getGardenState,
  listPublicGardenAnswers,
  placeGardenAnswer,
  removeShoneGardenAnswer,
  setGardenAnswerTier,
} from '../functions/api/_lib/collectorGarden.js';
import { createCollectorDream, setCollectorDreamSharing } from '../functions/api/_lib/collectorDreams.js';
import { buildDreamsWall, readPieceShine } from '../functions/api/_lib/dreamsWall.js';
import { getCollectorLinks, setCollectorLinks } from '../functions/api/_lib/collectorLinks.js';
import { onRequest as dreamsRequest } from '../functions/api/atlas/dreams.js';
import { COPY } from '../components/collector/copy.ts';
import {
  GARDEN_QUESTIONS,
  DREAM_PROMPT,
  GARDEN_TIMES,
  GARDEN_WORDS,
  OFF_WALL_QUESTIONS,
  askedGardenQuestions,
  distinctQuestionsAnswered,
  resolveGardenQuestion,
} from '../utils/gardenQuestions.ts';
import { feedingActs } from '../utils/resonantGrid.ts';

const NOW = '2026-12-16T04:00:00.000Z';
const migrationsDir = new URL('../migrations/', import.meta.url);
const allMigrations = readdirSync(migrationsDir)
  .filter((name) => name.endsWith('.sql'))
  .sort()
  .map((name) => readFileSync(new URL(name, migrationsDir), 'utf8'));

function database({ garden = true } = {}) {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const sql of allMigrations) {
    if (!garden && sql.includes('collector_garden_answers')) continue;
    db.exec(sql);
  }
  db.exec(`
    INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES
      ('auth-adult', 'Private Name', 'adult@example.com', 1, 1, 1),
      ('auth-minor', 'Minor', 'minor@example.com', 1, 1, 1),
      ('auth-next', 'Next', 'next@example.com', 1, 1, 1);
    INSERT INTO users (auth_user_id, clerk_user_id, email) VALUES
      ('auth-adult', 'auth-adult', 'adult@example.com'),
      ('auth-minor', 'auth-minor', 'minor@example.com'),
      ('auth-next', 'auth-next', 'next@example.com');
    INSERT INTO profiles (user_id, birth_date, birth_time, birth_place_label, lat, lng, tz_id, computed_json) VALUES
      (1, '1982-01-15', '23:39', 'Secret birthplace', 36.97, -122.03, 'America/Los_Angeles', '{}'),
      (2, '2012-01-15', '12:00', 'Denpasar', -8.67, 115.21, 'Asia/Makassar', '{}'),
      (3, '1990-01-15', '12:00', 'Denpasar', -8.67, 115.21, 'Asia/Makassar', '{}');
    INSERT INTO keeper_pieces (id, piece_id, edition_number, keeper_user_id, recovery_code_hash, claimed_at, registered_at) VALUES
      ('kp-one', 'UL-100', 0, 'auth-adult', '${'a'.repeat(64)}', '2026-08-01T00:00:00.000Z', '2026-08-01T00:00:00.000Z'),
      ('kp-minor', 'UL-101', 0, 'auth-minor', '${'b'.repeat(64)}', '2026-08-01T00:00:00.000Z', '2026-08-01T00:00:00.000Z');
  `);
  registerPublicCode(db, 'kp-one', 'AR-ONE23456');
  registerPublicCode(db, 'kp-minor', 'AR-MIN23456');
  return db;
}

function registerPublicCode(db: DatabaseSync, keeperPieceId: string, publicCode: string) {
  const backupHash = '9'.repeat(64);
  db.prepare(`
    UPDATE keeper_pieces
       SET public_code = ?1, issuance_key = ?2, ownership_code_ciphertext = 'ciphertext',
           ownership_code_nonce = 'nonce', ownership_code_key_version = 1,
           registration_status = 'registered', registered_by_user_id = 'artist-admin',
           identity_backup_status = 'verified', identity_backup_reference = ?3,
           identity_backup_sha256 = ?4, identity_backup_at = registered_at
     WHERE id = ?5
  `).run(publicCode, `issuance-${keeperPieceId}`, `identities/${publicCode}/${backupHash}.json`, backupHash, keeperPieceId);
}

function d1(database: DatabaseSync) {
  const prepare = (sql: string) => {
    let values: SQLInputValue[] = [];
    return {
      bind(...next: SQLInputValue[]) { values = next; return this; },
      async first() { return database.prepare(sql).get(...values) || null; },
      async all() { return { results: database.prepare(sql).all(...values) }; },
      async run() {
        const result = database.prepare(sql).run(...values);
        return { success: true, meta: { changes: Number(result.changes) } };
      },
    };
  };
  return {
    prepare,
    async batch(statements: Array<ReturnType<typeof prepare>>) {
      database.exec('BEGIN IMMEDIATE');
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        database.exec('COMMIT');
        return results;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

const listPublicCount = (db: { prepare(sql: string): { get(): unknown } }) => Number(
  (db.prepare("SELECT COUNT(*) AS n FROM collector_garden_answers WHERE tier = 'shine'").get() as { n: number }).n,
);

let keySeq = 0;
const place = (env: { DB: unknown }, over: Record<string, unknown> = {}) => placeGardenAnswer(env, {
  userId: 'auth-adult',
  keeperPieceId: 'kp-one',
  questionKey: 'brought-home',
  body: 'It was the first thing in the house that felt like ours.',
  tier: 'keep',
  idempotencyKey: `garden-key-${(keySeq += 1)}`,
  now: NOW,
  ...over,
});

describe('garden questions', () => {
  it('version 2 shows the garden words exactly as copy.ts locks them', () => {
    for (const [key, value] of Object.entries(GARDEN_WORDS)) {
      assert.equal(value, (COPY.garden as Record<string, unknown>)[key], key);
    }
  });

  it('match copy.ts in order: the dream first, then every asked question', () => {
    assert.deepEqual([DREAM_PROMPT.text, ...askedGardenQuestions().map((q) => q.text)], [...COPY.garden.questions]);
    assert.equal(new Set(GARDEN_QUESTIONS.map((q) => q.key)).size, GARDEN_QUESTIONS.length);
  });

  it('ask every question under one of his three times, with a guide and its source', () => {
    for (const question of askedGardenQuestions()) {
      assert.ok(GARDEN_TIMES.some((t) => t.time === question.time), question.key);
      assert.ok(question.guide, question.key);
      assert.ok(question.from, question.key);
    }
  });

  it('never ask again a question it retired, and never reuse its key', () => {
    for (const key of ['where-it-hangs', 'holds-it-after', 'day-in-this-house', 'what-it-has-seen', 'hope-it-outlives']) {
      assert.equal(GARDEN_QUESTIONS.find((q) => q.key === key)?.retired, true, key);
      assert.equal(resolveGardenQuestion(key), null, key);
    }
    assert.ok(OFF_WALL_QUESTIONS.has('Where it hangs'));
  });

  it('resolve listed keys to their text and own questions to the caretaker words', () => {
    assert.deepEqual(resolveGardenQuestion('dream-planet'), { key: 'dream-planet', text: 'What is your dream for the planet?' });
    assert.deepEqual(resolveGardenQuestion('own', '  What did you hear?  '), { key: 'own', text: 'What did you hear?' });
    assert.equal(resolveGardenQuestion('own', ''), null);
    assert.equal(resolveGardenQuestion('not-a-question'), null);
  });

  it('feed the light by distinct questions answered, never by repeats', () => {
    assert.equal(distinctQuestionsAnswered(['a', 'a', 'b', 'own', 'own']), 3);
    assert.equal(feedingActs({ gardenQuestions: 3 }), 3);
    assert.equal(feedingActs({ dreamPlaced: true, gardenQuestions: 0 }), 1);
  });
});

describe('the garden keeps many answers', () => {
  it('places many answers in one piece, each with its own home', async () => {
    const env = { DB: d1(database()) };
    await place(env, { now: '2026-12-16T01:00:00.000Z' });
    await place(env, { body: 'And because of the light at four.', now: '2026-12-16T02:00:00.000Z' });
    await place(env, { questionKey: 'dream-planet', body: 'Clear water.', tier: 'shine' });
    const state = await place(env, { questionKey: 'own', ownQuestion: 'What did it hear?', body: 'Laughing.', tier: 'seal', now: '2026-12-16T05:00:00.000Z' });
    assert.equal(state.answers.length, 4);
    assert.equal(state.questionsAnswered, 3);
    assert.deepEqual(state.answers.map((a: { tier: string }) => a.tier), ['keep', 'keep', 'shine', 'seal']);
    assert.equal(state.answers[3].question, 'What did it hear?');
    assert.equal(state.answers[2].shoneAt, NOW);
  });

  it('replays a retried place and refuses a changed one under the same key', async () => {
    const env = { DB: d1(database()) };
    await place(env, { idempotencyKey: 'same-key-1' });
    const again = await place(env, { idempotencyKey: 'same-key-1' });
    assert.equal(again.answers.length, 1);
    await assert.rejects(place(env, { idempotencyKey: 'same-key-1', body: 'different' }), /idempotency_conflict/);
  });

  it('refuses a question the garden does not ask and a piece not held', async () => {
    const env = { DB: d1(database()) };
    await assert.rejects(place(env, { questionKey: 'made-up' }), /invalid_garden_question/);
    await assert.rejects(place(env, { questionKey: 'brought-home', ownQuestion: 'sneaky' }), /invalid_garden_question/);
    await assert.rejects(place(env, { keeperPieceId: 'kp-minor' }), /piece_not_held/);
  });

  it('never lets a minor place words that shine', async () => {
    const env = { DB: d1(database()) };
    await assert.rejects(place(env, { userId: 'auth-minor', keeperPieceId: 'kp-minor', tier: 'shine' }), /minor_publicity_forbidden/);
    const kept = await place(env, { userId: 'auth-minor', keeperPieceId: 'kp-minor', tier: 'keep' });
    assert.equal(kept.answers.length, 1);
  });

  it('follows the tier matrix: shine is terminal, seal never returns to keep', async () => {
    const env = { DB: d1(database()) };
    const placed = await place(env);
    const id = placed.answers[0].id;
    const sealed = await setGardenAnswerTier(env, { userId: 'auth-adult', answerId: id, tier: 'seal', now: NOW });
    assert.equal(sealed.answers[0].tier, 'seal');
    await assert.rejects(setGardenAnswerTier(env, { userId: 'auth-adult', answerId: id, tier: 'keep', now: NOW }), /forbidden_tier_transition/);
    const shone = await setGardenAnswerTier(env, { userId: 'auth-adult', answerId: id, tier: 'shine', now: NOW });
    assert.equal(shone.answers[0].tier, 'shine');
    await assert.rejects(setGardenAnswerTier(env, { userId: 'auth-adult', answerId: id, tier: 'seal', now: NOW }), /shine_is_permanent/);
    const same = await setGardenAnswerTier(env, { userId: 'auth-adult', answerId: id, tier: 'shine', now: NOW });
    assert.equal(same.answers[0].tier, 'shine');
  });

  it('keeps words fixed and answers permanent in the database itself', () => {
    const db = database();
    db.exec(`INSERT INTO collector_garden_answers
      (id, keeper_piece_id, author_user_id, question_key, question_text, body, tier, idempotency_key, created_at, updated_at, shone_at)
      VALUES ('cga-1', 'kp-one', 'auth-adult', 'brought-home', 'Why you brought it home', 'words', 'shine', 'key-12345', '${NOW}', '${NOW}', '${NOW}')`);
    assert.throws(() => db.exec("UPDATE collector_garden_answers SET body = 'changed' WHERE id = 'cga-1'"), /garden_answer_words_fixed/);
    assert.throws(() => db.exec("UPDATE collector_garden_answers SET tier = 'keep', shone_at = NULL WHERE id = 'cga-1'"), /shine_is_permanent/);
    assert.throws(() => db.exec("DELETE FROM collector_garden_answers WHERE id = 'cga-1'"), /garden_answer_permanent/);
  });

  it('shows the next caretaker what was kept, never what was sealed, and the writer everything', async () => {
    const db = database();
    const env = { DB: d1(db) };
    await place(env, { body: 'kept words', tier: 'keep' });
    await place(env, { body: 'sealed words', tier: 'seal' });
    await place(env, { body: 'shining words', tier: 'shine' });
    // A passing is governed by its own audited path (tests/caretaker-passing.test.ts);
    // here only the outcome matters, so the guard is lifted for this one move.
    db.exec('DROP TRIGGER keeper_pieces_governed_steward_update');
    db.exec("UPDATE keeper_pieces SET keeper_user_id = 'auth-next', claimed_at = '2026-12-01T00:00:00.000Z' WHERE id = 'kp-one'");
    const next = await getGardenState(env, { userId: 'auth-next', keeperPieceId: 'kp-one' });
    assert.deepEqual(next.answers.map((a: { body: string }) => a.body).sort(), ['kept words', 'shining words']);
    assert.equal(next.questionsAnswered, 1);
    const writer = await getGardenState(env, { userId: 'auth-adult', keeperPieceId: 'kp-one' });
    assert.equal(writer.answers.length, 3);
    assert.equal(writer.holds, false);
  });

  it('keeps from the next keeper what its writer closed to those who come after (G76)', async () => {
    const db = database();
    const env = { DB: d1(db) };
    const id = (await place(env, { body: 'only mine', tier: 'keep', heirsMayShare: false })).answers[0].id;
    db.exec('DROP TRIGGER keeper_pieces_governed_steward_update');
    db.exec("UPDATE keeper_pieces SET keeper_user_id = 'auth-next', claimed_at = '2026-12-01T00:00:00.000Z' WHERE id = 'kp-one'");
    const next = await getGardenState(env, { userId: 'auth-next', keeperPieceId: 'kp-one' });
    assert.deepEqual(next.answers, []);
    assert.equal(next.questionsAnswered, 0, 'the number never tells them that something is closed to them');
    await assert.rejects(setGardenAnswerTier(env, { userId: 'auth-next', answerId: id, tier: 'shine', now: NOW }), /garden_answer_missing/);
    const writer = await getGardenState(env, { userId: 'auth-adult', keeperPieceId: 'kp-one' });
    assert.equal(writer.answers[0].body, 'only mine');
  });

  it('lets only the caretaker who holds the piece make words shine from it (G19)', async () => {
    const db = database();
    const env = { DB: d1(db) };
    const kept = (await place(env, { body: 'kept words', tier: 'keep' })).answers[0].id;
    const state = await place(env, { body: 'sealed words', tier: 'seal' });
    const sealed = state.answers.find((a: { body: string }) => a.body === 'sealed words').id;
    db.exec('DROP TRIGGER keeper_pieces_governed_steward_update');
    db.exec("UPDATE keeper_pieces SET keeper_user_id = 'auth-next', claimed_at = '2026-12-01T00:00:00.000Z' WHERE id = 'kp-one'");
    // The writer has passed the piece on: their words stay theirs to read and
    // to seal, never to publish on the next caretaker's piece.
    await assert.rejects(setGardenAnswerTier(env, { userId: 'auth-adult', answerId: sealed, tier: 'shine', now: NOW }), /forbidden_tier_transition/);
    await assert.rejects(setGardenAnswerTier(env, { userId: 'auth-adult', answerId: kept, tier: 'shine', now: NOW }), /forbidden_tier_transition/);
    assert.equal(listPublicCount(db), 0);
    const afterSeal = await setGardenAnswerTier(env, { userId: 'auth-adult', answerId: kept, tier: 'seal', now: NOW });
    assert.equal(afterSeal.answers.find((a: { id: string }) => a.id === kept).tier, 'seal');
  });

  it('answers garden_unavailable before migration 056, and public reads stay empty', async () => {
    const env = { DB: d1(database({ garden: false })) };
    await assert.rejects(place(env), /garden_unavailable/);
    assert.deepEqual(await listPublicGardenAnswers(env, { keeperPieceId: 'kp-one' }), []);
  });
});

describe('the dreams wall', () => {
  it('carries shining dreams and answers with their piece, and never a name, a scope or a kept word', async () => {
    const db = database();
    const env = { DB: d1(db) };
    await createCollectorDream(env, {
      userId: 'auth-adult', keeperPieceId: 'kp-one', body: 'That this house stays warm.',
      scope: 'family', tier: 'shine', idempotencyKey: 'dream-key-1', now: '2026-12-01T00:00:00.000Z',
    });
    await place(env, { tier: 'shine', body: 'Shining answer.' });
    await place(env, { tier: 'keep', body: 'Kept answer.' });
    await place(env, { tier: 'seal', body: 'Sealed answer.' });

    const wall = await buildDreamsWall(env, { now: NOW });
    assert.deepEqual(wall.entries.map((e: { body: string }) => e.body), ['Shining answer.', 'That this house stays warm.']);
    const [answer, dream] = wall.entries;
    assert.equal(answer.kind, 'answer');
    assert.equal(answer.question, 'Why did you bring it into your life?');
    assert.equal(dream.kind, 'dream');
    assert.equal(dream.question, null);
    assert.equal(dream.artworkId, 'UL-100');
    assert.equal(dream.publicCode, 'AR-ONE23456');
    assert.equal(dream.city, null);
    const text = JSON.stringify(wall);
    for (const secret of ['Private Name', 'adult@example.com', 'auth-adult', 'family', 'Secret birthplace', 'Kept answer', 'Sealed answer']) {
      assert.ok(!text.includes(secret), `wall leaked ${secret}`);
    }
  });

  it('keeps words that shone in the same instant together, so no page loses one', async () => {
    const db = database();
    const env = { DB: d1(db) };
    const at = (hour: number) => `2026-12-16T0${hour}:00:00.000Z`;
    for (const [body, hour] of [['one', 1], ['two', 2], ['also two', 2], ['three', 3]] as const) {
      await place(env, { tier: 'shine', body, now: at(hour) });
    }
    const seen: string[] = [];
    let before: string | null = null;
    do {
      const page: { entries: { body: string }[]; next: string | null } = await buildDreamsWall(env, { now: NOW, limit: 2, before } as never);
      seen.push(...page.entries.map((e) => e.body));
      before = page.next;
    } while (before);
    assert.equal(seen.length, 4);
    assert.deepEqual([...seen].sort(), ['also two', 'one', 'three', 'two']);
  });

  it('carries a signature only on a dream its writer chose to sign', async () => {
    const db = database();
    const env = { DB: d1(db) };
    await createCollectorDream(env, {
      userId: 'auth-adult', keeperPieceId: 'kp-one', body: 'Signed words.',
      scope: 'self', tier: 'shine', idempotencyKey: 'dream-key-sign', now: '2026-12-01T00:00:00.000Z',
    });
    const unsigned = await buildDreamsWall(env, { now: NOW });
    assert.equal(unsigned.entries[0].signedBy, null);
    db.exec(`INSERT INTO collector_person_privacy (user_id, share_name, policy_version, updated_at)
      VALUES (1, 1, 'collector-privacy-v1', '${NOW}')`);
    await setCollectorDreamSharing(env, {
      userId: 'auth-adult', keeperPieceId: 'kp-one', visibility: 'attributed', idempotencyKey: 'dream-key-sign-2', now: NOW,
    });
    const signed = await buildDreamsWall(env, { now: NOW });
    assert.deepEqual(signed.entries[0].signedBy, { name: 'Private Name', links: [] });
    assert.ok(!JSON.stringify(signed).includes('adult@example.com'));
  });

  it('shows the writer\'s links only under a signed dream, and only once they tick sharing', async () => {
    const db = database();
    const env = { DB: d1(db) };
    await createCollectorDream(env, {
      userId: 'auth-adult', keeperPieceId: 'kp-one', body: 'Words with a person behind them.',
      scope: 'self', tier: 'shine', idempotencyKey: 'dream-key-links', now: '2026-12-01T00:00:00.000Z',
    });
    await place(env, { tier: 'shine', body: 'An answer, never signed.' });
    await setCollectorLinks(env, {
      userId: 'auth-adult', links: [{ url: '@private.name', kind: 'instagram' }, { url: 'example.com/me' }], shareLinks: false, now: NOW,
    });
    // Anonymous dream: the links stay home even when sharing is on.
    await setCollectorLinks(env, {
      userId: 'auth-adult', links: [{ url: '@private.name', kind: 'instagram' }, { url: 'example.com/me' }], shareLinks: true, now: NOW,
    });
    const anonymous = await buildDreamsWall(env, { now: NOW });
    assert.ok(!JSON.stringify(anonymous).includes('instagram.com'), 'an anonymous dream carried links');

    db.exec(`INSERT INTO collector_person_privacy (user_id, share_name, policy_version, updated_at)
      VALUES (1, 1, 'collector-privacy-v1', '${NOW}')`);
    await setCollectorDreamSharing(env, {
      userId: 'auth-adult', keeperPieceId: 'kp-one', visibility: 'attributed', idempotencyKey: 'dream-key-links-2', now: NOW,
    });
    const wall = await buildDreamsWall(env, { now: NOW });
    const dream = wall.entries.find((e: { kind: string }) => e.kind === 'dream');
    const answer = wall.entries.find((e: { kind: string }) => e.kind === 'answer');
    assert.deepEqual(dream.signedBy, {
      name: 'Private Name',
      links: [
        { kind: 'instagram', url: 'https://www.instagram.com/private.name' },
        { kind: 'website', url: 'https://example.com/me' },
      ],
    });
    assert.equal(answer.signedBy, null);
    assert.ok(!JSON.stringify(wall).includes('auth-adult'), 'the wall leaked an account id');
    const piece = await readPieceShine(env, { publicCode: 'AR-ONE23456', now: NOW });
    assert.equal(piece.dream.signedBy.links.length, 2);

    // Two short lines of their own travel with the links, under the same tick.
    await setCollectorLinks(env, {
      userId: 'auth-adult', links: [{ url: 'example.com/me' }], shareLinks: true,
      about: '  Draws books   for children. ', openTo: 'Trading drawings by post.', now: NOW,
    });
    const lines = (await buildDreamsWall(env, { now: NOW })).entries.find((e: { kind: string }) => e.kind === 'dream').signedBy;
    assert.equal(lines.about, 'Draws books for children.');
    assert.equal(lines.openTo, 'Trading drawings by post.');
    await assert.rejects(setCollectorLinks(env, {
      userId: 'auth-adult', links: [], shareLinks: true, about: 'x'.repeat(161), now: NOW,
    }), /invalid_links/);

    // Untick: the links and lines leave the wall at once.
    await setCollectorLinks(env, { userId: 'auth-adult', links: [{ url: 'example.com/me' }], shareLinks: false, now: NOW });
    const quiet = await buildDreamsWall(env, { now: NOW });
    assert.deepEqual(quiet.entries.find((e: { kind: string }) => e.kind === 'dream').signedBy, { name: 'Private Name', links: [] });
  });

  it('keeps a dream that was shining readable after the piece passes on, with no name, and keeps the light (G43, G44)', async () => {
    const { readFeedingByIdentity } = await import('../functions/api/atlas.js');
    const db = database();
    const env = { DB: d1(db) };
    await createCollectorDream(env, {
      userId: 'auth-adult', keeperPieceId: 'kp-one', body: 'That this house stays warm.',
      scope: 'family', tier: 'shine', idempotencyKey: 'dream-key-pass', now: '2026-12-01T00:00:00.000Z',
    });
    db.exec(`INSERT INTO collector_person_privacy (user_id, share_name, policy_version, updated_at)
      VALUES (1, 1, 'collector-privacy-v1', '${NOW}')`);
    await setCollectorDreamSharing(env, {
      userId: 'auth-adult', keeperPieceId: 'kp-one', visibility: 'attributed', idempotencyKey: 'dream-key-pass-2', now: '2026-12-02T00:00:00.000Z',
    });
    assert.deepEqual((await readFeedingByIdentity(env)).get('kp-one'), { dreamPlaced: true, dreamShared: true });

    db.exec('DROP TRIGGER keeper_pieces_governed_steward_update');
    db.exec("UPDATE keeper_pieces SET keeper_user_id = 'auth-next', claimed_at = '2026-12-10T00:00:00.000Z' WHERE id = 'kp-one'");

    const wall = await buildDreamsWall(env, { now: NOW });
    assert.equal(wall.entries.length, 1);
    const past = wall.entries[0];
    assert.equal(past.body, 'That this house stays warm.');
    assert.equal(past.kind, 'answer');
    assert.equal(past.past, true);
    assert.equal(past.question, null);
    assert.equal(past.signedBy, null);
    assert.ok(!JSON.stringify(wall).includes('Private Name'), 'a past dream kept its name');
    assert.ok(!JSON.stringify(wall).includes('auth-adult'), 'the wall leaked an account id');
    const piece = await readPieceShine(env, { publicCode: 'AR-ONE23456', now: NOW });
    assert.equal(piece.dream, null);
    assert.deepEqual(piece.answers.map((a: { body: string }) => a.body), ['That this house stays warm.']);
    assert.deepEqual((await readFeedingByIdentity(env)).get('kp-one'), { dreamPlaced: true, dreamShared: true });

    // Adrian's removal still takes it down and stops it counting as shared (G18).
    const dreamId = (db.prepare('SELECT id FROM collector_dreams').get() as { id: string }).id;
    db.prepare(`INSERT INTO collector_shine_removals (id, keeper_piece_id, content_id, removed_reason, removed_by_user_id, idempotency_key, removed_at)
      VALUES ('csr-test-0001', 'kp-one', ?1, 'test', 'artist-admin', 'removal-key-1', ?2)`).run(dreamId, NOW);
    assert.equal((await buildDreamsWall(env, { now: NOW })).entries.length, 0);
    assert.deepEqual((await readFeedingByIdentity(env)).get('kp-one'), { dreamPlaced: true, dreamShared: false });
  });

  it('does not bring back a kept dream, or one the writer no longer has a profile for, after a passing', async () => {
    const db = database();
    const env = { DB: d1(db) };
    await createCollectorDream(env, {
      userId: 'auth-adult', keeperPieceId: 'kp-one', body: 'Kept, never shone.',
      scope: 'self', tier: 'keep', idempotencyKey: 'dream-key-kept', now: '2026-12-01T00:00:00.000Z',
    });
    db.exec('DROP TRIGGER keeper_pieces_governed_steward_update');
    db.exec("UPDATE keeper_pieces SET keeper_user_id = 'auth-next', claimed_at = '2026-12-10T00:00:00.000Z' WHERE id = 'kp-one'");
    assert.equal((await buildDreamsWall(env, { now: NOW })).entries.length, 0);
    assert.equal(await readPieceShine(env, { publicCode: 'AR-ONE23456', now: NOW }), null);
  });

  it('reads the wall on a database without migration 062', async () => {
    const db = database();
    db.exec('DROP TABLE collector_person_links; DROP TABLE collector_person_link_sharing;');
    const env = { DB: d1(db) };
    await createCollectorDream(env, {
      userId: 'auth-adult', keeperPieceId: 'kp-one', body: 'Old database.',
      scope: 'self', tier: 'shine', idempotencyKey: 'dream-key-old', now: '2026-12-01T00:00:00.000Z',
    });
    db.exec(`INSERT INTO collector_person_privacy (user_id, share_name, policy_version, updated_at)
      VALUES (1, 1, 'collector-privacy-v1', '${NOW}')`);
    await setCollectorDreamSharing(env, {
      userId: 'auth-adult', keeperPieceId: 'kp-one', visibility: 'attributed', idempotencyKey: 'dream-key-old-2', now: NOW,
    });
    const wall = await buildDreamsWall(env, { now: NOW });
    assert.deepEqual(wall.entries[0].signedBy, { name: 'Private Name', links: [] });
    await assert.rejects(getCollectorLinks(env, { userId: 'auth-adult' }), /links_unavailable/);
  });

  it('shows a city only where the caretaker placed the piece', async () => {
    const db = database();
    const env = { DB: d1(db) };
    await place(env, { tier: 'shine' });
    db.exec(`
      INSERT INTO collector_curated_cities (id, label, population, active) VALUES ('denpasar-id', 'Denpasar', 725000, 1);
      INSERT INTO collector_piece_privacy (keeper_piece_id, user_id, share_city, city_id, policy_version, updated_at)
      VALUES ('kp-one', 1, 1, 'denpasar-id', 'collector-privacy-v1', '${NOW}');
    `);
    const wall = await buildDreamsWall(env, { now: NOW });
    assert.equal(wall.entries[0].city?.id, 'denpasar-id');
    db.exec("UPDATE collector_piece_privacy SET share_city = 0, city_id = NULL WHERE keeper_piece_id = 'kp-one'");
    const hidden = await buildDreamsWall(env, { now: NOW });
    assert.equal(hidden.entries[0].city, null);
  });

  it('leaves out an answer Adrian removed, and pages newest first', async () => {
    const env = { DB: d1(database()) };
    const first = await place(env, { tier: 'shine', body: 'one', now: '2026-12-01T00:00:00.000Z' });
    await place(env, { tier: 'shine', body: 'two', now: '2026-12-02T00:00:00.000Z' });
    await place(env, { tier: 'shine', body: 'three', now: '2026-12-03T00:00:00.000Z' });
    const page = await buildDreamsWall(env, { now: NOW, limit: 2 });
    assert.deepEqual(page.entries.map((e: { body: string }) => e.body), ['three', 'two']);
    const rest = await buildDreamsWall(env, { now: NOW, before: page.next });
    assert.deepEqual(rest.entries.map((e: { body: string }) => e.body), ['one']);
    await removeShoneGardenAnswer(env, { answerId: first.answers[0].id, reason: 'abuse', removedByUserId: 'artist', now: NOW });
    const after = await buildDreamsWall(env, { now: NOW });
    assert.deepEqual(after.entries.map((e: { body: string }) => e.body), ['three', 'two']);
  });

  it('opens one piece with its dream first and its shining answers', async () => {
    const env = { DB: d1(database()) };
    await createCollectorDream(env, {
      userId: 'auth-adult', keeperPieceId: 'kp-one', body: 'The dream.',
      scope: 'planet', tier: 'shine', idempotencyKey: 'dream-key-2', now: '2026-12-01T00:00:00.000Z',
    });
    await place(env, { tier: 'shine', body: 'An answer.' });
    const piece = await readPieceShine(env, { publicCode: 'AR-ONE23456', now: NOW });
    assert.equal(piece?.dream?.body, 'The dream.');
    assert.deepEqual(piece?.answers.map((a: { body: string }) => a.body), ['An answer.']);
    assert.equal(await readPieceShine(env, { publicCode: 'AR-MIN23456', now: NOW }), null);
  });

  it('serves the wall and one piece over HTTP, and works before migration 056', async () => {
    const env = { DB: d1(database({ garden: false })) };
    const wall = await dreamsRequest({ request: new Request('https://v2.example/api/atlas/dreams'), env });
    assert.equal(wall.status, 200);
    assert.deepEqual((await wall.json()).entries, []);
    const bad = await dreamsRequest({ request: new Request('https://v2.example/api/atlas/dreams?code=nope'), env });
    assert.equal((await bad.json()).piece, null);
    const none = await dreamsRequest({ request: new Request('https://v2.example/api/atlas/dreams'), env: {} });
    assert.equal(none.status, 503);
  });
});
