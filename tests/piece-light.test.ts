// The light inside a piece: validation of untrusted rows, the keeper's hide
// control (only the current keeper), "no light" when migration 053 is not
// applied yet, and the admin People and pieces endpoint (admin only).
//
// Run: npx tsx --test --experimental-test-module-mocks tests/piece-light.test.ts

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, describe, it, mock } from 'node:test';

import { LAUNCH_FLAGS } from '../launchFlags.ts';

let CURRENT_AUTH: { userId: string; email: string } | null = null;
let CURRENT_ADMIN = false;
mock.module('../functions/api/_lib/auth.js', {
  namedExports: {
    requireUser: async () => (CURRENT_AUTH
      ? { userId: CURRENT_AUTH.userId, email: CURRENT_AUTH.email, user: { emailVerified: true } }
      : new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })),
    requireAdmin: async () => (CURRENT_ADMIN
      ? { userId: 'admin', email: 'artist@example.com' }
      : new Response(JSON.stringify({ ok: false, error: 'forbidden' }), { status: 403 })),
  },
});
const { onRequest: hideLight } = await import('../functions/api/keeper/light.js');
const { onRequest: peopleAdmin } = await import('../functions/api/admin/people.js');
const light = await import('../functions/api/_lib/pieceLight.js');

after(() => { mock.reset(); });

const migrationFiles = readdirSync(new URL('../migrations/', import.meta.url))
  .filter((name) => /^\d{3}_.*\.sql$/.test(name)).sort();
const readMigrations = (skip: string[] = []) => migrationFiles
  .filter((name) => !skip.includes(name))
  .map((name) => readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8'))
  .join('\n');

function d1(database: DatabaseSync) {
  const prepare = (sql: string) => {
    let values: SQLInputValue[] = [];
    const statement = {
      bind(...next: SQLInputValue[]) { values = next; return statement; },
      async first() { return database.prepare(sql).get(...values) ?? null; },
      async all() { return { results: database.prepare(sql).all(...values) }; },
      async run() {
        const result = database.prepare(sql).run(...values);
        return { success: true, meta: { changes: Number(result.changes) } };
      },
    };
    return statement;
  };
  return { prepare };
}

const CODE = 'AR-7K2M9QXP';
const OTHER = 'AR-ABCDEFGH';

function fixture({ withLights = true } = {}) {
  const database = new DatabaseSync(':memory:');
  database.exec(readMigrations(withLights ? [] : ['053_piece_lights.sql']));
  database.exec(`
    INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES
      ('keeper', 'The Keeper', 'keeper@example.com', 1, 1, 1),
      ('other', 'Someone Else', 'other@example.com', 1, 1, 1),
      ('writer', 'A Writer', 'writer@example.com', 1, 1, 1);
    INSERT INTO users (auth_user_id, clerk_user_id, email) VALUES
      ('keeper', 'keeper', 'keeper@example.com'),
      ('other', 'other', 'other@example.com'),
      ('writer', 'writer', 'writer@example.com');
  `);
  const insertPiece = database.prepare(
    `INSERT INTO keeper_pieces (id, piece_id, edition_number, keeper_user_id, recovery_code_hash,
       claimed_at, released_at, public_code, plate_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
  );
  insertPiece.run('kp-1', 'UL-001', 0, 'keeper', 'h1', '2026-01-01', null, CODE);
  insertPiece.run('kp-2', 'UL-002', 0, 'other', 'h2', '2026-01-01', '2026-02-01', OTHER);
  if (withLights) {
    database.prepare(
      'INSERT INTO piece_lights (public_code, look_name, colors, updated_at) VALUES (?, ?, ?, ?)',
    ).run(CODE, 'Slow tide', '["#ff8800","#00AAFF"]', 1_700_000_000_000);
  }
  database.exec(`
    INSERT INTO keeper_intentions (id, piece_id, edition_number, author_user_id, kind, body, body_hash, created_at)
    VALUES ('i1', 'UL-001', 0, 'writer', 'journal', 'x', 'h', '2026-01-02');
  `);
  return { database, env: { DB: d1(database) } };
}

function hideRequest(body: unknown, origin: string | null = 'https://adrianrasmussen.com') {
  return new Request('https://adrianrasmussen.com/api/keeper/light', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) },
    body: JSON.stringify(body),
  });
}

async function withFlag<T>(run: () => Promise<T>): Promise<T> {
  const was = LAUNCH_FLAGS.livingLegacy;
  LAUNCH_FLAGS.livingLegacy = true;
  try { return await run(); } finally { LAUNCH_FLAGS.livingLegacy = was; }
}

describe('piece light validation', () => {
  it('keeps only well-formed colours, lower cased, at most six', () => {
    const colors = light.sanitizeLightColors(JSON.stringify([
      '#FF8800', 'red', '#12345', '#1234567', 7, null, '#00aaff', '#000000', '#111111',
      '#222222', '#333333', '#444444', '#555555',
    ]));
    assert.deepEqual(colors, ['#ff8800', '#00aaff', '#000000', '#111111', '#222222', '#333333']);
    assert.deepEqual(light.sanitizeLightColors('not json'), []);
    assert.deepEqual(light.sanitizeLightColors('{"a":1}'), []);
  });

  it('turns the name into plain text of at most 80 characters', () => {
    assert.equal(light.sanitizeLightName('  Slow\u0000 \n tide  '), 'Slow tide');
    assert.equal(light.sanitizeLightName('x'.repeat(200))?.length, 80);
    assert.equal(light.sanitizeLightName('   '), null);
    assert.equal(light.sanitizeLightName(42), null);
    // markup is not interpreted, only carried as text for React to escape
    assert.equal(light.sanitizeLightName('<img src=x onerror=alert(1)>'), '<img src=x onerror=alert(1)>');
  });

  it('drops a row that has no usable name or time', () => {
    assert.equal(light.projectPieceLight({ look_name: '', colors: '[]', updated_at: 5 }), null);
    assert.equal(light.projectPieceLight({ look_name: 'A', colors: '[]', updated_at: 'soon' }), null);
    assert.deepEqual(
      light.projectPieceLight({ look_name: 'A', colors: '[]', updated_at: 5 }),
      { name: 'A', colors: [], updatedAt: 5 },
    );
  });

  it('migration 053 matches the fixed contract and applies', () => {
    const { database } = fixture();
    const columns = database.prepare('PRAGMA table_info(piece_lights)').all() as Array<{ name: string; pk: number }>;
    assert.deepEqual(columns.map((column) => column.name),
      ['public_code', 'look_name', 'colors', 'updated_at', 'hidden_at']);
    assert.equal(columns.find((column) => column.name === 'public_code')?.pk, 1);
  });
});

describe('reads when the table is missing', () => {
  it('answer "no light" and never throw', async () => {
    const { env } = fixture({ withLights: false });
    assert.deepEqual(await light.readPieceLight(env, CODE), { light: null, hidden: false });
    assert.equal(await light.readPublicPieceLight(env, CODE), null);
    assert.equal((await light.readPublicPieceLights(env)).size, 0);
    assert.equal(await light.setPieceLightHidden(env, CODE, true), 'no_light');
  });

  it('the hide endpoint answers 404 no_light, not a 500', async () => {
    CURRENT_AUTH = { userId: 'keeper', email: 'keeper@example.com' };
    const { env } = fixture({ withLights: false });
    const response = await withFlag(() => hideLight({
      request: hideRequest({ publicCode: CODE, hidden: true }), env,
    } as never));
    assert.equal(response.status, 404);
    assert.equal((await response.json()).error, 'no_light');
  });

  it('the admin page lists pieces with no light', async () => {
    CURRENT_ADMIN = true;
    const { env } = fixture({ withLights: false });
    const response = await peopleAdmin({
      request: new Request('https://adrianrasmussen.com/api/admin/people'), env,
    } as never);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.pieces.find((piece: { publicCode: string }) => piece.publicCode === CODE).light, null);
  });
});

describe('keeper hide control', () => {
  it('only the current keeper may hide, and hidden_at is set and cleared', async () => {
    const { database, env } = fixture();
    CURRENT_AUTH = { userId: 'keeper', email: 'keeper@example.com' };
    let response = await withFlag(() => hideLight({
      request: hideRequest({ publicCode: CODE, hidden: true }), env,
    } as never));
    assert.equal(response.status, 200);
    const hidden = database.prepare('SELECT hidden_at FROM piece_lights WHERE public_code = ?').get(CODE) as { hidden_at: number | null };
    assert.ok(Number(hidden.hidden_at) > 0);
    assert.equal(await light.readPublicPieceLight(env, CODE), null);
    assert.equal((await light.readPieceLight(env, CODE)).hidden, true);

    response = await withFlag(() => hideLight({
      request: hideRequest({ publicCode: CODE, hidden: false }), env,
    } as never));
    assert.equal(response.status, 200);
    assert.equal((database.prepare('SELECT hidden_at FROM piece_lights').get() as { hidden_at: unknown }).hidden_at, null);
    assert.equal((await light.readPublicPieceLight(env, CODE))?.name, 'Slow tide');
  });

  it('refuses another signed-in person, a released keeper, and a stranger', async () => {
    const { database, env } = fixture();
    for (const [userId, code] of [['other', CODE], ['other', OTHER], ['writer', CODE]] as const) {
      CURRENT_AUTH = { userId, email: `${userId}@example.com` };
      const response = await withFlag(() => hideLight({
        request: hideRequest({ publicCode: code, hidden: true }), env,
      } as never));
      assert.equal(response.status, 403, `${userId} on ${code}`);
    }
    assert.equal((database.prepare('SELECT hidden_at FROM piece_lights').get() as { hidden_at: unknown }).hidden_at, null);
  });

  it('needs a session, a same-origin write, valid input, and the flag', async () => {
    const { env } = fixture();
    CURRENT_AUTH = null;
    assert.equal((await withFlag(() => hideLight({
      request: hideRequest({ publicCode: CODE, hidden: true }), env,
    } as never))).status, 401);
    CURRENT_AUTH = { userId: 'keeper', email: 'keeper@example.com' };
    assert.equal((await withFlag(() => hideLight({
      request: hideRequest({ publicCode: 'nope', hidden: true }), env,
    } as never))).status, 400);
    assert.equal((await withFlag(() => hideLight({
      request: hideRequest({ publicCode: CODE, hidden: 'yes' }), env,
    } as never))).status, 400);
    // flag off: invisible
    assert.equal((await hideLight({
      request: hideRequest({ publicCode: CODE, hidden: true }), env,
    } as never)).status, 404);
  });
});

describe('admin people and pieces', () => {
  it('refuses anyone who is not an admin', async () => {
    CURRENT_ADMIN = false;
    const { env } = fixture();
    const response = await peopleAdmin({
      request: new Request('https://adrianrasmussen.com/api/admin/people'), env,
    } as never);
    assert.equal(response.status, 403);
  });

  it('is read only', async () => {
    CURRENT_ADMIN = true;
    const { env } = fixture();
    const response = await peopleAdmin({
      request: new Request('https://adrianrasmussen.com/api/admin/people', { method: 'POST' }), env,
    } as never);
    assert.equal(response.status, 405);
  });

  it('lists keepers with their plates, counts, and each piece light state', async () => {
    CURRENT_ADMIN = true;
    const { database, env } = fixture();
    database.exec(`UPDATE piece_lights SET hidden_at = 5 WHERE public_code = '${CODE}'`);
    const response = await peopleAdmin({
      request: new Request('https://adrianrasmussen.com/api/admin/people'), env,
    } as never);
    const body = await response.json();
    assert.equal(body.ok, true);
    const keeper = body.people.find((person: { id: string }) => person.id === 'keeper');
    assert.deepEqual(keeper.pieces.map((piece: { publicCode: string }) => piece.publicCode), [CODE]);
    const writer = body.people.find((person: { id: string }) => person.id === 'writer');
    assert.equal(writer.intentions, 1);
    assert.equal(writer.pieces.length, 0);
    // a released keeper keeps nothing
    assert.equal(body.people.some((person: { id: string }) => person.id === 'other'), false);
    const lit = body.pieces.find((piece: { publicCode: string }) => piece.publicCode === CODE);
    assert.deepEqual(lit.light, { name: 'Slow tide', hidden: true });
    assert.equal(lit.keeper.email, 'keeper@example.com');
    const resting = body.pieces.find((piece: { publicCode: string }) => piece.publicCode === OTHER);
    assert.equal(resting.keeper, null);
    assert.equal(resting.light, null);
  });
});

describe('public surfaces', () => {
  it('the atlas projection carries light only when one is shown', async () => {
    const { projectCollectorField } = await import('../functions/api/_lib/collectorField.js');
    const { env, database } = fixture();
    const lightsByCode = await light.readPublicPieceLights(env);
    assert.equal(lightsByCode.get(CODE)?.name, 'Slow tide');
    const run = (map: Map<string, unknown>) => projectCollectorField({
      generatedAt: '2026-12-01T00:00:00.000Z',
      catalogRows: [],
      identityRows: [{ id: 'kp-1', piece_id: 'UL-001', edition_number: 0, public_code: CODE,
        registration_status: 'registered', claim_ordinal: 1, lineage_head_hash: null }],
      consentRows: [],
      metadataByArtworkId: new Map(),
      sourceEventsByPiece: new Map(),
      lightsByCode: map,
    });
    assert.deepEqual(run(lightsByCode).lights[0].identity[0].light,
      { name: 'Slow tide', colors: ['#ff8800', '#00aaff'], updatedAt: 1_700_000_000_000 });
    database.exec(`UPDATE piece_lights SET hidden_at = 9`);
    const hiddenMap = await light.readPublicPieceLights(env);
    assert.equal('light' in run(hiddenMap).lights[0].identity[0], false);
  });

  it('this sites own atlas parser accepts the optional light and still rejects bad ones', async () => {
    const { projectCollectorField } = await import('../functions/api/_lib/collectorField.js');
    const { parseCollectorFieldState } = await import('../utils/collectorField.ts');
    const build = (map: Map<string, unknown>) => projectCollectorField({
      generatedAt: '2026-12-01T00:00:00.000Z',
      catalogRows: [],
      identityRows: [{ id: 'kp-1', piece_id: 'UL-001', edition_number: 0, public_code: CODE,
        registration_status: 'registered', claim_ordinal: 1, lineage_head_hash: null }],
      consentRows: [],
      metadataByArtworkId: new Map(),
      sourceEventsByPiece: new Map(),
      lightsByCode: map,
    });
    const good = build(new Map([[CODE, { name: 'Slow tide', colors: ['#ff8800'], updatedAt: 5 }]]));
    assert.equal(parseCollectorFieldState(good).lights[0].identity[0].light?.name, 'Slow tide');
    assert.equal(parseCollectorFieldState(build(new Map())).lights[0].identity[0].light, undefined);
    const bad = build(new Map([[CODE, { name: 'Slow tide', colors: ['red'], updatedAt: 5 }]]));
    assert.throws(() => parseCollectorFieldState(bad));
  });
});
