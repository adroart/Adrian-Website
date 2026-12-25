import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, it } from 'node:test';
import { LASTING_LINE, LASTING_SINCE } from '../data/v2/lastingLine';
import { postToWall, removeWallPost } from '../functions/api/_lib/pieceWall.js';
import { readSharedWords } from '../functions/api/_lib/sharedWords.js';
import { GARDEN_QUESTIONS } from '../utils/gardenQuestions';

// Words people left where everyone can read them, for the copy that lasts (canon/rulings.md G80).

const migrationsDir = new URL('../migrations/', import.meta.url);
const migrations = readdirSync(migrationsDir).filter((n) => n.endsWith('.sql')).sort().map((n) => readFileSync(new URL(n, migrationsDir), 'utf8'));

function setup() {
  const db = new DatabaseSync(':memory:');
  for (const sql of migrations) db.exec(sql);
  db.exec(`INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES
    ('auth-a', 'Ana Example', 'ana@example.com', 1, 1, 1), ('auth-b', 'Ben Example', 'ben@example.com', 1, 1, 1);`);
  const prepare = (sql: string) => {
    let args: SQLInputValue[] = [];
    const statement = {
      bind: (...values: SQLInputValue[]) => { args = values; return statement; },
      first: async () => db.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...args) }),
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    };
    return statement;
  };
  return { db, env: { DB: { prepare } } };
}
const T = (minute: number) => new Date(Date.UTC(2027, 1, 1, 12, minute)).toISOString();
const say = (env: unknown, userId: string, body: string, minute: number, parentId: string | null = null) => postToWall(env as never, {
  userId, emailVerified: true, artworkId: 'UL-102', body, parentId, now: T(minute),
} as never) as Promise<{ id: string }>;

describe('words for the copy that lasts', () => {
  it('hands over what anyone can read on a wall, with no name, page by page', async () => {
    const { db, env } = setup();
    const first = await say(env, 'auth-a', 'Standing in the rain.', 1);
    const answer = await say(env, 'auth-b', 'Me too.', 2, first.id);
    const bad = await say(env, 'auth-b', 'something abusive', 4);
    await say(env, 'auth-a', 'an answer under it', 5, bad.id);
    await removeWallPost(env as never, { postId: bad.id, reason: 'abuse', now: T(6) } as never);
    db.prepare(`INSERT INTO words_added (id, target_kind, target_id, author_user_id, body, idempotency_key, created_at)
      VALUES ('wad-1', 'post', ?, 'auth-a', 'Back a year later.', 'key-key-1', ?)`).run(first.id, T(9));

    const seen = [];
    let after: string | null = null;
    do {
      const page: { words: Array<{ id: string; words: string }>; next: string | null } = await readSharedWords(env as never, { kind: 'posts', after, limit: 1 } as never);
      seen.push(...page.words);
      after = page.next;
    } while (after);
    assert.deepEqual(seen, [
      { id: first.id, parent: null, code: null, work: 'UL-102', on: T(1), question: null, words: 'Standing in the rain.', added: [{ words: 'Back a year later.', addedAt: T(9) }] },
      { id: answer.id, parent: first.id, code: null, work: 'UL-102', on: T(2), question: null, words: 'Me too.', added: [] },
    ]);
    assert.doesNotMatch(JSON.stringify(seen), /Example|auth-/);
  });

  it('hands over garden answers that shine, never kept or sealed ones, nor those that stay off the public wall', async () => {
    const { db, env } = setup();
    db.prepare(`INSERT INTO keeper_pieces (id, piece_id, edition_number, keeper_user_id, recovery_code_hash, claimed_at, registered_at)
      VALUES ('kp-one', 'UL-100', 0, 'auth-a', ?, ?, ?)`).run('a'.repeat(64), T(0), T(0));
    const offWall = GARDEN_QUESTIONS.find((question) => question.onWall === false)!.key;
    const place = db.prepare(`INSERT INTO collector_garden_answers
      (id, keeper_piece_id, author_user_id, question_key, question_text, body, tier, idempotency_key, created_at, updated_at, shone_at)
      VALUES (?, 'kp-one', 'auth-a', ?, 'Why you brought it home', ?, ?, ?, ?, ?, ?)`);
    for (const [id, key, tier] of [['shared', 'brought-home', 'shine'], ['kept', 'brought-home', 'keep'], ['sealed', 'brought-home', 'seal'], ['beside', offWall, 'shine']]) {
      place.run(`cga-${id}`, key, `${id} words`, tier, `key-for-${id}`, T(1), T(1), tier === 'shine' ? T(1) : null);
    }
    const { words } = await readSharedWords(env as never, { kind: 'answers' } as never);
    assert.deepEqual(words.map((w: { words: string; work: string; question: string }) => [w.words, w.work, w.question]), [['shared words', 'UL-100', 'Why you brought it home']]);
  });

  it('refuses a kind nobody named, and fails when a table is missing instead of saying nobody wrote', async () => {
    const { db, env } = setup();
    await assert.rejects(readSharedWords(env as never, { kind: 'letters' } as never), { code: 'unknown_words' });
    db.exec('DROP TABLE IF EXISTS collector_garden_shine_removals;');
    await assert.rejects(readSharedWords(env as never, { kind: 'answers' } as never), /no such table/);
  });

  it('never keeps words before a line tells people, from a real day on', () => {
    assert.equal(Boolean(LASTING_LINE), Boolean(LASTING_SINCE), 'set the line and the day together');
    if (LASTING_SINCE) assert.ok(Number.isFinite(Date.parse(LASTING_SINCE)));
  });
});
