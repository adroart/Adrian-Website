import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, it } from 'node:test';

import { answerAdult } from '../functions/api/_lib/collectorOnboarding.js';
import { createCollectorDream, requireAdult } from '../functions/api/_lib/collectorDreams.js';
import { updateCollectorPrivacy } from '../functions/api/_lib/collectorPrivacy.js';
import { buildDreamsWall } from '../functions/api/_lib/dreamsWall.js';
import { buildPublicAtlasState } from '../functions/api/atlas.js';

/* "Are you 18 or older?" in place of a birthday (migration 068). */

const dir = new URL('../migrations/', import.meta.url);
const files = readdirSync(dir).filter((n) => n.endsWith('.sql')).sort();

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
    batch: async (list: { run: () => Promise<unknown> }[]) => { const out = []; for (const s of list) out.push(await s.run()); return out; },
  };
}

const NOW = '2026-12-23T12:00:00.000Z';

function setup(through = '999') {
  const db = new DatabaseSync(':memory:');
  for (const name of files) if (name.slice(0, 3) <= through) db.exec(readFileSync(new URL(name, dir), 'utf8'));
  db.exec(`
    INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES
      ('auth-a', 'Ana', 'ana@example.com', 1, 1, 1), ('auth-m', 'Mio', 'mio@example.com', 1, 1, 1);
    INSERT INTO users (auth_user_id, clerk_user_id, email) VALUES
      ('auth-a', 'auth-a', 'ana@example.com'), ('auth-m', 'auth-m', 'mio@example.com');
    INSERT INTO collector_curated_cities (id, label, population, active) VALUES ('denpasar-id', 'Denpasar, Bali, Indonesia', 725314, 1)
      ON CONFLICT DO NOTHING;
    INSERT INTO keeper_pieces (id, piece_id, edition_number, keeper_user_id, recovery_code_hash, claimed_at, public_code, plate_status)
      VALUES ('kp-a', 'UL-102', 1, 'auth-a', '${'a'.repeat(64)}', '2026-12-01T00:00:00.000Z', 'AR-HHHHHHHH', 'active');`);
  return { db, env: { DB: d1(db) } };
}

const birthday = (db: DatabaseSync, auth: string, date: string) => db.prepare(`
  INSERT INTO profiles (user_id, birth_date, birth_time, birth_place_label, lat, lng, tz_id, computed_json)
  SELECT id, ?1, '12:00', 'Denpasar', -8.65, 115.22, 'Asia/Makassar', '{}' FROM users WHERE auth_user_id = ?2`).run(date, auth);

const city = (env: object, changedAt = NOW) => updateCollectorPrivacy(env, {
  userId: 'auth-a', policyVersion: 'collector-privacy-v1', changedAt,
  piece: { keeperPieceId: 'kp-a', shareCity: true, cityId: 'denpasar-id' },
});

describe('"Are you 18 or older?"', () => {
  it('opens sharing without a birthday, and what they share reaches the wall', async () => {
    const { env } = setup();
    await assert.rejects(city(env), /adult_status_required/);
    await assert.rejects(requireAdult(env.DB, 'auth-a', NOW), /adult_status_required/);
    assert.deepEqual(await answerAdult(env, { userId: 'auth-a', email: 'ana@example.com', now: NOW }), { status: 'adult' });
    await answerAdult(env, { userId: 'auth-a', email: 'ana@example.com', now: NOW });
    await city(env);
    await requireAdult(env.DB, 'auth-a', NOW);
    await createCollectorDream(env, {
      userId: 'auth-a', keeperPieceId: 'kp-a', body: 'A house full of people.', scope: 'self',
      visibility: 'anonymous', tier: 'shine', now: NOW, idempotencyKey: 'dream-one-0001',
    });
    const { entries } = await buildDreamsWall(env, { now: NOW });
    assert.deepEqual(entries.map((entry) => [entry.body, entry.city?.id]), [['A house full of people.', 'denpasar-id']]);
  });

  it('never lets a yes speak over a birthday that says otherwise', async () => {
    const { db, env } = setup();
    birthday(db, 'auth-m', '2012-01-01');
    await answerAdult(env, { userId: 'auth-m', email: 'mio@example.com', now: NOW });
    await assert.rejects(requireAdult(env.DB, 'auth-m', NOW), /minor_publicity_forbidden/);
    assert.throws(() => db.exec(`INSERT INTO collector_person_privacy (user_id, share_name, policy_version, updated_at)
      SELECT id, 1, 'collector-privacy-v1', '${NOW}' FROM users WHERE auth_user_id = 'auth-m'`), /adult status is required/);
  });

  it('is refused by the database itself when nobody was asked', () => {
    const { db } = setup();
    assert.throws(() => db.exec(`INSERT INTO collector_person_privacy (user_id, share_name, policy_version, updated_at)
      SELECT id, 1, 'collector-privacy-v1', '${NOW}' FROM users WHERE auth_user_id = 'auth-a'`), /adult status is required/);
  });

  it('keeps the map and the wall answering before the migration is applied, by birthday', async () => {
    const { db, env } = setup('067');
    birthday(db, 'auth-a', '1990-06-12');
    await city(env);
    assert.ok(Array.isArray((await buildPublicAtlasState(env, NOW)).lights));
    assert.deepEqual((await buildDreamsWall(env, { now: NOW })).entries, []);
    await assert.rejects(requireAdult(env.DB, 'auth-m', NOW), /adult_status_required/);
  });
});
