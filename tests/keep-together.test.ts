// The people on a piece: family, and one optional second keeper (canon G71).
// Everything runs through the real endpoints on every migration; only
// the session and the mail service are stood in for.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, afterEach, beforeEach, describe, it, mock } from 'node:test';
import { hashRecoveryCode } from '../functions/api/_lib/keeper.js';
import { captureKeepArrival, heldJoin } from '../components/collector/keepIt/arrival.ts';
import { LAUNCH_FLAGS } from '../launchFlags.ts';

let person = '';
mock.module('../functions/api/_lib/auth.js', { namedExports: {
  requireUser: async () => (person
    ? { userId: person, email: `${person}@example.com`, user: { emailVerified: true } }
    : new Response('{}', { status: 401 })),
  normalizeEmail: (value: string) => String(value ?? '').trim().toLowerCase(),
  requireAdmin: async () => new Response('{}', { status: 401 }),
  isSameOrigin: (request: Request) => request.headers.get('origin') === new URL(request.url).origin,
}});
const admin = await import('../functions/api/_lib/admin.js');
mock.module('../functions/api/_lib/admin.js', { namedExports: {
  ...admin, requireRegistryUnlock: async () => ({ userId: 'adrian', email: 'adrian@example.com' }),
}});
const { onRequest: maintenance } = await import('../functions/api/admin/maintenance/[id]/actions.js');
const { onRequest: people } = await import('../functions/api/keeper/people.js');
const { onRequest: join } = await import('../functions/api/keeper/join.js');
const { onRequest: bind } = await import('../functions/api/keeper/bind.js');
const { onRequest: handOver } = await import('../functions/api/keeper/hand-over.js');
const { onRequest: refusal } = await import('../functions/api/keeper/claim-refusal.js');
const { onRequest: lettingGo } = await import('../functions/api/keeper/claim-letting-go.js');
const { onRequest: pieceStatus } = await import('../functions/api/keeper/piece.js');
const { getGardenState, placeGardenAnswer, setGardenAnswerTier } = await import('../functions/api/_lib/collectorGarden.js');
const { runClaimSilenceSweep } = await import('../functions/api/_lib/claimSilence.js');
const { runFireLetterSweep, tellKeeperOfFire } = await import('../functions/api/_lib/fireLetters.js');
const { keeperRemoveWallPost, postToWall, setPieceFire, wallFor } = await import('../functions/api/_lib/pieceWall.js');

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

const files = readdirSync(new URL('../migrations/', import.meta.url)).filter((name) => /^\d+.*\.sql$/.test(name)).sort();
const read = (names: string[]) => names.map((name) => readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8')).join('\n');
const code = 'K7QM-9XTR-2PHV-N4WB';
const publicCode = 'AR-7KQ9M2WX';
const query = `?publicCode=${publicCode}`;
const soon = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const day = (n: number) => soon(n * 1440);

type Mail = { to: string[]; subject: string; html: string };
let mails: Mail[] = [];
let mailWorks = true;
let database: DatabaseSync;
let env: any;
const prior = { ...LAUNCH_FLAGS };
const priorFetch = globalThis.fetch;

/** Maya and Sam have two children, Noa and Ira. */
async function setUp(migrations = files) {
  database = new DatabaseSync(':memory:');
  database.exec(`PRAGMA foreign_keys=ON; ${read(migrations)}`);
  for (const id of ['maya', 'sam', 'noa', 'ira', 'stranger']) {
    database.prepare('INSERT INTO user (id,name,email,emailVerified,createdAt,updatedAt) VALUES (?1,?2,?3,1,1,1)')
      .run(id, id[0].toUpperCase() + id.slice(1), `${id}@example.com`);
    database.prepare('INSERT INTO users (auth_user_id,clerk_user_id,email) VALUES (?1,?1,?2)').run(id, `${id}@example.com`);
  }
  database.prepare(`INSERT INTO keeper_pieces (id,piece_id,edition_number,recovery_code_hash,public_code,registered_at)
    VALUES ('kp','UL-101',1,?1,?2,'2026-07-01T00:00:00.000Z')`).run(await hashRecoveryCode(code), publicCode);
  const at = '2026-08-01T00:00:00.000Z';
  database.exec(`
    UPDATE keeper_pieces SET keeper_user_id='maya', claimed_at='${at}', lineage_event_count=1,
      lineage_head_hash='${'b'.repeat(64)}' WHERE id='kp';
    INSERT INTO artwork_lineage_events
      (id,keeper_piece_id,sequence,event_type,event_at,previous_hash,event_hash,public_payload_json)
    VALUES ('lineage-first','kp',1,'first_bound','${at}',NULL,'${'b'.repeat(64)}','{}');
    INSERT INTO artwork_claim_evidence (id,keeper_piece_id,actor_user_id,verified_email,outcome,created_at)
    VALUES ('evidence-first','kp','maya','maya@example.com','first_bound','${at}');`);
  env = { DB: d1(database), RESEND_API_KEY: 'test', REGISTRY_STEP_UP_SECRET: 's'.repeat(43) };
}
beforeEach(async () => {
  LAUNCH_FLAGS.livingLegacy = true;
  LAUNCH_FLAGS.pieceIsKey = true;
  mails = [];
  mailWorks = true;
  globalThis.fetch = (async (_url: string, init: any) => {
    if (!mailWorks) return new Response('{}', { status: 500 });
    mails.push(JSON.parse(init.body));
    return new Response('{}', { status: 200 });
  }) as any;
  await setUp();
});
afterEach(() => { database.close(); globalThis.fetch = priorFetch; Object.assign(LAUNCH_FLAGS, prior); });
after(() => mock.reset());

let visitor = 0;
const send = async (who: string, handler: any, body?: object, { method = 'POST', origin = 'https://example.test', query = '' } = {}) => {
  person = who;
  const response: Response = await handler({ env, request: new Request(`https://example.test/${query}`, {
    method,
    headers: { 'content-type': 'application/json', origin, 'cf-connecting-ip': `visitor-${visitor += 1}` },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }) });
  return { status: response.status, body: await response.json().catch(() => null) as any };
};
const mailTo = (who: string) => mails.filter((mail) => mail.to[0] === `${who}@example.com`);
const tokenIn = (mail: Mail) => /\/keep#join=([0-9a-f]{64})/.exec(mail.html)![1];
const ask = (who: string, role = 'family', by = 'maya') => send(by, people, { publicCode, action: 'invite', email: `${who}@example.com`, role });
const list = async (who = 'maya') => (await send(who, people, undefined, { method: 'GET', query })).body;
const keeper = () => (database.prepare("SELECT keeper_user_id FROM keeper_pieces WHERE id='kp'").get() as any).keeper_user_id;
const status = async (who: string) => (await send(who, pieceStatus, undefined, { method: 'GET', query })).body;
const scan = (who: string) => send(who, bind, { publicCode, ownershipCode: code });
const open = () => ({ ...database.prepare(`SELECT
  (SELECT COUNT(*) FROM artwork_claim_requests WHERE status = 'pending') AS requests,
  (SELECT COUNT(*) FROM claim_silence_windows WHERE status IN ('open', 'reminded')) AS windows`).get() });
const adrianMovesItTo = async (who: string) => {
  const response: Response = await maintenance({ env, params: { id: 'kp' }, request: new Request('https://example.test/', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      action: 'transfer_steward', targetEmail: `${who}@example.com`, transferKind: 'gift', reason: 'Settled by hand.',
      idempotencyKey: 'by-hand', expectedStewardVersion: (database.prepare("SELECT steward_version AS v FROM keeper_pieces WHERE id='kp'").get() as any).v,
    }) }) });
  return { status: response.status, body: await response.json() as any };
};
async function joins(who: string, role = 'family') {
  assert.equal((await ask(who, role)).status, 201);
  assert.equal((await send(who, join, { token: tokenIn(mailTo(who).at(-1)!), answer: true })).status, 200);
}

describe('while the switch is off, or before the migration, nothing changes', () => {
  it('neither door answers', async () => {
    LAUNCH_FLAGS.pieceIsKey = false;
    for (const handler of [people, join]) assert.equal((await send('maya', handler, {})).status, 404);
  });

  it('without migration 071 the piece, its fire and a claim still work', async () => {
    database.close();
    await setUp(files.filter((name) => name < '071'));
    assert.equal((await list()).ok, false);
    assert.equal((await status('maya')).byYou, true);
    assert.equal((await wallFor(env, publicCode)).second, null);
    assert.equal((await scan('stranger')).status, 202);
    assert.equal(mailTo('maya').length, 1);
    assert.deepEqual(await runFireLetterSweep(env), { sent: 0 });
  });

  it('migration 071 can be run twice', () => { database.exec(read(['071_piece_people.sql'])); });
});

describe('an invitation', () => {
  it('is a real letter to an address with no account, and its link says who asks', async () => {
    database.exec("DELETE FROM users WHERE auth_user_id='noa'; DELETE FROM user WHERE id='noa'");
    const made = await ask('noa');
    assert.equal(made.status, 201);
    assert.equal(made.body.invitation.token, undefined);
    const [letter] = mailTo('noa');
    assert.match(letter.html, /Maya keeps/);
    assert.doesNotMatch(letter.html, /maya@example|UL-101|\u2014/);
    const seen = await send('', join, { token: tokenIn(letter) });
    assert.deepEqual([seen.body.role, seen.body.from, seen.body.email, seen.body.publicCode], ['family', 'Maya', 'noa@example.com', publicCode]);
    assert.equal((database.prepare('SELECT accepted_at FROM piece_invitations').get() as any).accepted_at, null);
    assert.equal((await send('', join, { token: tokenIn(letter), answer: true })).status, 401);
    assert.doesNotMatch(JSON.stringify(database.prepare('SELECT * FROM piece_invitations').all()), new RegExp(tokenIn(letter)));
  });

  it('opens for that address alone, once, and shows on the main keeper’s list', async () => {
    await ask('noa');
    const token = tokenIn(mailTo('noa')[0]);
    assert.equal((await list()).invitations[0].email, 'noa@example.com');
    assert.equal((await send('stranger', join, { token, answer: true })).body.error, 'other_email');
    assert.equal((await send('noa', join, { token, answer: true })).body.done, true);
    assert.equal((await send('noa', join, { token, answer: true })).status, 404);
    const now = await list();
    assert.deepEqual(now.invitations, []);
    assert.deepEqual(now.people.map((one: any) => [one.name, one.role]), [['Noa', 'family']]);
    assert.equal((await status('noa')).contributor, true);
    assert.equal((await status('noa')).second, undefined);
  });

  it('only the main keeper sends one, and never to themselves, to nobody, or without end', async () => {
    assert.equal((await ask('noa', 'family', 'stranger')).status, 403);
    assert.equal((await ask('maya')).body.error, 'own_email');
    assert.equal((await send('maya', people, { publicCode, action: 'invite', email: 'noa', role: 'family' })).body.error, 'invalid_email');
    assert.equal((await ask('noa', 'heir')).body.error, 'invalid_role');
    for (let n = 0; n < 10; n += 1) assert.equal((await ask(`friend${n}`)).status, 201);
    assert.equal((await ask('noa')).status, 429);
  });

  it('says so when it did not go out, and leaves nothing behind', async () => {
    mailWorks = false;
    assert.equal((await ask('noa')).body.error, 'not_sent');
    assert.deepEqual((await list()).invitations, []);
  });

  it('sent again, taken back or too old, the letter before it no longer opens', async () => {
    await ask('noa');
    await ask('noa');
    const [first, second] = mailTo('noa').map(tokenIn);
    assert.equal((await send('noa', join, { token: first })).status, 404);
    assert.equal((await send('noa', join, { token: second })).status, 200);
    const [{ id }] = (await list()).invitations;
    assert.equal((await send('maya', people, { publicCode, action: 'take-off', id })).status, 200);
    assert.equal((await send('noa', join, { token: second })).status, 404);
    await ask('noa');
    database.exec("UPDATE piece_invitations SET created_at='2026-01-01T00:00:00.000Z', expires_at='2026-02-01T00:00:00.000Z' WHERE taken_back_at IS NULL");
    assert.equal((await send('noa', join, { token: tokenIn(mailTo('noa').at(-1)!) })).status, 404);
  });

  it('refuses another site and a made-up link', async () => {
    assert.equal((await send('noa', join, { token: 'a'.repeat(64) }, { origin: 'https://elsewhere.test' })).status, 403);
    assert.equal((await send('noa', join, { token: "' OR 1=1" })).status, 404);
  });
});

describe('a second keeper', () => {
  it('is one person at most', async () => {
    await ask('sam', 'second');
    const first = tokenIn(mailTo('sam')[0]);
    await ask('noa', 'second');
    assert.equal((await send('sam', join, { token: first })).status, 404, 'asking someone else takes the first letter back');
    await send('noa', join, { token: tokenIn(mailTo('noa')[0]), answer: true });
    assert.equal((await ask('sam', 'second')).body.error, 'second_exists');
    assert.equal((await ask('noa', 'family')).body.error, 'already_on_it');
  });

  it('can be someone who is already on the piece as family', async () => {
    await joins('sam');
    assert.equal((await ask('sam')).body.error, 'already_on_it');
    await joins('sam', 'second');
    assert.deepEqual((await list()).people.map((one: any) => [one.name, one.role]), [['Sam', 'second']]);
  });

  it('sees the piece as its keeper does, and says where it lives', async () => {
    await joins('sam', 'second');
    const seen = await status('sam');
    assert.deepEqual([seen.byYou, seen.second, seen.keeperPieceId], [false, true, 'kp']);
    assert.equal(seen.stewardHistory, undefined);
    assert.equal((await send('sam', pieceStatus, { publicCode, currentDisplayLocation: 'Lisbon' }, { method: 'PUT' })).status, 200);
    assert.equal((await status('maya')).currentDisplayLocation, 'Lisbon');
    // Writing down a city used to take everyone off the piece (migration 071).
    assert.equal((await list()).people.length, 1);
    assert.deepEqual((await send('sam', pieceStatus, undefined, { method: 'GET', query: '?work=UL-101' })).body.mine, [publicCode]);
    // Back on their account a year later, both keepers find the piece; nobody else does.
    const mine = async (who: string) => (await send(who, pieceStatus, undefined, { method: 'GET', query: '?mine=1' })).body.pieces;
    assert.deepEqual(await mine('sam'), [{ artworkId: 'UL-101', publicCode }]);
    assert.deepEqual(await mine('maya'), [{ artworkId: 'UL-101', publicCode }]);
    assert.deepEqual(await mine('noa'), []);
    await joins('noa');
    assert.equal((await send('noa', pieceStatus, { publicCode, currentDisplayLocation: 'Rome' }, { method: 'PUT' })).status, 403);
  });

  it('tends the garden, but neither lets the other’s words shine', async () => {
    await joins('sam', 'second');
    const place = (userId: string, tier: string) => placeGardenAnswer(env, {
      userId, keeperPieceId: 'kp', questionKey: 'own', ownQuestion: 'What do you see?', body: `from ${userId}`, tier,
      idempotencyKey: `answer-${userId}-${tier}`, now: soon(1),
    });
    await place('maya', 'keep');
    await place('maya', 'seal');
    await place('sam', 'keep');
    const seen = await getGardenState(env, { userId: 'sam', keeperPieceId: 'kp' });
    assert.deepEqual(seen.answers.map((answer: any) => [answer.body, answer.tier]), [['from maya', 'keep'], ['from sam', 'keep']]);
    const maya = seen.answers.find((answer: any) => !answer.yours)!;
    await assert.rejects(setGardenAnswerTier(env, { userId: 'sam', answerId: maya.id, tier: 'shine', now: soon(2) }), /forbidden_tier_transition/);
    const sam = seen.answers.find((answer: any) => answer.yours)!;
    await assert.rejects(setGardenAnswerTier(env, { userId: 'maya', answerId: sam.id, tier: 'shine', now: soon(2) }), /forbidden_tier_transition/);
  });

  it('looks after its fire, and each hears what the other or a guest leaves', async () => {
    await joins('sam', 'second');
    await setPieceFire(env, { userId: 'sam', key: publicCode, open: true });
    assert.equal((await wallFor(env, publicCode)).open, true);
    mails = [];
    const words = (userId: string, body: string, now: string) => postToWall(env, { userId, emailVerified: true, artworkId: publicCode, body, now });
    await words('stranger', 'A quiet evening beside it.', soon(1));
    await tellKeeperOfFire(env, { publicCode, by: 'stranger', now: soon(2) });
    assert.deepEqual([mailTo('maya').length, mailTo('sam').length], [1, 1]);
    await words('sam', 'We lit it together.', soon(3));
    await tellKeeperOfFire(env, { publicCode, by: 'sam', now: day(2) });
    assert.deepEqual([mailTo('maya').length, mailTo('sam').length], [2, 1]);
    const stopped = database.prepare("SELECT COUNT(*) AS n FROM fire_letters WHERE user_id='sam'").get() as any;
    assert.equal(stopped.n, 1, 'each has their own way to stop the letters');
    const post = database.prepare("SELECT id FROM piece_wall_posts WHERE author_user_id='stranger'").get() as any;
    await keeperRemoveWallPost(env, { userId: 'sam', key: publicCode, postId: post.id, abuse: 'spam' });
  });

  it('is found by the timed run too', async () => {
    await joins('sam', 'second');
    await setPieceFire(env, { userId: 'maya', key: publicCode, open: true });
    await tellKeeperOfFire(env, { publicCode, by: 'stranger', now: soon(1) });
    mails = [];
    await postToWall(env, { userId: 'maya', emailVerified: true, artworkId: publicCode, body: 'For you.', now: soon(2) });
    await runFireLetterSweep(env, { now: day(2) });
    assert.deepEqual([mailTo('maya').length, mailTo('sam').length], [0, 1]);
  });

  it('never passes the piece on, adds or takes off anyone, or sees who is on it', async () => {
    await joins('sam', 'second');
    await joins('noa');
    const [, noa] = (await list()).people;
    assert.equal((await send('sam', handOver, { publicCode })).status, 403);
    assert.equal((await ask('ira', 'family', 'sam')).status, 403);
    assert.equal((await send('sam', people, { publicCode, action: 'take-off', id: noa.id })).status, 403);
    assert.equal((await list('sam')).error, 'not_keeper');
    await scan('stranger');
    assert.equal((await send('sam', lettingGo, { publicCode })).status, 403);
    assert.equal(keeper(), 'maya');
  });

  it('hears when someone asks for the piece, and their no ends it', async () => {
    await joins('sam', 'second');
    mails = [];
    await scan('stranger');
    assert.deepEqual([mailTo('maya').length, mailTo('sam').length], [1, 1]);
    assert.doesNotMatch(mailTo('sam')[0].html, /stranger/);
    assert.ok((await status('sam')).pendingClaim);
    assert.equal((database.prepare('SELECT COUNT(*) AS n FROM claim_silence_seen').get() as any).n, 0, 'their looking is not the main keeper’s');
    assert.equal((await send('sam', refusal, { publicCode })).status, 200);
    assert.match(mailTo('stranger')[0].subject, /stays with its keeper/);
    assert.equal(keeper(), 'maya');
  });
});

describe('when things change', () => {
  it('a couple parts: the piece stays with the main keeper, and the other keeps their own words', async () => {
    await joins('sam', 'second');
    await placeGardenAnswer(env, { userId: 'sam', keeperPieceId: 'kp', questionKey: 'own', ownQuestion: 'Q', body: 'mine', tier: 'keep', idempotencyKey: 'answer-sam', now: soon(1) });
    const [sam] = (await list()).people;
    assert.equal((await send('maya', people, { publicCode, action: 'take-off', id: sam.id })).status, 200);
    assert.deepEqual((await list()).people, []);
    const seen = await status('sam');
    assert.deepEqual([seen.byYou, seen.second, seen.contributor, seen.keeperPieceId], [false, undefined, false, 'kp']);
    assert.equal((await getGardenState(env, { userId: 'sam', keeperPieceId: 'kp' })).answers[0].body, 'mine');
    mails = [];
    await scan('stranger');
    assert.equal(mailTo('sam').length, 0);
    assert.equal((await send('sam', refusal, { publicCode })).status, 403);
    assert.equal((await wallFor(env, publicCode)).second, null);
  });

  it('someone taken off can be asked on again', async () => {
    await joins('sam', 'second');
    const [sam] = (await list()).people;
    await send('maya', people, { publicCode, action: 'take-off', id: sam.id });
    await new Promise((done) => setTimeout(done, 2));
    await joins('sam');
    assert.deepEqual((await list()).people.map((one: any) => one.role), ['family']);
  });

  it('the second keeper steps back by themselves', async () => {
    await joins('sam', 'second');
    assert.equal((await send('sam', people, { publicCode, action: 'step-back' })).status, 200);
    assert.equal((await status('sam')).second, undefined);
    assert.equal((await send('stranger', people, { publicCode, action: 'step-back' })).status, 404);
    assert.equal(keeper(), 'maya');
  });

  it('is handed to a child already on it, in person, and everyone else’s place ends with it', async () => {
    await joins('sam', 'second');
    await joins('noa');
    mails = [];
    assert.equal((await send('maya', handOver, { publicCode })).status, 200);
    assert.equal((await scan('noa')).status, 200);
    assert.equal(keeper(), 'noa');
    assert.match(mailTo('sam')[0].subject, /has a new keeper/);
    assert.equal((await status('sam')).second, undefined);
    assert.deepEqual((await list('noa')).people, []);
  });

  it('the main keeper dies: their partner scans it, is asked nothing of themselves, and it passes once nobody has answered', async () => {
    await joins('sam', 'second');
    mails = [];
    assert.equal((await scan('sam')).status, 202);
    assert.equal(mailTo('sam').length, 0);
    assert.equal(mailTo('maya').length, 1);
    assert.equal((await status('sam')).pendingClaim, undefined);
    assert.equal((await send('sam', refusal, { publicCode })).status, 404, 'they cannot answer their own question');
    for (const n of [7.1, 21.1, 28.1, 31, 53]) await runClaimSilenceSweep(env, { now: day(n) });
    assert.equal(keeper(), 'maya');
    await runClaimSilenceSweep(env, { now: day(62) });
    assert.equal(keeper(), 'sam');
    assert.equal((await status('sam')).byYou, true);
  });

  it('silence passes it to the first who asked: the other is told, and can ask the new keeper', async () => {
    await scan('noa');
    await scan('ira');
    for (const n of [7.1, 21.1, 28.1, 31, 53]) await runClaimSilenceSweep(env, { now: day(n) });
    mails = [];
    await runClaimSilenceSweep(env, { now: day(62) });
    const [kept, other] = keeper() === 'noa' ? ['noa', 'ira'] : ['ira', 'noa'];
    assert.equal(keeper(), kept);
    assert.deepEqual(open(), { requests: 0, windows: 0 });
    assert.equal(mailTo(other).length, 1);
    assert.match(mailTo(other)[0].html, /passed to someone else/);
    assert.doesNotMatch(mailTo(other)[0].html, new RegExp(kept, 'i'));
    mails = [];
    await runClaimSilenceSweep(env, { now: day(63) });
    assert.equal(mails.length, 0, 'told once');
    assert.equal((await scan(other)).status, 202);
    assert.equal(mailTo(kept).length, 1);
  });

  it('handed over in person: whoever else was asking is told', async () => {
    await scan('stranger');
    await send('maya', handOver, { publicCode });
    mails = [];
    assert.equal((await scan('noa')).status, 200);
    assert.deepEqual(open(), { requests: 0, windows: 0 });
    assert.equal(mailTo('stranger').length, 1);
    assert.equal(mailTo('noa').length, 1);
  });

  it('the main keeper looking begins the thirty days again for everyone who is asking', async () => {
    await scan('noa');
    await scan('ira');
    assert.ok((await status('maya')).pendingClaim);
    assert.equal((database.prepare('SELECT COUNT(*) AS n FROM claim_silence_seen').get() as any).n, 2);
  });

  it('a yes whose letter did not go out is written again by the timed run, and only then', async () => {
    await scan('noa');
    await scan('ira');
    await send('maya', handOver, { publicCode });
    mailWorks = false;
    assert.equal((await scan('noa')).status, 200);
    mailWorks = true;
    mails = [];
    await runClaimSilenceSweep(env, { now: day(1) });
    assert.match(mailTo('noa')[0].html, /has let/);
    assert.match(mailTo('maya')[0].html, /You let/);
    assert.equal(mails.length, 2);
    await runClaimSilenceSweep(env, { now: day(2) });
    assert.equal(mails.length, 2);
  });

  it('Adrian moves it: requests end, and everyone it touches hears', async () => {
    await joins('sam', 'second');
    await scan('ira');
    await scan('stranger');
    mails = [];
    const moved = await adrianMovesItTo('ira');
    assert.equal(moved.status, 200, JSON.stringify(moved.body));
    assert.equal(keeper(), 'ira');
    assert.deepEqual(open(), { requests: 0, windows: 0 });
    for (const who of ['maya', 'sam', 'ira', 'stranger']) assert.equal(mailTo(who).length, 1, who);
    assert.match(mailTo('ira')[0].subject, /is with you now/);
    assert.equal((database.prepare("SELECT status FROM artwork_claim_requests WHERE requester_user_id='ira'").get() as any).status, 'approved');
    mails = [];
    await runClaimSilenceSweep(env, { now: day(40) });
    assert.equal(mails.length, 0, 'no days are carried over to the new keeper');
  });

  it('a letter still waiting ends when the piece passes on', async () => {
    await ask('ira');
    await send('maya', handOver, { publicCode });
    await scan('noa');
    assert.equal((await send('ira', join, { token: tokenIn(mailTo('ira')[0]) })).status, 404);
  });

  it('someone already asking for the piece answers that first', async () => {
    await scan('sam');
    await ask('sam', 'second');
    assert.equal((await send('sam', join, { token: tokenIn(mailTo('sam').at(-1)!), answer: true })).body.error, 'asking_for_it');
  });
});

it('the link’s secret is taken off the address bar and held', () => {
  let shown = '';
  const token = 'c'.repeat(64);
  const history = { state: null, replaceState: (_s: unknown, _t: string, to?: any) => { shown = to; } };
  assert.equal(captureKeepArrival({ pathname: '/keep', search: '', hash: `#join=${token}` }, history), true);
  assert.equal(shown, '/keep');
  assert.equal(heldJoin(), token);
});
