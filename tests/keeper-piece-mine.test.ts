import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { after, before, describe, it, mock } from 'node:test';
import { LAUNCH_FLAGS } from '../launchFlags.ts';

/* "One page, ever" (wording record §5): the piece page asks, for the signed-in
   person only, which of this work's pieces they hold now. Nobody else's code
   ever comes back. */

let endpoint: (context: any) => Promise<Response>;
const originalFlag = LAUNCH_FLAGS.livingLegacy;
let asker = 'keeper-one';

before(async () => {
  mock.module('../functions/api/_lib/auth.js', {
    namedExports: { requireUser: async () => ({ userId: asker, email: 'k@example.com', user: { emailVerified: true } }) },
  });
  mock.module('../functions/api/_lib/db.js', {
    namedExports: { getUserByAuthId: async () => ({ id: asker }) },
  });
  endpoint = (await import('../functions/api/keeper/piece.js')).onRequest;
});

after(() => {
  LAUNCH_FLAGS.livingLegacy = originalFlag;
  mock.reset();
});

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE keeper_pieces (id TEXT PRIMARY KEY, piece_id TEXT, edition_number INTEGER,
    keeper_user_id TEXT, public_code TEXT, claimed_at TEXT, released_at TEXT)`);
  const add = db.prepare('INSERT INTO keeper_pieces VALUES (?, ?, ?, ?, ?, ?, ?)');
  add.run('kp-1', 'UL-102', 1, 'keeper-one', 'AR-7KQ9M2WX', '2026-01-02', null);
  add.run('kp-2', 'UL-102', 2, 'keeper-two', 'AR-8KQ9M2WX', '2026-01-01', null);
  add.run('kp-3', 'UL-102', 3, 'keeper-one', 'AR-9KQ9M2WX', '2026-01-03', '2026-02-01');
  add.run('kp-4', 'UL-100', 1, 'keeper-one', 'AR-6KQ9M2WX', '2026-01-01', null);
  return {
    prepare(sql: string) {
      let args: unknown[] = [];
      const statement = {
        bind(...values: unknown[]) { args = values; return statement; },
        async all() { return { results: db.prepare(sql.replace(/\?\d+/g, '?')).all(...(args as never[])) }; },
        async first() { return db.prepare(sql.replace(/\?\d+/g, '?')).get(...(args as never[])) ?? null; },
      };
      return statement;
    },
  };
}

const ask = (query: string) => endpoint({
  request: new Request(`https://adrianrasmussen.com/api/keeper/piece?${query}`),
  env: { DB: d1() },
});

describe('which of this work do I hold', () => {
  it('returns only the asker\'s own active codes for that work', async () => {
    LAUNCH_FLAGS.livingLegacy = true;
    asker = 'keeper-one';
    const response = await ask('work=UL-102');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, mine: ['AR-7KQ9M2WX'] });
  });

  it('someone who holds none of it learns nothing about who does', async () => {
    LAUNCH_FLAGS.livingLegacy = true;
    asker = 'stranger';
    assert.deepEqual(await (await ask('work=UL-102')).json(), { ok: true, mine: [] });
  });

  it('refuses a malformed work id, and is dark while the caretaker switch is off', async () => {
    LAUNCH_FLAGS.livingLegacy = true;
    assert.equal((await ask('work=..%2Fx')).status, 400);
    LAUNCH_FLAGS.livingLegacy = false;
    assert.equal((await ask('work=UL-102')).status, 404);
  });
});
