import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { onRequestPost } from '../functions/api/inquire.js';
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

describe('inquiry storage (backlog P4)', () => {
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
    assert.equal(send.mock.callCount(), 2);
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
    assert.equal(res.status, 502);
    const row: any = db.prepare('SELECT emailed FROM inquiries').get();
    assert.equal(row.emailed, 0);

    t.mock.restoreAll();
    const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'ok' }));
    const bare = new DatabaseSync(':memory:');
    const broken = { prepare: (sql: string) => ({ bind: () => ({ first: () => bare.prepare(sql).get(), run: () => bare.prepare(sql).run() }) }) };
    const ok = await post({ DB: broken }, { name: 'D', email: 'd@example.test', vision: 'x', commissionType: 'personal' });
    assert.equal(ok.status, 200);
    assert.equal(send.mock.callCount(), 1);
  });
});
