import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, before, describe, it, mock } from 'node:test';

// Adrian tends a shining garden answer from the studio (canon/rulings.md G18;
// canon/system-audit.md finding 8).

let sessionData: unknown = null;
before(() => {
  mock.module('../lib/account/auth.server.js', {
    namedExports: { createAuth: () => ({ api: { getSession: async () => sessionData } }) },
  });
});
after(() => mock.reset());

const NOW = '2026-12-16T04:00:00.000Z';
const ORIGIN = 'https://adrianrasmussen.com';
const migrationsDir = new URL('../migrations/', import.meta.url);
const migrations = readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort()
  .map((name) => readFileSync(new URL(name, migrationsDir), 'utf8'));

function d1(database: DatabaseSync) {
  const prepare = (sql: string) => {
    let values: SQLInputValue[] = [];
    return {
      bind(...next: SQLInputValue[]) { values = next; return this; },
      get sql() { return sql; },
      get values() { return values; },
      async first() { return database.prepare(sql).get(...values) || null; },
      async all() { return { results: database.prepare(sql).all(...values) }; },
      async run() { return { success: true, meta: { changes: Number(database.prepare(sql).run(...values).changes) } }; },
    };
  };
  return {
    prepare,
    async batch(statements: Array<{ sql: string; values: SQLInputValue[] }>) {
      database.exec('BEGIN IMMEDIATE;');
      try {
        const results = statements.map((s) => ({ success: true, meta: { changes: Number(database.prepare(s.sql).run(...s.values).changes) } }));
        database.exec('COMMIT;');
        return results;
      } catch (error) {
        database.exec('ROLLBACK;');
        throw error;
      }
    },
  };
}

function fixture() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const sql of migrations) db.exec(sql);
  db.exec(`
    INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt)
      VALUES ('auth-adult', 'Private Name', 'adult@example.com', 1, 1, 1);
    INSERT INTO users (auth_user_id, clerk_user_id, email) VALUES ('auth-adult', 'auth-adult', 'adult@example.com');
    INSERT INTO keeper_pieces (id, piece_id, edition_number, keeper_user_id, recovery_code_hash, claimed_at, registered_at) VALUES
      ('kp-one', 'UL-100', 0, 'auth-adult', '${'a'.repeat(64)}', '2026-08-01T00:00:00.000Z', '2026-08-01T00:00:00.000Z'),
      ('kp-two', 'UL-101', 0, 'auth-adult', '${'b'.repeat(64)}', '2026-08-01T00:00:00.000Z', '2026-08-01T00:00:00.000Z');
    INSERT INTO collector_garden_answers
      (id, keeper_piece_id, author_user_id, question_key, question_text, body, tier, idempotency_key, created_at, updated_at, shone_at) VALUES
      ('cga-shining', 'kp-one', 'auth-adult', 'brought-home', 'Why you brought it home', 'words to remove', 'shine', 'key-shining', '${NOW}', '${NOW}', '${NOW}'),
      ('cga-kept', 'kp-one', 'auth-adult', 'brought-home', 'Why you brought it home', 'kept words', 'keep', 'key-kept-01', '${NOW}', '${NOW}', NULL);
  `);
  return { db, env: { DB: d1(db), ADMIN_EMAILS: 'artist@example.com', REGISTRY_STEP_UP_SECRET: 'registry-step-up-secret' } };
}

async function call(env: any, body: unknown, { unlocked = true } = {}) {
  sessionData = { session: { id: 'session-1' }, user: { id: 'user-1', email: 'artist@example.com', emailVerified: true } };
  const { createRegistryUnlockToken } = await import('../functions/api/_lib/admin.js');
  const token = await createRegistryUnlockToken(env, { userId: 'user-1', email: 'artist@example.com', session: { id: 'session-1' } });
  const { onRequest } = await import('../functions/api/admin/shine-removals.js');
  return onRequest({
    env,
    request: new Request(`${ORIGIN}/api/admin/shine-removals`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json', Origin: ORIGIN,
        Cookie: `better-auth.session_token=t${unlocked ? `; registry_unlock=${token}` : ''}`,
      },
      body: JSON.stringify(body),
    }),
  } as any);
}

const removal = (over: Record<string, unknown> = {}) => ({
  contentId: 'cga-shining', keeperPieceId: 'kp-one',
  reason: 'Abusive language reported by a visitor.', idempotencyKey: 'garden-removal-0001', ...over,
});

describe('removing a shining garden answer from the studio', () => {
  it('needs the registry unlocked', async () => {
    const { env } = fixture();
    assert.equal((await call(env, removal(), { unlocked: false })).status, 403);
  });

  it('takes it off the piece and the wall, writes one audit row, and replays quietly', async () => {
    const { db, env } = fixture();
    const { listPublicGardenAnswers } = await import('../functions/api/_lib/collectorGarden.js');
    assert.equal((await listPublicGardenAnswers(env, { keeperPieceId: 'kp-one' })).length, 1);
    const first = await call(env, removal());
    assert.equal(first.status, 201);
    assert.equal((await listPublicGardenAnswers(env, { keeperPieceId: 'kp-one' })).length, 0);
    const audit: any = db.prepare("SELECT event_type, related_record_id FROM registry_maintenance_events").get();
    assert.deepEqual({ ...audit }, { event_type: 'garden_shine_removal', related_record_id: 'cga-shining' });
    // The answer itself is untouched.
    assert.equal((db.prepare("SELECT body FROM collector_garden_answers WHERE id = 'cga-shining'").get() as any).body, 'words to remove');
    const again = await call(env, removal({ idempotencyKey: 'garden-removal-0002' }));
    assert.equal(again.status, 200);
    assert.equal((await again.json()).replayed, true);
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM registry_maintenance_events').get() as any).n, 1);
  });

  it('refuses an answer that does not shine, the wrong piece, and an unknown id', async () => {
    const { env } = fixture();
    assert.equal((await call(env, removal({ contentId: 'cga-kept' }))).status, 409);
    assert.equal((await call(env, removal({ keeperPieceId: 'kp-two' }))).status, 404);
    assert.equal((await call(env, removal({ contentId: 'cga-nothing' }))).status, 404);
  });

  it('lists the words that shine for the studio screen, and drops one once it is taken down', async () => {
    const { db, env } = fixture();
    db.exec(`INSERT INTO profiles (user_id, birth_date, birth_time, birth_place_label, lat, lng, tz_id, computed_json)
      SELECT id, '1980-01-15', '12:00', 'Private birthplace', 0, 0, 'UTC', '{}' FROM users WHERE auth_user_id = 'auth-adult'`);
    db.exec(`INSERT INTO collector_dreams
      (id, keeper_piece_id, author_user_id, body, scope, visibility, public_shared_at, idempotency_key, created_at, updated_at)
      VALUES ('dream-shared', 'kp-two', 'auth-adult', 'a shared dream', 'family', 'anonymous', '${NOW}', 'key-dream-shared', '${NOW}', '${NOW}')`);
    const list = async () => {
      sessionData = { session: { id: 'session-1' }, user: { id: 'user-1', email: 'artist@example.com', emailVerified: true } };
      const { onRequest } = await import('../functions/api/admin/shine-removals.js');
      const response = await onRequest({ env, request: new Request(`${ORIGIN}/api/admin/shine-removals?list=shining`) } as any);
      assert.equal(response.status, 200);
      return (await response.json()).words;
    };
    const before = await list();
    assert.deepEqual(before.map((w: any) => w.id).sort(), ['cga-shining', 'dream-shared']);
    assert.ok(!JSON.stringify(before).includes('Private Name') && !JSON.stringify(before).includes('auth-adult'));
    for (const word of before) {
      assert.equal((await call(env, removal({
        contentId: word.id, keeperPieceId: word.keeperPieceId, idempotencyKey: `studio-words-${word.id}`,
      }))).status, 201);
    }
    assert.deepEqual(await list(), []);
  });

  it('does not list anything to someone who is not the studio', async () => {
    const { env } = fixture();
    sessionData = null;
    const { onRequest } = await import('../functions/api/admin/shine-removals.js');
    const response = await onRequest({ env, request: new Request(`${ORIGIN}/api/admin/shine-removals?list=shining`) } as any);
    assert.equal(response.status, 401);
  });
});
