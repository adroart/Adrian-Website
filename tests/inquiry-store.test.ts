import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, describe, it, mock } from 'node:test';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

mock.module('../functions/api/_lib/auth.js', {
  namedExports: {
    requireAdmin: async (request: Request) => {
      const email = request.headers.get('X-Test-Admin');
      return email ? { email } : new Response(JSON.stringify({ ok: false, error: 'unauthorized' }), { status: 401 });
    },
  },
});
after(() => mock.reset());

const { onRequestPost } = await import('../functions/api/inquire.js');
import { buildInquiryRow, doorFor } from '../functions/api/_lib/inquiryStore.js';

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/053_physical_originals.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../migrations/058_inquiries.sql', import.meta.url), 'utf8'));
  return {
    db,
    DB: {
      prepare(sql: string) {
        let values: SQLInputValue[] = [];
        const statement = {
          bind(...bound: SQLInputValue[]) { values = bound; return statement; },
          first() { return db.prepare(sql).get(...values) ?? null; },
          all() { return { results: db.prepare(sql).all(...values) }; },
          run() { db.prepare(sql).run(...values); return { success: true }; },
        };
        return statement;
      },
    },
  };
}

let ip = 10;
const post = (env: object, body: object) => onRequestPost({
  request: new Request('https://adrianrasmussen.com/api/inquire', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': `192.0.2.${ip++}` },
    body: JSON.stringify(body),
  }),
  env: { RESEND_API_KEY: 're_test_fixture', ...env },
} as any);

describe('inquiry storage (backlog BP4)', () => {
  it('names the door each request came through', () => {
    assert.equal(doorFor({ inquiryType: 'purchase' }), 'original');
    assert.equal(doorFor({ door: 'spaces' }), 'spaces');
    assert.equal(doorFor({ door: 'personal' }), 'personal');
    assert.equal(doorFor({ door: 'nonsense' }), 'inquire');
    assert.equal(doorFor({}), 'inquire');
  });

  it('keeps only known answers, trimmed', () => {
    const row = buildInquiryRow({ name: ' A ', email: 'a@b.co', vision: ' hi ', secret: 'x', held: ['UL-102', 3] }, { id: 'inq_1', workId: 'UL-102' });
    assert.equal(row.name, 'A');
    assert.deepEqual(JSON.parse(row.answers_json), { vision: 'hi' });
    assert.deepEqual(JSON.parse(row.held_json), ['UL-102']);
    assert.equal(row.door, 'inquire');
  });

  it('stores each door, then sends the same email as before', async (t) => {
    const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'fixture-email' }));
    const { db, DB } = d1();
    for (const door of ['spaces', 'personal']) {
      const res = await post({ DB }, { name: 'V', email: 'v@example.test', vision: 'A room.', commissionType: door === 'spaces' ? 'spatial' : 'personal', door });
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { ok: true }, 'the response never echoes the row');
    }
    const rows = db.prepare('SELECT door, emailed, name FROM inquiries ORDER BY door').all();
    assert.deepEqual(rows.map((r: any) => [r.door, r.emailed]), [['personal', 1], ['spaces', 1]]);
    assert.equal(send.mock.callCount(), 4, 'his copy and the first reply, for each');
  });

  it('stores and emails a piece sold since the page loaded as confirm availability', async (t) => {
    const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'fixture-email' }));
    const { db, DB } = d1();
    db.exec("INSERT INTO physical_originals (id, artwork_id, size, status) VALUES ('po_1', 'UL-102', '90 cm', 'collected')");
    const res = await post({ DB }, { inquiryType: 'purchase', name: 'B', email: 'b@example.test', pieceId: 'UL-102', purchaseSize: '90 cm', purchaseAvailability: 'Available' });
    assert.equal(res.status, 200);
    const row: any = db.prepare('SELECT * FROM inquiries').get();
    assert.equal(row.door, 'original');
    assert.equal(row.availability_at_submit, 'confirm availability');
    assert.equal(row.original_id, null);
    const email = JSON.parse(String((send.mock.calls[0].arguments as any)[1].body));
    assert.match(email.html, /Availability.*Confirm availability/);
    assert.doesNotMatch(email.html, /Availability<\/td><td[^>]*>Available</);
  });

  it('writes the availability itself, whatever the page sent', async (t) => {
    const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'fixture-email' }));
    const { db, DB } = d1();
    db.exec("INSERT INTO physical_originals (id, artwork_id, size, status) VALUES ('po_9', 'UL-102', '90 cm', 'available')");
    const ask = { inquiryType: 'purchase', name: 'B', email: 'b@example.test', pieceId: 'UL-102', purchaseAvailability: 'Yours for free' };
    await post({ DB }, { ...ask, purchaseSize: '90 cm' });
    await post({ DB }, ask);
    const mail = send.mock.calls.map((call) => JSON.parse(String((call.arguments as any)[1].body)).html)
      .filter((html) => html.includes('New Purchase Request')); // his copies, not the first reply
    assert.match(mail[0], /Availability<\/td><td[^>]*>Available</);
    assert.match(mail[1], /Availability<\/td><td[^>]*>Confirm availability</, 'a size nobody counted is never called available');
    for (const html of mail) assert.doesNotMatch(html, /Yours for free/);
  });

  it('records the available original when one is counted', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'fixture-email' }));
    const { db, DB } = d1();
    db.exec("INSERT INTO physical_originals (id, artwork_id, size, status) VALUES ('po_2', 'UL-102', '90 cm', 'available')");
    await post({ DB }, { inquiryType: 'purchase', name: 'B', email: 'b@example.test', pieceId: 'UL-102', purchaseSize: '90 cm' });
    const row: any = db.prepare('SELECT * FROM inquiries').get();
    assert.equal(row.availability_at_submit, 'available');
    assert.equal(row.original_id, 'po_2');
  });

  it('keeps the request when the email fails, and still sends when the table is missing', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 500 }));
    const { db, DB } = d1();
    const res = await post({ DB }, { name: 'C', email: 'c@example.test', vision: 'x', commissionType: 'personal', door: 'personal' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, emailed: false });
    const row: any = db.prepare('SELECT emailed FROM inquiries').get();
    assert.equal(row.emailed, 0);

    t.mock.restoreAll();
    const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'ok' }));
    const bare = new DatabaseSync(':memory:');
    const broken = { prepare: (sql: string) => ({ bind: () => ({ first: () => bare.prepare(sql).get(), run: () => bare.prepare(sql).run() }) }) };
    const ok = await post({ DB: broken }, { name: 'D', email: 'd@example.test', vision: 'x', commissionType: 'personal' });
    assert.equal(ok.status, 200);
    assert.equal(send.mock.callCount(), 2, 'his copy, then the first reply');
  });

  it('keeps the request and says so plainly when the email service cannot be reached', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('network'); });
    t.mock.method(console, 'error', () => {});
    const { db, DB } = d1();
    const res = await post({ DB }, { name: 'G', email: 'g@example.test', vision: 'x', commissionType: 'personal' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, emailed: false });
    assert.deepEqual({ ...(db.prepare('SELECT name, emailed FROM inquiries').get() as object) }, { name: 'G', emailed: 0 });
  });

  it('keeps the request when no email service is configured', async (t) => {
    const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'ok' }));
    const { db, DB } = d1();
    const res = await post({ DB, RESEND_API_KEY: '' }, { name: 'E', email: 'e@example.test', vision: 'x', commissionType: 'personal', door: 'personal' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, emailed: false });
    assert.equal(send.mock.callCount(), 0);
    const row: any = db.prepare('SELECT name, emailed FROM inquiries').get();
    assert.deepEqual({ ...row }, { name: 'E', emailed: 0 });
  });

  it('refuses a request whose fields are not text, and caps what it keeps', async (t) => {
    const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'ok' }));
    const { db, DB } = d1();
    const bad = await post({ DB }, { name: { first: 'x' }, email: ['a@b.co'], vision: 'x', commissionType: 'personal' });
    assert.equal(bad.status, 400);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM inquiries').get()?.n, 0);
    const ok = await post({ DB }, {
      name: 'F', email: 'f@example.test', vision: 'v'.repeat(9000), commissionType: 'personal',
      budget: { amount: 5 }, timeline: 12,
    });
    assert.equal(ok.status, 200);
    const sent = JSON.parse(String((send.mock.calls[0].arguments as any[])[1].body));
    assert.ok(sent.html.length < 6000, 'the vision is capped at 4000 characters');
    assert.ok(sent.html.includes('Timeline'));
    assert.ok(!sent.html.includes('Budget'), 'a budget that is not text is dropped');
  });
});

describe('studio inquiries (admin)', () => {
  const call = (env: object, method: string, path: string, body?: unknown, admin = true) =>
    import('../functions/api/admin/inquiries.js').then(({ onRequest }) => onRequest({
      env,
      request: new Request(`https://example.test${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(admin ? { 'X-Test-Admin': 'studio@example.test' } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    } as any));

  it('lists requests to the studio only, and marks them replied', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'ok' }));
    const { DB } = d1();
    await post({ DB }, { name: 'E', email: 'e@example.test', vision: 'A wall.', commissionType: 'spatial', door: 'spaces' });
    assert.equal((await call({ DB }, 'GET', '/api/admin/inquiries', undefined, false)).status, 401);
    const list: any = await (await call({ DB }, 'GET', '/api/admin/inquiries?status=new')).json();
    assert.equal(list.inquiries.length, 1);
    assert.equal(list.inquiries[0].door, 'spaces');
    assert.deepEqual(list.inquiries[0].answers, { vision: 'A wall.', commissionType: 'spatial' });
    const id = list.inquiries[0].id;
    assert.equal((await call({ DB }, 'PATCH', '/api/admin/inquiries', { id, status: 'nope' })).status, 400);
    const done: any = await (await call({ DB }, 'PATCH', '/api/admin/inquiries', { id, status: 'replied' })).json();
    assert.equal(done.inquiry.status, 'replied');
    const none: any = await (await call({ DB }, 'GET', '/api/admin/inquiries?status=new')).json();
    assert.equal(none.inquiries.length, 0);
    assert.equal((await call({ DB }, 'PATCH', '/api/admin/inquiries', { id: 'inq_ffff', status: 'closed' })).status, 404);
  });
});

describe('an inquiry is kept even when email cannot be sent (canon/launch-plan.md)', () => {
  const post = async (env: Record<string, unknown>) => {
    const { onRequestPost } = await import('../functions/api/inquire.js');
    return onRequestPost({
      request: new Request('https://adrianrasmussen.com/api/inquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.77' },
        body: JSON.stringify({ name: 'Kept Visitor', email: 'kept@example.test', commissionType: 'personal', vision: 'Something for the hallway.' }),
      }),
      env,
    } as any);
  };
  const recordingDb = () => {
    const writes: string[] = [];
    const DB = { prepare: (sql: string) => ({ bind: () => ({ run: async () => { writes.push(sql); return {}; }, first: async () => null }) }) };
    return { DB, writes };
  };

  it('stores the row before it finds there is no mail key, and says the email did not go', async () => {
    const { DB, writes } = recordingDb();
    const res = await post({ DB });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, emailed: false });
    assert.equal(writes.filter((sql) => /INSERT INTO inquiries/.test(sql)).length, 1);
    assert.equal(writes.some((sql) => /SET emailed = 1/.test(sql)), false);
  });

  it('stores the row when the mail service refuses, and never marks it emailed', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'refused' }, { status: 422 }));
    const { DB, writes } = recordingDb();
    const res = await post({ DB, RESEND_API_KEY: 're_test_fixture' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, emailed: false });
    assert.equal(writes.filter((sql) => /INSERT INTO inquiries/.test(sql)).length, 1);
    assert.equal(writes.some((sql) => /SET emailed = 1/.test(sql)), false);
  });
});
