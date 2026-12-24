// Passing a piece on is safe (Adrian's ask of 23 December 2026, "find the
// holes"): the seller's old code cannot undo a sale, both people are written
// to when a piece moves, and the keeper of a claimed piece can answer.
// The whole path runs through the real endpoints on every migration.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, afterEach, beforeEach, describe, it, mock } from 'node:test';
import { hashRecoveryCode } from '../functions/api/_lib/keeper.js';
import { LAUNCH_FLAGS } from '../launchFlags.ts';

let person = '';
mock.module('../functions/api/_lib/auth.js', { namedExports: {
  requireUser: async () => ({ userId: person, email: `${person}@example.com`, user: { emailVerified: true } }),
  requireAdmin: async () => new Response('{}', { status: 401 }),
}});
const { onRequest: bind } = await import('../functions/api/keeper/bind.js');
const { onRequest: refuse } = await import('../functions/api/keeper/claim-refusal.js');
const { onRequest: letGo } = await import('../functions/api/keeper/claim-letting-go.js');
const { runClaimSilenceSweep } = await import('../functions/api/_lib/claimSilence.js');
const passing = await import('../functions/api/_lib/caretakerPassing.js');

function d1(database: DatabaseSync) {
  const prepare = (sql: string) => { let values: SQLInputValue[] = []; const statement: any = {
    bind(...next: SQLInputValue[]) { values = next; return statement; },
    async first() { return database.prepare(sql).get(...values) ?? null; },
    async all() { return { results: database.prepare(sql).all(...values) }; },
    async run() { return statement.runSync(); },
    runSync() { const r = database.prepare(sql).run(...values); return { success: true, meta: { changes: Number(r.changes) } }; },
  }; return statement; };
  return { prepare, async batch(statements: any[]) { database.exec('BEGIN IMMEDIATE'); try {
    const results = statements.map((s) => s.runSync()); database.exec('COMMIT'); return results;
  } catch (error) { database.exec('ROLLBACK'); throw error; } } };
}

const migrations = readdirSync(new URL('../migrations/', import.meta.url))
  .filter((name) => /^\d+.*\.sql$/.test(name)).sort()
  .map((name) => readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8')).join('\n');
const code = 'K7QM-9XTR-2PHV-N4WB';
const publicCode = 'AR-7KQ9M2WX';
const artworkId = 'UL-101';

type Mail = { to: string[]; subject: string; html: string };
let mails: Mail[] = [];
let database: DatabaseSync;
let env: any;
const priorFlag = LAUNCH_FLAGS.livingLegacy;
const priorFetch = globalThis.fetch;

beforeEach(async () => {
  LAUNCH_FLAGS.livingLegacy = true;
  mails = [];
  globalThis.fetch = (async (_url: string, init: any) => {
    mails.push(JSON.parse(init.body));
    return new Response('{}', { status: 200 });
  }) as any;
  database = new DatabaseSync(':memory:');
  database.exec(`PRAGMA foreign_keys=ON; ${migrations}`);
  for (const id of ['seller', 'buyer', 'stranger']) {
    database.prepare('INSERT INTO user (id,name,email,emailVerified,createdAt,updatedAt) VALUES (?1,?1,?2,1,1,1)').run(id, `${id}@example.com`);
    database.prepare('INSERT INTO users (auth_user_id,clerk_user_id,email) VALUES (?1,?1,?2)').run(id, `${id}@example.com`);
  }
  database.prepare(`INSERT INTO keeper_pieces (id,piece_id,edition_number,recovery_code_hash,public_code,registered_at)
    VALUES ('kp',?1,1,?2,?3,'2026-07-01T00:00:00.000Z')`).run(artworkId, await hashRecoveryCode(code), publicCode);
  env = { DB: d1(database), RESEND_API_KEY: 'test', CARETAKER_PASSING_SECRET: 's'.repeat(40) };
});
afterEach(() => { database.close(); globalThis.fetch = priorFetch; LAUNCH_FLAGS.livingLegacy = priorFlag; });
after(() => mock.reset());

const post = (handler: any, body: object) => handler({ env, request: new Request('https://example.test/', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
}) });
const typeCode = async (who: string) => { person = who; return post(bind, { publicCode, ownershipCode: code }); };
const keeper = () => (database.prepare("SELECT keeper_user_id FROM keeper_pieces WHERE id='kp'").get() as any).keeper_user_id;
const mailTo = (who: string) => mails.filter((mail) => mail.to[0] === `${who}@example.com`);

async function sellToBuyer() {
  // The seller first registered the piece with its code.
  const boundAt = '2026-08-01T00:00:00.000Z';
  database.exec(`
    UPDATE keeper_pieces SET keeper_user_id='seller', claimed_at='${boundAt}', lineage_event_count=1,
      lineage_head_hash='${'b'.repeat(64)}' WHERE id='kp';
    INSERT INTO artwork_lineage_events
      (id,keeper_piece_id,sequence,event_type,event_at,previous_hash,event_hash,public_payload_json)
    VALUES ('lineage-first','kp',1,'first_bound','${boundAt}',NULL,'${'b'.repeat(64)}','{}');
    INSERT INTO artwork_claim_evidence (id,keeper_piece_id,actor_user_id,verified_email,outcome,created_at)
    VALUES ('evidence-first','kp','seller','seller@example.com','first_bound','${boundAt}');`);
  await passing.createCaretakerPassing(env, {
    senderUserId: 'seller', keeperPieceId: 'kp', recipientEmail: 'buyer@example.com',
    confirmedRecipientEmail: 'buyer@example.com', transferKind: 'sale', idempotencyKey: 'sale-1',
  });
  const token = /passing=([0-9a-f]+)/.exec(mailTo('buyer')[0].html)![1];
  await passing.acceptCaretakerPassing(env, {
    token, userId: 'buyer', accountEmail: 'buyer@example.com', emailVerified: true,
  });
  assert.equal(keeper(), 'buyer');
}

describe('a piece that was passed on stays passed on', () => {
  for (const who of ['seller', 'stranger']) {
    it(`the unchanged code gives the ${who} a request, never the piece`, async () => {
      await sellToBuyer();
      mails = [];
      const response = await typeCode(who);
      assert.equal(response.status, 202);
      assert.equal(keeper(), 'buyer');
      assert.equal(mailTo('buyer').length, 1);
    });
  }

  it('a past keeper cannot use the instant route even over an invitation or an artist transfer', async () => {
    const { hasKeptPieceBefore } = await import('../functions/api/_lib/elevatedOwnershipClaim.js');
    await sellToBuyer();
    assert.equal(await hasKeptPieceBefore(env.DB, 'kp', 'seller'), true);
    assert.equal(await hasKeptPieceBefore(env.DB, 'kp', 'stranger'), false);
  });
});

describe('both people are written to, by the name of the artwork', () => {
  it('names the artwork, never its number, and tells the giver and the receiver', async () => {
    await sellToBuyer();
    assert.equal(mailTo('seller').length, 1);
    assert.equal(mailTo('buyer').length, 2);
    for (const mail of mails) {
      assert.doesNotMatch(mail.subject, /UL-\d/);
      assert.doesNotMatch(mail.html.replace(/href="[^"]*"/g, ''), /UL-\d/);
    }
    assert.match(mailTo('buyer')[1].subject, /is with you now$/);
  });
});

describe('the keeper of a claimed piece answers', () => {
  beforeEach(async () => { await sellToBuyer(); mails = []; await typeCode('stranger'); });

  it('is sent one link that opens the question', () => {
    const [mail] = mailTo('buyer');
    assert.match(mail.subject, /is waiting for your answer$/);
    assert.match(mail.html, new RegExp(`/works/${artworkId}\\?instance=${publicCode}&amp;answer=1"`));
    assert.doesNotMatch(mail.html, /stranger/);
  });

  it('keeps it: nothing moves', async () => {
    person = 'buyer';
    assert.equal((await post(refuse, { publicCode })).status, 200);
    assert.equal(keeper(), 'buyer');
  });

  it('lets it go: it moves once, at once, and both are told', async () => {
    mails = [];
    person = 'buyer';
    const response = await post(letGo, { publicCode });
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal(keeper(), 'stranger');
    assert.match(mailTo('buyer')[0].html, /You let/);
    assert.match(mailTo('stranger')[0].html, /has let/);
    assert.equal((await post(letGo, { publicCode })).status, 403);
    const window = database.prepare('SELECT status FROM claim_silence_windows').get() as any;
    const claim = database.prepare('SELECT status FROM artwork_claim_requests').get() as any;
    assert.equal(window.status, 'superseded');
    assert.equal(claim.status, 'approved');
    assert.deepEqual(database.prepare('PRAGMA foreign_key_check').all(), []);
    // The clock has nothing left to do, and the let-go code opens no shortcut.
    mails = [];
    await runClaimSilenceSweep(env, { now: '2030-01-01T00:00:00.000Z' });
    assert.equal(mails.length, 0);
    assert.equal((await typeCode('buyer')).status, 202);
    assert.equal(keeper(), 'stranger');
  });

  it('only the keeper can let it go, and only while someone is asking', async () => {
    person = 'stranger';
    assert.equal((await post(letGo, { publicCode })).status, 403);
    person = 'buyer';
    await post(refuse, { publicCode });
    assert.equal((await post(letGo, { publicCode })).status, 404);
    assert.equal(keeper(), 'buyer');
  });
});
