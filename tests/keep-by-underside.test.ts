// Keeping a piece by its underside, and the backup email that protects it
// (canon G72, G73). Everything runs through the real endpoints on every
// migration; only the session and the mail service are stood in for.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, afterEach, beforeEach, describe, it, mock } from 'node:test';
import { hashRecoveryCode } from '../functions/api/_lib/keeper.js';
import { captureKeepArrival, heldAnswer, takeUnderside } from '../components/collector/keepIt/arrival.ts';
import { LAUNCH_FLAGS } from '../launchFlags.ts';
import { undersidePlateUrl } from '../utils/artworkPlate.ts';

let person = '';
mock.module('../functions/api/_lib/auth.js', { namedExports: {
  requireUser: async () => ({ userId: person, email: `${person}@example.com`, user: { emailVerified: true } }),
  normalizeEmail: (value: string) => String(value ?? '').trim().toLowerCase(),
  requireAdmin: async () => new Response('{}', { status: 401 }),
  isSameOrigin: (request: Request) => request.headers.get('origin') === new URL(request.url).origin,
}});
const { onRequest: bind } = await import('../functions/api/keeper/bind.js');
const { onRequest: underside } = await import('../functions/api/keeper/underside.js');
const { onRequest: message } = await import('../functions/api/keeper/message.js');
const { onRequest: backup } = await import('../functions/api/keeper/backup-email.js');
const { onRequest: answer } = await import('../functions/api/keeper/backup-answer.js');
const { onRequest: handOver } = await import('../functions/api/keeper/hand-over.js');
const { onRequest: refusal } = await import('../functions/api/keeper/claim-refusal.js');
const { onRequest: pieceStatus } = await import('../functions/api/keeper/piece.js');
const { onRequest: passing } = await import('../functions/api/keeper/passing.js');
const { runClaimSilenceSweep } = await import('../functions/api/_lib/claimSilence.js');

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
const home = 'maya.home@example.com';
const studio = 'hello@adrianrasmussen.com';

type Mail = { to: string[]; subject: string; html: string };
let mails: Mail[] = [];
let mailWorks = true;
let database: DatabaseSync;
let env: any;
const prior = { ...LAUNCH_FLAGS };
const priorFetch = globalThis.fetch;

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
  database = new DatabaseSync(':memory:');
  database.exec(`PRAGMA foreign_keys=ON; ${migrations}`);
  for (const id of ['maya', 'stranger']) {
    database.prepare('INSERT INTO user (id,name,email,emailVerified,createdAt,updatedAt) VALUES (?1,?1,?2,1,1,1)').run(id, `${id}@example.com`);
    database.prepare('INSERT INTO users (auth_user_id,clerk_user_id,email) VALUES (?1,?1,?2)').run(id, `${id}@example.com`);
  }
  database.prepare(`INSERT INTO keeper_pieces (id,piece_id,edition_number,recovery_code_hash,public_code,registered_at)
    VALUES ('kp','UL-101',1,?1,?2,'2026-07-01T00:00:00.000Z')`).run(await hashRecoveryCode(code), publicCode);
  env = { DB: d1(database), RESEND_API_KEY: 'test' };
});
afterEach(() => { database.close(); globalThis.fetch = priorFetch; Object.assign(LAUNCH_FLAGS, prior); });
after(() => mock.reset());

let visitor = 0;
const send = async (handler: any, body?: object, { method = 'POST', origin = 'https://example.test', query = '' } = {}) => {
  const response: Response = await handler({ env, request: new Request(`https://example.test/${query}`, {
    method,
    headers: { 'content-type': 'application/json', origin, 'cf-connecting-ip': `visitor-${visitor += 1}` },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }) });
  return { status: response.status, body: await response.json() as any };
};
const mailTo = (address: string) => mails.filter((mail) => mail.to[0] === address);
const tokenIn = (mail: Mail) => /#answer=([0-9a-f]{64})/.exec(mail.html)![1];
const keeper = () => (database.prepare("SELECT keeper_user_id FROM keeper_pieces WHERE id='kp'").get() as any).keeper_user_id;

/** Maya keeps the piece already, as if it had been registered in August. */
function mayaKeepsIt() {
  const at = '2026-08-01T00:00:00.000Z';
  database.exec(`
    UPDATE keeper_pieces SET keeper_user_id='maya', claimed_at='${at}', lineage_event_count=1,
      lineage_head_hash='${'b'.repeat(64)}' WHERE id='kp';
    INSERT INTO artwork_lineage_events
      (id,keeper_piece_id,sequence,event_type,event_at,previous_hash,event_hash,public_payload_json)
    VALUES ('lineage-first','kp',1,'first_bound','${at}',NULL,'${'b'.repeat(64)}','{}');
    INSERT INTO artwork_claim_evidence (id,keeper_piece_id,actor_user_id,verified_email,outcome,created_at)
    VALUES ('evidence-first','kp','maya','maya@example.com','first_bound','${at}');`);
}
async function mayaAddsBackup({ confirm = true } = {}) {
  person = 'maya';
  assert.equal((await send(backup, { email: home }, { method: 'PUT' })).status, 200);
  if (confirm) assert.equal((await send(answer, { token: tokenIn(mailTo(home)[0]), answer: true })).status, 200);
}
async function strangerAsks() {
  mails = [];
  person = 'stranger';
  assert.equal((await send(bind, { publicCode, ownershipCode: code })).status, 202);
}

it('the launch switch is never on without the piece being the key', () => {
  // `prior` is what launchFlags.ts ships with, before any test touches it. On
  // its own, livingLegacy lets the code take an invited piece unasked.
  assert.ok(!prior.livingLegacy || prior.pieceIsKey, 'turn pieceIsKey on together with livingLegacy');
});

it('a piece that came by invitation is asked about, and with livingLegacy alone it would not be', async () => {
  const { currentNonCodeCustodyProof } = await import('../functions/api/_lib/elevatedOwnershipClaim.js');
  mayaKeepsIt();
  const at = '2026-08-01T00:00:00.000Z';
  const byInvitation = { prepare: (sql: string) => /AS proof_kind/.test(sql)
    ? { bind: () => ({ first: async () => ({ proof_kind: 'invitation' }) }) } : d1(database).prepare(sql) };
  assert.equal(await currentNonCodeCustodyProof(byInvitation, { id: 'kp', keeper_user_id: 'maya', claimed_at: at }), 'invitation');
  const real = env.DB;
  env.DB = { ...byInvitation, batch: real.batch };
  person = 'stranger';
  assert.equal((await send(bind, { publicCode, ownershipCode: code })).status, 202);
  assert.equal(keeper(), 'maya');
  LAUNCH_FLAGS.pieceIsKey = false;
  assert.equal((await send(bind, { publicCode, ownershipCode: code })).status, 200);
  assert.equal(keeper(), 'stranger');
});

describe('while either switch is off nothing answers', () => {
  for (const flag of ['livingLegacy', 'pieceIsKey'] as const) {
    it(`${flag} off`, async () => {
      LAUNCH_FLAGS[flag] = false;
      for (const handler of [underside, backup, answer, handOver]) assert.equal((await send(handler, {})).status, 404);
    });
  }
});

describe('the scanned underside', () => {
  it('says whether the code is true and the piece is kept, and binds nobody', async () => {
    assert.deepEqual((await send(underside, { publicCode, ownershipCode: code })).body, { ok: true, kept: false, handed: false });
    assert.equal(keeper(), null);
    mayaKeepsIt();
    assert.equal((await send(underside, { publicCode, ownershipCode: code })).body.kept, true);
  });

  it('records a wrong code, and refuses another site', async () => {
    assert.equal((await send(underside, { publicCode, ownershipCode: 'AAAA-AAAA-AAAA-AAAA' })).status, 403);
    assert.equal((database.prepare("SELECT COUNT(*) AS n FROM ownership_code_audit WHERE action='bind_mismatch'").get() as any).n, 1);
    assert.equal((await send(underside, { publicCode, ownershipCode: code }, { origin: 'https://elsewhere.test' })).status, 403);
  });

  it('seals a giver’s wishes for the first keeper alone, and takes no more once it is kept', async () => {
    const words = { publicCode, ownershipCode: code, words: 'May it keep you\nwarm.' };
    assert.equal((await send(underside, { ...words, ownershipCode: 'AAAA-AAAA-AAAA-AAAA' })).status, 403);
    assert.equal((await send(underside, words)).body.sealed, true);
    mayaKeepsIt();
    assert.equal((await send(underside, words)).status, 409);
    const query = `?publicCode=${publicCode}`;
    person = 'maya';
    assert.equal((await send(message, undefined, { method: 'GET', query })).body.wishes.body, 'May it keep you warm.');
    person = 'stranger';
    assert.equal((await send(message, undefined, { method: 'GET', query })).status, 404);
  });
});

describe('the backup email', () => {
  it('protects nothing until its own inbox says yes, and looking is not a yes', async () => {
    mayaKeepsIt();
    await mayaAddsBackup({ confirm: false });
    const token = tokenIn(mailTo(home)[0]);
    assert.equal((await send(answer, { token })).body.purpose, 'confirm');
    assert.equal((await send(backup, undefined, { method: 'GET' })).body.backup.confirmed, false);
    await strangerAsks();
    assert.equal(mailTo(home).length, 0);
    assert.equal(mailTo('maya@example.com').length, 1);
  });

  it('refuses the main email, a broken one, and a flood of letters', async () => {
    person = 'maya';
    assert.equal((await send(backup, { email: 'MAYA@example.com' }, { method: 'PUT' })).body.error, 'same_as_main');
    assert.equal((await send(backup, { email: 'maya' }, { method: 'PUT' })).body.error, 'invalid_email');
    for (let i = 0; i < 5; i += 1) await send(backup, { email: `other${i}@example.com` }, { method: 'PUT' });
    assert.equal((await send(backup, { email: 'other6@example.com' }, { method: 'PUT' })).status, 429);
  });

  it('says so when its letter did not go out', async () => {
    person = 'maya';
    mailWorks = false;
    assert.equal((await send(backup, { email: home }, { method: 'PUT' })).body.backup.sent, false);
  });

  it('tells the old address when it is replaced, and the old links stop', async () => {
    mayaKeepsIt();
    await mayaAddsBackup();
    await strangerAsks();
    const refusal = tokenIn(mailTo(home)[0]);
    person = 'maya';
    await send(backup, { email: 'new@example.com' }, { method: 'PUT' });
    assert.match(mailTo(home).at(-1)!.subject, /no longer a backup/);
    assert.equal((await send(answer, { token: refusal, answer: true })).status, 404);
  });
});

describe('someone else has the code', () => {
  beforeEach(async () => { mayaKeepsIt(); await mayaAddsBackup(); await strangerAsks(); });

  it('writes to both inboxes, by the artwork’s name, and never says who asked', () => {
    assert.equal(mailTo('maya@example.com').length, 1);
    assert.equal(mailTo(home).length, 1);
    assert.equal(keeper(), 'maya');
    for (const mail of mails) assert.doesNotMatch(mail.html.replace(/href="[^"]*"/g, ''), /stranger|UL-\d/);
  });

  it('one tap from the backup inbox ends it, once, with nobody signed in', async () => {
    const token = tokenIn(mailTo(home)[0]);
    person = 'nobody';
    assert.equal((await send(answer, { token })).body.purpose, 'refuse');
    assert.equal((database.prepare('SELECT status FROM claim_silence_windows').get() as any).status, 'open');
    assert.equal((await send(answer, { token, answer: true })).body.done, true);
    assert.equal((database.prepare('SELECT status FROM claim_silence_windows').get() as any).status, 'refused');
    assert.equal((await send(answer, { token, answer: true })).status, 404);
    assert.equal(keeper(), 'maya');
  });

  it('is written to again with each reminder, and when the piece does pass', async () => {
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
    for (const n of [7.1, 21.1, 28.1]) await runClaimSilenceSweep(env, { now: day(n) });
    assert.equal(mailTo(home).length, 4);
    for (const n of [31, 53, 62]) await runClaimSilenceSweep(env, { now: day(n) });
    assert.equal(keeper(), 'stranger');
    assert.match(mailTo(home).at(-1)!.subject, /has a new keeper/);
  });

  it('a made-up link opens nothing', async () => {
    assert.equal((await send(answer, { token: '0'.repeat(64), answer: true })).status, 404);
    assert.equal((await send(answer, { token: "' OR 1=1" })).status, 404);
  });
});

describe('a keeper who lost their main email', () => {
  it('comes back in through the backup, and whoever was signed in is out', async () => {
    mayaKeepsIt();
    await mayaAddsBackup();
    mails = [];
    database.exec("INSERT INTO session (id,userId,token,expiresAt,createdAt,updatedAt) VALUES ('s','maya','t',9e15,1,1)");
    assert.deepEqual((await send(answer, { email: 'unknown@example.com' })).body, { ok: true });
    assert.equal(mails.length, 0);
    assert.deepEqual((await send(answer, { email: home })).body, { ok: true });
    assert.equal((await send(answer, { token: tokenIn(mailTo(home)[0]), answer: true })).body.done, true);
    assert.equal((database.prepare("SELECT email FROM user WHERE id='maya'").get() as any).email, home);
    assert.equal((database.prepare('SELECT COUNT(*) AS n FROM session').get() as any).n, 0);
    assert.equal(mailTo('maya@example.com').length, 1);
    assert.equal(keeper(), 'maya');
  });

  it('never takes over someone else’s account', async () => {
    await mayaAddsBackup();
    database.prepare("UPDATE user SET email=?1 WHERE id='stranger'").run(home);
    mails = [];
    await send(answer, { email: home });
    assert.equal((await send(answer, { token: tokenIn(mailTo(home)[0]), answer: true })).status, 409);
  });
});

describe('what arrives after the #', () => {
  it('is taken off the address bar, held for its own piece, and handed over once', () => {
    const url = new URL(undersidePlateUrl(publicCode, code));
    assert.equal(url.pathname, `/qr/${publicCode}`);
    let shown = '';
    const history = { state: null, replaceState: (_s: unknown, _t: string, to?: any) => { shown = to; } };
    const at = { pathname: '/works/UL-101', search: `?instance=${publicCode}&ref=qr`, hash: url.hash };
    assert.equal(captureKeepArrival(at, history), true);
    assert.equal(shown, `/works/UL-101?instance=${publicCode}&ref=qr`);
    assert.equal(takeUnderside('AR-AAAAAAAA'), null);
    assert.equal(takeUnderside(publicCode), code.replace(/-/g, ''));
    assert.equal(takeUnderside(publicCode), null);
    assert.equal(captureKeepArrival({ ...at, hash: '#story' }, history), false);
    captureKeepArrival({ pathname: '/keep', search: '', hash: `#answer=${'a'.repeat(64)}` }, history);
    assert.equal(heldAnswer(), 'a'.repeat(64));
  });
});

describe('passing it on (canon G74)', () => {
  const scan = () => send(bind, { publicCode, ownershipCode: code });
  const together = async () => { person = 'maya'; return send(handOver, { publicCode }); };
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
  const events = () => (database.prepare("SELECT COUNT(*) AS n FROM registry_maintenance_events WHERE event_type='claim_refusal_review'").get() as any).n;

  it('together: the keeper says yes first, and the next scan makes it theirs at once', async () => {
    mayaKeepsIt();
    assert.equal((await together()).status, 200);
    assert.deepEqual((await send(underside, { publicCode, ownershipCode: code })).body, { ok: true, kept: true, handed: true });
    person = 'stranger';
    mails = [];
    assert.equal((await scan()).status, 200);
    assert.equal(keeper(), 'stranger');
    assert.equal(mails.some((mail) => /waiting for your answer/.test(mail.subject)), false);
    assert.equal(mailTo('maya@example.com').length, 1);
    assert.equal((database.prepare('SELECT COUNT(*) AS n FROM piece_hand_overs').get() as any).n, 0);
    // Used up once: the one who gave it away has to ask like anyone else.
    person = 'maya';
    assert.equal((await scan()).status, 202);
    assert.equal(keeper(), 'stranger');
  });

  it('only its keeper can begin it, and stopping or half an hour ends it', async () => {
    mayaKeepsIt();
    person = 'stranger';
    assert.equal((await send(handOver, { publicCode })).status, 403);
    await together();
    await send(handOver, { publicCode }, { method: 'DELETE' });
    person = 'stranger';
    assert.equal((await scan()).status, 202);
    await together();
    database.exec("UPDATE piece_hand_overs SET opened_at='2026-08-01T00:00:00.000Z', closes_at='2026-08-01T00:30:00.000Z'");
    person = 'stranger';
    assert.equal((await scan()).status, 202);
    assert.equal(keeper(), 'maya');
  });

  it('answers only the person who scanned, even when someone else asked before', async () => {
    database.prepare("INSERT INTO user (id,name,email,emailVerified,createdAt,updatedAt) VALUES ('sam','sam','sam@example.com',1,1,1)").run();
    database.prepare("INSERT INTO users (auth_user_id,clerk_user_id,email) VALUES ('sam','sam','sam@example.com')").run();
    mayaKeepsIt();
    await strangerAsks();
    await together();
    person = 'sam';
    assert.equal((await scan()).status, 200);
    assert.equal(keeper(), 'sam');
  });

  it('a past keeper far away cannot slip in while it is being handed over', async () => {
    mayaKeepsIt();
    await together();
    person = 'stranger';
    await scan();
    assert.equal((await send(handOver, { publicCode })).status, 200);
    person = 'maya';
    assert.equal((await scan()).status, 202);
    assert.equal(keeper(), 'stranger');
  });

  it('a no ends it without going to Adrian, and the one who asked is told', async () => {
    mayaKeepsIt();
    await strangerAsks();
    person = 'maya';
    mails = [];
    assert.equal((await send(refusal, { publicCode })).status, 200);
    assert.equal(events(), 0);
    assert.match(mailTo('stranger@example.com')[0].subject, /stays with its keeper/);
    assert.equal(keeper(), 'maya');
  });

  it('opening the piece begins the thirty days again, with one more letter before it passes', async () => {
    mayaKeepsIt();
    await strangerAsks();
    await runClaimSilenceSweep(env, { now: day(29) });
    // She looks on day 29 and says nothing.
    person = 'maya';
    const seen = await send(pieceStatus, undefined, { method: 'GET', query: `?publicCode=${publicCode}` });
    assert.ok(seen.body.pendingClaim);
    database.prepare('UPDATE claim_silence_seen SET seen_at = ?1').run(day(29));
    await runClaimSilenceSweep(env, { now: day(35) });
    assert.equal(keeper(), 'maya');
    mails = [];
    await runClaimSilenceSweep(env, { now: day(51) });
    assert.equal(mailTo('maya@example.com').length, 1);
    await runClaimSilenceSweep(env, { now: day(58) });
    assert.equal(keeper(), 'maya');
    await runClaimSilenceSweep(env, { now: day(60) });
    assert.equal(keeper(), 'maya');
    assert.equal(mailTo(studio).length, 1);
  });

  describe('nobody answers (canon G75)', () => {
    const letter = (address: string) => tokenIn(mailTo(address).at(-1)!);
    const sweep = async (...days: number[]) => { for (const n of days) await runClaimSilenceSweep(env, { now: day(n) }); };
    beforeEach(async () => { mayaKeepsIt(); await strangerAsks(); await sweep(7.1, 21.1, 28.1); });

    it('thirty silent days bring it to Adrian, and thirty more pass it by itself', async () => {
      await sweep(29.9);
      assert.equal(mailTo(studio).length, 0);
      await sweep(31);
      assert.equal(mailTo(studio).length, 1);
      assert.match(mailTo('maya@example.com').at(-1)!.html, /Adrian has been asked too/);
      assert.match(mailTo('stranger@example.com').at(-1)!.html, /Adrian has been asked/);
      await sweep(32, 40, 51);
      assert.equal(mailTo(studio).length, 1);
      await sweep(53, 60.9);
      assert.equal(mailTo(studio).length, 2);
      assert.equal(keeper(), 'maya');
      await sweep(61.1);
      assert.equal(keeper(), 'stranger');
      assert.match(mailTo('stranger@example.com').at(-1)!.html, /scans the underside/);
      assert.deepEqual(database.prepare('PRAGMA foreign_key_check').all(), []);
    });

    it('a server that slept for months still asks Adrian twice before anything moves', async () => {
      await sweep(200, 200.1);
      assert.equal(mailTo(studio).length, 1);
      await sweep(300, 301);
      assert.equal(mailTo(studio).length, 2);
      assert.equal(keeper(), 'maya');
      await sweep(302.1);
      assert.equal(keeper(), 'stranger');
    });

    it('nothing moves while Adrian’s letter cannot be sent', async () => {
      mailWorks = false;
      await sweep(31, 70, 200);
      assert.equal((database.prepare('SELECT COUNT(*) AS n FROM claim_second_waits').get() as any).n, 0);
      assert.equal(keeper(), 'maya');
    });

    it('Adrian says yes: it passes at once, with nobody signed in', async () => {
      await sweep(31);
      const token = letter(studio);
      person = 'nobody';
      assert.equal((await send(answer, { token })).body.purpose, 'settle');
      assert.equal(keeper(), 'maya');
      assert.equal((await send(answer, { token, answer: true })).body.done, undefined);
      assert.equal(keeper(), 'maya');
      assert.equal((await send(answer, { token, answer: 'yes' })).body.done, true);
      assert.equal(keeper(), 'stranger');
      assert.equal((await send(answer, { token, answer: 'no' })).status, 404);
    });

    it('Adrian says no: it stays, and the one who asked is told', async () => {
      await sweep(31);
      assert.equal((await send(answer, { token: letter(studio), answer: 'no' })).body.done, true);
      assert.match(mailTo('stranger@example.com').at(-1)!.html, /asked Adrian, who has decided/);
      await sweep(53, 62, 200);
      assert.equal(keeper(), 'maya');
    });

    it('the keeper opening the piece takes the question back from Adrian', async () => {
      await sweep(31);
      const token = letter(studio);
      person = 'maya';
      const seen = await send(pieceStatus, undefined, { method: 'GET', query: `?publicCode=${publicCode}` });
      assert.equal(seen.body.pendingClaim.adrianAsked, undefined);
      assert.equal((await send(answer, { token, answer: 'yes' })).status, 404);
      database.prepare('UPDATE claim_silence_seen SET seen_at = ?1').run(day(32));
      await sweep(54, 61.9);
      assert.equal(mailTo(studio).length, 1);
      await sweep(63);
      assert.equal(mailTo(studio).length, 2);
      assert.equal(keeper(), 'maya');
    });
  });

  describe('the keeper’s own letter', () => {
    beforeEach(async () => { mayaKeepsIt(); await strangerAsks(); });
    const token = () => tokenIn(mailTo('maya@example.com')[0]);

    it('says why it came, and one tap says yes without signing in', async () => {
      assert.match(mailTo('maya@example.com')[0].html, /because you are the keeper/);
      person = 'nobody';
      const link = token();
      assert.equal((await send(answer, { token: link })).body.purpose, 'claim');
      assert.equal(keeper(), 'maya');
      assert.equal((await send(answer, { token: link, answer: 'yes' })).body.done, true);
      assert.equal(keeper(), 'stranger');
      assert.match(mailTo('stranger@example.com').at(-1)!.html, /scans the underside/);
      // The one who let it go holds a link that is over, even if they ask for it back.
      person = 'maya';
      assert.equal((await scan()).status, 202);
      assert.equal((await send(answer, { token: link, answer: 'yes' })).status, 404);
    });

    it('one tap says no, and that ends it', async () => {
      assert.equal((await send(answer, { token: token(), answer: 'no' })).body.done, true);
      assert.equal(events(), 0);
      await runClaimSilenceSweep(env, { now: day(100) });
      assert.equal(keeper(), 'maya');
    });

    it('makes one link for each letter, however often the clock runs', async () => {
      for (const n of [1, 2, 3]) await runClaimSilenceSweep(env, { now: day(n) });
      assert.equal((database.prepare('SELECT COUNT(*) AS n FROM claim_answer_links').get() as any).n, 1);
    });
  });

  it('is never begun by typing an address', async () => {
    mayaKeepsIt();
    person = 'maya';
    const made = await send(passing, { action: 'create', keeperPieceId: 'kp', recipientEmail: 'x@example.com', confirmedRecipientEmail: 'x@example.com', transferKind: 'gift', idempotencyKey: 'k' });
    assert.equal(made.body.error, 'passed_by_scan');
  });
});
